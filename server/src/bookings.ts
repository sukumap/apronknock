import { randomInt } from 'node:crypto'
import {
  ALLERGENS, BASE_UTENSILS, CHECKLIST, CHECK_IN_HOURS, MAX_COOKS, MAX_DISHES, MAX_OFFERS, MAX_PICKS, MENU, LATE_HOURS, MILE_TENTHS, NEEDS_DAYS, OPEN_STATUSES, OVERDUE_HOURS, VISIT_HOURS, WAY_HOURS, WENT, addDays, clash, dishWarning, dollars, everyText, hoursUntil, localNow, longSlot, other, planWarnings, roadMiles, shortSlot, shortWarning, slotDate, turnOf, visitCosts,
} from '@cook/shared'
import type { Avoiding, Booking, BookingDish, BookingStatus, BookingSummary, Item, ItemState, MenuDish, PayMode, Role, Slot, TodayVisit, VisitCosts, Went } from '@cook/shared'
import { cookPage, menuOf, openSlots, publicName, takenVisits } from './cooks.ts'
import type { Db, Row } from './db.ts'
import { alertOther, tellTeam } from './email.ts'
import { Oops, must } from './errors.ts'
import { milesBetween, placeOf } from './places.ts'
import { weatherFor } from './weather.ts'
import type { Forecast } from './weather.ts'
import { regularOf, seriesOf, topUp } from './series.ts'
import { askOthers, noCook, pickCook, replacementOf } from './replace.ts'
import { alsoCooks, groupOf } from './together.ts'
import { addTip, chargeLate, forgetPayment, payAgain, paymentDue, paymentOf, savePayment, tipOf, totalOf } from './payments.ts'

const say = (db: Db, id: number, by: Role | null, body: string) =>
  db.insert('INSERT INTO messages(booking_id,by_role,body) VALUES(?,?,?)', id, by, body)
/** A note both people see in the chat, for example "The visit is booked." */
const note = (db: Db, id: number, body: string) => say(db, id, null, body)
const names = (db: Db, b: Row): Record<Role, string> => ({
  client: publicName(db.get('SELECT name FROM users WHERE id=?', b.client_id)!.name),
  cook: publicName(db.get('SELECT name FROM users WHERE id=?', b.cook_id)!.name),
})

/** Requests and plans whose time has gone by can't be continued. Booked visits count as finished two days later. */
function expire(db: Db, b: Row): Row {
  const now = localNow(b.zone)
  const last = b.status === 'requested' ? (JSON.parse(b.offered) as Slot[]).sort().at(-1)! : b.status === 'countered' ? b.counter : b.status === 'planning' ? b.slot : null
  if (last && last <= now) {
    db.run(`UPDATE bookings SET status='expired' WHERE id=?`, b.id)
    note(db, b.id, 'The visit time passed before it was booked.')
    const n = names(db, b), asked = b.status === 'requested'
    alertOther(db, b.id, 'cook', asked ? 'noAnswer' : 'notBooked', n.cook)
    alertOther(db, b.id, 'client', asked ? 'tooLate' : 'notBooked', n.client)
    return { ...b, status: 'expired' }
  }
  if (b.status === 'booked' && slotDate(localNow(b.zone)) > addDays(slotDate(b.slot), 1)) {
    db.run(`UPDATE bookings SET status='completed', out_at=CASE WHEN in_at IS NULL THEN NULL ELSE coalesce(out_at,?) END WHERE id=?`, nowIso(), b.id)
    paymentDue(db, b.id)
    alertOther(db, b.id, 'cook', 'complete', names(db, b).cook)
    return { ...b, status: 'completed' }
  }
  return b
}
/** Closes what has run out, also when nobody opens it. Without this, a visit the cook forgot to finish would never be charged. */
export const closeOld = (db: Db) => db.tx(() => { for (const b of db.all(`SELECT * FROM bookings WHERE status IN ('requested','countered','planning','booked')`)) expire(db, b) })

/** A dish keeps every ingredient of its recipe here, also one that was taken off the list, so a warning can't disappear that way. */
function dishRows(db: Db, id: number): BookingDish[] {
  const items = db.all(`SELECT name, from_dishes FROM items WHERE booking_id=? AND kind='ingredient' ORDER BY id`, id).map(i => ({ name: i.name as string, from: JSON.parse(i.from_dishes) as number[] }))
  return db.all('SELECT b.*, d.photo, d.ingredients FROM booking_dishes b LEFT JOIN dishes d ON d.id=b.dish_id WHERE b.booking_id=? ORDER BY b.id', id)
    .map(d => ({ id: d.id, key: d.menu ?? (d.dish_id === null ? null : `own-${d.dish_id}`), name: d.name, photo: d.menu ? `menu-${d.menu}` : d.photo, servings: d.servings, by: d.by_role, agreed: !!d.agreed,
      ingredients: [...new Set<string>([...(d.ingredients ? JSON.parse(d.ingredients) : MENU.find(m => m.key === d.menu)?.ingredients ?? []), ...items.filter(i => i.from.includes(d.id)).map(i => i.name)])] }))
}
const itemRows = (db: Db, id: number): Item[] =>
  db.all('SELECT * FROM items WHERE booking_id=? ORDER BY kind, id', id)
    .map(i => ({ id: i.id, kind: i.kind, name: i.name, qty: i.qty, owner: i.owner, locked: !!i.locked, state: i.state }))

function load(db: Db, userId: number, id: number): { b: Row; role: Role } {
  const b = db.get('SELECT * FROM bookings WHERE id=? AND (client_id=? OR cook_id=?)', id, userId, userId)
  if (!b) throw new Oops(404, 'We couldn’t find that visit.')
  return { b: expire(db, b), role: b.client_id === userId ? 'client' : 'cook' }
}

function summary(db: Db, b: Row, role: Role): BookingSummary {
  const n = names(db, b), asked = b.status === 'booked' || b.status === 'completed' ? db.get(`SELECT 1 FROM series WHERE base_id=? AND status='asked'`, b.id) : undefined
  const choose = role === 'client' && b.status === 'cancelled' && !!replacementOf(db, b)?.offers.length
  return {
    id: b.id, status: b.status, with: n[other(role)], slot: b.slot, offered: JSON.parse(b.offered), counter: b.counter, hours: b.hours, city: b.city, state: b.state,
    unread: db.get('SELECT count(*) n FROM messages WHERE booking_id=? AND id>? AND by_role IS NOT ?', b.id, b[`${role}_read`], role)!.n,
    turn: turnOf({ status: b.status, dishes: dishRows(db, b.id), agreed: { client: !!b.client_ok, cook: !!b.cook_ok }, move: moveOf(b) }) ?? (asked ? { who: 'cook', text: 'Answer the regular visits', step: 'book' } : choose ? { who: 'client', text: 'Choose another cook', step: 'time' } : null),
    every: db.get(`SELECT every FROM series WHERE id=? AND status='on'`, b.series_id)?.every ?? null,
    group: groupOf(db, b),
  }
}
const moveOf = (b: Row): Booking['move'] => (b.move_slot && b.move_slot > localNow(b.zone) ? { slot: b.move_slot, by: b.move_by } : null)

/** Until the visit starts, either person can suggest another time. */
const canMove = (b: Row) => (b.status === 'planning' || b.status === 'booked') && b.slot > localNow(b.zone)

export function view(db: Db, userId: number, id: number, payMode: PayMode): Booking {
  const { b, role } = load(db, userId, id)
  const n = names(db, b), payment = paymentOf(db, id, role), k = db.get('SELECT face, check_date FROM cooks WHERE user_id=?', b.cook_id)
  // The street address is private until there is a booked visit to go to.
  const stopped = role === 'cook' && stoppedCook(db, b.cook_id), showAddress = role === 'client' || (b.status === 'booked' && !stopped), showNeeds = role === 'client' || needsOpen(b)
  return {
    ...summary(db, b, role), role, clientName: n.client, cookName: n.cook, cookId: b.cook_id, people: b.people,
    allergens: showNeeds ? JSON.parse(b.allergens) : [], avoid: showNeeds ? b.avoid : '', hasAllergy: showNeeds && !!b.has_allergy, needsHidden: !showNeeds, stopped, rateCents: b.rate_cents, zone: b.zone,
    street: showAddress ? b.street : null, entryNotes: showAddress ? b.entry_notes : null,
    dishes: dishRows(db, id), items: itemRows(db, id), agreed: { client: !!b.client_ok, cook: !!b.cook_ok }, terms: b.terms,
    arrival: stopped ? null : arrivalOf(db, b), cookFace: k?.face ?? null, cookCheckedOn: k?.check_date ?? null,
    checks: JSON.parse(b.checks), review: (db.get('SELECT stars, body, reply, hidden, looked FROM reviews WHERE booking_id=?', id) as Booking['review'] | undefined) ?? null,
    replacement: role === 'client' ? replacementOf(db, b) : null,
    kitchenNote: role === 'cook' && !stopped ? db.get('SELECT body FROM kitchen_notes WHERE cook_id=? AND client_id=?', b.cook_id, b.client_id)?.body ?? '' : '',
    feedback: role === 'cook' ? (db.get('SELECT went, body FROM visit_feedback WHERE booking_id=?', id) as Booking['feedback'] | undefined) ?? null : null,
    // The cook sees whether the visit is paid, not how.
    late: payMode === 'off' ? null : lateOf(db, b), tip: tipOf(db, id, role),
    totalCents: totalOf(b), payMode, payment: payment && { ...payment, method: role === 'client' ? payment.method : '' },
    messages: db.all('SELECT * FROM messages WHERE booking_id=? ORDER BY id', id).map(m => ({ id: m.id, by: m.by_role, body: m.body, at: `${m.at.replace(' ', 'T')}Z` })),
    move: moveOf(b), regular: regularOf(db, b),
    alternatives: (role === 'cook' && b.status === 'requested') || canMove(b) ? openSlots(db, b.cook_id, b.zone, b.hours, b.id).filter(s => !(b.status === 'requested' ? JSON.parse(b.offered) : [b.slot]).includes(s)) : [],
  }
}

/** The team has stopped this cook, or the background check raised a question. Until that is settled, the cook sees no address. */
export const stoppedCook = (db: Db, cookId: number) => !!db.get(`SELECT 1 FROM cooks WHERE user_id=? AND (suspended=1 OR check_status IN ('review','notice_sent','rejected'))`, cookId)
/** Allergies are about health, so a cook sees them only as long as they matter for the food. */
const needsOpen = (b: Row) => OPEN_STATUSES.includes(b.status) || (b.status === 'completed' && addDays(slotDate(b.slot), NEEDS_DAYS) >= slotDate(localNow(b.zone)))

/** What this visit costs the cook, and the weather at each time it could be. */
export async function costs(db: Db, cookId: number, id: number, forecast?: Forecast): Promise<VisitCosts> {
  const { b, role } = load(db, cookId, id)
  must(role === 'cook', 'Only the cook can see this.', 403)
  const k = db.get('SELECT zip, mile_tenths, extra_cents FROM cooks WHERE user_id=?', cookId)!, straight = milesBetween(k.zip, b.zip), place = placeOf(b.zip)
  const c = visitCosts({ earnCents: b.rate_cents * b.hours, hours: b.hours, miles: straight === null ? null : roadMiles(straight), mileTenths: k.mile_tenths ?? MILE_TENTHS, extraCents: k.extra_cents })
  const slots = (b.slot ? [b.slot] : b.counter ? [b.counter] : JSON.parse(b.offered) as Slot[]).filter(s => s > localNow(b.zone) && OPEN_STATUSES.includes(b.status))
  const hours = slots.length && place && forecast ? await forecast(...place).catch(() => null) : null
  return { ...c, weather: slots.map(s => weatherFor(hours, s, b.hours, c.minutes, b.zone)) }
}

export const list = (db: Db, userId: number, role: Role): BookingSummary[] =>
  db.all(`SELECT * FROM bookings WHERE ${role}_id=? ORDER BY id DESC LIMIT 200`, userId).map(b => summary(db, expire(db, b), role))
    // The client has the visit that was accepted, so the other copies of that request would only be in the way.
    .filter(b => role === 'cook' || b.status !== 'cancelled' || b.slot || !b.group?.taken)
    // New requests first, then the next visit. Past visits start with the latest.
    .sort((a, b) => { const x = OPEN_STATUSES.includes(a.status), y = OPEN_STATUSES.includes(b.status); return Number(y) - Number(x) || (x ? 1 : -1) * (a.slot ?? '').localeCompare(b.slot ?? '') || b.id - a.id })

export interface NewRequest { cookId: number; slots: Slot[]; people: number; noAllergies: boolean; allergens: string[]; avoid: string; message: string; hours?: number; dishes?: string[]; remember?: boolean; sure?: boolean; /** Other cooks who get the same request. */ also?: number[] }
export function request(db: Db, clientId: number, r: NewRequest): number {
  const others = [...new Set(r.also ?? [])], can = others.length ? alsoCooks(db, clientId, r) : []
  must(others.length < MAX_COOKS, `Ask up to ${MAX_COOKS} cooks.`)
  const more = others.map(id => { const k = can.find(x => x.id === id); must(k, 'One of the other cooks can’t do this any more. Choose again.', 409); return k })
  return db.tx(() => {
    const id = ask(db, clientId, r)
    if (!more.length) return id
    const all = [id, ...more.map(k => ask(db, clientId, { ...r, cookId: k.id, slots: k.slots, dishes: k.dishes, remember: false }, true))]
    for (const x of all) { db.run('UPDATE bookings SET group_id=? WHERE id=?', id, x); note(db, x, `Sent to ${all.length} cooks. The first to accept gets the visit.`); db.run('UPDATE bookings SET client_read=(SELECT max(id) FROM messages) WHERE id=?', x) }
    return id
  })
}
/** `extra` is a copy for another cook. Their own recipe may bring a warning the client hasn't seen, which then shows on that visit. */
function ask(db: Db, clientId: number, r: NewRequest, extra = false): number {
  const place = db.get('SELECT * FROM clients WHERE user_id=?', clientId)!, cook = cookPage(db, r.cookId, false, place.zip)
  must(cook && !cook.paused, 'This cook isn’t taking bookings right now.', 404)
  const slots = [...new Set(r.slots)].sort()
  must(slots.length > 0 && slots.length <= MAX_OFFERS, `Choose between one and ${MAX_OFFERS} times.`)
  const hours = r.hours ?? VISIT_HOURS
  must(slots.every(s => cook.fits[hours]?.includes(s)), 'One of those times is no longer open. Choose again.', 409)
  const allergens = ALLERGENS.filter(a => r.allergens.includes(a))
  must(r.noAllergies !== (allergens.length > 0 || r.avoid.trim() !== ''), 'Tell the cook about allergies, or choose “No allergies”.')
  const wanted = [...new Set(r.dishes ?? [])].map(key => cook.menu.find(d => d.key === key))
  must(wanted.every(d => d !== undefined), 'One of those dishes is no longer on the menu. Choose again.', 409)
  must(wanted.length <= MAX_PICKS, `Pick up to ${MAX_PICKS} dishes.`)
  const risky = wanted.map(d => dishWarning(d, { allergens, avoid: r.avoid })).filter(Boolean)
  if (!extra) seen(risky, r.sure)
  must(!cook.radius || cook.miles === null || cook.miles <= cook.radius, `${cook.name} travels up to ${cook.radius} miles, and you are about ${cook.miles} miles away.`, 409)
  must(place.city && place.state, 'Add your town and state first.')
  must(!db.get(`SELECT 1 FROM bookings WHERE client_id=? AND cook_id=? AND status IN ('requested','countered')`, clientId, r.cookId),
    `You already have a request waiting with ${cook.name}`, 409)
  {
    const id = db.insert(`INSERT INTO bookings(client_id,cook_id,offered,zone,people,allergens,avoid,has_allergy,rate_cents,hours,city,state,zip)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`, clientId, r.cookId, JSON.stringify(slots), cook.zone, r.people, JSON.stringify(allergens), r.avoid.trim(),
      r.noAllergies ? 0 : 1, cook.rateCents, hours, place.city, place.state, place.zip)
    note(db, id, `New request with ${slots.length} time${slots.length > 1 ? 's' : ''} to choose from.`)
    if (wanted.length) {
      const b = db.get('SELECT * FROM bookings WHERE id=?', id)!
      for (const d of wanted) putDish(db, b, 'client', d)
      note(db, id, `Dishes asked for: ${wanted.map(d => d.name).join(', ')}.${risky.length && r.sure ? ` ${WARNED}` : ''}`)
    }
    if (r.message.trim()) say(db, id, 'client', r.message.trim())
    db.run('UPDATE bookings SET client_read=(SELECT max(id) FROM messages) WHERE id=?', id)
    if (r.remember) db.run('UPDATE clients SET household=? WHERE user_id=?', JSON.stringify({ people: r.people, noAllergies: r.noAllergies, allergens, avoid: r.avoid.trim() }), clientId)
    alertOther(db, id, 'client', 'request', publicName(db.get('SELECT name FROM users WHERE id=?', clientId)!.name))
    return id
  }
}

/** The rule this visit was booked with. It stays when the plan changes afterwards, or a small change would be a way around it. */
function lateOf(db: Db, b: Row): Booking['late'] {
  if (!b.late_cents || (b.status !== 'booked' && b.status !== 'planning')) return null
  const left = hoursUntil(b.slot, b.zone)
  // Nobody pays for a cook who didn't come, or after telling our team that something is wrong. The team sees both.
  const excused = (left < -LATE_HOURS && !b.in_at) || !!db.get('SELECT 1 FROM reports WHERE booking_id=? AND user_id=?', b.id, b.client_id)
  return { hours: b.late_hours, cents: b.late_cents, now: left <= b.late_hours && !excused }
}

/** Dishes or items changed, so both people have to agree again, and a booked visit goes back to planning. */
function changed(db: Db, b: Row, role: Role) {
  db.run(`UPDATE bookings SET client_ok=0, cook_ok=0, terms=terms+1, status='planning' WHERE id=?`, b.id)
  forgetPayment(db, b.id)
  // A client who doesn't like what the cook changed can cancel for free, until they book again.
  if (role === 'cook') db.run('UPDATE bookings SET late_cents=0 WHERE id=?', b.id)
  if (b.status === 'booked') note(db, b.id, 'Something changed, so the visit needs agreeing and booking again.')
}

function addItem(db: Db, b: Row, kind: string, name: string, owner: Role, dish: number | null, touchesFood = false) {
  const clean = name.trim()
  if (!clean) return
  const have = db.get('SELECT id, from_dishes FROM items WHERE booking_id=? AND name=?', b.id, clean)
  if (have) {
    const from = JSON.parse(have.from_dishes) as number[]
    // An item with no dishes was added by hand and stays until someone removes it.
    if (dish !== null && from.length) db.run('UPDATE items SET from_dishes=? WHERE id=?', JSON.stringify([...from, dish]), have.id)
    return
  }
  const locked = touchesFood && !!b.has_allergy
  db.run('INSERT INTO items(booking_id,kind,name,owner,locked,from_dishes) VALUES(?,?,?,?,?,?)', b.id, kind, clean, locked ? 'client' : owner, locked ? 1 : 0,
    JSON.stringify(dish === null ? [] : [dish]))
}

/** Puts a dish on the plan, with its ingredients and equipment on the list. A dish someone typed in has only a name. */
function putDish(db: Db, b: Row, role: Role, d: Pick<MenuDish, 'name'> & Partial<MenuDish>, servings: number = b.people) {
  const own = d.key?.startsWith('own-') ? Number(d.key.slice(4)) : null
  const id = db.insert('INSERT INTO booking_dishes(booking_id,dish_id,menu,name,servings,by_role) VALUES(?,?,?,?,?,?)', b.id, own, own === null ? d.key ?? null : null, d.name, servings, role)
  for (const x of d.ingredients ?? []) addItem(db, b, 'ingredient', x, 'client', id)
  for (const x of d.utensils ?? []) addItem(db, b, 'utensil', x, 'client', id, true)
}

/** Settles the time and starts planning. */
function settle(db: Db, b: Row, slot: Slot) {
  must(slot > localNow(b.zone), 'That time has already passed.', 409)
  must(!takenVisits(db, b.cook_id, b.id).some(t => clash(slot, b.hours, t.slot, t.hours)), 'The cook already has a visit at that time.', 409)
  db.run(`UPDATE bookings SET status='planning', slot=?, counter=NULL WHERE id=?`, slot, b.id)
  for (const u of BASE_UTENSILS) addItem(db, b, 'utensil', u.name, u.owner, null, u.touchesFood)
  note(db, b.id, `Time agreed: ${longSlot(slot, b.hours)}.`)
  if (b.group_id) for (const x of db.all(`SELECT id FROM bookings WHERE group_id=? AND id<>? AND status IN ('requested','countered')`, b.group_id, b.id)) {
    db.run(`UPDATE bookings SET status='cancelled' WHERE id=?`, x.id)
    note(db, x.id, 'Another cook accepted this visit first.')
    alertOther(db, x.id, 'client', 'taken', '')
  }
}

type Args = {
  slot?: Slot; body?: string; dish?: string; stars?: number; method?: number; name?: string; servings?: number; id?: number; ids?: number[]; owner?: Role
  hours?: number; every?: number; kind?: 'ingredient' | 'utensil'; qty?: string; state?: ItemState; key?: string; on?: boolean; terms?: number
  /** The person saw the allergy warning and goes on. */
  sure?: boolean; cents?: number
}
interface Rule { who?: Role; in: BookingStatus[]; run(db: Db, b: Row, role: Role, a: Args, userId: number, payMode: PayMode): void }

const PLAN: BookingStatus[] = ['planning', 'booked']
const need = <T>(v: T | undefined, what: string): T => { must(v !== undefined, `Missing ${what}.`); return v }
const dishIn = (db: Db, b: Row, id: number) => {
  const d = db.get('SELECT * FROM booking_dishes WHERE id=? AND booking_id=?', id, b.id)
  must(d, 'That dish was already removed.', 409)
  return d
}
const itemIn = (db: Db, b: Row, id: number) => {
  const i = db.get('SELECT * FROM items WHERE id=? AND booking_id=?', id, b.id)
  must(i, 'That item was already removed.', 409)
  return i
}
/** What this visit's client avoids. */
const avoids = (b: Row): Avoiding => ({ allergens: JSON.parse(b.allergens), avoid: b.avoid })
/** A dish that may contain something the client avoids is allowed, but only after the person has seen the warning. */
const seen = (warnings: string[], sure?: boolean) => must(sure || !warnings.some(Boolean), `${warnings.filter(Boolean).join(' ')} Confirm that you have seen this.`, 409)
/** Left in the messages without saying what it was about, because messages outlive a closed account. */
const WARNED = 'The app showed an allergy warning first.'
/** Stops someone agreeing to a list that changed after they last saw it. */
const sameTerms = (b: Row, a: Args) => must(a.terms === b.terms, 'The plan just changed. Check it again first.', 409)

const nowIso = () => new Date().toISOString()
/** A number that both people know, and nobody else. */
export const newDoor = () => String(randomInt(1000, 10_000))
/** Empty for visits booked before there were door numbers, which get one when somebody opens them. */
function arrivalOf(db: Db, b: Row): Booking['arrival'] {
  if (b.status !== 'booked' && !(b.status === 'completed' && b.in_at)) return null
  if (!b.door) db.run('UPDATE bookings SET door=? WHERE id=?', b.door = newDoor(), b.id)
  return { code: b.door, wayAt: b.way_at, inAt: b.in_at, outAt: b.out_at }
}

/** A cook whose certificate or check ran out after the request came in can't take it. */
const approved = (db: Db, b: Row) => must(cookPage(db, b.cook_id), 'You can’t take new visits until your approval is complete. Look at your Approval page.', 403)

export const ACTIONS: Record<string, Rule> = {
  /* the time */
  accept: { who: 'cook', in: ['requested'], run(db, b, _r, a) {
    approved(db, b)
    const slot = need(a.slot, 'time')
    must((JSON.parse(b.offered) as Slot[]).includes(slot), 'Choose one of the offered times.')
    settle(db, b, slot)
  } },
  counter: { who: 'cook', in: ['requested'], run(db, b, _r, a) {
    approved(db, b)
    const slot = need(a.slot, 'time')
    must(openSlots(db, b.cook_id, b.zone, b.hours, b.id).includes(slot), 'Suggest one of your open times.')
    db.run(`UPDATE bookings SET status='countered', counter=? WHERE id=?`, slot, b.id)
    note(db, b.id, `${names(db, b).cook} suggests ${longSlot(slot, b.hours)} instead`)
  } },
  acceptCounter: { who: 'client', in: ['countered'], run(db, b) { must(cookPage(db, b.cook_id), 'This cook isn’t taking bookings right now.', 409); settle(db, b, b.counter) } },
  refuseCounter: { who: 'client', in: ['countered'], run(db, b) {
    const left = (JSON.parse(b.offered) as Slot[]).some(s => s > localNow(b.zone))
    must(left, 'The times you offered have passed. Cancel this request and send a new one.', 409)
    db.run(`UPDATE bookings SET status='requested', counter=NULL WHERE id=?`, b.id)
    note(db, b.id, `${shortSlot(b.counter)} doesn’t work for the client. The first times are still open.`)
  } },
  decline: { who: 'cook', in: ['requested', 'countered'], run(db, b) {
    db.run(`UPDATE bookings SET status='declined' WHERE id=?`, b.id)
    note(db, b.id, `${names(db, b).cook} can’t take this visit`)
  } },
  cancel: { in: ['requested', 'countered', 'planning', 'booked'], run(db, b, role, a, _u, payMode) {
    const late = payMode !== 'off' && role === 'client' ? lateOf(db, b) : null, pay = late?.now ? late.cents : 0
    must(!pay || a.sure, `It is less than ${late?.hours} hours until the visit, so cancelling costs ${dollars(pay)}. Confirm that you want this.`, 409)
    db.run(`UPDATE bookings SET status='cancelled' WHERE id=?`, b.id)
    forgetPayment(db, b.id)
    if (pay) chargeLate(db, b)
    note(db, b.id, `${names(db, b)[role]} cancelled this visit${pay ? `. ${dollars(pay)} goes to the cook, because it was less than ${late!.hours} hours before` : ''}`)
    if (role === 'cook' && b.status === 'booked') askOthers(db, b)
  } },
  /* another cook, after the first one cancelled */
  pickCook: { who: 'client', in: ['cancelled'], run(db, b, _r, a) { pickCook(db, b, need(a.id, 'cook')) } },
  noCook: { who: 'client', in: ['cancelled'], run(db, b) { noCook(db, b) } },

  /** Suggests another time for a visit that already has one. Nothing changes until the other person agrees. */
  move: { in: PLAN, run(db, b, role, a) {
    const slot = need(a.slot, 'time')
    must(canMove(b), 'The visit has already started.', 409)
    must(slot !== b.slot, 'The visit is already at that time.', 409)
    must(!moveOf(b), 'There is already a new time to answer.', 409)
    must(openSlots(db, b.cook_id, b.zone, b.hours, b.id).includes(slot), 'Choose one of the cook’s open times.', 409)
    db.run('UPDATE bookings SET move_slot=?, move_by=? WHERE id=?', slot, role, b.id)
    note(db, b.id, `${names(db, b)[role]} asks to move the visit to ${longSlot(slot, b.hours)}`)
  } },
  acceptMove: { in: PLAN, run(db, b, role) {
    const m = moveOf(b)
    must(m && canMove(b), 'That new time is no longer open.', 409)
    must(m.by !== role, 'The other person has to agree to this one.')
    must(openSlots(db, b.cook_id, b.zone, b.hours, b.id).includes(m.slot), 'That time was taken in the meantime. Say no to it, then suggest another.', 409)
    db.run('UPDATE bookings SET slot=?, move_slot=NULL, move_by=NULL, way_at=NULL, in_at=NULL, reminded=0, warned=0 WHERE id=?', m.slot, b.id)
    note(db, b.id, `The visit moved to ${longSlot(m.slot, b.hours)}.`)
  } },
  /** Says no to a new time, or takes back your own suggestion. */
  refuseMove: { in: PLAN, run(db, b, role) {
    must(b.move_slot, 'There is no new time to answer.', 409)
    db.run('UPDATE bookings SET move_slot=NULL, move_by=NULL WHERE id=?', b.id)
    note(db, b.id, b.move_by === role ? `${names(db, b)[role]} took back the new time` : `${names(db, b)[role]} can’t make the new time. The visit stays on ${longSlot(b.slot, b.hours)}.`)
  } },

  /** A longer or shorter visit changes the price, so both agree to the plan again. */
  setHours: { in: PLAN, run(db, b, role, a) {
    const hours = need(a.hours, 'length')
    if (hours === b.hours) return
    must(b.slot > localNow(b.zone), 'The visit has already started.', 409)
    must(!takenVisits(db, b.cook_id, b.id).some(t => clash(b.slot, hours, t.slot, t.hours)), 'The cook has another visit too soon after this one.', 409)
    db.run('UPDATE bookings SET hours=? WHERE id=?', hours, b.id)
    changed(db, b, role)
    note(db, b.id, `${names(db, b)[role]} changed the visit to ${hours} hours, which is ${dollars(b.rate_cents * hours)} for the cook.`)
  } },

  /* the conversation */
  message: { in: [...OPEN_STATUSES, 'completed'], run(db, b, role, a) {
    const body = need(a.body, 'message').trim()
    must(body, 'Write a message first.')
    must(role !== 'cook' || !stoppedCook(db, b.cook_id), 'Our team has paused your account, so you can’t write to clients. Write to us instead.', 403)
    say(db, b.id, role, body)
  } },
  read: { in: [...OPEN_STATUSES, 'completed', 'declined', 'cancelled', 'expired'], run(db, b, role, a) {
    db.run(`UPDATE bookings SET ${role}_read=max(${role}_read, ?) WHERE id=?`, need(a.id, 'message'), b.id)
  } },
  report: { in: [...OPEN_STATUSES, 'completed', 'declined', 'cancelled', 'expired'], run(db, b, _r, a, userId) {
    const body = need(a.body, 'description').trim()
    must(body, 'Describe the problem first.')
    db.run('INSERT INTO reports(booking_id,user_id,body) VALUES(?,?,?)', b.id, userId, body)
    tellTeam(db, `New report about visit ${b.id}`)
  } },

  /* the dishes */
  addDish: { in: PLAN, run(db, b, role, a) {
    const usual = a.dish === undefined ? undefined : menuOf(db, b.cook_id).find(d => d.key === a.dish)
    must(a.dish === undefined || usual, 'That dish is no longer on the menu.', 409)
    const name = (usual?.name ?? a.name ?? '').trim()
    must(name, 'Name the dish first.')
    const rows = dishRows(db, b.id)
    must(rows.length < MAX_DISHES, 'That is the most dishes one visit can have.')
    must(!rows.some(d => d.name.toLowerCase() === name.toLowerCase()), `${name} is already on the list.`, 409)
    const risk = dishWarning({ name, ingredients: usual?.ingredients ?? [] }, avoids(b))
    seen([risk], a.sure)
    putDish(db, b, role, usual ?? { name }, a.servings)
    changed(db, b, role)
    note(db, b.id, `${names(db, b)[role]} suggested ${name}${risk ? `. ${WARNED}` : ''}`)
  } },
  agreeDish: { in: PLAN, run(db, b, role, a) {
    sameTerms(b, a)
    const d = dishIn(db, b, need(a.id, 'dish'))
    must(d.by_role !== role, 'The other person has to agree to this one.')
    const risk = dishWarning(dishRows(db, b.id).find(x => x.id === d.id)!, avoids(b))
    seen([risk], a.sure)
    db.run('UPDATE booking_dishes SET agreed=1 WHERE id=?', d.id)
    note(db, b.id, `Agreed: ${d.name}, ${d.servings} servings.${risk ? ` ${WARNED}` : ''}`)
  } },
  servings: { in: PLAN, run(db, b, role, a) {
    const d = dishIn(db, b, need(a.id, 'dish')), n = need(a.servings, 'servings')
    if (n === d.servings) return
    db.run('UPDATE booking_dishes SET servings=?, by_role=?, agreed=0 WHERE id=?', n, role, d.id)
    changed(db, b, role)
  } },
  dropDish: { in: PLAN, run(db, b, role, a) {
    const d = dishIn(db, b, need(a.id, 'dish'))
    db.run('DELETE FROM booking_dishes WHERE id=?', d.id)
    for (const i of db.all('SELECT id, from_dishes FROM items WHERE booking_id=?', b.id)) {
      const from = JSON.parse(i.from_dishes) as number[]
      if (!from.includes(d.id)) continue
      const left = from.filter(x => x !== d.id)
      if (left.length) db.run('UPDATE items SET from_dishes=? WHERE id=?', JSON.stringify(left), i.id)
      else db.run('DELETE FROM items WHERE id=?', i.id)
    }
    changed(db, b, role)
    note(db, b.id, `${names(db, b)[role]} removed ${d.name}`)
  } },

  /* who brings what */
  setOwner: { in: PLAN, run(db, b, role, a) {
    const owner = need(a.owner, 'person')
    let moved = 0
    for (const id of need(a.ids, 'items')) {
      const i = itemIn(db, b, id)
      if (i.owner === owner || i.locked) continue
      db.run(`UPDATE items SET owner=?, state='' WHERE id=?`, owner, id)
      moved++
    }
    if (moved) changed(db, b, role)
  } },
  setQty: { in: PLAN, run(db, b, role, a) {
    const i = itemIn(db, b, need(a.id, 'item')), qty = need(a.qty, 'amount').trim()
    if (qty === i.qty) return
    db.run('UPDATE items SET qty=? WHERE id=?', qty, i.id)
    // An amount that was missing only makes the plan clearer, so a booked visit stays booked.
    if (i.qty || b.status !== 'booked') changed(db, b, role)
    else note(db, b.id, `${names(db, b)[role]} added an amount. ${i.name}: ${qty}`)
  } },
  addItem: { in: PLAN, run(db, b, role, a) {
    const name = need(a.name, 'item').trim()
    must(name, 'Name the item first.')
    must(!db.get('SELECT 1 FROM items WHERE booking_id=? AND name=?', b.id, name), `${name} is already on the list.`, 409)
    must(db.get('SELECT count(*) n FROM items WHERE booking_id=?', b.id)!.n < 150, 'The list is full.')
    if (a.kind === 'ingredient') { const risk = shortWarning([name], avoids(b)); seen([risk && `${name}: ${risk.toLowerCase()}.`], a.sure) }
    // Nobody can tell what a hand-typed tool is used for, so with an allergy it comes from the client's kitchen.
    addItem(db, b, need(a.kind, 'kind'), name, 'client', null, a.kind === 'utensil')
    if (a.qty) db.run('UPDATE items SET qty=? WHERE booking_id=? AND name=?', a.qty.trim(), b.id, name)
    changed(db, b, role)
  } },
  dropItem: { in: PLAN, run(db, b, role, a) {
    db.run('DELETE FROM items WHERE id=?', itemIn(db, b, need(a.id, 'item')).id)
    changed(db, b, role)
  } },
  agreeList: { in: ['planning'], run(db, b, role, a) {
    sameTerms(b, a)
    const dishes = dishRows(db, b.id)
    must(dishes.length && dishes.every(d => d.agreed), 'Agree the dishes first.', 409)
    const risk = planWarnings({ ...avoids(b), dishes, items: itemRows(db, b.id) })
    seen(risk, a.sure)
    db.run(`UPDATE bookings SET ${role}_ok=1 WHERE id=?`, b.id)
    if (!b[`${role}_ok`]) note(db, b.id, `${names(db, b)[role]} agreed to the list of who brings what${risk.length ? `. ${WARNED}` : ''}`)
  } },
  book: { who: 'client', in: ['planning'], run(db, b, _r, a, _u, payMode) {
    sameTerms(b, a)
    must(b.client_ok && b.cook_ok, 'You both need to agree to the list first.', 409)
    must(cookPage(db, b.cook_id), 'This cook isn’t taking bookings right now.', 409)
    const c = db.get('SELECT * FROM clients WHERE user_id=?', b.client_id)!
    must(c.street && c.city && c.state && c.zip, 'Add your street address in your account so the cook can find you.', 422)
    if (payMode !== 'off') savePayment(db, b, a.method, 'saved')
    db.run(`UPDATE bookings SET status='booked', street=?, entry_notes=?, city=?, state=?, zip=?, door=? WHERE id=?`, `${c.street}, ${c.city}, ${c.state} ${c.zip}`, c.entry_notes, c.city, c.state, c.zip, newDoor(), b.id)
    // Whoever books a visit for tomorrow doesn't need to hear about it a minute later.
    if (hoursUntil(b.slot, b.zone) < 24) db.run('UPDATE bookings SET reminded=max(reminded,1) WHERE id=?', b.id)
    note(db, b.id, `Booked for ${longSlot(b.slot, b.hours)}.`)
  } },

  /* regular visits */
  regular: { who: 'client', in: ['booked', 'completed'], run(db, b, _r, a) {
    const every = need(a.every, 'how often')
    must(!seriesOf(db, b.client_id, b.cook_id), 'You already have regular visits with this cook.', 409)
    must(cookPage(db, b.cook_id), 'This cook isn’t taking bookings right now.', 409)
    db.run('INSERT INTO series(client_id,cook_id,base_id,every,slot) VALUES(?,?,?,?,?)', b.client_id, b.cook_id, b.id, every, b.slot)
    note(db, b.id, `${names(db, b).client} asks for this visit ${everyText(every)}`)
  } },
  agreeRegular: { who: 'cook', in: ['booked', 'completed'], run(db, b) {
    approved(db, b)
    const s = seriesOf(db, b.client_id, b.cook_id)
    must(s?.status === 'asked', 'There is nothing to answer any more.', 409)
    db.run(`UPDATE series SET status='on' WHERE id=?`, s.id)
    note(db, b.id, `${names(db, b).cook} agreed to come ${everyText(s.every)}`)
  } },
  /** Takes back or refuses the request, or ends the regular visits. Visits that are already booked stay. */
  stopRegular: { in: [...PLAN, 'completed'], run(db, b, role) {
    const s = seriesOf(db, b.client_id, b.cook_id)
    must(s, 'The regular visits have already stopped.', 409)
    db.run(`UPDATE series SET status='stopped' WHERE id=?`, s.id)
    note(db, b.id, s.status === 'asked' ? (role === 'cook' ? `${names(db, b).cook} can’t come ${everyText(s.every)}` : `${names(db, b).client} took back the request for regular visits`) : `${names(db, b)[role]} ended the regular visits. Visits that are already booked stay.`)
  } },

  /* before, during and after the visit */
  /** Everything this person brings is there. Swaps stay marked as swaps. */
  allReady: { in: ['booked'], run(db, b, role) { db.run("UPDATE items SET state='have' WHERE booking_id=? AND owner=? AND state IN ('','missing')", b.id, role) } },
  itemState: { in: ['booked'], run(db, b, role, a) {
    const i = itemIn(db, b, need(a.id, 'item')), state = need(a.state, 'state')
    must(i.owner === role, 'Only the person bringing an item can tick it off.', 403)
    db.run('UPDATE items SET state=? WHERE id=?', state, i.id)
    if (state === 'missing' && i.state !== 'missing') note(db, b.id, `${names(db, b)[role]} couldn’t get ${i.name}. Agree on a swap or drop the dish.`)
    if (state === 'swapped' && i.state !== 'swapped') note(db, b.id, `${names(db, b)[role]} has a swap for ${i.name}. Say what it is here.`)
  } },
  check: { in: ['booked'], run(db, b, role, a) {
    const c = CHECKLIST.find(x => x.key === a.key)
    must(c && c.who === role, 'That line belongs to the other person.', 403)
    const on = new Set<string>(JSON.parse(b.checks))
    if (a.on) on.add(c.key); else on.delete(c.key)
    db.run('UPDATE bookings SET checks=? WHERE id=?', JSON.stringify([...on]), b.id)
  } },
  /* the door */
  onWay: { who: 'cook', in: ['booked'], run(db, b) {
    must(hoursUntil(b.slot, b.zone) <= WAY_HOURS, `You can do this from ${WAY_HOURS} hours before the visit.`, 409)
    must(!b.way_at && !b.in_at, 'You already did this.', 409)
    db.run('UPDATE bookings SET way_at=? WHERE id=?', nowIso(), b.id)
    note(db, b.id, `${names(db, b).cook} is on the way`)
  } },
  arrive: { who: 'cook', in: ['booked'], run(db, b) {
    must(hoursUntil(b.slot, b.zone) <= CHECK_IN_HOURS, `You can check in from ${CHECK_IN_HOURS} hour before the visit.`, 409)
    must(!b.in_at, 'You already checked in.', 409)
    db.run('UPDATE bookings SET in_at=? WHERE id=?', nowIso(), b.id)
    note(db, b.id, `${names(db, b).cook} arrived`)
  } },
  leave: { who: 'cook', in: ['booked', 'completed'], run(db, b) {
    must(b.in_at, 'Check in first.', 409)
    must(!b.out_at, 'You already checked out.', 409)
    db.run('UPDATE bookings SET out_at=? WHERE id=?', nowIso(), b.id)
    note(db, b.id, `${names(db, b).cook} left`)
  } },
  /** Takes back the last of the three steps, for a tap by mistake. */
  undoArrival: { who: 'cook', in: ['booked'], run(db, b) {
    const last = b.out_at ? 'out_at' : b.in_at ? 'in_at' : b.way_at ? 'way_at' : null
    must(last, 'There is nothing to take back.', 409)
    db.run(`UPDATE bookings SET ${last}=NULL WHERE id=?`, b.id)
    note(db, b.id, `${names(db, b).cook} took that back: ${last === 'out_at' ? 'still there' : last === 'in_at' ? 'not there yet' : 'not on the way yet'}`)
  } },
  complete: { who: 'cook', in: ['booked'], run(db, b) {
    must(localNow(b.zone) >= b.slot, 'You can finish the visit once it has started.', 409)
    const done = JSON.parse(b.checks) as string[]
    must(CHECKLIST.filter(c => c.stage === 'finish').every(c => done.includes(c.key)), 'Tick everything under “Before you leave” first.', 409)
    db.run(`UPDATE bookings SET status='completed', out_at=CASE WHEN in_at IS NULL THEN NULL ELSE coalesce(out_at,?) END WHERE id=?`, nowIso(), b.id)
    paymentDue(db, b.id)
    note(db, b.id, 'The visit is finished. Enjoy the food!')
  } },
  /** Tries again after a payment failed, with the same method or another one. */
  tip: { who: 'client', in: ['completed'], run(db, b, _r, a, _u, payMode) {
    must(payMode !== 'off', 'Payment isn’t set up yet.', 409)
    addTip(db, b, need(a.cents, 'amount'), a.method)
  } },
  pay: { who: 'client', in: ['completed', 'cancelled'], run(db, b, _r, a) {
    must(paymentOf(db, b.id, 'client')?.status === 'failed', 'There is nothing to pay for this visit.', 409)
    payAgain(db, b, a.method)
  } },
  /** What a cook wants to remember about this kitchen. Nobody else can read it, and an empty one is deleted. */
  kitchenNote: { who: 'cook', in: ['booked', 'completed'], run(db, b, _r, a) {
    const body = need(a.body, 'note').trim()
    must(!stoppedCook(db, b.cook_id), 'Our team has paused your account. Write to us.', 403)
    must(body.length <= 1000, 'Keep the note under 1,000 characters.')
    if (body) db.run('INSERT INTO kitchen_notes(cook_id,client_id,body) VALUES(?1,?2,?3) ON CONFLICT DO UPDATE SET body=?3, at=CURRENT_TIMESTAMP', b.cook_id, b.client_id, body)
    else db.run('DELETE FROM kitchen_notes WHERE cook_id=? AND client_id=?', b.cook_id, b.client_id)
  } },
  /** How the visit went, for the team only. Sending it again replaces the first one. */
  feedback: { who: 'cook', in: ['completed'], run(db, b, _r, a) {
    const went = need(a.key, 'answer') as Went
    must(Object.hasOwn(WENT, went), 'Choose how it went first.')
    const was = db.get('SELECT went FROM visit_feedback WHERE booking_id=?', b.id)?.went
    db.run('INSERT INTO visit_feedback(booking_id,went,body) VALUES(?1,?2,?3) ON CONFLICT DO UPDATE SET went=?2, body=?3, at=CURRENT_TIMESTAMP', b.id, went, (a.body ?? '').trim())
    if (went === 'never' && was !== went) tellTeam(db, `A cook doesn’t want to go back after visit ${b.id}`)
  } },
  /** One review for each finished visit. Sending it again replaces the first one. */
  review: { who: 'client', in: ['completed'], run(db, b, _r, a) {
    const stars = need(a.stars, 'stars'), first = !db.get('SELECT 1 FROM reviews WHERE booking_id=?', b.id)
    db.run(`INSERT INTO reviews(booking_id,cook_id,stars,body) VALUES(?1,?2,?3,?4)
      ON CONFLICT DO UPDATE SET stars=?3, body=?4, reply='', looked=CASE WHEN hidden<>'' THEN 'open' ELSE '' END, ask=CASE WHEN hidden<>'' THEN ask ELSE '' END`, b.id, b.cook_id, stars, (a.body ?? '').trim())
    if (first) note(db, b.id, `${names(db, b).client} left a review`)
  } },
  /** The cook's public answer to a review. An empty one takes it back. */
  replyReview: { who: 'cook', in: ['completed'], run(db, b, _r, a) {
    must(db.get("SELECT 1 FROM reviews WHERE booking_id=? AND hidden=''", b.id), 'There is no review to answer.', 409)
    db.run('UPDATE reviews SET reply=? WHERE booking_id=?', (a.body ?? '').trim(), b.id)
  } },
  /** The cook asks the team to look at a review. It stays public until the team decides. */
  askReview: { who: 'cook', in: ['completed'], run(db, b, _r, a) {
    const body = need(a.body, 'reason').trim(), r = db.get('SELECT looked FROM reviews WHERE booking_id=?', b.id)
    must(body, 'Say what is wrong with it first.')
    must(r && !r.looked, 'The team already knows about this review.', 409)
    db.run("UPDATE reviews SET ask=?, looked='open' WHERE booking_id=?", body, b.id)
    tellTeam(db, 'A cook asks you to look at a review')
  } },
}

export function act(db: Db, userId: number, id: number, action: string, args: Args, payMode: PayMode) {
  const rule = Object.hasOwn(ACTIONS, action) ? ACTIONS[action]! : null
  must(rule, 'Unknown action.', 404)
  // Outside the transaction, so a visit that has just expired stays expired when the action is refused.
  load(db, userId, id)
  db.tx(() => {
    const { b, role } = load(db, userId, id)
    must(!rule.who || rule.who === role, `Only the ${rule.who} can do that.`, 403)
    must(rule.in.includes(b.status), 'This visit has moved on. Look at where it stands now.', 409)
    rule.run(db, b, role, args, userId, payMode)
    alertOther(db, id, role, action, names(db, b)[role])
  })
  if (action === 'agreeRegular') topUp(db, payMode)
}

/** Today's booked visits, each in its own time zone, and older ones that nobody finished. Those that need a look come first. */
export function today(db: Db): TodayVisit[] {
  const rank = { overdue: 0, late: 1, '': 2 }
  return db.all(`SELECT b.*, k.name cook, k.email, u.name who FROM bookings b JOIN users k ON k.id=b.cook_id JOIN users u ON u.id=b.client_id WHERE b.status IN ('booked','completed') AND b.slot IS NOT NULL AND b.slot<? ORDER BY b.slot DESC LIMIT 300`, addDays(slotDate(localNow('America/New_York')), 1) + 'T')
    .filter(b => slotDate(b.slot) === slotDate(localNow(b.zone)) || (b.status === 'booked' && hoursUntil(b.slot, b.zone) < 0)).map((b): TodayVisit => {
      const since = -hoursUntil(b.slot, b.zone), done = b.status === 'completed' || !!b.out_at
      return { id: b.id, cook: b.cook, cookEmail: b.email, client: publicName(b.who), slot: b.slot, hours: b.hours, zone: b.zone, place: `${b.city}, ${b.state}`, done, arrival: { code: '', wayAt: b.way_at, inAt: b.in_at, outAt: b.out_at },
        worry: done ? '' : since > b.hours + OVERDUE_HOURS ? 'overdue' : !b.in_at && since > LATE_HOURS ? 'late' : '' }
    }).sort((a, b) => rank[a.worry] - rank[b.worry] || a.slot.localeCompare(b.slot))
}

/** Ends everything still open when someone closes their account. */
export function cancelAll(db: Db, userId: number, role: Role, payMode: PayMode) {
  if (role === 'client' && payMode !== 'off') for (const b of db.all(`SELECT * FROM bookings WHERE client_id=? AND status IN ('planning','booked')`, userId)) must(!lateOf(db, b)?.now, 'You have a visit very soon. Cancel it first, so that you see what it costs.', 409)
  db.run(`UPDATE series SET status='stopped' WHERE ${role}_id=?`, userId)
  for (const b of db.all(`SELECT * FROM bookings WHERE ${role}_id=? AND status IN ('requested','countered','planning','booked')`, userId)) {
    ACTIONS.cancel!.run(db, b, role, {}, userId, 'off')
    alertOther(db, b.id, role, 'cancel', names(db, b)[role])
  }
}
