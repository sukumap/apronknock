import Fastify from 'fastify'
import type { FastifyReply, FastifyRequest } from 'fastify'
import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import fastifyStatic from '@fastify/static'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ALLERGENS, CUISINES, DIETS, HIDE_KEYS, LENGTHS, MAX_OFFERS, MAX_PICKS, MAX_RADIUS, MAX_REPLIES, MAX_TIP, MILE_TENTHS, NOTICE_KINDS, PAY_KINDS, REFUND_KEYS, START_HOURS, STATES, ZONES, bookableDates, slotDate, slotHour } from '@cook/shared'
import type { AnyRole, Me, Notices, PayKind, Role } from '@cook/shared'
import { DUMMY_HASH, checkPassword, endSession, hashPassword, startSession, userFor } from './auth.ts'
import { codeOf, confirmKey, dropCode, giveTicket, newBackups, newKey, useCode, useTicket } from './codes.ts'
import { act, closeOld, costs, list, request, stoppedCook, today, view } from './bookings.ts'
import type { NewRequest } from './bookings.ts'
import { cookPage, cookProfile, findCooks, openSlots, takenSlots } from './cooks.ts'
import type { Db, Row } from './db.ts'
import { sendWaiting } from './email.ts'
import type { Mailer } from './email.ts'
import { Oops, must } from './errors.ts'
import { addGate } from './gate.ts'
import { leave } from './leave.ts'
import { history, log } from './log.ts'
import { addMethod, chargeDue, giveBack, paymentsFor, practice, removeMethod, teamPayments, waiveFee } from './payments.ts'
import type { Refund } from './payments.ts'
import { MAX_PHOTO_BYTES, dropUnused, readPhoto, savePhoto } from './photos.ts'
import { inviteOf, inviterId, inviterName } from './invites.ts'
import { earningLines, earnings, teamNumbers } from './numbers.ts'
import { myData } from './mydata.ts'
import { placeOf } from './places.ts'
import { remind } from './reminders.ts'
import { askReset, finishReset } from './reset.ts'
import { answerAsk, asksFor } from './replace.ts'
import { decideReview, teamFeedback, teamReviews } from './reviews.ts'
import { topUp } from './series.ts'
import { robots, seenAt, sitemap, withText } from './share.ts'
import type { Forecast } from './weather.ts'
import { MOST_OTHERS, alsoCooks } from './together.ts'
import type { Wish } from './together.ts'
import { askCook, readTalk, reportTalk, talk, talks, write } from './talks.ts'

const str = (max: number, min = 0) => ({ type: 'string', maxLength: max, minLength: min })
const int = (min: number, max: number) => ({ type: 'integer', minimum: min, maximum: max })
const list_ = (items: object, max: number) => ({ type: 'array', items, maxItems: max })
const oneOf = (values: readonly (string | number)[]) => ({ enum: values })
const body = (properties: Record<string, object>, required: string[] = Object.keys(properties)) =>
  ({ schema: { body: { type: 'object', additionalProperties: false, properties, required } } })
const query = (properties: Record<string, object>) => ({ schema: { querystring: { type: 'object', additionalProperties: false, properties } } })
const slot = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}T\\d{2}$' }
const date = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' }
const email = { type: 'string', maxLength: 200, pattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$' }
const zipCode = { type: 'string', pattern: '^(\\d{5})?$' }
const password = { type: 'string', minLength: 10, maxLength: 200 }
const params = { type: 'object', properties: { id: { type: 'integer' } } }

export interface Options {
  /** Folder with the built website. Leave out to serve only the API. */
  web?: string
  /** Other origins allowed to call the API, for example the Expo dev server. */
  origins?: string[]
  /** Set when a proxy in front adds X-Forwarded-For, so rate limits see the visitor and not the proxy. */
  trustProxy?: boolean
  limitSignIns?: number
  /** False turns payment off, and clients and cooks agree how to pay themselves. Practice mode moves no money. */
  practicePayments?: boolean
  /** Leave out to keep emails in a list on the account page instead of sending them. */
  mailer?: Mailer
  /** The website's address, for the pictures in shared links. Left out, it is the address the visitor used. */
  publicUrl?: string
  /** Shows the link for a new password on the page instead of only emailing it. Never turn this on where other people can reach the server. */
  showResetLink?: boolean
  /** The team page stays closed for a team member until they have a second code for signing in. */
  requireTeamCode?: boolean
  /** Where the weather for a visit comes from. Leave out to go without. */
  forecast?: Forecast
  /** Makes this a test site that opens only with this code. Empty keeps everyone out. Leave out for a website that is open to all. */
  testCode?: string
  log?: boolean
}

/** The pages run only their own scripts and talk only to this server, so text that somebody typed can never act as a program. */
const CONTENT_RULES = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
const HERE = ['127.0.0.1', '::1', '::ffff:127.0.0.1']

export async function buildApp(db: Db, o: Options = {}) {
  const app = Fastify({ logger: o.log ? { level: 'warn' } : false, trustProxy: o.trustProxy ?? false, bodyLimit: 100_000,
    ajv: { customOptions: { removeAdditional: false, coerceTypes: true } } })
  if (o.origins?.length) await app.register(cors, { origin: o.origins, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] })
  // The website's own files don't count: one page loads dozens of them, and a whole office can share one address.
  await app.register(rateLimit, { max: 600, timeWindow: '1 minute', allowList: q => q.method === 'GET' && /^\/(_expo|assets)\//.test(q.url), errorResponseBuilder: () => new Oops(429, 'Too many tries. Wait a minute and try again.') })
  const payMode = o.practicePayments === false ? 'off' : 'practice'
  const mail = () => { if (o.mailer) void sendWaiting(db, o.mailer).catch(e => app.log.error(e)) }
  const strict = { config: { rateLimit: { max: o.limitSignIns ?? 10, timeWindow: '1 minute' } } }

  app.addHook('onSend', async (q, r) => {
    r.header('X-Content-Type-Options', 'nosniff').header('Referrer-Policy', 'same-origin').header('X-Frame-Options', 'DENY').header('Cross-Origin-Opener-Policy', 'same-origin')
      .header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()').header('Content-Security-Policy', CONTENT_RULES)
    if (q.protocol === 'https') r.header('Strict-Transport-Security', 'max-age=31536000')
    // Answers can hold addresses and messages, so no browser or proxy keeps a copy.
    if (q.url.startsWith('/api/') && !r.hasHeader('Cache-Control')) r.header('Cache-Control', 'no-store')
  })
  if (o.testCode !== undefined) await addGate(app, o.testCode)
  app.setErrorHandler((e: Error & { statusCode?: number; validation?: { instancePath: string; params: Record<string, unknown> }[] }, q, r) => {
    if (e.validation) {
      const v = e.validation[0]!
      const field = v.instancePath.split('/')[1] ?? String(v.params.missingProperty ?? 'form')
      const text: Record<string, string> = { password: 'Use a password of at least 10 characters.', email: 'Check the email address.', name: 'Check the name.' }
      return r.code(400).send({ error: text[field] ?? `Check this field: ${field}.` })
    }
    if (e instanceof Oops) return r.code(e.statusCode).send({ error: e.message })
    const code = e.statusCode ?? 500
    if (code >= 500) q.log.error(e)
    return r.code(code).send({ error: code >= 500 ? 'Something went wrong on our side. Try again.' : e.message })
  })

  /** Wrong passwords this hour for each account, wherever they come from. An attacker can use many addresses. */
  const tries = { hour: 0, wrong: new Map<string, number>() }
  const tokenOf = (q: FastifyRequest) => q.headers.authorization?.replace(/^Bearer /, '') ?? ''
  const user = (q: FastifyRequest, ...roles: AnyRole[]): Row => {
    const u = userFor(db, tokenOf(q))
    must(u, 'Sign in first.', 401)
    must(!roles.length || roles.includes(u.role), 'Your account can’t do that.', 403)
    return u
  }
  /** Someone in the team, with everything this server asks of them. */
  const team = (q: FastifyRequest): Row => { const u = user(q, 'admin'); must(!o.requireTeamCode || u.code_key, 'Turn on the second sign-in code first.', 403); return u }
  /** Signs someone in, or asks for the second code when they have one. */
  const enter = (id: number) => { const u = db.get('SELECT * FROM users WHERE id=?', id)!; return u.code_key ? { ticket: giveTicket(db, id) } : { token: startSession(db, id), me: me(u) } }
  const idOf = (q: FastifyRequest) => (q.params as { id: number }).id
  const me = (u: Row): Me => {
    const base = { id: u.id, role: u.role, name: u.name, email: u.email, alerts: !!u.alerts, phone: JSON.parse(u.phone) }
    if (u.role === 'cook') return { ...base, cook: cookProfile(db, u.id) }
    if (u.role === 'admin') return { ...base, code: codeOf(db, u, !!o.requireTeamCode) }
    const c = db.get('SELECT * FROM clients WHERE user_id=?', u.id)!
    return { ...base, client: { street: c.street, city: c.city, state: c.state, zip: c.zip, entryNotes: c.entry_notes, household: c.household ? JSON.parse(c.household) : null,
      favorites: db.all('SELECT cook_id FROM favorites WHERE client_id=?', u.id).map(f => f.cook_id) } }
  }

  /* ---------- accounts ---------- */
  app.get('/api/health', async () => ({ ok: !!db.get('SELECT 1 ok') }))
  app.post('/api/signup', { ...strict, ...body({ role: oneOf(['client', 'cook']), name: str(80, 2), email, password, city: str(80, 2), state: oneOf(Object.keys(STATES)), zip: zipCode, invite: str(40) }, ['role', 'name', 'email', 'password', 'city', 'state']) }, async q => {
    const b = q.body as { role: Role; name: string; email: string; password: string; city: string; state: string; zip?: string; invite?: string }
    must(b.name.trim().length > 1 && b.city.trim().length > 1, 'Fill in your name and town.')
    const pass = await hashPassword(b.password)
    must(!db.get('SELECT 1 FROM users WHERE email=?', b.email), 'That email already has an account. Sign in instead.', 409)
    const id = db.tx(() => {
      const id = db.insert('INSERT INTO users(email,pass,role,name,invited_by) VALUES(?,?,?,?,?)', b.email.toLowerCase(), pass, b.role, b.name.trim(), inviterId(db, b.invite))
      if (b.role === 'cook') db.run('INSERT INTO cooks(user_id,city,state,zone,zip) VALUES(?,?,?,?,?)', id, b.city.trim(), b.state, STATES[b.state]!, b.zip ?? '')
      else db.run('INSERT INTO clients(user_id,city,state,zip) VALUES(?,?,?,?)', id, b.city.trim(), b.state, b.zip ?? '')
      return id
    })
    return { token: startSession(db, id), me: me(db.get('SELECT * FROM users WHERE id=?', id)!) }
  })
  app.post('/api/login', { ...strict, ...body({ email: str(200), password: str(200) }) }, async q => {
    const b = q.body as { email: string; password: string }
    const key = b.email.trim().toLowerCase(), hour = Math.floor(Date.now() / 3_600_000)
    if (tries.hour !== hour) { tries.hour = hour; tries.wrong.clear() }
    must((tries.wrong.get(key) ?? 0) < 30, 'Too many wrong passwords for this account. Try again in an hour.', 429)
    const u = db.get('SELECT * FROM users WHERE email=? AND deleted=0', b.email.trim())
    const ok = await checkPassword(b.password, u?.pass ?? DUMMY_HASH)
    if (!u || !ok) tries.wrong.set(key, (tries.wrong.get(key) ?? 0) + 1)
    must(u && ok, 'That email and password don’t match.', 401)
    return enter(u.id)
  })
  app.post('/api/login/code', { ...strict, ...body({ ticket: str(100), code: str(20) }) }, async q => {
    const b = q.body as { ticket: string; code: string }, { id, by } = useTicket(db, b.ticket, b.code)
    if (by === 'backup') log(db, id, 'codeBackup')
    return { token: startSession(db, id), me: me(db.get('SELECT * FROM users WHERE id=?', id)!) }
  })
  // The answer is the same whether or not the address has an account. `link` is only for trying the app on your own computer, where no email is sent.
  app.post('/api/forgot', { ...strict, ...body({ email: str(200) }) }, async q => {
    const link = askReset(db, (q.body as { email: string }).email)
    mail()
    return { ok: true, ...(o.showResetLink && !o.mailer && HERE.includes(q.socket.remoteAddress ?? '') ? { link } : {}) }
  })
  app.post('/api/reset', { ...strict, ...body({ token: str(100), password }) }, async q => {
    const b = q.body as { token: string; password: string }, id = await finishReset(db, b.token, b.password)
    // The link came by email, which is no reason to skip the second code.
    return enter(id)
  })
  app.post('/api/logout', async q => { endSession(db, tokenOf(q)); return { ok: true } })
  app.get('/api/me', async q => me(user(q)))
  app.post('/api/me/password', { ...strict, ...body({ current: str(200), password }) }, async q => {
    const u = user(q), b = q.body as { current: string; password: string }
    must(await checkPassword(b.current, u.pass), 'Your current password isn’t right.', 403)
    db.run('UPDATE users SET pass=? WHERE id=?', await hashPassword(b.password), u.id)
    for (const t of ['sessions', 'resets', 'tickets']) db.run(`DELETE FROM ${t} WHERE user_id=?`, u.id)
    return { token: startSession(db, u.id) }
  })

  /* ---------- the second sign-in code, for the team ---------- */
  const code = str(20)
  app.post('/api/me/code/start', { ...strict, ...body({ password: str(200), code }, ['password']) }, async q => {
    const u = user(q, 'admin'), b = q.body as { password: string; code?: string }
    must(await checkPassword(b.password, u.pass), 'Your password isn’t right.', 403)
    // Otherwise a stolen password and an open browser would be enough to replace it.
    if (u.code_key) useCode(db, u.id, b.code ?? '')
    return newKey(db, u)
  })
  app.post('/api/me/code/confirm', { ...strict, ...body({ code }) }, async q => {
    const u = user(q, 'admin'), codes = confirmKey(db, u.id, (q.body as { code: string }).code)
    log(db, u.id, 'codeOn')
    db.run('DELETE FROM sessions WHERE user_id=?', u.id)
    return { codes, token: startSession(db, u.id), me: me(db.get('SELECT * FROM users WHERE id=?', u.id)!) }
  })
  app.post('/api/me/code/backups', { ...strict, ...body({ code }) }, async q => {
    const u = user(q, 'admin')
    useCode(db, u.id, (q.body as { code: string }).code)
    log(db, u.id, 'codeBackups')
    const codes = db.tx(() => newBackups(db, u.id))
    return { codes, me: me(u) }
  })
  app.post('/api/me/code/off', { ...strict, ...body({ code }) }, async q => {
    const u = user(q, 'admin')
    must(!o.requireTeamCode, 'This server needs the second code for everyone in the team.', 409)
    useCode(db, u.id, (q.body as { code: string }).code)
    dropCode(db, u.id)
    log(db, u.id, 'codeOff')
    return me(db.get('SELECT * FROM users WHERE id=?', u.id)!)
  })
  // The password is asked again, because one file holds everything.
  app.post('/api/me/data', { ...strict, ...body({ password: str(200) }) }, async q => {
    const u = user(q, 'client', 'cook')
    must(await checkPassword((q.body as { password: string }).password, u.pass), 'Your password isn’t right.', 403)
    return myData(db, u, payMode)
  })
  app.post('/api/me/delete', { ...strict, ...body({ password: str(200) }) }, async q => {
    const u = user(q, 'client', 'cook')
    must(await checkPassword((q.body as { password: string }).password, u.pass), 'Your password isn’t right.', 403)
    must(u.role !== 'client' || !db.get(`SELECT 1 FROM payments WHERE client_id=? AND status IN ('due','failed')`, u.id), 'Pay for your last visit first. You can do that on the Payments page.', 409)
    leave(db, u, payMode)
    return { ok: true }
  })
  app.put('/api/me/client', body({ name: str(80, 2), street: str(200), city: str(80, 2), state: oneOf(Object.keys(STATES)), zip: zipCode, entryNotes: str(1000) }), async q => {
    const u = user(q, 'client'), b = q.body as Record<string, string>
    db.tx(() => {
      db.run('UPDATE users SET name=? WHERE id=?', b.name!.trim(), u.id)
      db.run('UPDATE clients SET street=?, city=?, state=?, zip=?, entry_notes=? WHERE user_id=?', b.street!.trim(), b.city!.trim(), b.state!, b.zip!, b.entryNotes!.trim(), u.id)
    })
    return me(userFor(db, tokenOf(q))!)
  })

  app.post('/api/me/client/favorite', body({ cookId: { type: 'integer' }, on: { type: 'boolean' } }), async q => {
    const u = user(q, 'client'), b = q.body as { cookId: number; on: boolean }
    if (b.on) { must(cookPage(db, b.cookId), 'We couldn’t find that cook.', 404); db.run('INSERT OR IGNORE INTO favorites VALUES(?,?)', u.id, b.cookId) }
    else db.run('DELETE FROM favorites WHERE client_id=? AND cook_id=?', u.id, b.cookId)
    return me(u)
  })
  app.post('/api/me/client/forget', async q => { const u = user(q, 'client'); db.run('UPDATE clients SET household=NULL WHERE user_id=?', u.id); return me(u) })
  app.put('/api/me/alerts', body({ on: { type: 'boolean' } }), async q => { db.run('UPDATE users SET alerts=? WHERE id=?', Number((q.body as { on: boolean }).on), user(q, 'client', 'cook').id); return me(userFor(db, tokenOf(q))!) })
  app.put('/api/me/phone', body({ kinds: list_(oneOf(NOTICE_KINDS.map(k => k.kind)), 3) }), async q => { db.run('UPDATE users SET phone=? WHERE id=?', JSON.stringify((q.body as { kinds: string[] }).kinds), user(q).id); return me(userFor(db, tokenOf(q))!) })
  app.get('/api/me/notices', async (q): Promise<Notices> => {
    const u = user(q)
    return { unread: db.get('SELECT count(*) n FROM notices WHERE user_id=? AND seen=0', u.id)!.n,
      list: db.all('SELECT * FROM notices WHERE user_id=? ORDER BY id DESC LIMIT 50', u.id).map(n => ({ id: n.id, kind: n.kind, text: n.text, path: n.path, at: `${n.at.replace(' ', 'T')}Z`, seen: !!n.seen, phone: !!n.phone })) }
  })
  app.post('/api/me/notices/read', body({ id: { type: 'integer' } }), async q => { db.run('UPDATE notices SET seen=1 WHERE user_id=? AND id<=?', user(q).id, (q.body as { id: number }).id); return { ok: true } })
  /** Whoever has a page open knows what the alerts about it say. */
  const opened = (q: FastifyRequest, path: string) => db.run('UPDATE notices SET seen=1 WHERE user_id=? AND path=? AND seen=0', user(q).id, path)
  // Only while no email company is connected. Real emails belong in the person's inbox.
  app.get('/api/me/emails', async q => {
    const u = user(q, 'client', 'cook')
    return { practice: !o.mailer, emails: o.mailer ? [] : db.all('SELECT id, subject, at FROM emails WHERE user_id=? ORDER BY id DESC LIMIT 20', u.id).map(m => ({ ...m, at: `${m.at.replace(' ', 'T')}Z` })) }
  })

  /* ---------- a cook's own pages ---------- */
  app.put('/api/me/cook/pause', body({ paused: { type: 'boolean' } }), async q => { const u = user(q, 'cook'); db.run('UPDATE cooks SET paused=? WHERE user_id=?', Number((q.body as { paused: boolean }).paused), u.id); return me(u) })
  app.put('/api/me/cook/replies', body({ replies: list_(str(1000, 1), MAX_REPLIES) }), async q => { const u = user(q, 'cook'); db.run('UPDATE cooks SET replies=? WHERE user_id=?', JSON.stringify((q.body as { replies: string[] }).replies), u.id); return me(u) })
  app.put('/api/me/cook/costs', body({ mileTenths: int(0, 3000), extraCents: int(0, 50_000) }), async q => {
    const u = user(q, 'cook'), b = q.body as { mileTenths: number; extraCents: number }
    db.run('UPDATE cooks SET mile_tenths=?, extra_cents=? WHERE user_id=?', b.mileTenths === MILE_TENTHS ? null : b.mileTenths, b.extraCents, u.id)
    return me(u)
  })
  app.get('/api/me/cook/asks', async q => asksFor(db, user(q, 'cook').id))
  app.post('/api/me/cook/asks/:id', { schema: { params, ...body({ yes: { type: 'boolean' } }).schema } }, async q => {
    const u = user(q, 'cook')
    answerAsk(db, u.id, idOf(q), (q.body as { yes: boolean }).yes)
    mail()
    return asksFor(db, u.id)
  })
  app.get('/api/me/cook/preview', async q => cookPage(db, user(q, 'cook').id, true))
  app.put('/api/me/cook', body({
    name: str(80, 2), city: str(80, 2), state: oneOf(Object.keys(STATES)), zone: oneOf(Object.keys(ZONES)), cuisines: { ...list_(oneOf(CUISINES), CUISINES.length), uniqueItems: true }, cuisine: str(60), diets: { ...list_(oneOf(DIETS), DIETS.length), uniqueItems: true }, face: { type: ['string', 'null'], maxLength: 40 }, bio: str(600),
    rateCents: int(0, 50_000), years: int(0, 80), travel: str(200), zip: zipCode, radius: int(0, MAX_RADIUS),
    dishes: list_({ type: 'object', additionalProperties: false, required: ['name', 'ingredients', 'utensils'],
      properties: { id: { type: 'integer' }, name: str(80, 1), photo: { type: ['string', 'null'], maxLength: 40 }, ingredients: list_(str(80, 1), 40), utensils: list_(str(80, 1), 20) } }, 40),
  }), async q => {
    const u = user(q, 'cook')
    const b = q.body as { name: string; city: string; state: string; zone: string; cuisines: string[]; cuisine: string; diets: string[]; face: string | null; bio: string; rateCents: number; years: number; travel: string; zip: string; radius: number; dishes: { id?: number; name: string; photo?: string | null; ingredients: string[]; utensils: string[] }[] }
    db.tx(() => {
      db.run('UPDATE users SET name=? WHERE id=?', b.name.trim(), u.id)
      db.run('UPDATE cooks SET city=?, state=?, zone=?, cuisines=?, cuisine=?, bio=?, rate_cents=?, years=?, travel=? WHERE user_id=?', b.city.trim(), b.state, b.zone, JSON.stringify(b.cuisines), b.cuisine.trim(), b.bio.trim(), b.rateCents, b.years, b.travel.trim(), u.id)
      must(!b.face || db.get('SELECT 1 FROM photos WHERE id=? AND cook_id=?', b.face, u.id), 'Add that photo again.')
      db.run('UPDATE cooks SET diets=?, face=?, zip=?, radius=? WHERE user_id=?', JSON.stringify(b.diets), b.face, b.zip, b.radius, u.id)
      const mine = db.all('SELECT id FROM dishes WHERE cook_id=?', u.id).map(d => d.id as number)
      const kept = b.dishes.map(d => d.id).filter(x => x !== undefined)
      for (const id of mine) if (!kept.includes(id)) db.run('DELETE FROM dishes WHERE id=?', id)
      for (const d of b.dishes) {
        must(!d.photo || db.get('SELECT 1 FROM photos WHERE id=? AND cook_id=?', d.photo, u.id), 'Add that photo again.')
        const v = [d.name.trim(), d.photo ?? null, JSON.stringify(d.ingredients), JSON.stringify(d.utensils)] as const
        if (d.id !== undefined && mine.includes(d.id)) db.run('UPDATE dishes SET name=?, photo=?, ingredients=?, utensils=? WHERE id=?', ...v, d.id)
        else db.run('INSERT INTO dishes(name,photo,ingredients,utensils,cook_id) VALUES(?,?,?,?,?)', ...v, u.id)
      }
      dropUnused(db, u.id)
    })
    return me(userFor(db, tokenOf(q))!)
  })
  app.post('/api/me/cook/photo', { bodyLimit: MAX_PHOTO_BYTES * 1.4, ...body({ data: { type: 'string', maxLength: Math.ceil(MAX_PHOTO_BYTES * 1.35) } }) }, async q =>
    ({ id: savePhoto(db, user(q, 'cook').id, Buffer.from((q.body as { data: string }).data, 'base64')) }))
  // A cook's photo never changes once it has an id, so browsers can keep it. A menu photo may be swapped for a better one.
  app.get('/api/photos/:id', { config: { rateLimit: false } }, async (q, r) => {
    const { id } = q.params as { id: string }, data = readPhoto(db, id)
    must(data, 'We couldn’t find that photo.', 404)
    return r.header('Cache-Control', id.startsWith('menu-') ? 'public, max-age=86400' : 'public, max-age=31536000, immutable').type('image/jpeg').send(Buffer.from(data))
  })
  const hours = (id: number) => {
    const zone = db.get('SELECT zone FROM cooks WHERE user_id=?', id)!.zone
    return { weekly: db.all('SELECT weekday, hour FROM weekly_hours WHERE cook_id=?', id), dates: bookableDates(zone), open: openSlots(db, id, zone), taken: takenSlots(db, id) }
  }
  app.get('/api/me/cook/hours', async q => hours(user(q, 'cook').id))
  app.put('/api/me/cook/weekly', body({ weekday: int(0, 6), hour: oneOf(START_HOURS), open: { type: 'boolean' } }), async q => {
    const u = user(q, 'cook'), b = q.body as { weekday: number; hour: number; open: boolean }
    if (b.open) db.run('INSERT OR IGNORE INTO weekly_hours VALUES(?,?,?)', u.id, b.weekday, b.hour)
    else db.run('DELETE FROM weekly_hours WHERE cook_id=? AND weekday=? AND hour=?', u.id, b.weekday, b.hour)
    return hours(u.id)
  })
  app.put('/api/me/cook/slot', body({ slot, open: { type: 'boolean' } }), async q => {
    const u = user(q, 'cook'), b = q.body as { slot: string; open: boolean }
    must(hours(u.id).dates.includes(slotDate(b.slot)) && (START_HOURS as readonly number[]).includes(slotHour(b.slot)), 'Choose a time in the next two weeks.')
    db.run('INSERT INTO date_hours VALUES(?1,?2,?3) ON CONFLICT DO UPDATE SET open=?3', u.id, b.slot, b.open ? 1 : 0)
    return hours(u.id)
  })
  app.put('/api/me/cook/certificate', body({ issuer: str(100, 2), number: str(100, 1), expires: date }), async q => {
    const u = user(q, 'cook'), b = q.body as { issuer: string; number: string; expires: string }
    must(b.expires > new Date().toISOString().slice(0, 10), 'That certificate has expired. You need a current one.')
    db.run('UPDATE cooks SET cert_issuer=?, cert_number=?, cert_expires=?, cert_verified=0 WHERE user_id=?', b.issuer.trim(), b.number.trim(), b.expires, u.id)
    return me(u)
  })
  app.post('/api/me/cook/consent', body({ name: str(120, 2), version: str(40, 1) }), async q => {
    const u = user(q, 'cook'), b = q.body as { name: string; version: string }
    must(db.get('SELECT interview_passed p FROM cooks WHERE user_id=?', u.id)!.p, 'This step opens after your interview and trial cook.', 409)
    db.run('UPDATE cooks SET consent_name=?, consent_at=?, consent_version=? WHERE user_id=?', b.name.trim(), new Date().toISOString(), b.version, u.id)
    return me(u)
  })

  /* ---------- finding a cook, no account needed ---------- */
  app.get('/api/cooks', query({ q: str(100), cuisine: str(60), state: str(2), date: str(10), diets: str(100), zip: zipCode }), async q => {
    const f = q.query as Record<string, string>
    must(!f.zip || placeOf(f.zip), 'We don’t know that ZIP code. Try one nearby.', 404)
    return findCooks(db, f)
  })
  app.post('/api/cooks/also', body({ cookId: { type: 'integer' }, slots: list_(slot, MAX_OFFERS), hours: oneOf(LENGTHS.map(l => l.hours)), dishes: list_(str(40), MAX_PICKS) }), async q => alsoCooks(db, user(q, 'client').id, q.body as Wish))
  app.get('/api/cooks/:id', { schema: { params, ...query({ zip: zipCode }).schema } }, async q => {
    const c = cookPage(db, idOf(q), false, (q.query as { zip?: string }).zip)
    must(c, 'We couldn’t find that cook.', 404)
    return c
  })

  /* ---------- waiting for cooks in a new area ---------- */
  // The answer is always the same, so nobody can find out who is on the list.
  app.post('/api/waitlist', { ...strict, ...body({ email, city: str(80, 2), state: oneOf(Object.keys(STATES)) }) }, async q => {
    const b = q.body as { email: string; city: string; state: string }
    must(b.city.trim().length > 1, 'Fill in your town.')
    db.run('INSERT INTO waitlist(email,city,state) VALUES(?1,?2,?3) ON CONFLICT(email) DO UPDATE SET city=?2, state=?3', b.email.toLowerCase(), b.city.trim(), b.state)
    return { ok: true }
  })
  app.post('/api/waitlist/leave', { ...strict, ...body({ email }) }, async q => { db.run('DELETE FROM waitlist WHERE email=?', (q.body as { email: string }).email.toLowerCase()); return { ok: true } })

  /* ---------- questions before a booking ---------- */
  app.get('/api/talks', async q => { const u = user(q, 'client', 'cook'); return talks(db, u.id, u.role) })
  app.post('/api/talks', body({ cookId: { type: 'integer' }, body: str(2000) }), async q => {
    const u = user(q, 'client'), b = q.body as { cookId: number; body: string }, id = askCook(db, u.id, b.cookId, b.body)
    mail()
    return talk(db, u.id, id)
  })
  app.get('/api/talks/:id', { schema: { params } }, async q => { const t = talk(db, user(q, 'client', 'cook').id, idOf(q)); opened(q, `/questions/${t.id}`); return t })
  app.post('/api/talks/:id/message', { schema: { params, ...body({ body: str(2000) }).schema } }, async q => { const u = user(q, 'client', 'cook'); write(db, u.id, idOf(q), (q.body as { body: string }).body); mail(); return talk(db, u.id, idOf(q)) })
  app.post('/api/talks/:id/read', { schema: { params, ...body({ id: { type: 'integer' } }).schema } }, async q => { const u = user(q, 'client', 'cook'); readTalk(db, u.id, idOf(q), (q.body as { id: number }).id); return talk(db, u.id, idOf(q)) })
  app.post('/api/talks/:id/report', { schema: { params, ...body({ body: str(2000) }).schema } }, async q => { const u = user(q, 'client', 'cook'); reportTalk(db, u.id, idOf(q), (q.body as { body: string }).body); return talk(db, u.id, idOf(q)) })

  /* ---------- visits ---------- */
  app.get('/api/bookings', async q => { const u = user(q, 'client', 'cook'); topUp(db, payMode); return list(db, u.id, u.role) })
  app.post('/api/bookings', body({ cookId: { type: 'integer' }, slots: list_(slot, 10), people: int(1, 20), noAllergies: { type: 'boolean' }, allergens: list_(oneOf(ALLERGENS), 9), avoid: str(300), message: str(2000), dishes: list_(str(40), MAX_PICKS), remember: { type: 'boolean' }, sure: { type: 'boolean' }, hours: oneOf(LENGTHS.map(l => l.hours)), also: list_({ type: 'integer' }, MOST_OTHERS) }, ['cookId', 'slots', 'people', 'noAllergies', 'allergens', 'avoid', 'message']), async q => {
    const u = user(q, 'client')
    const id = request(db, u.id, q.body as NewRequest)
    mail()
    return view(db, u.id, id, payMode)
  })
  app.get('/api/bookings/:id', { schema: { params } }, async q => { const b = view(db, user(q, 'client', 'cook').id, idOf(q), payMode); opened(q, `/visits/${b.id}`); return b })
  app.get('/api/bookings/:id/costs', { schema: { params } }, async q => costs(db, user(q, 'cook').id, idOf(q), o.forecast))
  const owner = oneOf(['client', 'cook'])
  app.post('/api/bookings/:id/:action', { schema: { params: { type: 'object', properties: { ...params.properties, action: str(30) } },
    ...body({ slot, body: str(2000), dish: str(40), stars: int(1, 5), method: { type: 'integer' }, name: str(80), servings: int(1, 60), hours: oneOf(LENGTHS.map(l => l.hours)), id: { type: 'integer' }, ids: list_({ type: 'integer' }, 150), owner,
      kind: oneOf(['ingredient', 'utensil']), qty: str(60), state: oneOf(['', 'have', 'swapped', 'missing']), key: str(30), on: { type: 'boolean' }, sure: { type: 'boolean' }, cents: int(0, MAX_TIP), terms: { type: 'integer' }, every: oneOf([1, 2]) }, []).schema } },
  async q => {
    const u = user(q, 'client', 'cook')
    act(db, u.id, idOf(q), (q.params as { action: string }).action, q.body as object, payMode)
    if (payMode !== 'off') await chargeDue(db, practice)
    mail()
    return view(db, u.id, idOf(q), payMode)
  })

  /* ---------- payments ---------- */
  app.get('/api/me/payments', async q => { const u = user(q, 'client', 'cook'); return paymentsFor(db, u.id, u.role, payMode) })
  app.post('/api/me/payments/methods', body({ kind: oneOf(PAY_KINDS.map(k => k.kind)) }), async q => {
    const u = user(q, 'client')
    must(payMode === 'practice', 'Payment isn’t set up yet.', 409)
    addMethod(db, u.id, (q.body as { kind: PayKind }).kind)
    return paymentsFor(db, u.id, 'client', payMode)
  })
  app.post('/api/me/payments/methods/:id/remove', { schema: { params } }, async q => { const u = user(q, 'client'); removeMethod(db, u.id, idOf(q)); return paymentsFor(db, u.id, 'client', payMode) })
  // Visits nobody marked as finished end by themselves, and a payment company can be out of reach for a while.
  const timer = setInterval(() => { closeOld(db); topUp(db, payMode); remind(db); mail(); if (payMode !== 'off') void chargeDue(db, practice).catch(e => app.log.error(e)) }, 60_000)
  timer.unref()
  app.addHook('onClose', async () => clearInterval(timer))

  /* ---------- the team's page ---------- */
  app.get('/api/admin/cooks', async q => {
    team(q)
    return db.all(`SELECT id, name, email FROM users WHERE role='cook' AND deleted=0 ORDER BY id DESC`).map(u => ({ ...u, cook: cookProfile(db, u.id),
      // While a cook is stopped, somebody has to talk to the clients who are waiting.
      waiting: stoppedCook(db, u.id) ? db.all(`SELECT b.id, b.slot, b.hours, c.name, c.email FROM bookings b JOIN users c ON c.id=b.client_id WHERE b.cook_id=? AND b.status='booked' ORDER BY b.slot`, u.id) : [] }))
  })
  app.get('/api/admin/today', async q => { team(q); return today(db) })
  app.get('/api/admin/feedback', async q => { team(q); return teamFeedback(db) })
  app.get('/api/admin/reviews', async q => { team(q); return teamReviews(db) })
  app.post('/api/admin/reviews/:id', { schema: { params, ...body({ hidden: oneOf(['', ...HIDE_KEYS]) }).schema } }, async q => {
    decideReview(db, team(q).id, idOf(q), (q.body as { hidden: string }).hidden)
    mail()
    return teamReviews(db)
  })
  app.patch('/api/admin/cooks/:id', { schema: { params, ...body({ certVerified: { type: 'boolean' }, interviewPassed: { type: 'boolean' }, suspended: { type: 'boolean' },
    check: oneOf(['none', 'ordered', 'clear', 'review', 'notice_sent', 'rejected']) }, []).schema } }, async q => {
    const by = team(q).id, id = idOf(q), b = q.body as { certVerified?: boolean; interviewPassed?: boolean; suspended?: boolean; check?: string }
    const c = db.get('SELECT * FROM cooks WHERE user_id=?', id)
    must(c, 'We couldn’t find that cook.', 404)
    const note = (action: 'cert' | 'interview' | 'pause' | 'check', was: unknown, now: boolean | string) => { if (was !== (typeof now === 'string' ? now : Number(now))) log(db, by, action, { user: id, detail: typeof now === 'string' ? now : String(Number(now)) }) }
    db.tx(() => {
      if (b.certVerified !== undefined) { must(!b.certVerified || c.cert_number, 'The cook hasn’t added a certificate yet.', 409); db.run('UPDATE cooks SET cert_verified=? WHERE user_id=?', Number(b.certVerified), id); note('cert', c.cert_verified, b.certVerified) }
      if (b.interviewPassed !== undefined) { db.run('UPDATE cooks SET interview_passed=? WHERE user_id=?', Number(b.interviewPassed), id); note('interview', c.interview_passed, b.interviewPassed) }
      if (b.suspended !== undefined) { db.run('UPDATE cooks SET suspended=? WHERE user_id=?', Number(b.suspended), id); note('pause', c.suspended, b.suspended) }
      if (b.check !== undefined) {
        must(b.check === 'none' || c.consent_at, 'The cook has to give written consent before a check is ordered.', 409)
        must(b.check !== 'rejected' || c.check_status === 'notice_sent', 'Send the report, the summary of rights and the first notice before rejecting a cook.', 409)
        db.run('UPDATE cooks SET check_status=?, check_date=? WHERE user_id=?', b.check, b.check === 'clear' ? new Date().toISOString().slice(0, 10) : null, id)
        note('check', c.check_status, b.check)
      }
    })
    return { id, cook: cookProfile(db, id) }
  })
  app.get('/api/admin/numbers', async q => { team(q); return teamNumbers(db) })
  app.get('/api/me/invite', async q => inviteOf(db, user(q, 'client', 'cook').id))
  app.get('/api/invites/:code', { ...strict, schema: { params: { type: 'object', properties: { code: str(40) } } } }, async q => ({ name: inviterName(db, (q.params as { code: string }).code) }))
  app.get('/api/me/earnings', async q => earnings(db, user(q, 'cook').id, payMode))
  app.get('/api/me/earnings/lines', async q => earningLines(db, user(q, 'cook').id))
  app.get('/api/admin/reports', async q => {
    team(q)
    return db.all('SELECT r.id, r.booking_id bookingId, r.talk_id talkId, r.body, r.at, r.resolved, u.name, u.role, u.email FROM reports r JOIN users u ON u.id=r.user_id ORDER BY r.resolved, r.id DESC LIMIT 200')
      .map(r => ({ ...r, resolved: !!r.resolved }))
  })
  app.post('/api/admin/reports/:id/resolve', { schema: { params } }, async q => {
    const by = team(q).id, r = db.get('SELECT * FROM reports WHERE id=?', idOf(q))
    must(r, 'We couldn’t find that report.', 404)
    if (db.run('UPDATE reports SET resolved=1 WHERE id=? AND resolved=0', r.id).changes) log(db, by, 'report', { user: r.user_id, ...(r.booking_id ? { booking: r.booking_id } : {}) })
    return { ok: true }
  })

  app.get('/api/admin/waitlist', async q => { team(q); return db.all('SELECT id, email, city, state, at FROM waitlist ORDER BY state, city COLLATE NOCASE, id') })
  app.post('/api/admin/waitlist/:id/remove', { schema: { params } }, async q => {
    const by = team(q).id, w = db.get('SELECT state FROM waitlist WHERE id=?', idOf(q))
    if (w) { db.run('DELETE FROM waitlist WHERE id=?', idOf(q)); log(db, by, 'waitlist', { detail: w.state }) }
    return { ok: true }
  })
  const find = query({ find: str(100) })
  app.get('/api/admin/payments', find, async q => { team(q); return teamPayments(db, (q.query as { find?: string }).find) })
  const reason = oneOf(REFUND_KEYS), whole = int(0, 10_000_000)
  app.post('/api/admin/payments/:id/refund', { schema: { params, ...body({ what: oneOf(['visit', 'late', 'tip']), cents: whole, left: whole, reason }).schema } }, async q => {
    const u = team(q), b = q.body as Refund
    must(payMode === 'practice', 'Payment isn’t set up yet.', 409)
    giveBack(db, u.id, idOf(q), b)
    await chargeDue(db, practice)
    mail()
    return teamPayments(db, String(idOf(q)))
  })
  app.post('/api/admin/payments/:id/waive', { schema: { params, ...body({ reason }).schema } }, async q => {
    waiveFee(db, team(q).id, idOf(q), (q.body as { reason: string }).reason)
    mail()
    return teamPayments(db, String(idOf(q)))
  })
  app.get('/api/admin/history', query({ before: { type: 'integer' } }), async q => { team(q); return history(db, (q.query as { before?: number }).before) })

  /* ---------- the website ---------- */
  const home = o.publicUrl?.replace(/\/$/, '')
  app.get('/robots.txt', async (_q, r) => r.type('text/plain; charset=utf-8').send(robots(home)))
  app.get('/sitemap.xml', async (q, r) => r.type('application/xml; charset=utf-8').send(sitemap(db, home ?? `${q.protocol}://${q.host}`)))
  const site = !!o.web && existsSync(o.web)
  if (site) await app.register(fastifyStatic, { root: o.web!, wildcard: false, index: false, setHeaders: (r, path) => { r.header('Cache-Control', /[/\\]_expo[/\\]/.test(path) ? 'public, max-age=31536000, immutable' : 'no-cache') } })
  app.setNotFoundHandler(async (q: FastifyRequest, r: FastifyReply) => {
    if (!site || q.method !== 'GET' || q.url.startsWith('/api') || /\.\w+$/.test(q.url.split('?')[0]!)) return r.code(404).send({ error: 'Not found.' })
    const path = q.url.split('?')[0]!, base = home ?? `${q.protocol}://${q.host}`
    const seen = seenAt(db, path)
    return r.code(seen.gone ? 404 : 200).header('Cache-Control', 'no-cache').type('text/html; charset=utf-8').send(withText(await readFile(join(o.web!, 'index.html'), 'utf8'), seen, base, path))
  })
  return app
}
