import { CHECK_VALID_DAYS, LENGTHS, MENU, MILE_TENTHS, START_HOURS, VISIT_HOURS, addDays, bookableDates, clash, localNow, slotDate, slotHour, slotOf, weekday } from '@cook/shared'
import type { CookCard, CookPage, CookProfile, Dish, MenuDish, Rating, Review, Screening, Slot } from '@cook/shared'
import type { Db, Row } from './db.ts'
import { milesBetween } from './places.ts'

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

/** Everything a client can pick from this cook: the cook's own dishes, then the shared menu for each cuisine they cook. */
export function menuOf(db: Db, cookId: number): MenuDish[] {
  const cuisines = JSON.parse(db.get('SELECT cuisines FROM cooks WHERE user_id=?', cookId)?.cuisines ?? '[]') as string[]
  const own = dishesOf(db, cookId).map(({ id, ...d }) => ({ ...d, key: `own-${id}`, cuisine: '' })), taken = new Set(own.map(d => d.name.toLowerCase()))
  return [...own, ...MENU.filter(d => cuisines.includes(d.cuisine) && !taken.has(d.name.toLowerCase()))]
}

const ratingOf = (db: Db, cookId: number): Rating | null => {
  const r = db.get("SELECT avg(stars) stars, count(*) n FROM reviews WHERE hidden='' AND cook_id=?", cookId)!
  return r.n ? { stars: Math.round(r.stars * 10) / 10, count: r.n } : null
}
const reviewsOf = (db: Db, cookId: number): Review[] =>
  db.all(`SELECT r.*, u.name FROM reviews r JOIN bookings b ON b.id=r.booking_id JOIN users u ON u.id=b.client_id WHERE r.cook_id=? AND r.hidden='' ORDER BY r.at DESC, r.booking_id DESC LIMIT 30`, cookId)
    .map(r => ({ stars: r.stars, body: r.body, by: publicName(r.name), at: r.at.slice(0, 10), reply: r.reply }))

export function screeningOf(c: Row, dishCount: number): Screening {
  const today = slotDate(localNow(c.zone))
  const profileReady = !!(c.city && c.state && c.bio && c.rate_cents > 0 && dishCount > 0)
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
  const dishes = dishesOf(db, id), menu = menuOf(db, id)
  return {
    face: c.face, diets: JSON.parse(c.diets), paused: !!c.paused, replies: JSON.parse(c.replies),
    zip: c.zip, radius: c.radius, mileTenths: c.mile_tenths ?? MILE_TENTHS, extraCents: c.extra_cents,
    city: c.city, state: c.state, zone: c.zone, cuisines: JSON.parse(c.cuisines), cuisine: c.cuisine, bio: c.bio, rateCents: c.rate_cents, years: c.years,
    travel: c.travel, dishes, menu, screening: screeningOf(c, menu.length),
  }
}

/** Every open slot in the booking window. One-off changes win over the usual week, and agreed visits are taken. */
export function openSlots(db: Db, cookId: number, zone: string, hours = VISIT_HOURS, except = 0, dates = bookableDates(zone)): Slot[] {
  const usual = new Set(db.all('SELECT weekday, hour FROM weekly_hours WHERE cook_id=?', cookId).map(r => `${r.weekday}-${r.hour}`))
  const change = new Map(db.all('SELECT slot, open FROM date_hours WHERE cook_id=?', cookId).map(r => [r.slot, !!r.open]))
  const taken = takenVisits(db, cookId, except)
  return dates.flatMap(d => START_HOURS.map(h => slotOf(d, h)))
    .filter(s => !taken.some(t => clash(s, hours, t.slot, t.hours)) && (change.get(s) ?? usual.has(`${weekday(slotDate(s))}-${slotHour(s)}`)))
}
export const takenSlots = (db: Db, cookId: number): Slot[] =>
  db.all(`SELECT slot FROM bookings WHERE cook_id=? AND status IN ('planning','booked')`, cookId).map(r => r.slot)

/** Visits with an agreed time. `except` leaves one out, so it can move to a time that overlaps its old one. */
export const takenVisits = (db: Db, cookId: number, except = 0) =>
  db.all(`SELECT slot, hours FROM bookings WHERE cook_id=? AND id<>? AND status IN ('planning','booked')`, cookId, except) as { slot: Slot; hours: number }[]

/** What clients see. Null when the cook is not approved, so nothing leaks before screening is complete. `preview` is for the cook only. */
export function cookPage(db: Db, id: number, preview = false, zip = ''): CookPage | null {
  const c = db.get('SELECT c.*, u.name FROM cooks c JOIN users u ON u.id=c.user_id WHERE c.user_id=? AND u.deleted=0', id)
  if (!c) return null
  const menu = menuOf(db, id)
  const s = screeningOf(c, menu.length)
  if (!s.listed && !preview) return null
  const open = c.paused ? [] : openSlots(db, id, c.zone)
  return {
    paused: !!c.paused, face: c.face, diets: JSON.parse(c.diets),
    id, name: publicName(c.name), city: c.city, state: c.state, cuisines: [...JSON.parse(c.cuisines), ...(c.cuisine ? [c.cuisine] : [])], bio: c.bio, rateCents: c.rate_cents,
    years: c.years, travel: c.travel, sample: [...menu].sort((a, b) => Number(!a.photo) - Number(!b.photo)).slice(0, 3), dishCount: menu.length, rating: ratingOf(db, id),
    menu, reviews: reviewsOf(db, id), nextOpen: open[0] ?? null, checkedOn: s.checkDate, foodCertificate: true,
    radius: c.radius, miles: zip ? milesBetween(c.zip, zip) : null,
    zone: c.zone, dates: bookableDates(c.zone), open, fits: Object.fromEntries(LENGTHS.map(l => [l.hours, c.paused ? [] : openSlots(db, id, c.zone, l.hours)])),
  }
}

export function findCooks(db: Db, f: { q?: string; cuisine?: string; state?: string; date?: string; diets?: string; zip?: string }): CookCard[] {
  const words = (f.q ?? '').toLowerCase().split(/\s+/).filter(Boolean)
  return db.all(`SELECT c.user_id FROM cooks c JOIN users u ON u.id=c.user_id
      WHERE u.deleted=0 AND c.check_status='clear' AND c.suspended=0 AND c.paused=0 AND (?1='' OR c.state=?1)
      ORDER BY c.user_id`, f.zip ? '' : f.state ?? '')
    .map(r => cookPage(db, r.user_id, false, f.zip)).filter(c => c !== null)
    // With a ZIP code, only cooks who travel that far. A cook who hasn't said how far is shown within 50 miles.
    .filter(c => !f.zip || (c.miles === null ? c.state === f.state : c.miles <= (c.radius || 50)))
    .filter(c => !f.cuisine || c.cuisines.some(x => x.toLowerCase() === f.cuisine!.toLowerCase()))
    .filter(c => (f.diets ?? '').split(',').filter(Boolean).every(d => c.diets.includes(d)))
    .filter(c => !f.date || c.open.some(s => slotDate(s) === f.date))
    .filter(c => {
      const text = [c.name, ...c.cuisines, ...c.diets, c.city, c.travel, ...c.menu.map(d => d.name)].join(' ').toLowerCase()
      return words.every(w => text.includes(w))
    })
    .map(({ zone: _z, dates: _d, open: _o, fits: _f, paused: _p, menu: _m, reviews: _r, ...card }) => card)
}
