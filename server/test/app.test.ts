import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { beforeEach, test } from 'node:test'
import { swapsFor, aisleOf, byAisle, LATE_CANCEL_HOURS, lateCents, ALLERGENS, CHECKLIST, dishWarning, mayContain, HOME_CREDITS, IDEAS, LENGTHS, MAX_PICKS, MENU, mealCents, reheating, PHOTO_CREDITS, addDays, localNow, slotDate, weekday, hoursUntil, bookableDates, hourRange, eatBy } from '@cook/shared'
import type { Booking } from '@cook/shared'
import { chargeDue, practice } from '../src/payments.ts'
import { ACTIONS, closeOld } from '../src/bookings.ts'
import { base32, digits, stepAt } from '../src/codes.ts'
import { buildApp } from '../src/app.ts'
import { Db } from '../src/db.ts'
import { sendWaiting } from '../src/email.ts'
import { remind } from '../src/reminders.ts'
import { cleanJpeg } from '../src/photos.ts'
import { weatherFor, weatherService } from '../src/weather.ts'
import { DEMO_PASSWORD, newerSamples, samplePhotos, seed } from '../src/seed.ts'

let db: Db, app: Awaited<ReturnType<typeof buildApp>>
const tokens: Record<string, string> = {}
type Method = 'GET' | 'POST' | 'PUT' | 'PATCH'
async function call(who: string | null, method: Method, url: string, payload?: object) {
  const r = await app.inject({ method, url: `/api${url}`, headers: who ? { authorization: `Bearer ${tokens[who]}` } : {}, ...(method === 'GET' ? {} : { payload: payload ?? {} }) })
  return { code: r.statusCode, body: r.json() as any }
}
const ok = async (...a: Parameters<typeof call>) => { const r = await call(...a); assert.equal(r.code, 200, JSON.stringify(r.body)); return r.body }
const fails = async (code: number, ...a: Parameters<typeof call>) => { const r = await call(...a); assert.equal(r.code, code, JSON.stringify(r.body)); assert.ok(r.body.error); return r.body.error as string }

beforeEach(async () => {
  db = new Db(':memory:')
  await seed(db)
  app = await buildApp(db, { limitSignIns: 1000 })
  for (const n of ['sam', 'mei', 'rosa', 'imani', 'noor', 'team']) {
    tokens[n] = (await app.inject({ method: 'POST', url: '/api/login', payload: { email: `${n}@example.com`, password: DEMO_PASSWORD } })).json().token
  }
})
const rosa = async () => ok(null, 'GET', `/cooks/${(await ok(null, 'GET', '/cooks')).find((c: any) => c.name === 'Rosa M.').id}`)
const ask = { people: 4, noAllergies: true, allergens: [], avoid: '', message: '' }
async function start(more: object = {}): Promise<Booking> {
  const c = await rosa(), page = await ok(null, 'GET', `/cooks/${c.id}`)
  // At least two days ahead, or the late-cancellation rule would change the result later in the day.
  const from = addDays(localNow('America/New_York').slice(0, 10), 2), slots = page.open.filter((s: string) => s >= from).slice(0, 3)
  return ok('sam', 'POST', '/bookings', { ...ask, cookId: c.id, slots, ...more })
}
const act = (who: string, b: Booking, action: string, args: object = {}) => ok(who, 'POST', `/bookings/${b.id}/${action}`, args) as Promise<Booking>
async function planned(more: object = {}) { const b = await start(more); return act('rosa', b, 'accept', { slot: b.offered[0] }) }
const wallet = async (kind = 'card') => ((await ok('sam', 'GET', '/me/payments')).methods.find((m: any) => m.kind === kind) ?? (await ok('sam', 'POST', '/me/payments/methods', { kind })).methods.at(-1)).id as number
async function booked(more: object = {}) {
  let b = await planned(more)
  const dish = (await rosa()).menu[0]
  b = await act('sam', b, 'addDish', { dish: dish.key })
  b = await act('rosa', b, 'agreeDish', { id: b.dishes[0]!.id, terms: b.terms })
  b = await act('rosa', b, 'agreeList', { terms: b.terms })
  b = await act('sam', b, 'agreeList', { terms: b.terms })
  return act('sam', b, 'book', { terms: b.terms, method: await wallet() })
}

test('dates and times read naturally', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(weekday('2027-01-01'), 5)
  assert.equal(hourRange(9), '9 am to noon')
  assert.equal(hourRange(13), '1 pm to 4 pm')
  assert.equal(eatBy('2027-01-30T17'), '2027-02-01')
  assert.equal(localNow('America/New_York', new Date('2027-01-01T03:30:00Z')), '2026-12-31T22')
  assert.equal(localNow('America/New_York', new Date('2027-01-01T05:30:00Z')), '2027-01-01T00')
  // Clocks go forward on March 14, 2027.
  assert.equal(bookableDates('America/New_York', new Date('2027-03-13T17:00:00Z')).length, new Set(bookableDates('America/New_York', new Date('2027-03-13T17:00:00Z'))).size)
})

test('one booking from first request to finished visit', async () => {
  let b = await start({ message: 'Two of us are vegetarian.' })
  assert.equal(b.status, 'requested')
  assert.deepEqual(b.turn, { who: 'cook', text: 'Choose one of the times', step: 'time' })
  const cookSees = (await ok('rosa', 'GET', '/bookings'))[0]
  assert.equal(cookSees.with, 'Sam T.')
  assert.equal(cookSees.unread, 2)
  b = await act('rosa', b, 'accept', { slot: b.offered[1] })
  assert.equal(b.slot, b.offered[1])
  assert.ok(!(await ok(null, 'GET', `/cooks/${b.cookId}`)).open.includes(b.slot), 'an agreed time is no longer open')
  assert.equal(b.street, null, 'the cook can’t see the address yet')
  b = await act('sam', b, 'addDish', { dish: (await rosa()).menu[0].key })
  assert.equal(b.dishes[0]!.servings, 4)
  assert.ok(b.items.filter(i => i.kind === 'ingredient').every(i => i.owner === 'client'), 'the client has the ingredients by default')
  await fails(409, 'sam', 'POST', `/bookings/${b.id}/agreeList`, { terms: b.terms })
  await fails(400, 'sam', 'POST', `/bookings/${b.id}/agreeDish`, { id: b.dishes[0]!.id, terms: b.terms })
  b = await act('rosa', b, 'agreeDish', { id: b.dishes[0]!.id, terms: b.terms })
  b = await act('rosa', b, 'agreeList', { terms: b.terms })
  await fails(409, 'sam', 'POST', `/bookings/${b.id}/book`, { terms: b.terms })
  b = await act('sam', b, 'agreeList', { terms: b.terms })
  await fails(403, 'rosa', 'POST', `/bookings/${b.id}/book`, { terms: b.terms })
  await fails(422, 'sam', 'POST', `/bookings/${b.id}/book`, { terms: b.terms })
  b = await act('sam', b, 'book', { terms: b.terms, method: await wallet() })
  assert.equal(b.status, 'booked')
  b = await ok('rosa', 'GET', `/bookings/${b.id}`)
  assert.match(b.street!, /100 Sample Street, Royal Oak, MI 48067/)
  const mine = b.items.find(i => i.owner === 'client')!
  await fails(403, 'rosa', 'POST', `/bookings/${b.id}/itemState`, { id: mine.id, state: 'have' })
  b = await act('sam', b, 'itemState', { id: mine.id, state: 'missing' })
  assert.match(b.messages.at(-1)!.body, /couldn’t get/)
  await fails(403, 'sam', 'POST', `/bookings/${b.id}/check`, { key: 'k-clean', on: true })
  await fails(409, 'rosa', 'POST', `/bookings/${b.id}/complete`)
  db.run('UPDATE bookings SET slot=? WHERE id=?', localNow(b.zone), b.id)
  await fails(409, 'rosa', 'POST', `/bookings/${b.id}/complete`)
  for (const c of CHECKLIST.filter(c => c.stage === 'finish')) b = await act('rosa', b, 'check', { key: c.key, on: true })
  b = await act('rosa', b, 'complete')
  assert.equal(b.status, 'completed')
  assert.equal(b.street, null, 'the address is private again afterwards')
})

test('changing the plan needs both people to agree again', async () => {
  let b = await booked()
  b = await act('rosa', b, 'servings', { id: b.dishes[0]!.id, servings: 6 })
  assert.equal(b.status, 'planning')
  assert.deepEqual(b.agreed, { client: false, cook: false })
  assert.deepEqual(b.turn, { who: 'client', text: 'Answer the suggested dish', step: 'dishes' })
})

test('nobody can agree to a list they have not seen', async () => {
  let b = await planned()
  b = await act('sam', b, 'addDish', { dish: (await rosa()).menu[0].key })
  b = await act('rosa', b, 'agreeDish', { id: b.dishes[0]!.id, terms: b.terms })
  const old = b.terms
  await act('rosa', b, 'setOwner', { ids: [b.items.find(i => i.kind === 'ingredient')!.id], owner: 'cook' })
  assert.match(await fails(409, 'sam', 'POST', `/bookings/${b.id}/agreeList`, { terms: old }), /just changed/)
})

test('with an allergy, tools that touch food stay with the client', async () => {
  let b = await planned({ noAllergies: false, allergens: ['Peanuts'] })
  const knives = b.items.find(i => i.name.startsWith('Knives'))!
  assert.deepEqual([knives.owner, knives.locked], ['client', true])
  b = await act('rosa', b, 'setOwner', { ids: b.items.map(i => i.id), owner: 'cook' })
  assert.equal(b.items.find(i => i.id === knives.id)!.owner, 'client')
  b = await act('rosa', b, 'addItem', { kind: 'utensil', name: 'Grater' })
  assert.ok(b.items.find(i => i.name === 'Grater')!.locked)
  assert.equal((await planned()).items.find(i => i.name.startsWith('Knives'))!.owner, 'cook')
})

test('foods are matched with what someone avoids, and look-alike words are not', () => {
  const on = (foods: string[], allergens: string[], avoid = '') => mayContain(foods, { allergens, avoid }).map(f => f.what)
  assert.deepEqual(on(['Tofu', 'Soy sauce'], ['Soy']), ['soy'])
  assert.deepEqual(on(['Soy sauce'], ['Wheat']), ['wheat'])
  assert.deepEqual(on(['Gruyère'], ['Milk']), ['milk'])
  assert.deepEqual(on(['Green curry paste'], ['Shellfish']), ['shellfish'])
  assert.deepEqual(on(['Coconut milk', 'Peanut butter', 'Butter beans', 'Butternut squash', 'Eggplants', 'Palm nut cream'], ['Milk', 'Eggs']), [])
  assert.deepEqual(on(['Peanuts', 'Palm nut cream', 'Nutmeg'], ['Tree nuts']), [])
  assert.deepEqual(on(['Shellfish'], ['Fish']), [])
  assert.deepEqual(on(['Cassava flour', 'Rice noodles', 'Scallions'], ['Wheat', 'Shellfish']), [])
  assert.deepEqual(on(['Kiwis', 'Limes'], [], 'kiwi'), ['kiwi'])
  assert.deepEqual(on(['Canned tomatoes', 'Green onions'], [], 'No raw tomato, please. Green peas'), ['tomato'])
  assert.deepEqual(on(['Cheddar', 'Bacon', 'Red wine'], [], 'Dairy, and we eat halal'), ['milk', 'pork', 'alcohol'])
  assert.deepEqual(on(['Tofu'], []), [])
  // Every dish on the shared menu whose list names an allergen outright has to be caught.
  const words: Record<string, RegExp> = { Milk: /(?<!coconut )\bmilk|cheese|(?<!peanut )\bbutter(?! beans)|(?<!nut )cream/i, Eggs: /\beggs?\b/i, Fish: /\bfish|salmon|\bcod\b/i, Shellfish: /shrimp|clam/i, 'Tree nuts': /mole paste/i, Peanuts: /peanut/i, Wheat: /(?<!cassava |plantain )flour|wheat|pasta|bread/i, Soy: /soy|tofu|miso/i, Sesame: /sesame|tahini/i }
  for (const a of ALLERGENS) for (const d of MENU) if (d.ingredients.some(i => words[a]!.test(i))) assert.ok(mayContain(d.ingredients, { allergens: [a], avoid: '' }).length, `${d.name} and ${a}`)
  assert.equal(dishWarning({ name: 'Mapo tofu', ingredients: ['Tofu', 'Green onions'] }, { allergens: ['Soy'], avoid: '' }), 'Mapo tofu may contain soy. Look at: tofu.')
  assert.match(dishWarning({ name: 'Grandma’s stew', ingredients: [] }, { allergens: [], avoid: 'kiwi' }), /can’t check it/)
})
test('a dish the client may have to avoid needs a second yes from each person', async () => {
  const k = (await ok('sam', 'GET', '/cooks')).find((c: any) => c.name === 'Rosa M.'), page = await ok(null, 'GET', `/cooks/${k.id}`), open = page.open
  const soy = { ...ask, noAllergies: false, allergens: ['Milk'], cookId: k.id, slots: [open[0]], dishes: ['Chicken enchiladas', 'Vegetable tacos'].map(n => page.menu.find((d: any) => d.name === n).key) }
  assert.match(await fails(409, 'sam', 'POST', '/bookings', soy), /Chicken enchiladas may contain milk. Look at: cheddar/)
  let b: Booking = await ok('sam', 'POST', '/bookings', { ...soy, sure: true })
  b = await act('rosa', b, 'accept', { slot: b.offered[0] })
  const [risky, fine] = [b.dishes.find(d => d.name === 'Chicken enchiladas')!, b.dishes.find(d => d.name === 'Vegetable tacos')!]
  assert.ok(risky.ingredients.includes('Cheddar'))
  await act('rosa', b, 'agreeDish', { id: fine.id, terms: b.terms })
  await fails(409, 'rosa', 'POST', `/bookings/${b.id}/agreeDish`, { id: risky.id, terms: b.terms })
  b = await act('rosa', b, 'agreeDish', { id: risky.id, terms: b.terms, sure: true })
  assert.ok(!b.messages.some(m => /milk/i.test(m.body)), 'messages outlive an account, so they don’t name the allergy')
  await fails(409, 'sam', 'POST', `/bookings/${b.id}/addDish`, { name: 'Milk pudding' })
  await fails(409, 'sam', 'POST', `/bookings/${b.id}/addItem`, { kind: 'ingredient', name: 'Sour cream' })
  // Taking the cheese off the list doesn't make the warning go away.
  b = await act('sam', b, 'dropItem', { id: b.items.find(i => i.name === 'Cheddar')!.id })
  await fails(409, 'sam', 'POST', `/bookings/${b.id}/agreeList`, { terms: b.terms })
  b = await act('sam', b, 'agreeList', { terms: b.terms, sure: true })
  assert.equal(b.agreed.client, true)
})

test('the allergy question has to be answered', async () => {
  const c = await rosa(), open = (await ok(null, 'GET', `/cooks/${c.id}`)).open
  await fails(400, 'sam', 'POST', '/bookings', { ...ask, cookId: c.id, slots: [open[0]], noAllergies: false })
  await fails(400, 'sam', 'POST', '/bookings', { ...ask, cookId: c.id, slots: [open[0]], allergens: ['Milk'] })
})

test('removing a dish removes only its own ingredients', async () => {
  let b = await planned()
  const [tacos, , ench] = (await rosa()).menu
  b = await act('sam', b, 'addDish', { dish: tacos.key })
  b = await act('sam', b, 'addDish', { dish: ench.key })
  b = await act('rosa', b, 'addItem', { kind: 'ingredient', name: 'Bay leaves', qty: '2' })
  b = await act('sam', b, 'dropDish', { id: b.dishes[0]!.id })
  const names = b.items.filter(i => i.kind === 'ingredient').map(i => i.name)
  assert.deepEqual(names.sort(), ['Bay leaves', 'Canned tomatoes', 'Cheddar', 'Chicken thighs', 'Tortillas'])
})

test('a cook can suggest another time', async () => {
  let b = await start()
  b = await ok('rosa', 'GET', `/bookings/${b.id}`)
  b = await act('rosa', b, 'counter', { slot: b.alternatives[0] })
  assert.equal(b.turn!.who, 'client')
  b = await act('sam', b, 'refuseCounter')
  assert.equal(b.status, 'requested')
  b = await act('rosa', b, 'counter', { slot: b.offered.length ? (await ok('rosa', 'GET', `/bookings/${b.id}`)).alternatives[1] : '' })
  b = await act('sam', b, 'acceptCounter')
  assert.equal(b.status, 'planning')
})

test('two clients can’t get the same cook at the same time', async () => {
  const a = await start()
  const jo = await app.inject({ method: 'POST', url: '/api/signup', payload: { role: 'client', name: 'Jo Park', email: 'jo@example.com', password: 'long enough pw', city: 'Troy', state: 'MI' } })
  tokens.jo = jo.json().token
  const b = await ok('jo', 'POST', '/bookings', { ...ask, cookId: a.cookId, slots: [a.offered[0]] })
  await act('rosa', a, 'accept', { slot: a.offered[0] })
  await fails(409, 'rosa', 'POST', `/bookings/${b.id}/accept`, { slot: a.offered[0] })
  await fails(409, 'jo', 'POST', '/bookings', { ...ask, cookId: a.cookId, slots: [a.offered[0]] })
  // Cancelling frees the time.
  await act('sam', a, 'cancel')
  await act('rosa', b, 'accept', { slot: a.offered[0] })
})

test('visits are private to the two people in them', async () => {
  const b = await start()
  await fails(404, 'imani', 'GET', `/bookings/${b.id}`)
  await fails(404, 'imani', 'POST', `/bookings/${b.id}/message`, { body: 'hi' })
  await fails(401, null, 'GET', '/bookings')
  await fails(403, 'team', 'GET', '/bookings')
  await fails(403, 'sam', 'GET', '/admin/cooks')
  await fails(403, 'rosa', 'PATCH', `/admin/cooks/${b.cookId}`, { check: 'clear' })
  await fails(403, 'sam', 'POST', `/bookings/${b.id}/accept`, { slot: b.offered[0] })
  await fails(404, 'sam', 'POST', `/bookings/${b.id}/constructor`)
  const page = JSON.stringify(await ok(null, 'GET', `/cooks/${b.cookId}`))
  assert.ok(!page.includes('Marín') && !page.includes('example.com'), 'the public page has no full name or email')
})

test('requests expire once their times pass, and stay expired', async () => {
  const b = await start()
  db.run('UPDATE bookings SET offered=? WHERE id=?', JSON.stringify(['2026-01-01T09']), b.id)
  await fails(409, 'rosa', 'POST', `/bookings/${b.id}/accept`, { slot: '2026-01-01T09' })
  assert.equal((await ok('sam', 'GET', `/bookings/${b.id}`)).status, 'expired')
})

test('a booked visit nobody finished closes two days later, and the address goes private', async () => {
  const b = await booked()
  const at = async (days: number) => { db.run('UPDATE bookings SET slot=? WHERE id=?', `${addDays(slotDate(localNow(b.zone)), -days)}T09`, b.id); return (await ok('rosa', 'GET', `/bookings/${b.id}`)) as Booking }
  assert.equal((await at(1)).status, 'booked')
  const later = await at(2)
  assert.deepEqual([later.status, later.street], ['completed', null])
})

test('a new cook is hidden until every approval step is done, in order', async () => {
  const me = await ok('noor', 'GET', '/me'), id = me.id
  const seen = async () => (await call(null, 'GET', `/cooks/${id}`)).code === 200
  await fails(409, 'noor', 'POST', '/me/cook/consent', { name: 'Noor Haddad', version: 'draft' })
  await fails(409, 'team', 'PATCH', `/admin/cooks/${id}`, { certVerified: true })
  await fails(409, 'team', 'PATCH', `/admin/cooks/${id}`, { check: 'ordered' })
  await ok('noor', 'PUT', '/me/cook', { name: 'Noor Haddad', city: 'Dearborn', state: 'MI', zone: 'America/New_York', cuisines: [], diets: [], face: null, cuisine: 'Lebanese', bio: 'Home cooking.', rateCents: 3500, years: 4, travel: '', zip: '48126', radius: 20, dishes: [{ name: 'Lentil soup', ingredients: ['Lentils'], utensils: [] }] })
  await ok('noor', 'PUT', '/me/cook/certificate', { issuer: 'Course', number: '1', expires: '2030-01-01' })
  await ok('team', 'PATCH', `/admin/cooks/${id}`, { certVerified: true, interviewPassed: true })
  await ok('noor', 'POST', '/me/cook/consent', { name: 'Noor Haddad', version: 'draft' })
  await ok('team', 'PATCH', `/admin/cooks/${id}`, { check: 'ordered' })
  await fails(409, 'team', 'PATCH', `/admin/cooks/${id}`, { check: 'rejected' })
  assert.equal(await seen(), false)
  await ok('team', 'PATCH', `/admin/cooks/${id}`, { check: 'clear' })
  assert.equal(await seen(), true)
  // The check has to be repeated every year.
  db.run('UPDATE cooks SET check_date=? WHERE user_id=?', addDays(slotDate(localNow('America/New_York')), -366), id)
  assert.equal(await seen(), false)
})

test('open hours: one-off changes win over the usual week', async () => {
  const h = await ok('rosa', 'GET', '/me/cook/hours')
  const closed = await ok('rosa', 'PUT', '/me/cook/slot', { slot: h.open[0], open: false })
  assert.ok(!closed.open.includes(h.open[0]))
  await fails(400, 'rosa', 'PUT', '/me/cook/slot', { slot: '2020-01-01T09', open: true })
})

/** The smallest thing with the shape of a JPEG: start, optional extra parts, then picture data. */
const jpeg = (...parts: [kind: number, text: string][]) => Buffer.concat([Buffer.from([0xff, 0xd8]),
  ...parts.map(([k, t]) => Buffer.concat([Buffer.from([0xff, k, 0, t.length + 2]), Buffer.from(t)])), Buffer.from([0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xd9])])

test('hidden details such as the location are removed from photos', () => {
  const out = Buffer.from(cleanJpeg(jpeg([0xe0, 'JFIF'], [0xe1, 'Exif GPS 42.6'], [0xe2, 'ICC'], [0xfe, 'comment'], [0xdb, 'table']))!)
  assert.deepEqual(out, jpeg([0xe0, 'JFIF'], [0xe2, 'ICC'], [0xdb, 'table']))
  for (const bad of ['', 'GIF89a', '<svg onload=x>']) assert.equal(cleanJpeg(Buffer.from(bad)), null)
  assert.equal(cleanJpeg(jpeg([0xe1, 'x']).subarray(0, 6)), null)
})

test('cooks add, replace and remove dish photos', async () => {
  const me = await ok('rosa', 'GET', '/me'), { screening: _s, menu: _m, replies: _r, paused: _p, mileTenths: _t, extraCents: _x, ...cook } = me.cook
  const save = (dishes: object[]) => ({ ...cook, name: 'Rosa Marín', dishes })
  const add = async () => (await ok('rosa', 'POST', '/me/cook/photo', { data: jpeg([0xdb, 'table']).toString('base64') })).id as string
  const get = async (id: string) => (await app.inject(`/api/photos/${id}`))
  const first = await add(), dish = { ...cook.dishes[0], photo: first }
  await ok('rosa', 'PUT', '/me/cook', save([dish]))
  const r = await get(first)
  assert.deepEqual([r.statusCode, r.headers['content-type']], [200, 'image/jpeg'])
  assert.equal((await rosa()).menu[0].photo, first)
  await fails(400, 'imani', 'PUT', '/me/cook', save([{ name: 'Stolen', photo: first, ingredients: [], utensils: [] }]))
  const second = await add()
  await ok('rosa', 'PUT', '/me/cook', save([{ ...dish, photo: second }]))
  assert.equal((await get(first)).statusCode, 404)
  assert.equal((await get(second)).statusCode, 200)
  await fails(403, 'sam', 'POST', '/me/cook/photo', { data: '' })
  await fails(400, 'rosa', 'POST', '/me/cook/photo', { data: Buffer.from('not a photo').toString('base64') })
})

test('search', async () => {
  const names = async (q: string) => (await ok(null, 'GET', `/cooks?${q}`)).map((c: any) => c.name)
  assert.deepEqual(await names('q=rice%20mexican'), ['Rosa M.'])
  assert.deepEqual(await names('cuisine=thai'), ['Wei L.'])
  assert.deepEqual(await names('cuisine=Chinese'), ['Wei L.'])
  assert.deepEqual(await names('state=CA'), [])
  assert.deepEqual(await names('q=lasagna'), ['Elena R.'])
  assert.equal((await names('')).length, 6)
})

test('accounts', async () => {
  const who = { role: 'client', name: 'Al B', email: 'SAM@example.com', password: 'long enough pw', city: 'Troy', state: 'MI' }
  assert.match(await fails(409, null, 'POST', '/signup', who), /already has an account/)
  await fails(400, null, 'POST', '/signup', { ...who, email: 'x@example.com', role: 'admin' })
  assert.match(await fails(400, null, 'POST', '/signup', { ...who, email: 'x@example.com', password: 'short' }), /10 characters/)
  await fails(401, null, 'POST', '/login', { email: 'nobody@example.com', password: 'whatever it is' })
  const b = await booked({ noAllergies: false, avoid: 'kiwi' })
  await fails(403, 'sam', 'POST', '/me/delete', { password: 'wrong' })
  await ok('sam', 'POST', '/me/delete', { password: DEMO_PASSWORD })
  await fails(401, 'sam', 'GET', '/me')
  const left = await ok('rosa', 'GET', `/bookings/${b.id}`)
  assert.equal(left.status, 'cancelled')
  assert.equal(left.clientName, 'Former member')
  assert.equal(left.avoid, '')
})

test('sign-in attempts are limited', async () => {
  const limited = await buildApp(db)
  const codes = []
  for (let i = 0; i < 12; i++) codes.push((await limited.inject({ method: 'POST', url: '/api/login', payload: { email: 'a@b.co', password: 'x' } })).statusCode)
  assert.equal(codes[0], 401)
  assert.equal(codes.at(-1), 429)
})

test('sample dishes get photos once, also when the accounts came first', async () => {
  assert.ok((await ok(null, 'GET', '/cooks')).every((c: any) => c.sample.length === 3 && c.sample.every((d: any) => d.photo)))
  assert.equal(samplePhotos(db), 0)
  db.run("UPDATE dishes SET photo=NULL, name='Vegetable enchiladas' WHERE name='Chicken enchiladas'")
  assert.equal(samplePhotos(db), 1)
  assert.equal((await rosa()).menu[2].name, 'Chicken enchiladas')
})

test('a cook’s menu follows the cuisines they chose', async () => {
  let k = await rosa()
  assert.ok(k.menu.some((d: any) => d.key === 'jerk-chicken') && !k.menu.some((d: any) => d.cuisine === 'Italian'))
  assert.equal(new Set(k.menu.map((d: any) => d.name.toLowerCase())).size, k.menu.length, 'the cook’s own version replaces the shared one')
  const { screening: _s, replies: _r, paused: _p, mileTenths: _t, extraCents: _x, ...cook } = (await ok('rosa', 'GET', '/me')).cook, save = (more: object) => ({ ...cook, name: 'Rosa Marín', menu: undefined, ...more })
  await ok('rosa', 'PUT', '/me/cook', save({ cuisines: ['Italian'] }))
  k = await rosa()
  assert.ok(k.menu.some((d: any) => d.key === 'lasagna') && !k.menu.some((d: any) => d.key === 'jerk-chicken'))
  await fails(400, 'rosa', 'PUT', '/me/cook', save({ cuisines: ['Martian'] }))
  await ok('rosa', 'PUT', '/me/cook', save({ cuisines: [], cuisine: '', dishes: [] }))
  assert.equal((await ok('rosa', 'GET', '/me')).cook.screening.listed, false, 'nothing to cook means not listed')
})

test('every menu dish has a photo and a credit', async () => {
  assert.deepEqual(MENU.map(d => d.key).sort(), PHOTO_CREDITS.map(p => p.file).sort())
  assert.deepEqual(readdirSync(resolve(import.meta.dirname, '../../app/assets/home')).sort(), HOME_CREDITS.map(p => `${p.file}.jpg`).sort())
  for (const d of MENU) assert.equal((await app.inject(`/api/photos/${d.photo}`)).statusCode, 200, d.key)
})

test('dishes picked with the request are on the plan from the start', async () => {
  let b = await start({ dishes: ['jerk-chicken', (await rosa()).menu[0].key] })
  assert.deepEqual(b.dishes.map(d => [d.name, d.photo?.startsWith('menu-'), d.by, d.agreed]), [['Jerk chicken', true, 'client', false], ['Vegetable tacos', false, 'client', false]])
  assert.equal(b.turn!.step, 'time')
  b = await act('rosa', b, 'accept', { slot: b.offered[0] })
  assert.deepEqual(b.turn, { who: 'cook', text: 'Answer the suggested dish', step: 'dishes' })
  assert.ok(b.items.some(i => i.name === 'Scallions' && i.owner === 'client') && b.items.some(i => i.name === 'Food thermometer'))
  await act('sam', b, 'cancel')
  const page = await rosa()
  await fails(409, 'sam', 'POST', '/bookings', { ...ask, cookId: page.id, slots: [page.open[0]], dishes: ['lasagna'] })
})

test('only a client with a finished visit can review a cook, once', async () => {
  const before = (await rosa()).rating
  assert.deepEqual(before, { stars: 4.7, count: 3 })
  assert.equal((await ok(null, 'GET', '/cooks')).find((c: any) => c.name === 'Daniel P.').rating, null)
  let b = await booked()
  await fails(409, 'sam', 'POST', `/bookings/${b.id}/review`, { stars: 5 })
  db.run("UPDATE bookings SET status='completed' WHERE id=?", b.id)
  await fails(403, 'rosa', 'POST', `/bookings/${b.id}/review`, { stars: 5 })
  await fails(400, 'sam', 'POST', `/bookings/${b.id}/review`, { stars: 6 })
  await act('sam', b, 'review', { stars: 1, body: 'Too salty.' })
  b = await act('sam', b, 'review', { stars: 3, body: 'Better on day two.' })
  assert.deepEqual(b.review, { stars: 3, body: 'Better on day two.', reply: '', hidden: '', looked: '' })
  const page = await rosa()
  assert.deepEqual(page.rating, { stars: 4.3, count: 4 })
  assert.deepEqual([page.reviews[0].by, page.reviews[0].body], ['Sam T.', 'Better on day two.'])
})


/** Puts the visit in the past and lets the cook finish it. */
async function finish(b: Booking) {
  db.run('UPDATE bookings SET slot=? WHERE id=?', localNow(b.zone), b.id)
  for (const c of CHECKLIST.filter(c => c.stage === 'finish')) await act('rosa', b, 'check', { key: c.key, on: true })
  return act('rosa', b, 'complete')
}
test('a saved payment is charged after the visit, and only then', async () => {
  let b = await booked()
  assert.deepEqual([b.payment!.status, b.payment!.cents, b.payment!.method], ['saved', 11400, 'Credit or debit card'])
  await fails(409, 'sam', 'POST', `/me/payments/methods/${await wallet()}/remove`)
  const done = await finish(b)
  assert.deepEqual([done.payment!.status, done.payment!.method], ['paid', ''], 'the cook sees that it is paid, not how')
  b = await ok('sam', 'GET', `/bookings/${b.id}`)
  assert.equal(b.payment!.status, 'paid')
  await fails(409, 'sam', 'POST', `/bookings/${b.id}/pay`, { method: await wallet() })
  assert.equal((await ok('rosa', 'GET', '/me/payments')).payments[0].status, 'paid')
  await ok('sam', 'POST', `/me/payments/methods/${await wallet()}/remove`)
})

test('changing or cancelling a booked visit drops the payment', async () => {
  let b = await booked()
  b = await act('sam', b, 'servings', { id: b.dishes[0]!.id, servings: 6 })
  assert.equal(b.payment, null)
  await act('sam', b, 'cancel')
  assert.deepEqual((await ok('sam', 'GET', '/me/payments')).payments, [])
})

test('a declined payment can be paid another way', async () => {
  let b = await planned({ dishes: ['jerk-chicken'] })
  b = await act('rosa', b, 'agreeDish', { id: b.dishes[0]!.id, terms: b.terms })
  await act('rosa', b, 'agreeList', { terms: b.terms })
  await act('sam', b, 'agreeList', { terms: b.terms })
  await act('sam', b, 'book', { terms: b.terms, method: await wallet('declined') })
  assert.equal((await finish(b)).payment!.status, 'failed')
  assert.match(await fails(409, 'sam', 'POST', '/me/delete', { password: DEMO_PASSWORD }), /Pay for your last visit/)
  await fails(422, 'sam', 'POST', `/bookings/${b.id}/pay`, { method: 9999 })
  assert.equal((await act('sam', b, 'pay', { method: await wallet('paypal') })).payment!.status, 'paid')
})

test('without a payment company, a live server takes no payment', async () => {
  let b = await planned({ dishes: ['jerk-chicken'] })
  b = await act('rosa', b, 'agreeDish', { id: b.dishes[0]!.id, terms: b.terms })
  await act('rosa', b, 'agreeList', { terms: b.terms })
  await act('sam', b, 'agreeList', { terms: b.terms })
  app = await buildApp(db, { practicePayments: false })
  await fails(409, 'sam', 'POST', '/me/payments/methods', { kind: 'card' })
  b = await act('sam', b, 'book', { terms: b.terms })
  assert.deepEqual([b.status, b.payMode, b.payment], ['booked', 'off', null])
})

test('a booked visit can move to another time without booking again', async () => {
  let b = await booked()
  const to = b.alternatives[0]!, was = b.slot
  await fails(409, 'sam', 'POST', `/bookings/${b.id}/move`, { slot: '2030-01-01T09' })
  b = await act('sam', b, 'move', { slot: to })
  assert.deepEqual([b.move, b.slot, b.turn], [{ slot: to, by: 'client' }, was, { who: 'cook', text: 'Answer the new time', step: 'time' }])
  await fails(400, 'sam', 'POST', `/bookings/${b.id}/acceptMove`)
  await fails(409, 'rosa', 'POST', `/bookings/${b.id}/move`, { slot: b.alternatives[1] })
  b = await act('rosa', b, 'refuseMove')
  assert.deepEqual([b.move, b.slot], [null, was])
  await act('rosa', b, 'move', { slot: to })
  b = await act('sam', b, 'acceptMove')
  assert.deepEqual([b.slot, b.status, b.payment!.status, b.move], [to, 'booked', 'saved', null])
  assert.ok((await rosa()).open.includes(was), 'the old time is open again')
})

test('a paused cook is hidden, but visits already agreed go on', async () => {
  let b = await planned({ dishes: ['jerk-chicken'] })
  await ok('rosa', 'PUT', '/me/cook/pause', { paused: true })
  assert.ok(!(await ok(null, 'GET', '/cooks')).some((c: any) => c.name === 'Rosa M.'))
  const page = await ok(null, 'GET', `/cooks/${b.cookId}`)
  assert.deepEqual([page.paused, page.open], [true, []])
  await fails(404, 'sam', 'POST', '/bookings', { ...ask, cookId: b.cookId, slots: b.alternatives.slice(0, 1) })
  b = await act('rosa', b, 'agreeDish', { id: b.dishes[0]!.id, terms: b.terms })
  await act('rosa', b, 'agreeList', { terms: b.terms })
  await act('sam', b, 'agreeList', { terms: b.terms })
  assert.equal((await act('sam', b, 'book', { terms: b.terms, method: await wallet() })).status, 'booked')
})

test('a cook sees their own page before it is listed, and saves replies', async () => {
  assert.equal((await ok('noor', 'GET', '/me/cook/preview')).name, 'Noor H.')
  await fails(403, 'sam', 'GET', '/me/cook/preview')
  assert.deepEqual((await ok('rosa', 'PUT', '/me/cook/replies', { replies: ['I bring my own knives.'] })).cook.replies, ['I bring my own knives.'])
})

test('a cook’s own picture is kept and can’t be taken by someone else', async () => {
  const { screening: _s, menu: _m, replies: _r, paused: _p, mileTenths: _t, extraCents: _x, ...cook } = (await ok('rosa', 'GET', '/me')).cook
  const { id } = await ok('rosa', 'POST', '/me/cook/photo', { data: jpeg([0xdb, 'table']).toString('base64') })
  await ok('rosa', 'PUT', '/me/cook', { ...cook, name: 'Rosa Marín', face: id, diets: ['Halal'] })
  assert.deepEqual([(await rosa()).face, (await app.inject(`/api/photos/${id}`)).statusCode], [id, 200])
  await fails(400, 'imani', 'PUT', '/me/cook', { ...cook, dishes: [], name: 'Imani Kone', face: id })
  const names = async (diets: string) => (await ok(null, 'GET', `/cooks?diets=${diets}`)).map((c: any) => c.name)
  assert.deepEqual([await names('Halal'), await names('Halal,Dairy-free')], [['Rosa M.', 'Imani K.'], ['Imani K.']])
})

test('favorites and the household are remembered only when asked', async () => {
  const c = await rosa()
  assert.deepEqual((await ok('sam', 'POST', '/me/client/favorite', { cookId: c.id, on: true })).client.favorites, [c.id])
  assert.deepEqual((await ok('sam', 'POST', '/me/client/favorite', { cookId: c.id, on: false })).client.favorites, [])
  await fails(404, 'sam', 'POST', '/me/client/favorite', { cookId: 999, on: true })
  const b = await start()
  assert.equal((await ok('sam', 'GET', '/me')).client.household, null)
  await act('sam', b, 'cancel')
  await start({ noAllergies: false, allergens: ['Milk'], remember: true })
  assert.deepEqual((await ok('sam', 'GET', '/me')).client.household, { people: 4, noAllergies: false, allergens: ['Milk'], avoid: '' })
  assert.equal((await ok('sam', 'POST', '/me/client/forget')).client.household, null)
})

test('emails go to the other person, without the message text, and not one for every message', async () => {
  const b = await start(), subjects = async (who: string) => (await ok(who, 'GET', '/me/emails')).emails.map((e: any) => e.subject).reverse()
  await act('sam', b, 'message', { body: 'My door code is 1234' })
  await act('sam', b, 'message', { body: 'Hello?' })
  assert.deepEqual(await subjects('rosa'), ['Sam T. sent you a new request'])
  const seen = await ok('rosa', 'GET', `/bookings/${b.id}`)
  await act('rosa', b, 'read', { id: seen.messages.at(-1).id })
  await act('sam', b, 'message', { body: 'Hello again' })
  await act('sam', b, 'message', { body: 'And again' })
  assert.deepEqual(await subjects('rosa'), ['Sam T. sent you a new request', 'Sam T. sent you a message'])
  assert.ok(!db.all('SELECT body FROM emails').some(e => /1234|again/.test(e.body)))
  await ok('sam', 'PUT', '/me/alerts', { on: false })
  await act('rosa', b, 'accept', { slot: b.offered[0] })
  assert.deepEqual(await subjects('sam'), [])
  const sent: string[] = []
  let down = true
  const mailer = { send: async (m: { to: string }) => { if (down) throw new Error('down'); sent.push(m.to) } }
  await sendWaiting(db, mailer); assert.deepEqual(sent, [])
  down = false
  await sendWaiting(db, mailer); await sendWaiting(db, mailer)
  assert.deepEqual(sent, ['rosa@example.com', 'rosa@example.com'])
})

test('a shared cook page has a photo and a description, and a hidden cook gives nothing away', async () => {
  const web = mkdtempSync(join(tmpdir(), 'web-'))
  writeFileSync(join(web, 'index.html'), '<head><title>x</title></head><div id="root"></div>')
  const site = await buildApp(db, { web, publicUrl: 'https://cook.example/' }), id = (await rosa()).id
  const html = async (url: string) => (await site.inject({ method: 'GET', url })).body
  const page = await html(`/cooks/${id}?again=1`)
  assert.match(page, /<title>Rosa M\., Mexican and Caribbean cook in Troy, MI/)
  assert.match(page, /og:description" content="4\.7 out of 5 stars from 3 reviews\. Tacos/)
  const image = page.match(/og:image" content="https:\/\/cook\.example(\/api\/photos\/[\w-]+)"/)![1]!
  assert.equal((await site.inject({ method: 'GET', url: image })).headers['content-type'], 'image/jpeg')
  db.run('UPDATE cooks SET bio=? WHERE user_id=?', `"><script>$'`, id)
  assert.ok(!(await html(`/cooks/${id}`)).includes('<script>'))
  assert.ok(!/<script type="application\/ld\+json">[^<]*<(?!\/script>)/.test(await html(`/cooks/${id}`)))
  // Search engines get the words without running the page.
  assert.match(page, /<h2>Menu<\/h2>.*enchiladas.*<h2>Reviews/s)
  assert.match(page, /<link rel="canonical" href="https:\/\/cook\.example\/cooks\/\d+"/)
  assert.equal(JSON.parse(page.match(/ld\+json">(.*?)<\/script>/)![1]!).provider.name, 'Rosa M.')
  assert.match(await html('/cuisine/middle-eastern'), /<h1>Middle Eastern cooks who come to your home<\/h1>/)
  assert.match(await html('/city/troy-mi'), /<h1>Home cooks in Troy, MI<\/h1>.*Rosa M\./s)
  for (const u of ['/city/nowhere-mi', '/cuisine/none', '/cooks/99999']) assert.equal((await site.inject({ method: 'GET', url: u })).statusCode, 404)
  assert.match(await html('/sitemap.xml'), new RegExp(`<loc>https://cook.example/cooks/${id}</loc>`))
  assert.match(await html('/robots.txt'), /Disallow: \/visits[^]*Sitemap: https:\/\/cook\.example\/sitemap\.xml/)
  assert.match((await app.inject({ method: 'GET', url: '/robots.txt' })).body, /^User-agent: \*\nDisallow: \/\n$/, 'without an address, nothing is listed')
  db.run('UPDATE cooks SET suspended=1 WHERE user_id=?', id)
  assert.ok(!(await html('/sitemap.xml')).includes(`/cooks/${id}<`))
  assert.ok(!(await html(`/cooks/${id}`)).includes('Rosa'))
  assert.match(await html('/'), /og:image" content="https:\/\/cook\.example\/share\.jpg"/)
  await site.close()
})

test('the waitlist keeps one line for each email, and only the team can read it', async () => {
  const me = { email: 'Ann@Example.com', city: 'Boise', state: 'ID' }
  await ok(null, 'POST', '/waitlist', me)
  await ok(null, 'POST', '/waitlist', { ...me, city: 'Nampa' })
  await ok(null, 'POST', '/waitlist', { email: 'sam@example.com', city: 'Boise', state: 'ID' })
  await fails(400, null, 'POST', '/waitlist', { ...me, state: 'XX' })
  await fails(403, 'sam', 'GET', '/admin/waitlist')
  const list = await ok('team', 'GET', '/admin/waitlist')
  assert.deepEqual(list.map((w: any) => [w.email, w.city]), [['sam@example.com', 'Boise'], ['ann@example.com', 'Nampa']])
  await ok('sam', 'POST', '/me/delete', { password: DEMO_PASSWORD })
  await ok(null, 'POST', '/waitlist/leave', { email: 'ann@example.com' })
  assert.equal((await ok('team', 'GET', '/admin/waitlist')).length, 0)
})

test('regular visits are booked by themselves once the cook agrees', async () => {
  let b = await booked()
  await fails(403, 'rosa', 'POST', `/bookings/${b.id}/regular`, { every: 1 })
  b = await act('sam', b, 'regular', { every: 1 })
  assert.deepEqual([b.regular!.status, b.turn!.who, b.turn!.text], ['asked', 'cook', 'Answer the regular visits'])
  await fails(409, 'sam', 'POST', `/bookings/${b.id}/regular`, { every: 2 })
  assert.equal((await ok('sam', 'GET', '/bookings')).length, 1, 'nothing is added before the cook agrees')
  b = await act('rosa', b, 'agreeRegular')
  const all = (await ok('sam', 'GET', '/bookings')) as Booking[], next = all.find(x => x.slot === `${addDays(slotDate(b.slot!), 7)}${b.slot!.slice(10)}`)!
  assert.equal(next.status, 'booked'); assert.equal(next.every, 1); assert.equal(next.unread, 0); assert.equal(b.regular!.next, b.slot! > next.slot! ? b.slot : next.slot)
  const full = (await ok('rosa', 'GET', `/bookings/${next.id}`)) as Booking
  assert.deepEqual([full.dishes.map(d => [d.name, d.agreed]), full.items.length, full.totalCents, full.payment!.status], [b.dishes.map(d => [d.name, true]), b.items.length, b.totalCents, 'saved'])
  assert.ok(full.street!.startsWith('100 Sample Street'))
  assert.equal((await ok('sam', 'GET', '/bookings')).length, all.length, 'looking again adds nothing')
  // Cancelling one visit keeps the others coming, and removing a dish takes its ingredients along.
  await act('sam', next, 'dropDish', { id: full.dishes[0]!.id })
  assert.equal(((await ok('sam', 'GET', `/bookings/${next.id}`)) as Booking).items.filter(i => i.kind === 'ingredient').length, 0)
  await act('sam', next, 'cancel')
  assert.equal(((await ok('sam', 'GET', `/bookings/${b.id}`)) as Booking).regular!.status, 'on')
  b = await act('rosa', b, 'stopRegular')
  assert.equal(b.regular, null); assert.equal(b.status, 'booked')
  // A week the cook closed is skipped, and the client hears about it.
  b = await act('sam', b, 'regular', { every: 1 })
  db.run('INSERT INTO date_hours VALUES(?,?,0)', b.cookId, next.slot)
  b = await act('rosa', b, 'agreeRegular')
  assert.ok(b.messages.some(m => m.body.includes('There is no regular visit')))
  assert.ok((await ok('sam', 'GET', '/me/emails')).emails.some((m: any) => m.subject.startsWith('There is no regular visit on')))
})

test('a client asks a cook something before booking', async () => {
  const { id: cookId } = await rosa()
  await fails(403, 'imani', 'POST', '/talks', { cookId, body: 'Hello' })
  await fails(400, 'sam', 'POST', '/talks', { cookId, body: '  ' })
  const t = await ok('sam', 'POST', '/talks', { cookId, body: 'Can you cook without onions?' })
  assert.deepEqual([t.with, t.open, t.messages.length, t.unread], ['Rosa M.', true, 1, 0])
  const [seen] = await ok('rosa', 'GET', '/talks')
  assert.deepEqual([seen.with, seen.unread, seen.mine], ['Sam T.', 1, false])
  await fails(404, 'imani', 'GET', `/talks/${t.id}`)
  await ok('rosa', 'POST', `/talks/${t.id}/read`, { id: t.messages[0].id })
  assert.equal((await ok('rosa', 'POST', `/talks/${t.id}/message`, { body: 'Yes, easily.' })).messages.length, 2)
  assert.equal((await ok('sam', 'POST', '/talks', { cookId, body: 'Great!' })).id, t.id, 'the same two people keep one thread')
  assert.deepEqual((await ok('sam', 'GET', '/me/emails')).emails.map((m: any) => m.subject), ['Rosa M. answered your question'])
  await ok('sam', 'POST', `/talks/${t.id}/report`, { body: 'Rude' })
  assert.equal((await ok('team', 'GET', '/admin/reports'))[0].talkId, t.id)
  // A cook clients can't find any more can't be written to.
  db.run('UPDATE cooks SET suspended=1 WHERE user_id=?', cookId)
  await fails(409, 'sam', 'POST', `/talks/${t.id}/message`, { body: 'Hi' })
})

test('a forgotten password is replaced with a link that works once', async () => {
  assert.deepEqual(await ok(null, 'POST', '/forgot', { email: 'sam@example.com' }), { ok: true }, 'the link is never in the answer')
  assert.deepEqual(await ok(null, 'POST', '/forgot', { email: 'nobody@example.com' }), { ok: true })
  const token = /token=([\w-]+)/.exec(db.get(`SELECT body FROM emails WHERE subject LIKE 'Choose a new%'`)!.body)![1]!
  assert.ok(!db.get('SELECT 1 FROM resets WHERE token_hash=?', token), 'the database holds only a hash')
  await fails(400, null, 'POST', '/reset', { token, password: 'short' })
  await fails(410, null, 'POST', '/reset', { token: 'wrong', password: 'a-new-password-1' })
  const r = await ok(null, 'POST', '/reset', { token, password: 'a-new-password-1' })
  assert.equal(r.me.email, 'sam@example.com')
  await fails(401, 'sam', 'GET', '/me')
  await fails(410, null, 'POST', '/reset', { token, password: 'a-new-password-2' })
  await ok(null, 'POST', '/login', { email: 'sam@example.com', password: 'a-new-password-1' })
  await ok(null, 'POST', '/forgot', { email: 'rosa@example.com' })
  db.run('UPDATE resets SET expires_at=1')
  await fails(410, null, 'POST', '/reset', { token: /token=([\w-]+)/.exec(db.get(`SELECT body FROM emails WHERE subject LIKE 'Choose a new%' ORDER BY id DESC`)!.body)![1]!, password: 'a-new-password-1' })
})

test('a ZIP code shows the cooks who travel there, and a cook too far away can’t be booked', async () => {
  const near = await ok(null, 'GET', '/cooks?zip=48084'), r = near.find((c: any) => c.name === 'Rosa M.')
  assert.ok(r.miles <= 5 && !JSON.stringify(r).includes('48083'), 'clients see miles, not the cook’s ZIP code')
  assert.equal((await ok(null, 'GET', '/cooks?zip=49503')).length, 0, 'nobody travels to Grand Rapids')
  assert.match(await fails(404, null, 'GET', '/cooks?zip=00000'), /don’t know that ZIP/)
  const address = { name: 'Sam Taylor', street: '', city: 'Grand Rapids', state: 'MI', zip: '49503', entryNotes: '' }
  await ok('sam', 'PUT', '/me/client', address)
  const c = await rosa()
  assert.match(await fails(409, 'sam', 'POST', '/bookings', { ...ask, cookId: c.id, slots: [c.open[0]] }), /travels up to 25 miles, and you are about 1\d\d miles away/)
  await ok('sam', 'PUT', '/me/client', { ...address, zip: '' })
  await start()
})

test('a cook sees what a visit costs them, with the weather, and the client doesn’t', async () => {
  const b = await start()
  await fails(403, 'sam', 'GET', `/bookings/${b.id}/costs`)
  let c = await ok('rosa', 'GET', `/bookings/${b.id}/costs`)
  assert.equal(c.earnCents, b.totalCents)
  assert.equal(c.carCents, Math.round(c.miles * 2 * 76.5))
  assert.equal(c.keepCents, c.earnCents - c.carCents - c.taxCents)
  assert.ok(c.hourCents < c.earnCents / 3)
  await ok('rosa', 'PUT', '/me/cook/costs', { mileTenths: 400, extraCents: 500 })
  c = await ok('rosa', 'GET', `/bookings/${b.id}/costs`)
  assert.equal(c.carCents, c.miles * 2 * 40)
  assert.equal(c.extraCents, 500)

  const zone = 'America/New_York', day = addDays(slotDate(localNow(zone)), 1), hour = (at: string, more: object = {}) => ({ at: `${day}T${at}`, temp: 40, text: 'Sunny', wind: 5, chance: 0, ...more })
  assert.deepEqual(weatherFor([hour('08'), hour('09')], `${day}T09`, 3, 20, zone), { slot: `${day}T09`, state: 'known', text: 'Sunny, 40°F', delay: 0, warning: '' })
  const snow = weatherFor([hour('09'), hour('12', { text: 'Heavy Snow', chance: 90 })], `${day}T09`, 3, 20, zone)
  assert.equal(snow.delay, 12); assert.match(snow.warning, /Ice or heavy snow/)
  assert.equal(weatherFor([hour('09', { text: 'Slight Chance Light Snow', chance: 15 })], `${day}T09`, 3, 20, zone).warning, '')
  assert.equal(weatherFor(null, `${day}T09`, 3, 20, zone).state, 'unknown')
  assert.equal(weatherFor([hour('09')], `${addDays(day, 9)}T09`, 3, 20, zone).state, 'later')
})

test('the forecast is asked for once an hour, without saying who the client is', async () => {
  const asked: string[] = []
  const get = (async (url: string) => { asked.push(url); return new Response(JSON.stringify(url.includes('/points/') ? { properties: { forecastHourly: 'https://api.weather.gov/gridpoints/DTX/1,2/forecast/hourly' } }
    : { properties: { periods: [{ startTime: '2027-01-02T09:00:00-05:00', temperature: 30, shortForecast: 'Light Snow', windSpeed: '10 to 15 mph', probabilityOfPrecipitation: { value: null } }] } })) }) as unknown as typeof fetch
  const look = weatherService('test', get)
  assert.deepEqual(await look(42.5623, -83.1781), [{ at: '2027-01-02T09', temp: 30, text: 'Light Snow', wind: 15, chance: 0 }])
  await look(42.5623, -83.1781)
  assert.deepEqual(asked, ['https://api.weather.gov/points/42.56,-83.18', 'https://api.weather.gov/gridpoints/DTX/1,2/forecast/hourly'])
  await assert.rejects(weatherService('test', (async () => new Response('', { status: 503 })) as unknown as typeof fetch)(42, -83))
})

test('a visit can be 2, 3 or 4 hours, and a long one leaves time to reach the next', async () => {
  let b = await start({ hours: 2 })
  assert.equal(b.totalCents, b.rateCents * 2)
  await act('sam', b, 'cancel')
  await fails(400, 'sam', 'POST', '/bookings', { ...ask, cookId: b.cookId, slots: b.offered, hours: 5 })
  const id = b.cookId, day = addDays(slotDate(localNow('America/New_York')), 3)
  for (const h of ['09', '13', '17']) db.run('INSERT OR REPLACE INTO date_hours(cook_id,slot,open) VALUES(?,?,1)', id, `${day}T${h}`)
  b = await start({ slots: [`${day}T09`], hours: 4 })
  b = await act('rosa', b, 'accept', { slot: `${day}T09` })
  const page = await ok(null, 'GET', `/cooks/${id}`)
  assert.ok(!page.open.includes(`${day}T13`) && page.open.includes(`${day}T17`), 'a 4-hour visit at 9 rules out 1 pm')
  b = await act('rosa', b, 'setHours', { hours: 3 })
  const after = await ok(null, 'GET', `/cooks/${id}`)
  assert.ok(after.fits[3].includes(`${day}T13`))
  await ok('mei', 'POST', '/bookings', { ...ask, cookId: id, slots: [`${day}T13`] }).then(x => act('rosa', x, 'accept', { slot: `${day}T13` }))
  assert.match(await fails(409, 'sam', 'POST', `/bookings/${b.id}/setHours`, { hours: 4 }), /too soon/)
  b = await act('sam', b, 'setHours', { hours: 2 })
  assert.equal(b.agreed.cook, false)
  assert.match(b.messages.at(-1)!.body, /2 hours, which is \$76/)
})

test('every meal idea uses one cuisine and fits its visit', () => {
  for (const x of IDEAS) {
    const most = LENGTHS.find(l => l.hours === x.hours)!.dishes[1]
    assert.ok(x.dishes.every(d => d && d.cuisine === x.cuisine), x.key)
    assert.ok(x.dishes.length <= most && x.dishes.length <= MAX_PICKS, x.key)
  }
  assert.equal(new Set(IDEAS.map(x => x.key)).size, IDEAS.length)
  assert.equal(mealCents(11400, 4, 3), 710)
})

test('a cook sees what they earned, and the team sees only numbers', async () => {
  const b = await booked(), before = await ok('rosa', 'GET', '/me/earnings')
  assert.equal(before.ahead.cents, b.rateCents * b.hours)
  assert.equal(before.next.id, b.id)
  db.run(`UPDATE bookings SET status='completed', slot=? WHERE id=?`, `${addDays(slotDate(localNow('America/New_York')), -1)}T09`, b.id)
  const e = await ok('rosa', 'GET', '/me/earnings')
  assert.equal(e.all.visits, before.all.visits + 1)
  assert.equal(e.ahead.visits, 0)
  assert.equal(e.waiting, b.rateCents * b.hours, 'the payment is not through yet')
  const m = e.months[0]
  assert.ok(m.miles > 0 && m.keepCents < m.cents - m.carCents)
  await fails(403, 'sam', 'GET', '/me/earnings')
  await fails(403, 'rosa', 'GET', '/admin/numbers')
  const n = await ok('team', 'GET', '/admin/numbers')
  assert.ok(n.finished >= 1 && n.cooksListed >= 5 && n.cooksWaiting >= 1 && n.weeks.length === 8)
  assert.ok(n.repeat <= n.customers)
  assert.ok(!/@|Rosa|Sam/.test(JSON.stringify(n)))
})

test('every dish says how to warm it up', () => {
  assert.match(reheating('pho', 'Pho'), /boils/)
  assert.match(reheating('guacamole', 'Guacamole'), /cold/)
  assert.match(reheating('own-3', 'Lasagna'), /Oven/)
  for (const d of MENU) assert.ok(/cold|boils|165°F/.test(reheating(d.key, d.name)), d.key)
})

test('one request goes to several cooks, and the first to accept gets it', async () => {
  const imani = (await ok(null, 'GET', '/cooks')).find((c: any) => c.name === 'Imani K.').id, r = await rosa(), day = addDays(slotDate(localNow('America/New_York')), 4), slots = [`${day}T09`, `${day}T17`]
  for (const id of [r.id, imani]) for (const s of slots) db.run('INSERT OR REPLACE INTO date_hours(cook_id,slot,open) VALUES(?,?,?)', id, s, id === imani && s === slots[1] ? 0 : 1)
  const shared = r.menu.find((d: any) => d.key === 'jerk-chicken'), wish = { cookId: r.id, slots, hours: 3, dishes: [shared.key] }
  const also = await ok('sam', 'POST', '/cooks/also', wish), k = also.find((x: any) => x.id === imani)
  assert.deepEqual(k.slots, [slots[0]], 'only the times that suit her')
  assert.equal((await ok('sam', 'POST', '/cooks/also', { ...wish, dishes: ['pozole'] })).some((x: any) => x.id === imani), false, 'she doesn’t cook that')
  const b = await ok('sam', 'POST', '/bookings', { ...ask, ...wish, also: [imani] })
  assert.deepEqual(b.group, { cooks: 2, taken: false })
  const hers = (await ok('imani', 'GET', '/bookings')).find((x: any) => x.status === 'requested')
  assert.deepEqual([hers.offered, hers.group.cooks], [[slots[0]], 2])
  await act('rosa', b, 'accept', { slot: slots[0] })
  const lost = await ok('imani', 'GET', `/bookings/${hers.id}`)
  assert.deepEqual([lost.status, lost.group.taken, lost.messages.at(-1).body], ['cancelled', true, 'Another cook accepted this visit first.'])
  await fails(409, 'imani', 'POST', `/bookings/${hers.id}/accept`, { slot: slots[0] })
  assert.equal((await ok('imani', 'GET', '/me/emails')).emails[0].subject, 'Another cook took a visit you were asked for')
  assert.equal((await ok('sam', 'GET', '/bookings')).filter((x: any) => x.group).length, 1, 'the client sees one visit')
  await fails(400, 'mei', 'POST', '/bookings', { ...ask, ...wish, also: [1, 2, 3] })
})

test('a friend joins with a personal link', async () => {
  const { code } = await ok('sam', 'GET', '/me/invite')
  assert.deepEqual(await ok(null, 'GET', `/invites/${code}`), { name: 'Sam T.' })
  assert.deepEqual(await ok(null, 'GET', '/invites/nothing'), { name: null })
  const join = (email: string, invite: string) => ok(null, 'POST', '/signup', { role: 'client', name: 'Ana Bell', email, password: 'long enough pw', city: 'Troy', state: 'MI', invite })
  await join('ana@example.com', code)
  await join('bo@example.com', 'wrong')
  assert.deepEqual(await ok('sam', 'GET', '/me/invite'), { code, joined: 1, visited: 0 })
  assert.equal((await ok('team', 'GET', '/admin/numbers')).invited, 1)
})

test('the team can hide a review for a listed reason, and its stars stop counting', async () => {
  let b = await booked()
  db.run("UPDATE bookings SET status='completed' WHERE id=?", b.id)
  b = await act('sam', b, 'review', { stars: 1, body: 'My neighbor Bob at number 12 hated it.' })
  await fails(403, 'sam', 'POST', `/bookings/${b.id}/askReview`, { body: 'x' })
  await act('rosa', b, 'replyReview', { body: 'Sorry to hear that.' })
  b = await act('rosa', b, 'askReview', { body: 'It names a neighbor.' })
  await fails(409, 'rosa', 'POST', `/bookings/${b.id}/askReview`, { body: 'Again' })
  assert.deepEqual([(await rosa()).rating.count, (await rosa()).reviews[0].reply], [4, 'Sorry to hear that.'], 'it stays public until the team decides')
  await fails(403, 'rosa', 'GET', '/admin/reviews')
  assert.equal((await ok('team', 'GET', '/admin/reviews'))[0].ask, 'It names a neighbor.')
  await fails(400, 'team', 'POST', `/admin/reviews/${b.id}`, { hidden: 'negative' })
  await ok('team', 'POST', `/admin/reviews/${b.id}`, { hidden: 'private' })
  const page = await rosa()
  assert.deepEqual([page.rating, page.reviews.some((r: any) => r.stars === 1)], [{ stars: 4.7, count: 3 }, false])
  assert.ok((await ok('sam', 'GET', '/me/emails')).emails.some((m: any) => /hid your review/.test(m.subject)))
  b = await act('sam', b, 'review', { stars: 2, body: 'Too salty.' })
  assert.deepEqual([b.review!.hidden, b.review!.looked, b.review!.reply], ['private', 'open', ''], 'a changed review waits for the team')
  await ok('team', 'POST', `/admin/reviews/${b.id}`, { hidden: '' })
  assert.equal((await rosa()).rating.count, 4)
})

test('the cook checks in and out on the day, and the team sees who is late', async () => {
  assert.equal(hoursUntil('2027-01-05T09', 'America/New_York', new Date('2027-01-05T12:30:00Z')), 1.5)
  let b = await booked()
  assert.match(b.arrival!.code, /^\d{4}$/)
  const mine = await ok('rosa', 'GET', `/bookings/${b.id}`)
  assert.equal(mine.arrival.code, b.arrival!.code, 'both have the same number')
  await fails(409, 'rosa', 'POST', `/bookings/${b.id}/onWay`)
  await fails(409, 'rosa', 'POST', `/bookings/${b.id}/arrive`)
  db.run('UPDATE bookings SET slot=? WHERE id=?', localNow(b.zone, new Date(Date.now() - 3_600_000)), b.id)
  await fails(403, 'sam', 'POST', `/bookings/${b.id}/arrive`)
  await fails(403, 'rosa', 'GET', '/admin/today')
  const look = async () => (await ok('team', 'GET', '/admin/today')).find((v: any) => v.id === b.id)
  assert.equal((await look()).worry, 'late')
  assert.equal((await look()).arrival.code, '', 'the team doesn’t see the number')
  await act('rosa', b, 'onWay')
  b = await act('rosa', b, 'arrive')
  assert.ok(b.arrival!.wayAt && b.arrival!.inAt && !b.arrival!.outAt)
  assert.equal((await look()).worry, '')
  b = await act('rosa', b, 'undoArrival')
  assert.equal(b.arrival!.inAt, null)
  await act('rosa', b, 'arrive')
  db.run('UPDATE bookings SET slot=? WHERE id=?', localNow(b.zone, new Date(Date.now() - 6 * 3_600_000)), b.id)
  assert.equal((await look()).worry, 'overdue')
  for (const c of CHECKLIST.filter(c => c.stage === 'finish')) await act('rosa', b, 'check', { key: c.key, on: true })
  b = await act('rosa', b, 'complete')
  assert.ok(b.arrival!.outAt, 'finishing checks out too')
})

test('alerts have a page of their own, follow each person’s choice, and remind once', async () => {
  const mine = async (who: string) => await ok(who, 'GET', '/me/notices'), texts = async (who: string) => (await mine(who)).list.map((n: any) => n.text)
  await ok('sam', 'PUT', '/me/phone', { kinds: ['reminders'] })
  await ok('sam', 'PUT', '/me/alerts', { on: false })
  const b = await booked()
  assert.ok((await mine('rosa')).unread > 0)
  await ok('rosa', 'GET', `/bookings/${b.id}`)
  assert.equal((await mine('rosa')).unread, 0, 'opening the visit is enough')
  assert.ok((await mine('sam')).list.every((n: any) => !n.phone), 'only reminders go to the phone')
  assert.equal((await ok('sam', 'GET', '/me/emails')).emails.length, 0)
  const before = (await texts('sam')).length, at = (hours: number) => new Date(Date.now() + hours * 3_600_000)
  db.run('UPDATE bookings SET slot=?, reminded=0 WHERE id=?', localNow(b.zone, at(30)), b.id)
  remind(db); assert.equal((await texts('sam')).length, before)
  remind(db, at(7)); remind(db, at(8))
  assert.match((await texts('sam'))[0], /^Rosa M\. comes (today|tomorrow) at .*Is everything on the list ready\?$/)
  assert.equal((await texts('sam')).length, before + 1)
  assert.equal((await mine('sam')).list[0].phone, true)
  remind(db, at(28.5)); remind(db, at(28.6))
  assert.equal((await texts('sam')).length, before + 2)
  assert.match((await texts('rosa'))[0], /^You cook for Sam T\. /)
  remind(db, at(31.5)); remind(db, at(31.6))
  assert.deepEqual(await texts('team'), [`Nobody checked in for visit ${b.id}`])
  const top = (await mine('sam')).list[0].id
  await ok('sam', 'POST', '/me/notices/read', { id: top })
  assert.equal((await mine('sam')).unread, 0)
  db.run("UPDATE bookings SET slot=?, status='completed' WHERE id=?", `${addDays(slotDate(localNow(b.zone)), -2)}T09`, b.id)
  const noon = new Date(`${slotDate(localNow(b.zone))}T17:30:00Z`)
  remind(db, noon); remind(db, noon)
  assert.equal((await texts('sam')).filter((t: string) => t.startsWith('Today is the last day to eat')).length, 1)
})

const soon = (b: Booking, hours: number) => db.run('UPDATE bookings SET slot=? WHERE id=?', localNow(b.zone, new Date(Date.now() + hours * 3_600_000)), b.id)
const see = (who: string, b: Booking) => ok(who, 'GET', `/bookings/${b.id}`) as Promise<Booking>

test('a client who cancels late pays the cook, and nobody else does', async () => {
  let b = await booked()
  const earned = (await ok('rosa', 'GET', '/me/earnings')).all.cents, half = lateCents(b.rateCents * b.hours)
  assert.deepEqual(b.late, { hours: LATE_CANCEL_HOURS, cents: half, now: false })
  soon(b, 5)
  // A small change first doesn't help.
  b = await act('sam', b, 'servings', { id: b.dishes[0]!.id, servings: 6 })
  assert.equal(b.late!.now, true)
  assert.match(await fails(409, 'sam', 'POST', `/bookings/${b.id}/cancel`), /Confirm/)
  assert.match(await fails(409, 'sam', 'POST', `/me/payments/methods/${await wallet()}/remove`), /./)
  b = await act('sam', b, 'cancel', { sure: true })
  assert.equal(b.payment!.for, 'late')
  await chargeDue(db, practice)
  assert.deepEqual([(await see('rosa', b)).payment!.status, (await see('rosa', b)).payment!.cents], ['paid', half])
  assert.equal((await ok('rosa', 'GET', '/me/earnings')).lateCents, half)
  assert.equal((await ok('rosa', 'GET', '/me/earnings')).all.cents, earned, 'it is not a finished visit')
  assert.equal((await ok('sam', 'GET', '/me/payments')).payments[0].for, 'late')
  const line = (await ok('rosa', 'GET', '/me/earnings/lines')).at(-1)
  assert.deepEqual([line.visitCents, line.lateCents, line.miles, line.paid], [0, half, null, true])
  await fails(403, 'sam', 'GET', '/me/earnings/lines')
})

test('cancelling is free in time, for a cook, after the cook changed the plan, and when the cook didn’t come', async () => {
  const free = async (b: Booking, who = 'sam') => { await act(who, b, 'cancel'); assert.equal((await see('sam', b)).payment, null) }
  let b = await booked(); await free(b)
  b = await booked(); soon(b, 5); await free(b, 'rosa')
  b = await booked(); soon(b, 5); b = await act('rosa', b, 'servings', { id: b.dishes[0]!.id, servings: 6 }); await free(b)
  b = await booked(); soon(b, -1); assert.equal((await see('sam', b)).late!.now, false); await free(b)
  b = await booked(); soon(b, 1); await act('sam', b, 'report', { body: 'This is somebody else.' }); await free(b)
})

test('a late payment that fails can be paid another way, and an account can’t be deleted to avoid it', async () => {
  let b = await booked()
  db.run(`UPDATE bookings SET late_method=(SELECT id FROM pay_methods WHERE id=?) WHERE id=?`, await wallet('declined'), b.id)
  soon(b, 5)
  assert.match(await fails(409, 'sam', 'POST', '/me/delete', { password: DEMO_PASSWORD }), /very soon/)
  b = await act('sam', b, 'cancel', { sure: true })
  await chargeDue(db, practice)
  assert.equal((await see('sam', b)).payment!.status, 'failed')
  const cents = (await see('sam', b)).payment!.cents
  await act('sam', b, 'pay', { method: await wallet() })
  await chargeDue(db, practice)
  const p = (await see('sam', b)).payment!
  assert.deepEqual([p.for, p.status, p.cents], ['late', 'paid', cents])
})

test('a tip is up to the client, goes to the cook once, and can be tried again', async () => {
  let b = await booked()
  await fails(409, 'sam', 'POST', `/bookings/${b.id}/tip`, { cents: 1000, method: await wallet() })
  b = await finish(b)
  await fails(403, 'rosa', 'POST', `/bookings/${b.id}/tip`, { cents: 1000, method: await wallet() })
  await fails(400, 'sam', 'POST', `/bookings/${b.id}/tip`, { cents: 50, method: await wallet() })
  b = await act('sam', b, 'tip', { cents: 1500, method: await wallet('declined') })
  await chargeDue(db, practice)
  assert.deepEqual((await see('sam', b)).tip, { cents: 1500, status: 'failed', back: 0 })
  await act('sam', b, 'tip', { cents: 2000, method: await wallet() })
  await chargeDue(db, practice)
  assert.deepEqual((await see('rosa', b)).tip, { cents: 2000, status: 'paid', back: 0 })
  await fails(409, 'sam', 'POST', `/bookings/${b.id}/tip`, { cents: 1000, method: await wallet() })
  assert.equal((await ok('rosa', 'GET', '/me/earnings')).tipCents, 2000)
  assert.deepEqual((await ok('rosa', 'GET', '/me/payments')).payments.map((p: any) => p.for).sort(), ['tip', 'visit'])
  assert.equal((await ok('rosa', 'GET', '/me/earnings/lines')).at(-1).tipCents, 2000)
  assert.ok((await ok('rosa', 'GET', '/me/notices')).list.some((n: any) => /left you a tip/.test(n.text)))
})

test('the shopping list follows the aisles of a store', () => {
  const other = [...new Set(MENU.flatMap(d => d.ingredients))].filter(i => aisleOf(i) === 'Other')
  assert.deepEqual(other, [], 'every ingredient on the menu has an aisle')
  const want = { Eggplants: 'Fruit and vegetables', Eggs: 'Milk, cheese and eggs', 'Coconut milk': 'Cans, jars and sauces', 'Fish sauce': 'International foods', 'Peanut butter': 'Cans, jars and sauces', 'Green beans': 'Fruit and vegetables', 'Something new': 'Other' }
  for (const [name, aisle] of Object.entries(want)) assert.equal(aisleOf(name), aisle, name)
  assert.deepEqual(byAisle([{ name: 'Milk' }, { name: 'Lemons' }, { name: 'Feta' }]), [['Fruit and vegetables', [{ name: 'Lemons' }]], ['Milk, cheese and eggs', [{ name: 'Milk' }, { name: 'Feta' }]]])
})

test('one tap marks everything as ready, and keeps the swaps', async () => {
  let b = await booked()
  const mine = b.items.filter(i => i.owner === 'client')
  b = await act('sam', b, 'itemState', { id: mine[0]!.id, state: 'swapped' })
  b = await act('sam', b, 'allReady')
  assert.deepEqual(b.items.filter(i => i.owner === 'client').map(i => i.state), ['swapped', ...mine.slice(1).map(() => 'have')])
  assert.ok(b.items.filter(i => i.owner === 'cook').every(i => i.state === ''))
})

test('old requests and forgotten visits close by themselves, and people hear about it', async () => {
  const last = async (who: string) => (await ok(who, 'GET', '/me/notices')).list[0].text
  let b = await start()
  db.run("UPDATE bookings SET created_at=datetime('now','-13 hours') WHERE id=?", b.id)
  remind(db); remind(db)
  const waits = (await ok('rosa', 'GET', '/me/notices')).list.filter((n: any) => n.text === 'Sam T. is still waiting for your answer')
  assert.equal(waits.length, 1)
  db.run('UPDATE bookings SET offered=? WHERE id=?', JSON.stringify(['2026-01-05T09']), b.id)
  closeOld(db); closeOld(db)
  assert.equal(db.get('SELECT status FROM bookings WHERE id=?', b.id)!.status, 'expired')
  assert.match(await last('sam'), /^Rosa M\. didn’t answer your request in time/)
  assert.match(await last('rosa'), /^The times Sam T\. offered you have passed/)
  // A booked visit that the cook never finished is closed and charged, even if nobody opens it. The card fails, and the client hears that.
  b = await booked()
  db.run('UPDATE payments SET method_id=? WHERE booking_id=?', await wallet('declined'), b.id)
  db.run('UPDATE bookings SET slot=? WHERE id=?', `${addDays(slotDate(localNow(b.zone)), -3)}T09`, b.id)
  closeOld(db); await chargeDue(db, practice)
  assert.equal(db.get('SELECT status FROM payments WHERE booking_id=?', b.id)!.status, 'failed')
  assert.match(await last('sam'), /^Your payment for the visit with Rosa M\. didn’t go through/)
})

test('the client is asked for a review once, the evening after', async () => {
  const b = await booked(), asks = async () => (await ok('sam', 'GET', '/me/notices')).list.filter((n: any) => n.text.startsWith('How was the food')).length, today = slotDate(localNow(b.zone))
  db.run("UPDATE bookings SET slot=?, status='completed' WHERE id=?", `${addDays(today, -1)}T09`, b.id)
  remind(db, new Date(`${today}T17:30:00Z`)); assert.equal(await asks(), 0)
  const evening = new Date(`${today}T23:30:00Z`)
  remind(db, evening); remind(db, evening); assert.equal(await asks(), 1)
})

test('a missing amount can be filled in without booking again, and swaps leave out what someone avoids', async () => {
  let b = await booked()
  const i = b.items.find(x => x.kind === 'ingredient' && !x.qty)!
  b = await act('rosa', b, 'setQty', { id: i.id, qty: '2 lb' })
  assert.equal(b.status, 'booked')
  assert.match(b.messages.at(-1)!.body, /added an amount/)
  b = await act('rosa', b, 'setQty', { id: i.id, qty: '3 lb' })
  assert.equal(b.status, 'planning')
  const risky = swapsFor('Tahini', { allergens: ['Peanuts'], avoid: '' }).filter(s => s.risk).map(s => s.name)
  assert.deepEqual(risky, ['Smooth peanut butter'])
  assert.deepEqual(swapsFor('Something new', { allergens: [], avoid: '' }), [])
})

/* ---------- who can see what ---------- */
test('nobody else can open a visit or a question, or do anything with them', async () => {
  const b = await booked(), cook = await rosa(), t = await ok('sam', 'POST', '/talks', { cookId: cook.id, body: 'Do you cook with nuts?' })
  for (const who of ['mei', 'imani']) {
    for (const path of [`/bookings/${b.id}`, `/talks/${t.id}`]) await fails(404, who, 'GET', path)
    for (const action of Object.keys(ACTIONS)) await fails(404, who, 'POST', `/bookings/${b.id}/${action}`)
    for (const action of ['message', 'report']) await fails(404, who, 'POST', `/talks/${t.id}/${action}`, { body: 'x' })
  }
  await fails(404, 'imani', 'GET', `/bookings/${b.id}/costs`)
  for (const path of ['cooks', 'today', 'reviews', 'numbers', 'reports', 'waitlist', 'payments', 'history']) { await fails(401, null, 'GET', `/admin/${path}`); for (const who of ['sam', 'rosa']) await fails(403, who, 'GET', `/admin/${path}`) }
  await fails(403, 'sam', 'POST', '/admin/payments/1/waive', { reason: 'goodwill' })
  await fails(403, 'rosa', 'POST', '/admin/payments/1/refund', { what: 'visit', cents: 1, left: 1, reason: 'goodwill' })
})

test('a cook sees allergies only while they matter', async () => {
  const needs = { noAllergies: false, allergens: ['Peanuts'], avoid: 'kiwi' }, seen = async (b: Booking, who = 'rosa') => { const v = await see(who, b); return [v.allergens, v.avoid, v.hasAllergy, v.needsHidden] }
  const open = [['Peanuts'], 'kiwi', true, false], shut = [[], '', false, true]
  let b = await start(needs)
  assert.deepEqual(await seen(b), open)
  await act('rosa', b, 'decline')
  assert.deepEqual([await seen(b), await seen(b, 'sam')], [shut, open])
  b = await start(needs); await act('sam', b, 'cancel')
  assert.deepEqual(await seen(b), shut)
  b = await start(needs)
  const day = (n: number) => `${addDays(new Date().toISOString().slice(0, 10), n)}T09`
  db.run("UPDATE bookings SET status='completed', slot=? WHERE id=?", day(-10), b.id)
  assert.deepEqual(await seen(b), open)
  db.run('UPDATE bookings SET slot=? WHERE id=?', day(-40), b.id)
  assert.deepEqual(await seen(b), shut)
})

test('a cook the team has paused sees no address, writes to no client and takes no visit', async () => {
  const b = await booked(), waiting = await start(), id = b.cookId
  const mine = await see('rosa', b)
  assert.ok(mine.street && mine.arrival)
  await ok('team', 'PATCH', `/admin/cooks/${id}`, { suspended: true })
  const now = await see('rosa', b)
  assert.deepEqual([now.street, now.entryNotes, now.arrival, now.stopped], [null, null, null, true])
  assert.ok((await see('sam', b)).street)
  await fails(403, 'rosa', 'POST', `/bookings/${b.id}/message`, { body: 'Where do you live?' })
  await fails(403, 'rosa', 'POST', `/bookings/${waiting.id}/accept`, { slot: waiting.offered[0] })
  const row = (await ok('team', 'GET', '/admin/cooks')).find((c: any) => c.id === id)
  assert.deepEqual(row.waiting.map((w: any) => [w.id, w.email]), [[b.id, 'sam@example.com']])
  await ok('team', 'PATCH', `/admin/cooks/${id}`, { suspended: false })
  assert.ok((await see('rosa', b)).street)
  db.run("UPDATE cooks SET cert_expires='2020-01-01' WHERE user_id=?", id)
  assert.match(await fails(403, 'rosa', 'POST', `/bookings/${waiting.id}/accept`, { slot: waiting.offered[0] }), /approval/)
  assert.ok((await see('rosa', b)).street, 'a visit that was booked before goes ahead')
})

test('a closed account leaves no name, door number or reset link behind', async () => {
  const b = await booked({ noAllergies: false, avoid: 'kiwi' })
  await act('sam', b, 'message', { body: 'Sam T. wrote this himself. Also hello.' })
  await ok(null, 'POST', '/forgot', { email: 'sam@example.com' })
  await ok('sam', 'POST', '/me/delete', { password: DEMO_PASSWORD })
  const left = await see('rosa', b), auto = left.messages.filter(m => m.by === null).map(m => m.body).join('\n')
  assert.ok(!/Sam/.test(auto) && /Former member/.test(auto), auto)
  assert.ok(left.messages.some(m => m.body.startsWith('Sam T. wrote this')), 'typed messages stay')
  const rest = JSON.stringify([await ok('rosa', 'GET', '/me/notices'), db.all('SELECT subject, body FROM emails'), db.get('SELECT street, door, has_allergy, avoid, zip FROM bookings WHERE id=?', b.id), db.all('SELECT * FROM resets')])
  assert.ok(!/Sam T|kiwi|Sample Street/.test(rest), rest)
  assert.deepEqual({ ...db.get('SELECT door, has_allergy FROM bookings WHERE id=?', b.id) }, { door: '', has_allergy: 0 })
  assert.equal(db.all('SELECT * FROM resets').length, 0)
})

test('browsers are told to keep nothing private and run nothing foreign', async () => {
  const r = await app.inject({ url: '/api/me', headers: { authorization: `Bearer ${tokens.sam}` } })
  assert.equal(r.headers['cache-control'], 'no-store')
  assert.match(String(r.headers['content-security-policy']), /script-src 'self';.*frame-ancestors 'none'/)
  assert.equal(r.headers['strict-transport-security'], undefined)
  const online = await buildApp(db, { trustProxy: true })
  assert.match(String((await online.inject({ url: '/api/health', headers: { 'x-forwarded-proto': 'https' } })).headers['strict-transport-security']), /max-age/)
})

test('a link for a new password shows only on the computer that runs the server, and not too often', async () => {
  const local = await buildApp(db, { showResetLink: true, limitSignIns: 1000 })
  const forgot = async (remoteAddress: string) => (await local.inject({ method: 'POST', url: '/api/forgot', remoteAddress, payload: { email: 'sam@example.com' } })).json()
  assert.ok((await forgot('127.0.0.1')).link)
  assert.equal((await forgot('192.168.1.20')).link, undefined)
  for (let i = 0; i < 6; i++) await forgot('127.0.0.1')
  assert.equal(db.get("SELECT count(*) n FROM emails WHERE subject LIKE 'Choose a new %'")!.n, 5)
})

/* ---------- the second sign-in code ---------- */
test('the digits are the ones phone apps show', () => {
  const key = base32(Buffer.from('12345678901234567890'))
  assert.equal(key, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ')
  // The examples in RFC 6238, without their first two digits.
  for (const [at, want] of [[59, '287082'], [1111111109, '081804'], [1234567890, '005924'], [20000000000, '353130']] as const) assert.equal(digits(key, stepAt(at * 1000)), want)
})

const signIn = (payload: object = { email: 'team@example.com', password: DEMO_PASSWORD }) => ok(null, 'POST', '/login', payload)
/** The phone: every call gives the code of the next 30 seconds, because each works once. */
const phone = (key: string) => { let step = stepAt() - 1; return () => { step++; return digits(key.replace(/ /g, ''), step) } }
async function codeOn() {
  const s = await ok('team', 'POST', '/me/code/start', { password: DEMO_PASSWORD }), next = phone(s.key), r = await ok('team', 'POST', '/me/code/confirm', { code: next() })
  tokens.team = r.token
  return { ...s, next, backups: r.codes as string[], me: r.me }
}

test('a team member signs in with a second code, and each code works once', async () => {
  await fails(403, 'sam', 'POST', '/me/code/start', { password: DEMO_PASSWORD })
  await fails(403, 'team', 'POST', '/me/code/start', { password: 'not the password' })
  const other = (await signIn()).token
  const { next, backups, me, link, qr } = await codeOn()
  assert.match(link, /^otpauth:\/\/totp\/ApronKnock%3Ateam%40example\.com\?secret=[A-Z2-7]{32}&issuer=ApronKnock$/)
  assert.ok(qr.length > 20 && qr.every((l: string) => l.length === qr.length))
  assert.deepEqual([me.code, backups.length], [{ on: true, needed: false, backups: 10 }, 10])
  tokens.other = other
  await fails(401, 'other', 'GET', '/me')
  const half = await signIn()
  assert.deepEqual(Object.keys(half), ['ticket'], 'the password alone gives nothing away')
  await fails(403, null, 'POST', '/login/code', { ticket: half.ticket, code: '000000' })
  const code = next(), inside = await ok(null, 'POST', '/login/code', { ticket: half.ticket, code })
  assert.equal(inside.me.email, 'team@example.com')
  await fails(410, null, 'POST', '/login/code', { ticket: half.ticket, code: next() })
  await fails(403, null, 'POST', '/login/code', { ticket: (await signIn()).ticket, code })
  const spare = backups[0]!.toLowerCase().replace('-', ' ')
  assert.equal((await ok(null, 'POST', '/login/code', { ticket: (await signIn()).ticket, code: spare })).me.code.backups, 9)
  await fails(403, null, 'POST', '/login/code', { ticket: (await signIn()).ticket, code: spare })
})

test('an email link for a new password still asks for the second code', async () => {
  const { backups } = await codeOn(), local = await buildApp(db, { showResetLink: true })
  const { link } = (await local.inject({ method: 'POST', url: '/api/forgot', payload: { email: 'team@example.com' } })).json()
  const r = await ok(null, 'POST', '/reset', { token: link.split('token=')[1], password: 'a brand new password' })
  assert.deepEqual(Object.keys(r), ['ticket'])
  await fails(401, 'team', 'GET', '/me')
  assert.ok((await ok(null, 'POST', '/login/code', { ticket: r.ticket, code: backups[1] })).token)
})

test('guessing the second code stops after a few tries, and changing it needs the old one', async () => {
  const { next, backups } = await codeOn()
  await fails(403, 'team', 'POST', '/me/code/start', { password: DEMO_PASSWORD })
  await fails(403, 'team', 'POST', '/me/code/off', { code: '123' })
  const more = await ok('team', 'POST', '/me/code/backups', { code: next() })
  assert.equal(more.codes.length, 10)
  const { ticket } = await signIn()
  await fails(403, null, 'POST', '/login/code', { ticket, code: backups[0] })
  for (let i = 0; i < 14; i++) await fails(403, null, 'POST', '/login/code', { ticket, code: 'WRONG' })
  await fails(429, null, 'POST', '/login/code', { ticket, code: more.codes[0] })
  db.run('UPDATE users SET code_hour=0')
  assert.ok((await ok(null, 'POST', '/login/code', { ticket, code: more.codes[0] })).token)
  const off = await ok('team', 'POST', '/me/code/off', { code: more.codes[1] })
  assert.equal(off.code.on, false)
  assert.ok((await signIn()).token)
  assert.deepEqual((await ok('team', 'GET', '/admin/history')).map((l: any) => l.text), ['Turned off the second sign-in code', 'Signed in with a backup code', 'Made new backup codes', 'Turned on the second sign-in code'])
})

test('a live server keeps the team page closed until the second code is on', async () => {
  app = await buildApp(db, { limitSignIns: 1000, requireTeamCode: true })
  assert.deepEqual((await ok('team', 'GET', '/me')).code, { on: false, needed: true, backups: 0 })
  for (const path of ['cooks', 'today', 'reviews', 'numbers', 'reports', 'waitlist', 'payments', 'history']) assert.match(await fails(403, 'team', 'GET', `/admin/${path}`), /second sign-in code/)
  const { next } = await codeOn()
  await ok('team', 'GET', '/admin/cooks')
  await fails(409, 'team', 'POST', '/me/code/off', { code: next() })
})

/* ---------- money back and the history ---------- */
const back = (b: Booking, r: object) => ok('team', 'POST', `/admin/payments/${b.id}/refund`, { what: 'visit', reason: 'food', ...r })
test('the team gives money back, never more than was paid, and it comes off the cook’s pay', async () => {
  const b = await finish(await booked()), url = `/admin/payments/${b.id}/refund`, all = b.totalCents, was = await ok('rosa', 'GET', '/me/earnings')
  await act('sam', b, 'tip', { cents: 1000, method: await wallet() })
  const r = { what: 'visit', reason: 'food' }
  await fails(400, 'team', 'POST', url, { ...r, cents: all + 1, left: all })
  await fails(400, 'team', 'POST', url, { ...r, cents: 0, left: all })
  await fails(400, 'team', 'POST', url, { ...r, cents: 100, left: all, reason: 'because' })
  await fails(404, 'team', 'POST', url, { ...r, what: 'late', cents: 100, left: all })
  let rows = await back(b, { cents: 2500, left: all })
  assert.deepEqual(rows.map((p: any) => [p.what, p.cents, p.back]).sort(), [['tip', 1000, 0], ['visit', all, 2500]])
  await fails(409, 'team', 'POST', url, { ...r, cents: 2500, left: all })
  assert.equal((await see('sam', b)).payment!.back, 2500)
  assert.equal((await see('rosa', b)).payment!.back, 2500)
  await fails(400, 'team', 'POST', url, { ...r, cents: 1, left: all - 2500, payer: 'us' })
  await back(b, { cents: all - 2500, left: all - 2500 })
  await back(b, { what: 'tip', cents: 1000, left: 1000 })
  await fails(400, 'team', 'POST', url, { ...r, cents: 1, left: 0 })
  const now = await ok('rosa', 'GET', '/me/earnings'), line = (await ok('rosa', 'GET', '/me/earnings/lines')).at(-1)
  assert.deepEqual([now.backCents, now.all.cents, now.tipCents, line.backCents], [all + 1000, was.all.cents - all, 0, all + 1000])
  assert.deepEqual([(await see('rosa', b)).payment!.back, (await see('sam', b)).tip!.back], [all, 1000])
  const told = async (who: string) => (await ok(who, 'GET', '/me/notices')).list.map((n: any) => n.text)
  assert.ok((await told('sam')).includes('You get $25 back from a visit'))
  assert.equal((await told('rosa')).filter((t: string) => /comes off your pay/.test(t)).length, 3)
  assert.equal((await ok('team', 'GET', '/admin/numbers')).backCents, all + 1000)
  assert.deepEqual((await ok('team', 'GET', '/admin/payments?find=sam%20t')).length, 2)
  assert.deepEqual(await ok('team', 'GET', '/admin/payments?find=nobody'), [])
})

test('a late fee can be cancelled before it is paid, and given back after', async () => {
  let b = await booked()
  db.run(`UPDATE bookings SET late_method=(SELECT id FROM pay_methods WHERE id=?) WHERE id=?`, await wallet('declined'), b.id)
  soon(b, 5); b = await act('sam', b, 'cancel', { sure: true })
  await fails(409, 'team', 'POST', `/admin/payments/${b.id}/refund`, { what: 'late', cents: 100, left: b.payment!.cents, reason: 'emergency' })
  await ok('team', 'POST', `/admin/payments/${b.id}/waive`, { reason: 'emergency' })
  assert.equal((await see('sam', b)).payment!.status, 'waived')
  await fails(409, 'team', 'POST', `/admin/payments/${b.id}/waive`, { reason: 'emergency' })
  await fails(409, 'sam', 'POST', `/bookings/${b.id}/pay`, { method: await wallet() })
  assert.deepEqual([(await ok('rosa', 'GET', '/me/earnings')).lateCents, (await ok('rosa', 'GET', '/me/earnings/lines')).filter((l: any) => l.lateCents).length], [0, 0])
  await ok('sam', 'POST', '/me/delete', { password: DEMO_PASSWORD })
  const lines = await ok('team', 'GET', '/admin/history')
  assert.match(lines[0].text, /^Cancelled the late fee of \$\d+ for Former member: illness or an emergency$/, 'a closed account isn’t named')
  assert.equal(lines[0].bookingId, b.id)
})

test('the history says who did what, and nobody can change it', async () => {
  const id = (await ok('team', 'GET', '/admin/cooks')).find((c: any) => c.name === 'Noor Haddad').id
  await ok('noor', 'PUT', '/me/cook/certificate', { issuer: 'ServSafe', number: 'A1', expires: '2030-01-01' })
  await ok('team', 'PATCH', `/admin/cooks/${id}`, { certVerified: true })
  await ok('team', 'PATCH', `/admin/cooks/${id}`, { certVerified: true })
  await fails(409, 'team', 'PATCH', `/admin/cooks/${id}`, { interviewPassed: true, check: 'ordered' })
  assert.equal((await ok('team', 'GET', '/admin/cooks')).find((c: any) => c.id === id).cook.screening.interviewPassed, false, 'all or nothing')
  const review = (await ok('team', 'GET', '/admin/reviews')).find((r: any) => r.cook === 'Wei Lin' && !r.hidden)
  await ok('team', 'POST', `/admin/reviews/${review.id}`, { hidden: 'fake' })
  await ok(null, 'POST', '/waitlist', { email: 'new@example.com', city: 'Reno', state: 'NV' })
  await ok('team', 'POST', `/admin/waitlist/${(await ok('team', 'GET', '/admin/waitlist'))[0].id}/remove`)
  const lines = await ok('team', 'GET', '/admin/history')
  assert.deepEqual(lines.map((l: any) => [l.kind, l.by, l.text]), [['other', 'team@example.com', 'Took someone in NV off the waitlist'],
    ['reviews', 'team@example.com', 'Hid a review about Wei Lin: probably not written about a real visit'], ['cooks', 'team@example.com', 'Checked the certificate of Noor Haddad']])
  assert.deepEqual((await ok('team', 'GET', `/admin/history?before=${lines[1].id}`)).length, 1)
  assert.throws(() => db.run('DELETE FROM team_log'), /can not be changed/)
  assert.throws(() => db.run("UPDATE team_log SET detail=''"), /can not be changed/)
})

test('a test site opens only with the access code', async () => {
  const web = mkdtempSync(join(tmpdir(), 'gate-')), code = 'made up code'
  writeFileSync(join(web, 'index.html'), '<title>x</title><div id="root"></div>'); writeFileSync(join(web, 'secret.js'), 'inside')
  const site = await buildApp(db, { web, testCode: code, trustProxy: true })
  const get = (url: string, cookie = '') => site.inject({ method: 'GET', url, headers: cookie ? { cookie } : {} })
  const enter = (typed: string, ip = '192.0.2.1') => site.inject({ method: 'POST', url: '/test-access', headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-forwarded-proto': 'https', 'x-forwarded-for': ip }, payload: new URLSearchParams({ code: typed }).toString() })
  for (const url of ['/', '/cooks', '/signup', '/secret.js', '/nothing.js', '/sitemap.xml', '/api/cooks', '/api/photos/menu-tacos', '/%61pi/cooks', '/test-access']) assert.equal((await get(url)).statusCode, 403, url)
  assert.match((await get('/cooks')).body, /Access code/)
  const signUp = { method: 'POST' as const, url: '/api/signup', payload: { role: 'client', name: 'A Stranger', email: 'stranger@example.com', password: 'long enough 1' } }
  assert.equal((await site.inject(signUp)).statusCode, 403)
  assert.equal(db.get("SELECT 1 FROM users WHERE email='stranger@example.com'"), undefined)
  // Being signed in isn't enough either: everything personal stays shut without the code.
  const signedIn = (method: Method, url: string, who: string, cookie = '', payload?: object) => site.inject({ method, url, headers: { authorization: `Bearer ${tokens[who]}`, cookie }, ...(payload ? { payload } : {}) })
  const personal = [['POST', '/api/me/data', 'sam', { password: DEMO_PASSWORD }], ['GET', '/api/me/cook/asks', 'rosa'], ['GET', '/api/admin/feedback', 'team'], ['GET', '/api/bookings', 'sam'], ['GET', '/api/me', 'sam']] as const
  for (const [method, url, who, payload] of personal) { const r = await signedIn(method, url, who, '', payload); assert.equal(r.statusCode, 403, url); assert.match(r.json().error, /test site/, url) }
  assert.equal((await get('/api/health')).statusCode, 200, 'the hosting company can still see that it runs')
  const no = await enter('wrong code 1')
  assert.equal(no.statusCode, 403); assert.equal(no.headers['set-cookie'], undefined)
  const yes = await enter(` ${code} `), set = String(yes.headers['set-cookie'])
  assert.equal(yes.statusCode, 303); assert.match(set, /HttpOnly; SameSite=Lax; Secure/); assert.ok(!set.includes(code))
  const cookie = set.split(';')[0]!
  for (const url of ['/', '/secret.js', '/api/cooks']) assert.equal((await get(url, cookie)).statusCode, 200, url)
  for (const [method, url, who, payload] of personal) assert.equal((await signedIn(method, url, who, cookie, payload)).statusCode, 200, url)
  assert.equal((await get('/', `${cookie}x`)).statusCode, 403)
  for (let i = 0; i < 100; i++) await enter('wrong code 2', `198.51.100.${i}`)
  assert.match((await enter(code, '203.0.113.9')).body, /Too many wrong codes/)
  await site.close()
  for (const short of ['', 'short']) {
    const shut = await buildApp(db, { web, testCode: short })
    assert.match((await shut.inject({ method: 'GET', url: '/' })).body, /This site is closed/)
    assert.equal((await shut.inject({ method: 'POST', url: '/test-access', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `code=${short}` })).statusCode, 403)
    await shut.close()
  }
})

const cookId = (who: string) => db.get('SELECT id FROM users WHERE email=?', `${who}@example.com`)!.id as number
/** Every sample cook is free all the time, and signed in. */
async function allFree() {
  for (const n of ['wei', 'arjun', 'elena', 'daniel']) tokens[n] = (await app.inject({ method: 'POST', url: '/api/login', payload: { email: `${n}@example.com`, password: DEMO_PASSWORD } })).json().token
  for (const { user_id } of db.all('SELECT user_id FROM cooks')) for (let d = 0; d < 7; d++) for (const h of [9, 13, 17]) db.run('INSERT OR IGNORE INTO weekly_hours VALUES(?,?,?)', user_id, d, h)
}
const asks = (who: string) => ok(who, 'GET', '/me/cook/asks') as Promise<any[]>
const told = async (who: string) => (await ok(who, 'GET', '/me/notices')).list.map((n: any) => n.text) as string[]

test('when a cook cancels a booked visit, others are asked and the client chooses with the new price', async () => {
  await allFree()
  // Imani makes Caribbean food too, so a dish from that part of the shared menu is on both menus.
  const both = (await rosa()).menu.find((d: any) => d.cuisine === 'Caribbean')
  let b = await booked()
  b = await act('sam', b, 'addDish', { dish: both.key })
  b = await act('rosa', b, 'agreeDish', { id: b.dishes[1]!.id, terms: b.terms })
  b = await act('rosa', b, 'agreeList', { terms: b.terms }); b = await act('sam', b, 'agreeList', { terms: b.terms })
  b = await act('sam', b, 'book', { terms: b.terms, method: await wallet() })
  await act('rosa', b, 'cancel')
  const [k] = await asks('imani')
  assert.deepEqual([k.id, k.slot, k.place, k.allergies, k.said, k.earnCents], [b.id, b.slot, 'Royal Oak, MI', false, false, 4200 * 3])
  assert.ok(!JSON.stringify(k).includes('Sam') && !JSON.stringify(k).includes('Sample Street'), 'a cook who is asked doesn’t learn who it is')
  assert.deepEqual(await asks('rosa'), [], 'the cook who cancelled isn’t asked')
  await fails(404, 'imani', 'GET', `/bookings/${b.id}`)
  let mine = await ok('sam', 'GET', `/bookings/${b.id}`)
  assert.deepEqual([mine.replacement.open, mine.replacement.offers.length, mine.turn], [true, 0, null])
  await fails(409, 'sam', 'POST', `/bookings/${b.id}/pickCook`, { id: k.id })
  await fails(403, 'rosa', 'POST', `/bookings/${b.id}/pickCook`, { id: cookId('imani') })
  await ok('imani', 'POST', `/me/cook/asks/${b.id}`, { yes: true })
  assert.ok((await told('sam')).some(t => /^Imani K\. can take/.test(t)))
  // A new price afterwards doesn't change what the client was shown.
  db.run('UPDATE cooks SET rate_cents=9900 WHERE user_id=?', cookId('imani'))
  mine = await ok('sam', 'GET', `/bookings/${b.id}`)
  assert.deepEqual(mine.replacement.offers.map((o: any) => [o.name, o.totalCents]), [['Imani K.', 12600]])
  assert.equal(mine.turn.text, 'Choose another cook')
  assert.equal(db.get("SELECT count(*) n FROM bookings WHERE cook_id=? AND status IN ('planning','booked')", cookId('imani'))!.n, 0, 'nothing is booked before the client says yes')
  mine = await ok('sam', 'POST', `/bookings/${b.id}/pickCook`, { id: cookId('imani') })
  let n: Booking = await ok('imani', 'GET', `/bookings/${mine.replacement.nextId}`)
  assert.deepEqual([n.status, n.slot, n.rateCents, n.street, n.payment, n.dishes.map(d => d.name), n.items.length], ['planning', b.slot, 4200, null, null, b.dishes.map(d => d.name), b.items.length])
  await fails(409, 'sam', 'POST', `/bookings/${b.id}/pickCook`, { id: cookId('imani') })
  assert.deepEqual(await asks('imani'), [])
  n = await act('imani', n, 'agreeList', { terms: n.terms })
  n = await act('sam', n, 'book', { terms: n.terms, method: await wallet() })
  assert.deepEqual([n.status, n.payment!.cents], ['booked', 12600])
})

test('a new cook sees the allergies before agreeing, and a cook who got busy can’t be chosen', async () => {
  await allFree()
  let b = await booked({ noAllergies: false, allergens: ['Peanuts'] })
  db.run("UPDATE booking_dishes SET name='Jollof rice' WHERE booking_id=?", b.id)
  await act('rosa', b, 'cancel')
  assert.equal((await asks('imani'))[0].allergies, true)
  assert.ok(!JSON.stringify(await asks('imani')).includes('Peanut'))
  await ok('imani', 'POST', `/me/cook/asks/${b.id}`, { yes: true })
  db.run('INSERT INTO date_hours VALUES(?,?,0)', cookId('imani'), b.slot!)
  await fails(409, 'sam', 'POST', `/bookings/${b.id}/pickCook`, { id: cookId('imani') })
  db.run('DELETE FROM date_hours')
  const n = await ok('imani', 'GET', `/bookings/${(await ok('sam', 'POST', `/bookings/${b.id}/pickCook`, { id: cookId('imani') })).replacement.nextId}`)
  assert.deepEqual([n.allergens, n.dishes[0].agreed, n.turn.who], [['Peanuts'], false, 'cook'])
})

test('nobody is asked too late or for a visit that wasn’t booked, and the client can say no', async () => {
  await allFree()
  let b = await planned()
  await act('rosa', b, 'cancel')
  assert.equal((await ok('sam', 'GET', `/bookings/${b.id}`)).replacement, null)
  const again = async () => { b = await booked(); db.run("UPDATE booking_dishes SET name='Jollof rice' WHERE booking_id=?", b.id) }
  await again()
  db.run('UPDATE bookings SET slot=? WHERE id=?', localNow('America/New_York', new Date(Date.now() + 2 * 3_600_000)), b.id)
  await act('rosa', b, 'cancel')
  assert.equal(db.get('SELECT count(*) n FROM asks')!.n, 0)
  await again(); await act('rosa', b, 'cancel')
  await ok('imani', 'POST', `/me/cook/asks/${b.id}`, { yes: true })
  await act('sam', b, 'noCook')
  assert.ok((await told('imani')).includes('A visit you offered to take doesn’t need you any more'))
  await fails(409, 'imani', 'POST', `/me/cook/asks/${b.id}`, { yes: false })
  await again(); await act('rosa', b, 'cancel')
  await ok('imani', 'POST', `/me/cook/asks/${b.id}`, { yes: false })
  await fails(409, 'imani', 'POST', `/me/cook/asks/${b.id}`, { yes: true })
  assert.ok((await told('sam')).includes('None of the cooks we asked can take your cancelled visit'))
  // A cook who closes their account also leaves clients behind, who have to hear it.
  await again(); await ok('rosa', 'POST', '/me/delete', { password: DEMO_PASSWORD })
  assert.equal((await asks('imani')).length, 1)
  assert.equal((await told('sam'))[0], 'Former member cancelled your visit')
})

test('kitchen notes stay with one cook, and feedback goes only to the team', async () => {
  let b = await booked()
  b = await act('rosa', b, 'kitchenNote', { body: 'The oven runs hot.' })
  assert.equal(b.kitchenNote, 'The oven runs hot.')
  await fails(403, 'sam', 'POST', `/bookings/${b.id}/kitchenNote`, { body: 'x' })
  await fails(409, 'rosa', 'POST', `/bookings/${b.id}/feedback`, { key: 'good' })
  db.run("UPDATE bookings SET status='completed' WHERE id=?", b.id)
  await fails(400, 'rosa', 'POST', `/bookings/${b.id}/feedback`, { key: 'toString' })
  b = await act('rosa', b, 'feedback', { key: 'never', body: 'Nobody was home.' })
  assert.deepEqual(b.feedback, { went: 'never', body: 'Nobody was home.' })
  const seen = JSON.stringify([await ok('sam', 'GET', `/bookings/${b.id}`), await ok('sam', 'GET', '/me/notices'), await ok('sam', 'POST', '/me/data', { password: DEMO_PASSWORD })])
  assert.ok(!seen.includes('runs hot') && !seen.includes('Nobody was home'))
  await fails(403, 'rosa', 'GET', '/admin/feedback')
  const [f] = await ok('team', 'GET', '/admin/feedback')
  assert.deepEqual([f.went, f.body, f.client], ['never', 'Nobody was home.', 'Sam Taylor'])
  assert.ok((await told('team')).some(t => /doesn’t want to go back/.test(t)))
  await ok('sam', 'POST', '/me/delete', { password: DEMO_PASSWORD })
  assert.equal(db.get('SELECT count(*) n FROM kitchen_notes')!.n, 0)
  assert.equal(db.get('SELECT body FROM visit_feedback')!.body, '')
})

test('people can download what the app holds about them, and nothing private about others', async () => {
  const b = await booked({ noAllergies: false, allergens: ['Peanuts'], message: 'See you soon' })
  await act('rosa', b, 'kitchenNote', { body: 'The oven runs hot.' })
  await fails(403, 'sam', 'POST', '/me/data', { password: 'wrong-password' })
  await fails(403, 'team', 'POST', '/me/data', { password: DEMO_PASSWORD })
  const mine = await ok('sam', 'POST', '/me/data', { password: DEMO_PASSWORD }), theirs = await ok('rosa', 'POST', '/me/data', { password: DEMO_PASSWORD })
  assert.deepEqual([mine.account.email, mine.profile.zip, mine.visits[0].id, mine.visits[0].allergens, mine.payments.payments[0].cents], ['sam@example.com', '48067', b.id, ['Peanuts'], 11400])
  assert.ok(JSON.stringify(mine.visits).includes('See you soon'))
  assert.equal(theirs.kitchenNotes[0].body, 'The oven runs hot.')
  assert.ok(theirs.usualHours.length && theirs.profile.dishes.length)
  for (const secret of ['scrypt', db.get("SELECT pass FROM users WHERE email='sam@example.com'")!.pass, 'sam@example.com']) assert.ok(!JSON.stringify(theirs).includes(secret), secret)
  await act('rosa', b, 'cancel')
  assert.ok(!JSON.stringify(await ok('rosa', 'POST', '/me/data', { password: DEMO_PASSWORD })).match(/100 Sample Street|Peanuts"/), 'a visit that is off no longer shows the address or allergies')
})
