import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { CUISINES, MENU, START_HOURS, STATES, addDays, localNow, slotOf } from '@cook/shared'
import { startSession } from './auth.ts'
import { Db } from './db.ts'

/**
 * Pretends that many people use the website at once: `npm run busy-day`, or `npm run busy-day -- 400 20` for 400 people during 20 seconds.
 * It makes its own server with made-up people in a temporary folder and only ever talks to that one.
 */
const PEOPLE = Number(process.argv[2] ?? 300), SECONDS = Number(process.argv[3] ?? 30), COOKS = 300, CLIENTS = 1000, PAST = 8000
const dir = mkdtempSync(join(tmpdir(), 'busy-day-')), path = join(dir, 'app.db'), port = 3999, zone = STATES.MI!
const ZIPS = ['48067', '48083', '48084', '48104', '48187', '48334', '48375', '48009']
const any = <T>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)]!

const db = new Db(path), today = localNow(zone).slice(0, 10), cooks: number[] = [], clients: number[] = []
db.tx(() => {
  const user = (role: string, n: number) => db.insert("INSERT INTO users(email,pass,role,name) VALUES(?,'',?,?)", `${role}${n}@busy.invalid`, role, `${role === 'cook' ? 'Cook' : 'Client'} Number${n}`)
  for (let i = 0; i < COOKS; i++) {
    const id = user('cook', i), cuisines = [CUISINES[i % CUISINES.length]!, CUISINES[(i + 3) % CUISINES.length]!]
    cooks.push(id)
    db.run(`INSERT INTO cooks(user_id,city,state,zone,cuisines,bio,rate_cents,years,travel,cert_issuer,cert_number,cert_expires,cert_verified,interview_passed,consent_name,consent_at,consent_version,check_status,check_date,zip,radius)
      VALUES(?,'Troy','MI',?,?,'Made up for a test.',4000,5,'Nearby','Test','TEST','2099-01-01',1,1,'Test',?,'test','clear',?,?,40)`, id, zone, JSON.stringify(cuisines), today, today, any(ZIPS))
    for (let d = 0; d < 7; d++) for (const h of START_HOURS) if (Math.random() < 0.6) db.run('INSERT INTO weekly_hours VALUES(?,?,?)', id, d, h)
    db.run("INSERT INTO dishes(cook_id,name,ingredients,utensils) VALUES(?,'House stew','[\"Beans\",\"Rice\"]','[]')", id)
  }
  for (let i = 0; i < CLIENTS; i++) {
    const id = user('client', i)
    clients.push(id)
    db.run("INSERT INTO clients(user_id,street,city,state,zip) VALUES(?,'1 Test Street','Troy','MI',?)", id, any(ZIPS))
  }
  const visit = (client: number, cook: number, slot: string, status: string) => {
    const id = db.insert(`INSERT INTO bookings(client_id,cook_id,status,offered,slot,zone,people,allergens,avoid,has_allergy,rate_cents,hours,city,state,zip,client_ok,cook_ok) VALUES(?,?,?,?,?,?,4,'[]','',0,4000,3,'Troy','MI','48083',1,1)`, client, cook, status, JSON.stringify([slot]), slot, zone)
    for (const d of [any(MENU), any(MENU)]) db.run("INSERT INTO booking_dishes(booking_id,menu,name,servings,by_role,agreed) VALUES(?,?,?,4,'client',1)", id, d.key, d.name)
    for (let m = 0; m < 6; m++) db.run('INSERT INTO messages(booking_id,by_role,body) VALUES(?,?,?)', id, any(['client', 'cook']), 'A made-up message of ordinary length about the visit.')
    if (status === 'completed') db.run('INSERT INTO reviews(booking_id,cook_id,stars,body) VALUES(?,?,?,?)', id, cook, 3 + Math.floor(Math.random() * 3), 'Made up.')
  }
  for (let i = 0; i < PAST; i++) visit(any(clients), cooks[i % COOKS]!, slotOf(addDays(today, -3 - Math.floor(i / COOKS / 3)), START_HOURS[Math.floor(i / COOKS) % 3]!), 'completed')
  for (let i = 0; i < COOKS; i++) for (const d of [1, 4, 7]) visit(any(clients), cooks[i]!, slotOf(addDays(today, d), 13), 'booked')
})
const sessions = Array.from({ length: PEOPLE }, (_, i) => { const cook = i % 5 === 0, id = cook ? cooks[i % COOKS]! : clients[i % CLIENTS]!; return { cook, id, token: startSession(db, id), ip: `10.${i >> 16}.${(i >> 8) & 255}.${i & 255}` } })
db.raw.close()

const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', resolve(import.meta.dirname, 'main.ts')], { env: { ...process.env, NODE_ENV: 'test', DATABASE: path, PORT: String(port), HOST: '127.0.0.1', TRUST_PROXY: '1', WEATHER: 'off' }, stdio: ['ignore', 'ignore', 'inherit'] })
const took = new Map<string, number[]>(), wrong = new Map<string, number>()
type Who = (typeof sessions)[number]
async function call(s: Who, name: string, path: string, payload?: object) {
  const from = performance.now()
  const r = await fetch(`http://127.0.0.1:${port}/api${path}`, { method: payload ? 'POST' : 'GET', headers: { authorization: `Bearer ${s.token}`, 'x-forwarded-for': s.ip, ...(payload ? { 'content-type': 'application/json' } : {}) }, ...(payload ? { body: JSON.stringify(payload) } : {}) }).catch(() => null)
  const answer = await r?.json().catch(() => null)
  took.set(name, [...(took.get(name) ?? []), performance.now() - from])
  // 409 is an ordinary answer, for example when somebody else just took that time.
  if (!r || (!r.ok && r.status !== 409)) { const k = `${name}: ${r?.status ?? 'no answer'}`; wrong.set(k, (wrong.get(k) ?? 0) + 1) }
  return r?.ok ? answer : null
}
const rest = () => new Promise(r => setTimeout(r, 1000 + Math.random() * 2000))
async function person(s: Who, until: number) {
  // People don't all arrive in the same second.
  await new Promise(r => setTimeout(r, Math.random() * SECONDS * 400))
  while (Date.now() < until) {
    const mine = (await call(s, 'My visits', '/bookings')) as { id: number; status: string }[] | null
    await call(s, 'Alerts', '/me/notices'); await rest()
    if (mine?.length) { const b = any(mine); await call(s, 'Open a visit', `/bookings/${b.id}`); await rest(); if (b.status === 'booked' || b.status === 'completed') await call(s, 'Send a message', `/bookings/${b.id}/message`, { body: 'Hello from the test.' }); await rest() }
    if (s.cook) { await call(s, 'Earnings', '/me/earnings'); await rest(); continue }
    const found = (await call(s, 'Find a cook', `/cooks?zip=${any(ZIPS)}`)) as { id: number }[] | null
    await rest()
    if (!found?.length) continue
    const k = (await call(s, 'A cook’s page', `/cooks/${any(found).id}`)) as { id: number; open: string[]; menu: { key: string }[] } | null
    await rest()
    if (k?.open.length) { const slots = k.open.slice(0, 2), dishes = [k.menu[0]!.key]; await call(s, 'Who else could come', '/cooks/also', { cookId: k.id, slots, hours: 3, dishes }); if (Math.random() < 0.3) await call(s, 'Send a request', '/bookings', { cookId: k.id, slots, people: 4, noAllergies: true, allergens: [], avoid: '', message: '', dishes }) }
    await rest()
  }
}
try {
  for (let i = 0; ; i++) { if (await fetch(`http://127.0.0.1:${port}/api/health`).then(r => r.ok, () => false)) break; if (i > 100) throw new Error('The test server didn’t start.'); await new Promise(r => setTimeout(r, 100)) }
  console.log(`${PEOPLE} people during ${SECONDS} seconds, with ${COOKS} cooks and ${PAST + COOKS * 3} visits.`)
  const from = Date.now()
  await Promise.all(sessions.map(s => person(s, from + SECONDS * 1000)))
  const all = [...took.values()].flat().length
  console.log(`${all} answers, ${Math.round(all / ((Date.now() - from) / 1000))} a second. Times in milliseconds:`)
  console.table(Object.fromEntries([...took].map(([name, t]) => { t.sort((a, b) => a - b); const at = (p: number) => Math.round(t[Math.min(t.length - 1, Math.floor(t.length * p))]!); return [name, { times: t.length, usual: at(0.5), '95 of 100 within': at(0.95), slowest: at(1) }] })))
  console.log(wrong.size ? `Errors: ${[...wrong].map(([k, n]) => `${k} (${n} times)`).join(', ')}` : 'No errors.')
  if (wrong.size) process.exitCode = 1
} finally { server.kill(); await new Promise(r => server.once('exit', r)); rmSync(dir, { recursive: true, force: true }) }
