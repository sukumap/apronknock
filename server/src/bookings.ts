import {
  ALLERGENS, BASE_UTENSILS, CHECKLIST, MAX_OFFERS, OPEN_STATUSES, VISIT_HOURS, addDays, localNow, longSlot, other, shortSlot, slotDate, turnOf,
} from '@cook/shared'
import type { Booking, BookingDish, BookingStatus, BookingSummary, Item, ItemState, Role, Slot } from '@cook/shared'
import { cookPage, dishesOf, openSlots, publicName } from './cooks.ts'
import type { Db, Row } from './db.ts'
import { Oops, must } from './errors.ts'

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
    return { ...b, status: 'expired' }
  }
  if (b.status === 'booked' && slotDate(localNow(b.zone)) > addDays(slotDate(b.slot), 1)) {
    db.run(`UPDATE bookings SET status='completed' WHERE id=?`, b.id)
    return { ...b, status: 'completed' }
  }
  return b
}

const dishRows = (db: Db, id: number): BookingDish[] =>
  db.all('SELECT b.*, d.photo FROM booking_dishes b LEFT JOIN dishes d ON d.id=b.dish_id WHERE b.booking_id=? ORDER BY b.id', id)
    .map(d => ({ id: d.id, name: d.name, photo: d.photo, servings: d.servings, by: d.by_role, agreed: !!d.agreed }))
const itemRows = (db: Db, id: number): Item[] =>
  db.all('SELECT * FROM items WHERE booking_id=? ORDER BY kind, id', id)
    .map(i => ({ id: i.id, kind: i.kind, name: i.name, qty: i.qty, owner: i.owner, locked: !!i.locked, state: i.state }))

function load(db: Db, userId: number, id: number): { b: Row; role: Role } {
  const b = db.get('SELECT * FROM bookings WHERE id=? AND (client_id=? OR cook_id=?)', id, userId, userId)
  if (!b) throw new Oops(404, 'We couldn’t find that visit.')
  return { b: expire(db, b), role: b.client_id === userId ? 'client' : 'cook' }
}

function summary(db: Db, b: Row, role: Role): BookingSummary {
  const n = names(db, b)
  return {
    id: b.id, status: b.status, with: n[other(role)], slot: b.slot, offered: JSON.parse(b.offered), counter: b.counter, city: b.city, state: b.state,
    unread: db.get('SELECT count(*) n FROM messages WHERE booking_id=? AND id>? AND by_role IS NOT ?', b.id, b[`${role}_read`], role)!.n,
    turn: turnOf({ status: b.status, dishes: dishRows(db, b.id), agreed: { client: !!b.client_ok, cook: !!b.cook_ok } }),
  }
}

export function view(db: Db, userId: number, id: number): Booking {
  const { b, role } = load(db, userId, id)
  const n = names(db, b)
  // The street address is private until there is a booked visit to go to.
  const showAddress = role === 'client' || b.status === 'booked'
  return {
    ...summary(db, b, role), role, clientName: n.client, cookName: n.cook, cookId: b.cook_id, people: b.people,
    allergens: JSON.parse(b.allergens), avoid: b.avoid, hasAllergy: !!b.has_allergy, rateCents: b.rate_cents, hours: b.hours, zone: b.zone,
    street: showAddress ? b.street : null, entryNotes: showAddress ? b.entry_notes : null,
    dishes: dishRows(db, id), items: itemRows(db, id), agreed: { client: !!b.client_ok, cook: !!b.cook_ok }, terms: b.terms,
    checks: JSON.parse(b.checks),
    messages: db.all('SELECT * FROM messages WHERE booking_id=? ORDER BY id', id).map(m => ({ id: m.id, by: m.by_role, body: m.body, at: `${m.at.replace(' ', 'T')}Z` })),
    alternatives: role === 'cook' && b.status === 'requested' ? openSlots(db, b.cook_id, b.zone).filter(s => !JSON.parse(b.offered).includes(s)) : [],
  }
}

export const list = (db: Db, userId: number, role: Role): BookingSummary[] =>
  db.all(`SELECT * FROM bookings WHERE ${role}_id=? ORDER BY id DESC LIMIT 200`, userId).map(b => summary(db, expire(db, b), role))
    .sort((a, b) => Number(OPEN_STATUSES.includes(b.status)) - Number(OPEN_STATUSES.includes(a.status)))

export interface NewRequest { cookId: number; slots: Slot[]; people: number; noAllergies: boolean; allergens: string[]; avoid: string; message: string }
export function request(db: Db, clientId: number, r: NewRequest): number {
  const cook = cookPage(db, r.cookId)
  must(cook, 'This cook isn’t taking bookings right now.', 404)
  const slots = [...new Set(r.slots)].sort()
  must(slots.length > 0 && slots.length <= MAX_OFFERS, `Choose between one and ${MAX_OFFERS} times.`)
  must(slots.every(s => cook.open.includes(s)), 'One of those times is no longer open. Choose again.', 409)
  const allergens = ALLERGENS.filter(a => r.allergens.includes(a))
  must(r.noAllergies !== (allergens.length > 0 || r.avoid.trim() !== ''), 'Tell the cook about allergies, or choose “No allergies”.')
  const place = db.get('SELECT * FROM clients WHERE user_id=?', clientId)!
  must(place.city && place.state, 'Add your town and state first.')
  must(!db.get(`SELECT 1 FROM bookings WHERE client_id=? AND cook_id=? AND status IN ('requested','countered')`, clientId, r.cookId),
    `You already have a request waiting with ${cook.name}`, 409)
  return db.tx(() => {
    const id = db.insert(`INSERT INTO bookings(client_id,cook_id,offered,zone,people,allergens,avoid,has_allergy,rate_cents,hours,city,state)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`, clientId, r.cookId, JSON.stringify(slots), cook.zone, r.people, JSON.stringify(allergens), r.avoid.trim(),
      r.noAllergies ? 0 : 1, cook.rateCents, VISIT_HOURS, place.city, place.state)
    note(db, id, `New request with ${slots.length} time${slots.length > 1 ? 's' : ''} to choose from.`)
    if (r.message.trim()) say(db, id, 'client', r.message.trim())
    db.run('UPDATE bookings SET client_read=(SELECT max(id) FROM messages) WHERE id=?', id)
    return id
  })
}

/** Dishes or items changed, so both people have to agree again, and a booked visit goes back to planning. */
function changed(db: Db, b: Row) {
  db.run(`UPDATE bookings SET client_ok=0, cook_ok=0, terms=terms+1, status='planning' WHERE id=?`, b.id)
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

/** Settles the time and starts planning. */
function settle(db: Db, b: Row, slot: Slot) {
  must(slot > localNow(b.zone), 'That time has already passed.', 409)
  must(!db.get(`SELECT 1 FROM bookings WHERE cook_id=? AND slot=? AND status IN ('planning','booked')`, b.cook_id, slot), 'The cook already has a visit at that time.', 409)
  db.run(`UPDATE bookings SET status='planning', slot=?, counter=NULL WHERE id=?`, slot, b.id)
  for (const u of BASE_UTENSILS) addItem(db, b, 'utensil', u.name, u.owner, null, u.touchesFood)
  note(db, b.id, `Time agreed: ${longSlot(slot)}.`)
}

type Args = {
  slot?: Slot; body?: string; dishId?: number; name?: string; servings?: number; id?: number; ids?: number[]; owner?: Role
  kind?: 'ingredient' | 'utensil'; qty?: string; state?: ItemState; key?: string; on?: boolean; terms?: number
}
interface Rule { who?: Role; in: BookingStatus[]; run(db: Db, b: Row, role: Role, a: Args, userId: number): void }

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
/** Stops someone agreeing to a list that changed after they last saw it. */
const sameTerms = (b: Row, a: Args) => must(a.terms === b.terms, 'The plan just changed. Check it again first.', 409)

export const ACTIONS: Record<string, Rule> = {
  /* the time */
  accept: { who: 'cook', in: ['requested'], run(db, b, _r, a) {
    const slot = need(a.slot, 'time')
    must((JSON.parse(b.offered) as Slot[]).includes(slot), 'Choose one of the offered times.')
    settle(db, b, slot)
  } },
  counter: { who: 'cook', in: ['requested'], run(db, b, _r, a) {
    const slot = need(a.slot, 'time')
    must(openSlots(db, b.cook_id, b.zone).includes(slot), 'Suggest one of your open times.')
    db.run(`UPDATE bookings SET status='countered', counter=? WHERE id=?`, slot, b.id)
    note(db, b.id, `${names(db, b).cook} suggests ${longSlot(slot)} instead`)
  } },
  acceptCounter: { who: 'client', in: ['countered'], run(db, b) { settle(db, b, b.counter) } },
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
  cancel: { in: ['requested', 'countered', 'planning', 'booked'], run(db, b, role) {
    db.run(`UPDATE bookings SET status='cancelled' WHERE id=?`, b.id)
    note(db, b.id, `${names(db, b)[role]} cancelled this visit`)
  } },

  /* the conversation */
  message: { in: [...OPEN_STATUSES, 'completed'], run(db, b, role, a) {
    const body = need(a.body, 'message').trim()
    must(body, 'Write a message first.')
    say(db, b.id, role, body)
  } },
  read: { in: [...OPEN_STATUSES, 'completed', 'declined', 'cancelled', 'expired'], run(db, b, role, a) {
    db.run(`UPDATE bookings SET ${role}_read=max(${role}_read, ?) WHERE id=?`, need(a.id, 'message'), b.id)
  } },
  report: { in: [...OPEN_STATUSES, 'completed', 'declined', 'cancelled', 'expired'], run(db, b, _r, a, userId) {
    const body = need(a.body, 'description').trim()
    must(body, 'Describe the problem first.')
    db.run('INSERT INTO reports(booking_id,user_id,body) VALUES(?,?,?)', b.id, userId, body)
  } },

  /* the dishes */
  addDish: { in: PLAN, run(db, b, role, a) {
    const usual = a.dishId === undefined ? undefined : dishesOf(db, b.cook_id).find(d => d.id === a.dishId)
    must(a.dishId === undefined || usual, 'That dish is no longer on the cook’s list.', 409)
    const name = (usual?.name ?? a.name ?? '').trim()
    must(name, 'Name the dish first.')
    const rows = dishRows(db, b.id)
    must(rows.length < 12, 'That is the most dishes one visit can have.')
    must(!rows.some(d => d.name.toLowerCase() === name.toLowerCase()), `${name} is already on the list.`, 409)
    const id = db.insert('INSERT INTO booking_dishes(booking_id,dish_id,name,servings,by_role) VALUES(?,?,?,?,?)', b.id, usual?.id ?? null, name, a.servings ?? b.people, role)
    for (const x of usual?.ingredients ?? []) addItem(db, b, 'ingredient', x, 'client', id)
    for (const x of usual?.utensils ?? []) addItem(db, b, 'utensil', x, 'client', id, true)
    changed(db, b)
    note(db, b.id, `${names(db, b)[role]} suggested ${name}`)
  } },
  agreeDish: { in: PLAN, run(db, b, role, a) {
    sameTerms(b, a)
    const d = dishIn(db, b, need(a.id, 'dish'))
    must(d.by_role !== role, 'The other person has to agree to this one.')
    db.run('UPDATE booking_dishes SET agreed=1 WHERE id=?', d.id)
    note(db, b.id, `Agreed: ${d.name}, ${d.servings} servings.`)
  } },
  servings: { in: PLAN, run(db, b, role, a) {
    const d = dishIn(db, b, need(a.id, 'dish')), n = need(a.servings, 'servings')
    if (n === d.servings) return
    db.run('UPDATE booking_dishes SET servings=?, by_role=?, agreed=0 WHERE id=?', n, role, d.id)
    changed(db, b)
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
    changed(db, b)
    note(db, b.id, `${names(db, b)[role]} removed ${d.name}`)
  } },

  /* who brings what */
  setOwner: { in: PLAN, run(db, b, _r, a) {
    const owner = need(a.owner, 'person')
    let moved = 0
    for (const id of need(a.ids, 'items')) {
      const i = itemIn(db, b, id)
      if (i.owner === owner || i.locked) continue
      db.run(`UPDATE items SET owner=?, state='' WHERE id=?`, owner, id)
      moved++
    }
    if (moved) changed(db, b)
  } },
  setQty: { in: PLAN, run(db, b, _r, a) {
    const i = itemIn(db, b, need(a.id, 'item')), qty = need(a.qty, 'amount').trim()
    if (qty === i.qty) return
    db.run('UPDATE items SET qty=? WHERE id=?', qty, i.id)
    changed(db, b)
  } },
  addItem: { in: PLAN, run(db, b, _r, a) {
    const name = need(a.name, 'item').trim()
    must(name, 'Name the item first.')
    must(!db.get('SELECT 1 FROM items WHERE booking_id=? AND name=?', b.id, name), `${name} is already on the list.`, 409)
    must(db.get('SELECT count(*) n FROM items WHERE booking_id=?', b.id)!.n < 150, 'The list is full.')
    // Nobody can tell what a hand-typed tool is used for, so with an allergy it comes from the client's kitchen.
    addItem(db, b, need(a.kind, 'kind'), name, 'client', null, a.kind === 'utensil')
    if (a.qty) db.run('UPDATE items SET qty=? WHERE booking_id=? AND name=?', a.qty.trim(), b.id, name)
    changed(db, b)
  } },
  dropItem: { in: PLAN, run(db, b, _r, a) {
    db.run('DELETE FROM items WHERE id=?', itemIn(db, b, need(a.id, 'item')).id)
    changed(db, b)
  } },
  agreeList: { in: ['planning'], run(db, b, role, a) {
    sameTerms(b, a)
    const dishes = dishRows(db, b.id)
    must(dishes.length && dishes.every(d => d.agreed), 'Agree the dishes first.', 409)
    db.run(`UPDATE bookings SET ${role}_ok=1 WHERE id=?`, b.id)
    if (!b[`${role}_ok`]) note(db, b.id, `${names(db, b)[role]} agreed to the list of who brings what`)
  } },
  book: { who: 'client', in: ['planning'], run(db, b, _r, a) {
    sameTerms(b, a)
    must(b.client_ok && b.cook_ok, 'You both need to agree to the list first.', 409)
    must(cookPage(db, b.cook_id), 'This cook isn’t taking bookings right now.', 409)
    const c = db.get('SELECT * FROM clients WHERE user_id=?', b.client_id)!
    must(c.street && c.city && c.state && c.zip, 'Add your street address in your account so the cook can find you.', 422)
    db.run(`UPDATE bookings SET status='booked', street=?, entry_notes=?, city=?, state=? WHERE id=?`, `${c.street}, ${c.city}, ${c.state} ${c.zip}`, c.entry_notes, c.city, c.state, b.id)
    note(db, b.id, `Booked for ${longSlot(b.slot)}.`)
  } },

  /* before, during and after the visit */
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
  complete: { who: 'cook', in: ['booked'], run(db, b) {
    must(localNow(b.zone) >= b.slot, 'You can finish the visit once it has started.', 409)
    const done = JSON.parse(b.checks) as string[]
    must(CHECKLIST.filter(c => c.stage === 'finish').every(c => done.includes(c.key)), 'Tick everything under “Before you leave” first.', 409)
    db.run(`UPDATE bookings SET status='completed' WHERE id=?`, b.id)
    note(db, b.id, 'The visit is finished. Enjoy the food!')
  } },
}

export function act(db: Db, userId: number, id: number, action: string, args: Args) {
  const rule = Object.hasOwn(ACTIONS, action) ? ACTIONS[action]! : null
  must(rule, 'Unknown action.', 404)
  // Outside the transaction, so a visit that has just expired stays expired when the action is refused.
  load(db, userId, id)
  db.tx(() => {
    const { b, role } = load(db, userId, id)
    must(!rule.who || rule.who === role, `Only the ${rule.who} can do that.`, 403)
    must(rule.in.includes(b.status), 'This visit has moved on. Look at where it stands now.', 409)
    rule.run(db, b, role, args, userId)
  })
  return view(db, userId, id)
}

/** Ends everything still open when someone closes their account. */
export function cancelAll(db: Db, userId: number, role: Role) {
  for (const b of db.all(`SELECT * FROM bookings WHERE ${role}_id=? AND status IN ('requested','countered','planning','booked')`, userId)) ACTIONS.cancel!.run(db, b, role, {}, userId)
}
