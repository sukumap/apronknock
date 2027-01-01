import { DatabaseSync } from 'node:sqlite'
import { CHECKLIST, localNow } from '@cook/shared'
import { expect } from '@playwright/test'
import type { APIRequestContext, Browser, Page } from '@playwright/test'

export const PASSWORD = 'try-the-app-2027', PHONE = { width: 375, height: 760 }, DESK = { width: 1280, height: 860 }
export const shot = (p: Page, name: string) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${name}.png` }) : undefined)
export const button = (p: Page, name: string | RegExp) => p.getByRole('button', { name, exact: typeof name === 'string' })
export const fits = async (p: Page) => expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

/** Sign-ins are limited to ten a minute, so each sample person signs in once for the whole run. */
const tokens: Record<string, string> = {}
async function tokenOf(r: APIRequestContext, who: string) {
  if (!tokens[who]) {
    const a = await r.post('/api/login', { data: { email: `${who}@example.com`, password: PASSWORD } })
    expect(a.ok(), await a.text()).toBe(true)
    tokens[who] = (await a.json()).token
  }
  return tokens[who]!
}
/** Calls the server as a sample person, to set a scene quickly. */
export async function api(r: APIRequestContext, who: string, method: 'get' | 'post' | 'put', path: string, data?: object) {
  const a = await r[method](`/api${path}`, { headers: { authorization: `Bearer ${await tokenOf(r, who)}` }, ...(method === 'get' ? {} : { data: data ?? {} }) })
  expect(a.ok(), `${path}: ${await a.text()}`).toBe(true)
  return a.json()
}
/** Opens a browser where a sample person is already signed in. Any page error fails the test. */
export async function as(browser: Browser, r: APIRequestContext, who: string | null, viewport: { width: number; height: number } = DESK, dark = false) {
  const c = await browser.newContext({ viewport, colorScheme: dark ? 'dark' : 'light' }), p = await c.newPage()
  p.on('pageerror', e => { throw e })
  p.on('console', m => { if (m.type() === 'error' && !/status of 4\d\d/.test(m.text())) throw new Error(m.text()) })
  if (who) { const t = await tokenOf(r, who); await p.addInitScript(v => localStorage.setItem('session', v), t) }
  return p
}
/** A visit that is booked and paid by card. `slot` is the place in the cook's list of open times. */
export async function bookedVisit(r: APIRequestContext, client: string, cookName: string, slot = 0): Promise<{ id: number; cookId: number; slot: string }> {
  const cook = (await api(r, client, 'get', '/cooks')).find((c: { name: string }) => c.name === cookName), email = cookName.split(' ')[0]!.toLowerCase(), page = await api(r, client, 'get', `/cooks/${cook.id}`)
  const me = await api(r, client, 'get', '/me')
  await api(r, client, 'put', '/me/client', { name: me.name, street: '100 Sample Street', city: me.client.city, state: me.client.state, zip: '48067', entryNotes: '' })
  let b = await api(r, client, 'post', '/bookings', { cookId: cook.id, slots: [page.open[slot]], people: 4, noAllergies: true, allergens: [], avoid: '', message: '', dishes: [page.menu[0].key] })
  const go = async (who: string, action: string, data: object = {}) => { b = await api(r, who, 'post', `/bookings/${b.id}/${action}`, data) }
  await go(email, 'accept', { slot: page.open[slot] })
  await go(email, 'agreeDish', { id: b.dishes[0].id, terms: b.terms })
  await go(email, 'agreeList', { terms: b.terms })
  await go(client, 'agreeList', { terms: b.terms })
  const pay = await api(r, client, 'get', '/me/payments'), method = pay.methods[0] ?? (await api(r, client, 'post', '/me/payments/methods', { kind: 'card' })).methods[0]
  await go(client, 'book', { terms: b.terms, method: method.id })
  return { id: b.id, cookId: cook.id, slot: b.slot }
}
/** The cook ticks the list for leaving and finishes the visit, which must have started. */
export async function finishVisit(r: APIRequestContext, cook: string, id: number) {
  for (const c of CHECKLIST.filter(c => c.stage === 'finish')) await api(r, cook, 'post', `/bookings/${id}/check`, { key: c.key, on: true })
  await api(r, cook, 'post', `/bookings/${id}/complete`)
}
/** Moves a visit to this hour or a number of hours from it, because people can only book from tomorrow on. */
export function setHour(id: number | string, zone: string, hours = 0): string {
  const db = new DatabaseSync(process.env.E2E_DB!), slot = localNow(zone, new Date(Date.now() + hours * 3_600_000))
  db.exec('PRAGMA busy_timeout=5000')
  db.prepare('UPDATE bookings SET slot=? WHERE id=?').run(slot, Number(id))
  db.close()
  return slot
}
