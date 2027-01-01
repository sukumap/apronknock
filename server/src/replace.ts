import { MAX_ASKED, REPLACE_HOURS, hoursUntil, localNow, longSlot, slotDate } from '@cook/shared'
import type { CookAsk, Replacement } from '@cook/shared'
import { cookPage, openSlots, publicName } from './cooks.ts'
import type { Db, Row } from './db.ts'
import { tell } from './email.ts'
import { must } from './errors.ts'
import { milesBetween } from './places.ts'
import { totalOf } from './payments.ts'

/**
 * A cook cancelled a booked visit, so cooks nearby who are free at that time are asked if they can come.
 * They see the town, the time and the dishes, but not who the client is. Nothing is booked until the client has seen the new price and chosen.
 */
const nameOf = (db: Db, id: number) => publicName(db.get('SELECT name FROM users WHERE id=?', id)!.name)
const dishNames = (db: Db, id: number) => db.all('SELECT name FROM booking_dishes WHERE booking_id=? ORDER BY id', id).map(d => d.name as string)
/** The day itself counts too. Clients can't book for today, but a cook who is asked can say yes. */
const isFree = (db: Db, cookId: number, b: Row) => openSlots(db, cookId, b.zone, b.hours, 0, [slotDate(b.slot)]).includes(b.slot)
const isOpen = (b: Row) => b.status === 'cancelled' && b.next_id === null && !!b.slot && b.slot > localNow(b.zone)

export function askOthers(db: Db, b: Row) {
  if (hoursUntil(b.slot, b.zone) < REPLACE_HOURS) return
  const wanted = dishNames(db, b.id).map(n => n.toLowerCase())
  const near = db.all(`SELECT c.user_id id FROM cooks c JOIN users u ON u.id=c.user_id WHERE u.deleted=0 AND c.check_status='clear' AND c.suspended=0 AND c.paused=0 AND c.zone=? AND c.user_id<>?`, b.zone, b.cook_id).flatMap(({ id }) => {
    const k = cookPage(db, id, false, b.zip)
    if (!k || (k.miles === null ? k.state !== b.state : k.miles > (k.radius || 50)) || !isFree(db, id, b)) return []
    const menu = new Set(k.menu.map(d => d.name.toLowerCase())), can = wanted.filter(n => menu.has(n)).length
    // Somebody who makes none of these dishes is no help, and the cook who is asked says whether the rest is fine.
    return wanted.length && !can ? [] : [{ id, can, stars: k.rating?.stars ?? 0, miles: k.miles ?? 99, rate: k.rateCents }]
  }).sort((x, y) => y.can - x.can || y.stars - x.stars || x.miles - y.miles).slice(0, MAX_ASKED)
  for (const k of near) {
    db.run('INSERT INTO asks(booking_id,cook_id,rate_cents) VALUES(?,?,?)', b.id, k.id, k.rate)
    tell(db, k.id, 'visits', 'A visit near you needs another cook. Can you take it?', '/visits')
  }
  db.insert('INSERT INTO messages(booking_id,by_role,body) VALUES(?,NULL,?)', b.id, near.length ? `We asked ${near.length} other cook${near.length > 1 ? 's' : ''} nearby to take this visit.` : 'We found no other cook nearby who is free at this time.')
}

/** What the client sees on the visit that was cancelled. */
export function replacementOf(db: Db, b: Row): Replacement | null {
  const asks = db.all('SELECT * FROM asks WHERE booking_id=? ORDER BY at, cook_id', b.id)
  if (!asks.length) return null
  const open = isOpen(b)
  return {
    asked: asks.length, open, waiting: open ? asks.filter(a => a.status === 'asked').length : 0, nextId: b.next_id || null,
    offers: !open ? [] : asks.filter(a => a.status === 'yes').flatMap(a => {
      const k = cookPage(db, a.cook_id, false, b.zip)
      return k ? [{ id: k.id, name: k.name, face: k.face, rating: k.rating, miles: k.miles, totalCents: totalOf({ rate_cents: a.rate_cents, hours: b.hours }) }] : []
    }),
  }
}

/** The visits this cook is asked to take over. */
export const asksFor = (db: Db, cookId: number): CookAsk[] =>
  db.all(`SELECT a.status said, a.rate_cents rate, b.* FROM asks a JOIN bookings b ON b.id=a.booking_id WHERE a.cook_id=? AND a.status IN ('asked','yes') AND b.status='cancelled' AND b.next_id IS NULL ORDER BY b.slot`, cookId).filter(isOpen)
    .map(b => ({ id: b.id, slot: b.slot, hours: b.hours, place: `${b.city}, ${b.state}`, miles: milesBetween(db.get('SELECT zip FROM cooks WHERE user_id=?', cookId)!.zip, b.zip), people: b.people, dishes: dishNames(db, b.id), allergies: !!b.has_allergy, earnCents: b.rate * b.hours, said: b.said === 'yes' }))

export function answerAsk(db: Db, cookId: number, id: number, yes: boolean) {
  db.tx(() => {
    const a = db.get('SELECT status FROM asks WHERE booking_id=? AND cook_id=?', id, cookId), b = db.get('SELECT * FROM bookings WHERE id=?', id)
    must(a && b, 'We couldn’t find that visit.', 404)
    must(isOpen(b) && a.status !== 'no', 'This visit doesn’t need a cook any more.', 409)
    if (yes) {
      must(cookPage(db, cookId), 'You can’t take new visits until your approval is complete. Look at your Approval page.', 403)
      must(isFree(db, cookId, b), 'You aren’t free at this time any more. Look at your open hours.', 409)
    }
    if (yes && a.status === 'yes') return
    db.run('UPDATE asks SET status=? WHERE booking_id=? AND cook_id=?', yes ? 'yes' : 'no', id, cookId)
    const left = db.get("SELECT count(*) n FROM asks WHERE booking_id=? AND status IN ('asked','yes')", id)!.n
    if (yes) tell(db, b.client_id, 'visits', `${nameOf(db, cookId)} can take your cancelled visit. See the price and choose`, `/visits/${id}`)
    else if (!left) tell(db, b.client_id, 'visits', 'None of the cooks we asked can take your cancelled visit', `/visits/${id}`)
  })
}

/** Ends the asking. Cooks who said yes hear that they aren't needed. */
export function closeAsks(db: Db, id: number, next: number, except = 0) {
  db.run('UPDATE bookings SET next_id=? WHERE id=?', next, id)
  for (const a of db.all("SELECT cook_id FROM asks WHERE booking_id=? AND status='yes' AND cook_id<>?", id, except)) tell(db, a.cook_id, 'visits', 'A visit you offered to take doesn’t need you any more', '/visits')
}
export const noCook = (db: Db, b: Row) => { must(isOpen(b) && db.get('SELECT 1 FROM asks WHERE booking_id=?', b.id), 'There is nothing to answer any more.', 409); closeAsks(db, b.id, 0) }

/** The client chose a cook who said yes. The plan moves over with the price they saw. The new cook still checks the allergies and the list, and only then the client books. */
export function pickCook(db: Db, b: Row, cookId: number) {
  must(isOpen(b), 'This visit has moved on. Look at where it stands now.', 409)
  const a = db.get("SELECT rate_cents FROM asks WHERE booking_id=? AND cook_id=? AND status='yes'", b.id, cookId)
  must(a && cookPage(db, cookId) && isFree(db, cookId, b), 'This cook can’t come any more.', 409)
  const id = db.insert(`INSERT INTO bookings(client_id,cook_id,status,offered,slot,zone,people,allergens,avoid,has_allergy,rate_cents,hours,city,state,client_ok,zip)
    VALUES(?,?,'planning',?,?,?,?,?,?,?,?,?,?,?,1,?)`, b.client_id, cookId, JSON.stringify([b.slot]), b.slot, b.zone, b.people, b.allergens, b.avoid, b.has_allergy, a.rate_cents, b.hours, b.city, b.state, b.zip)
  copyPlan(db, b.id, id, 'client', !b.has_allergy)
  db.insert('INSERT INTO messages(booking_id,by_role,body) VALUES(?,NULL,?)', id, `${nameOf(db, cookId)} takes over a cancelled visit: ${longSlot(b.slot, b.hours)}. The dishes and the list came along. Check them, then agree.`)
  db.run('UPDATE bookings SET client_read=(SELECT max(id) FROM messages) WHERE id=?', id)
  closeAsks(db, b.id, id, cookId)
  tell(db, cookId, 'visits', `${nameOf(db, b.client_id)} chose you for a visit. Check the plan and agree to it`, `/visits/${id}`)
}

/** Copies the dishes and the list of one visit to another. Without `by`, each dish keeps the person who suggested it. */
export function copyPlan(db: Db, from: number, to: number, by: 'client' | null, agreed: boolean) {
  const now = new Map<number, number>()
  for (const d of db.all('SELECT * FROM booking_dishes WHERE booking_id=? ORDER BY id', from))
    now.set(d.id, db.insert('INSERT INTO booking_dishes(booking_id,dish_id,menu,name,servings,by_role,agreed) VALUES(?,?,?,?,?,?,?)', to, d.dish_id, d.menu, d.name, d.servings, by ?? d.by_role, Number(agreed)))
  for (const i of db.all('SELECT * FROM items WHERE booking_id=? ORDER BY id', from))
    db.run('INSERT INTO items(booking_id,kind,name,qty,owner,locked,from_dishes) VALUES(?,?,?,?,?,?,?)', to, i.kind, i.name, i.qty, i.owner, i.locked, JSON.stringify((JSON.parse(i.from_dishes) as number[]).map(d => now.get(d) ?? d)))
}
