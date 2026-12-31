import { CHECK_VALID_DAYS, START_HOURS, addDays, bookableDates, localNow, slotDate, slotHour, slotOf, weekday } from '@cook/shared'
import type { CookCard, CookPage, CookProfile, Dish, Screening, Slot } from '@cook/shared'
import type { Db, Row } from './db.ts'

/** "Rosa Martinez" is shown to other people as "Rosa M." */
export const FORMER = 'Former member'
export function publicName(name: string) {
  if (name === FORMER) return name
  const [first, ...rest] = name.trim().split(/\s+/)
  const last = rest.at(-1)
  return last ? `${first} ${last[0]!.toUpperCase()}.` : first!
}

export const dishesOf = (db: Db, cookId: number): Dish[] =>
  db.all('SELECT * FROM dishes WHERE cook_id=? ORDER BY id', cookId)
    .map(d => ({ id: d.id, name: d.name, photo: d.photo, ingredients: JSON.parse(d.ingredients), utensils: JSON.parse(d.utensils) }))

export function screeningOf(c: Row, dishCount: number): Screening {
  const today = slotDate(localNow(c.zone))
  const profileReady = !!(c.city && c.state && c.cuisine && c.bio && c.rate_cents > 0 && dishCount > 0)
  const listed = profileReady && !c.suspended && !!c.cert_verified && c.cert_expires >= today && !!c.interview_passed && !!c.consent_at
    && c.check_status === 'clear' && !!c.check_date && addDays(c.check_date, CHECK_VALID_DAYS) >= today
  return {
    profileReady, certIssuer: c.cert_issuer, certNumber: c.cert_number, certExpires: c.cert_expires, certVerified: !!c.cert_verified,
    interviewPassed: !!c.interview_passed, consentName: c.consent_name, consentAt: c.consent_at, consentVersion: c.consent_version,
    check: c.check_status, checkDate: c.check_date, suspended: !!c.suspended, listed,
  }
}

export function cookProfile(db: Db, id: number): CookProfile {
  const c = db.get('SELECT * FROM cooks WHERE user_id=?', id)!
  const dishes = dishesOf(db, id)
  return {
    city: c.city, state: c.state, zone: c.zone, cuisine: c.cuisine, bio: c.bio, rateCents: c.rate_cents, years: c.years,
    travel: c.travel, dishes, screening: screeningOf(c, dishes.length),
  }
}

/** Every open slot in the booking window. One-off changes win over the usual week, and agreed visits are taken. */
export function openSlots(db: Db, cookId: number, zone: string): Slot[] {
  const usual = new Set(db.all('SELECT weekday, hour FROM weekly_hours WHERE cook_id=?', cookId).map(r => `${r.weekday}-${r.hour}`))
  const change = new Map(db.all('SELECT slot, open FROM date_hours WHERE cook_id=?', cookId).map(r => [r.slot, !!r.open]))
  const taken = new Set(takenSlots(db, cookId))
  return bookableDates(zone).flatMap(d => START_HOURS.map(h => slotOf(d, h)))
    .filter(s => !taken.has(s) && (change.get(s) ?? usual.has(`${weekday(slotDate(s))}-${slotHour(s)}`)))
}
export const takenSlots = (db: Db, cookId: number): Slot[] =>
  db.all(`SELECT slot FROM bookings WHERE cook_id=? AND status IN ('planning','booked')`, cookId).map(r => r.slot)

/** What clients see. Null when the cook is not approved, so nothing leaks before screening is complete. */
export function cookPage(db: Db, id: number): CookPage | null {
  const c = db.get('SELECT c.*, u.name FROM cooks c JOIN users u ON u.id=c.user_id WHERE c.user_id=? AND u.deleted=0', id)
  if (!c) return null
  const dishes = dishesOf(db, id)
  const s = screeningOf(c, dishes.length)
  if (!s.listed) return null
  const open = openSlots(db, id, c.zone)
  return {
    id, name: publicName(c.name), city: c.city, state: c.state, cuisine: c.cuisine, bio: c.bio, rateCents: c.rate_cents,
    years: c.years, travel: c.travel, dishes, nextOpen: open[0] ?? null, checkedOn: s.checkDate, foodCertificate: true,
    zone: c.zone, dates: bookableDates(c.zone), open,
  }
}

export function findCooks(db: Db, f: { q?: string; cuisine?: string; state?: string; date?: string }): CookCard[] {
  const words = (f.q ?? '').toLowerCase().split(/\s+/).filter(Boolean)
  return db.all(`SELECT c.user_id FROM cooks c JOIN users u ON u.id=c.user_id
      WHERE u.deleted=0 AND c.check_status='clear' AND c.suspended=0 AND (?1='' OR c.state=?1) AND (?2='' OR c.cuisine=?2 COLLATE NOCASE)
      ORDER BY c.user_id`, f.state ?? '', f.cuisine ?? '')
    .map(r => cookPage(db, r.user_id)).filter(c => c !== null)
    .filter(c => !f.date || c.open.some(s => slotDate(s) === f.date))
    .filter(c => {
      const text = [c.name, c.cuisine, c.city, c.travel, ...c.dishes.map(d => d.name)].join(' ').toLowerCase()
      return words.every(w => text.includes(w))
    })
    .map(({ zone: _z, dates: _d, open: _o, ...card }) => card)
}
