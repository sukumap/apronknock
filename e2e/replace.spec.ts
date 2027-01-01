import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { PASSWORD, PHONE, api, as, bookedVisit, button, finishVisit, fits, setHour, shot } from './help.ts'

const clean = async (p: Page) => expect((await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map(v => `${v.id} ${v.nodes[0]!.html.slice(0, 160)}`)).toEqual([])

test('a cook cancels, another one offers to come, and the client says yes to the new price', async ({ browser, request }) => {
  const v = await bookedVisit(request, 'chris', 'Arjun S.')
  // The sample cooks are rarely free at the same hour, so Wei opens this one, and the plan gets a dish Wei makes.
  const db = new DatabaseSync(process.env.E2E_DB!)
  db.exec('PRAGMA busy_timeout=5000')
  db.prepare("UPDATE booking_dishes SET name='Mapo tofu' WHERE booking_id=?").run(v.id)
  db.close()
  await api(request, 'wei', 'put', '/me/cook/slot', { slot: v.slot, open: true })
  await api(request, 'arjun', 'post', `/bookings/${v.id}/cancel`)
  const cook = await as(browser, request, 'wei', PHONE)
  await cook.goto('/visits')
  await expect(cook.getByRole('heading', { name: 'Can you take this visit?' })).toBeVisible()
  await fits(cook); await clean(cook); await shot(cook, 'ask-cook')
  await button(cook, 'Yes, I can come').click()
  await expect(cook.getByText('You said you can come')).toBeVisible()
  const client = await as(browser, request, 'chris', PHONE)
  await client.goto(`/visits/${v.id}`)
  await expect(client.getByRole('heading', { name: 'Another cook can come' })).toBeVisible()
  await expect(client.getByText('$120 for 3 hours. That is $12 more than before.')).toBeVisible()
  await fits(client); await clean(client); await shot(client, 'ask-client')
  await button(client, 'Yes, $120 for Wei L.').click()
  await button(client, 'Open the new visit').click()
  await expect(client.getByRole('heading', { name: 'Visit with Wei L.' })).toBeVisible()
  const id = Number(client.url().split('/').pop())
  expect((await api(request, 'chris', 'get', `/bookings/${id}`)).status).toBe('planning')
  await api(request, 'chris', 'post', `/bookings/${id}/cancel`)
  await api(request, 'wei', 'put', '/me/cook/slot', { slot: v.slot, open: false })
})

test('a cook keeps a kitchen note and tells the team how it went, and the client downloads their data', async ({ browser, request }) => {
  const v = await bookedVisit(request, 'chris', 'Arjun S.'), zone = (await api(request, 'chris', 'get', `/bookings/${v.id}`)).zone
  setHour(v.id, zone)
  await finishVisit(request, 'arjun', v.id)
  const cook = await as(browser, request, 'arjun', PHONE)
  await cook.goto(`/visits/${v.id}`)
  await button(cook, 'Write a note about this kitchen').click()
  await cook.getByLabel('Your notes about this kitchen').fill('The oven runs hot.')
  await button(cook, 'Save the notes').click()
  await expect(cook.getByText('The oven runs hot.')).toBeVisible()
  await button(cook, 'There was some trouble').click()
  await cook.getByLabel('What happened? (optional)').fill('Nobody was home for twenty minutes.')
  await fits(cook); await clean(cook); await shot(cook, 'feedback')
  await button(cook, 'Tell the team').click()
  await expect(cook.getByText('You told our team: there was some trouble')).toBeVisible()
  const team = await as(browser, request, 'team', PHONE)
  await team.goto('/admin')
  await button(team, 'From cooks').click()
  await expect(team.getByText('Nobody was home for twenty minutes.')).toBeVisible()
  await fits(team); await clean(team); await shot(team, 'from-cooks')
  const client = await as(browser, request, 'chris', PHONE)
  await client.goto('/account')
  await button(client, 'Download my data').click()
  await client.getByLabel('Your password').fill(PASSWORD)
  await fits(client); await clean(client); await shot(client, 'my-data')
  const [file] = await Promise.all([client.waitForEvent('download'), button(client, 'Download').click()])
  const text = readFileSync(await file.path(), 'utf8')
  expect(JSON.parse(text).account.email).toBe('chris@example.com')
  expect(text).not.toContain('oven runs hot')
  expect(text).not.toContain('twenty minutes')
})
