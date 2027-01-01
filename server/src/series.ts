import { DAYS_AHEAD, addDays, clash, localNow, longSlot, shortSlot, slotDate, slotHour, slotOf } from '@cook/shared'
import type { PayMode, Regular, Slot } from '@cook/shared'
import { cookPage, takenVisits } from './cooks.ts'
import type { Db, Row } from './db.ts'
import { alertOther } from './email.ts'
import { savePayment } from './payments.ts'

/** The regular visits this pair has, or that the client has asked for. */
export const seriesOf = (db: Db, clientId: number, cookId: number): Row | undefined =>
  db.get(`SELECT * FROM series WHERE client_id=? AND cook_id=? AND status IN ('asked','on')`, clientId, cookId)

export function regularOf(db: Db, b: Row): Regular | null {
  const s = seriesOf(db, b.client_id, b.cook_id)
  if (!s) return null
  const next = db.get(`SELECT min(slot) slot FROM bookings WHERE series_id=? AND status IN ('planning','booked') AND slot>?`, s.id, localNow(b.zone))!.slot as Slot | null
  return { every: s.every, status: s.status, slot: s.slot, next }
}

const say = (db: Db, id: number, body: string) => db.insert('INSERT INTO messages(booking_id,by_role,body) VALUES(?,NULL,?)', id, body)

/** Copies the last visit to a new date: the same dishes, list, price and allergies, with today's address. */
function copyVisit(db: Db, s: Row, from: Row, slot: Slot, payMode: PayMode) {
  const c = db.get('SELECT * FROM clients WHERE user_id=?', s.client_id)!
  const whole = !!(c.street && c.city && c.state && c.zip)
  const id = db.insert(`INSERT INTO bookings(client_id,cook_id,status,offered,slot,zone,people,allergens,avoid,has_allergy,rate_cents,hours,city,state,street,entry_notes,client_ok,cook_ok,series_id,zip)
    VALUES(?,?,'planning',?,?,?,?,?,?,?,?,?,?,?,?,?,1,1,?,?)`, s.client_id, s.cook_id, JSON.stringify([slot]), slot, from.zone, from.people, from.allergens, from.avoid, from.has_allergy, from.rate_cents, from.hours,
    c.city || from.city, c.state || from.state, whole ? `${c.street}, ${c.city}, ${c.state} ${c.zip}` : null, c.entry_notes, s.id, c.zip || from.zip)
  const now = new Map<number, number>()
  for (const d of db.all('SELECT * FROM booking_dishes WHERE booking_id=? ORDER BY id', from.id))
    now.set(d.id, db.insert('INSERT INTO booking_dishes(booking_id,dish_id,menu,name,servings,by_role,agreed) VALUES(?,?,?,?,?,?,1)', id, d.dish_id, d.menu, d.name, d.servings, d.by_role))
  for (const i of db.all('SELECT * FROM items WHERE booking_id=? ORDER BY id', from.id))
    db.run('INSERT INTO items(booking_id,kind,name,qty,owner,locked,from_dishes) VALUES(?,?,?,?,?,?,?)', id, i.kind, i.name, i.qty, i.owner, i.locked, JSON.stringify((JSON.parse(i.from_dishes) as number[]).map(d => now.get(d) ?? d)))
  const b = db.get('SELECT * FROM bookings WHERE id=?', id)!
  // The way to pay from last time, or another one the client saved. Without one, the client books this visit themselves.
  const method = payMode === 'off' ? undefined : db.get(`SELECT m.id FROM pay_methods m LEFT JOIN payments p ON p.method_id=m.id AND p.booking_id=? WHERE m.client_id=? ORDER BY p.booking_id IS NULL, m.id LIMIT 1`, from.id, s.client_id)
  const ready = whole && (payMode === 'off' || !!method)
  if (ready) {
    if (method) savePayment(db, b, method.id, 'saved')
    db.run(`UPDATE bookings SET status='booked' WHERE id=?`, id) // The door number is made when somebody first opens the visit.
  }
  say(db, id, ready ? `Regular visit, booked for ${longSlot(slot, b.hours)}.` : `Regular visit for ${longSlot(slot, b.hours)}. The client still has to book it.`)
  db.run('UPDATE bookings SET client_read=(SELECT max(id) FROM messages), cook_read=(SELECT max(id) FROM messages) WHERE id=?', id)
  alertOther(db, id, 'cook', ready ? 'regularBooked' : 'regularWaiting', shortSlot(slot))
}

/** Puts the regular visits for the next two weeks on the calendar. Running it again changes nothing. */
export function topUp(db: Db, payMode: PayMode, only?: number) {
  for (const s of db.all(`SELECT * FROM series WHERE status='on' AND (?1 IS NULL OR id=?1)`, only ?? null)) {
    const first = db.get('SELECT * FROM bookings WHERE id=?', s.base_id)!, today = localNow(first.zone), last = addDays(slotDate(today), DAYS_AHEAD)
    for (;;) {
      const slot = slotOf(addDays(slotDate(s.slot), 7 * s.every), slotHour(s.slot))
      if (slotDate(slot) > last) break
      db.tx(() => {
        if (slot > today) {
          const from = db.get(`SELECT * FROM bookings WHERE (series_id=? OR id=?) AND status IN ('booked','completed') ORDER BY slot DESC LIMIT 1`, s.id, s.base_id) ?? first
          const cook = cookPage(db, s.cook_id), closed = db.get('SELECT 1 FROM date_hours WHERE cook_id=? AND slot=? AND open=0', s.cook_id, slot)
          if (cook && !cook.paused && !closed && !takenVisits(db, s.cook_id).some(t => clash(slot, from.hours, t.slot, t.hours))) copyVisit(db, s, from, slot, payMode)
          else { say(db, from.id, `There is no regular visit on ${longSlot(slot, from.hours)}, because the cook isn’t free.`); alertOther(db, from.id, 'cook', 'regularSkipped', shortSlot(slot)) }
        }
        db.run('UPDATE series SET slot=? WHERE id=?', slot, s.id)
      })
      s.slot = slot
    }
  }
}
