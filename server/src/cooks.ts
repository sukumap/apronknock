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

const dishOf = (d: Row): Dish => ({ id: d.id, name: d.name, photo: d.photo, ingredients: JSON.parse(d.ingredients), utensils: JSON.parse(d.utensils) })
export const dishesOf = (db: Db, cookId: number): Dish[] => db.all('SELECT * FROM dishes WHERE cook_id=? ORDER BY id', cookId).map(dishOf)

/** Everything a client can pick from this cook: the cook's own dishes, then the shared menu for each cuisine they cook. */
export const menuOf = (db: Db, cookId: number): MenuDish[] => menuFrom(JSON.parse(db.get('SELECT cuisines FROM cooks WHERE user_id=?', cookId)?.cuisines ?? '[]') as string[], dishesOf(db, cookId))
function menuFrom(cuisines: string[], dishes: Dish[]): MenuDish[] {
  const own = dishes.map(({ id, ...d }) => ({ ...d, key: `own-${id}`, cuisine: '' })), taken = new Set(own.map(d => d.name.toLowerCase()))
  return [...own, ...MENU.filter(d => cuisines.includes(d.cuisine) && !taken.has(d.name.toLowerCase()))]
}

const ratingOf = (db: Db, cookId: number) => ratingFrom(db.get("SELECT avg(stars) stars, count(*) n FROM reviews WHERE hidden='' AND cook_id=?", cookId))
const ratingFrom = (r?: Row): Rating | null => {
  return r?.n ? { stars: Math.round(r.stars * 10) / 10, count: r.n } : null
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

/** The start times of one day, with the place each has in a cook's usual week. */
const days = new Map<string, { slot: Slot; usual: string }[]>()
function startsOn(date: string) {
  let d = days.get(date)
  if (!d) { if (days.size > 500) days.clear(); days.set(date, d = START_HOURS.map(h => ({ slot: slotOf(date, h), usual: `${weekday(date)}-${h}` }))) }
  return d
}
/** Reads a cook's calendar once, and answers which times are open for a visit of some length. One-off changes win over the usual week, and agreed visits are taken. */
function calendar(db: Db, cookId: number, dates: string[], except = 0): (hours: number) => Slot[] {
  const from = slotOf(dates[0]!, 0), usual = new Set(db.all('SELECT weekday, hour FROM weekly_hours WHERE cook_id=?', cookId).map(r => `${r.weekday}-${r.hour}`))
  const change = new Map(db.all('SELECT slot, open FROM date_hours WHERE cook_id=? AND slot>=?', cookId, from).map(r => [r.slot, !!r.open]))
  return openIn(dates, usual, change, takenVisits(db, cookId, except).filter(t => t.slot >= from))
}
function openIn(dates: string[], usual: Set<string>, change: Map<Slot, boolean>, taken: { slot: Slot; hours: number }[]): (hours: number) => Slot[] {
  const could = dates.flatMap(startsOn).filter(s => change.get(s.slot) ?? usual.has(s.usual)).map(s => s.slot)
  return hours => could.filter(s => !taken.some(t => clash(s, hours, t.slot, t.hours)))
}
/** Every open slot in the booking window. */
export const openSlots = (db: Db, cookId: number, zone: string, hours = VISIT_HOURS, except = 0, dates = bookableDates(zone)): Slot[] => calendar(db, cookId, dates, except)(hours)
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
  const card = cardOf(db, c, menu, zip), dates = bookableDates(c.zone), free = c.paused ? () => [] : calendar(db, id, dates), open = free(VISIT_HOURS)
  return {
    ...card, paused: !!c.paused, menu, reviews: reviewsOf(db, id), nextOpen: open[0] ?? null,
    zone: c.zone, dates, open, fits: Object.fromEntries(LENGTHS.map(l => [l.hours, free(l.hours)])),
  }
}
/** What a list of cooks shows. `c` is the cook with their name. */
const cardOf = (db: Db, c: Row, menu: MenuDish[], zip: string, rating = ratingOf(db, c.user_id)): Omit<CookCard, 'nextOpen'> => ({
  id: c.user_id, name: publicName(c.name), face: c.face, diets: JSON.parse(c.diets), city: c.city, state: c.state, cuisines: [...JSON.parse(c.cuisines), ...(c.cuisine ? [c.cuisine] : [])], bio: c.bio, rateCents: c.rate_cents,
  years: c.years, travel: c.travel, sample: [...menu].sort((a, b) => Number(!a.photo) - Number(!b.photo)).slice(0, 3), dishCount: menu.length, rating,
  checkedOn: c.check_date, foodCertificate: true, radius: c.radius, miles: zip ? milesBetween(c.zip, zip) : null,
})

/** Whether a cook travels that far. One who hasn't said how far counts within 50 miles, and one without a known ZIP code in their own state. */
export const isNear = (c: Row, zip: string, state?: string) => { const miles = milesBetween(c.zip, zip); return miles === null ? c.state === state : miles <= (c.radius || 50) }

/** What a search needs to know about many cooks, read in a few large questions instead of several for each cook. */
function shelf(db: Db, cooks: Row[]) {
  const ids = JSON.stringify(cooks.map(c => c.user_id)), these = 'cook_id IN (SELECT value FROM json_each(?1))', from = slotOf(addDays(new Date().toISOString().slice(0, 10), -1), 0)
  const by = (rows: Row[]) => { const m = new Map<number, Row[]>(); for (const r of rows) { const l = m.get(r.cook_id); if (l) l.push(r); else m.set(r.cook_id, [r]) } return (id: number) => m.get(id) ?? [] }
  const weekly = by(db.all(`SELECT cook_id, group_concat(weekday||'-'||hour) hours FROM weekly_hours WHERE ${these} GROUP BY cook_id`, ids)), change = by(db.all(`SELECT * FROM date_hours WHERE ${these} AND slot>=?2`, ids, from))
  const taken = by(db.all(`SELECT cook_id, slot, hours FROM bookings WHERE ${these} AND status IN ('planning','booked') AND slot>=?2`, ids, from)), dishes = by(db.all(`SELECT * FROM dishes WHERE ${these} ORDER BY id`, ids))
  const stars = by(db.all(`SELECT cook_id, avg(stars) stars, count(*) n FROM reviews WHERE ${these} AND hidden='' GROUP BY cook_id`, ids)), dates = new Map<string, string[]>()
  return {
    menu: (c: Row) => menuFrom(JSON.parse(c.cuisines), dishes(c.user_id).map(dishOf)), rating: (c: Row) => ratingFrom(stars(c.user_id)[0]),
    open(c: Row, hours = VISIT_HOURS) {
      let d = dates.get(c.zone)
      if (!d) dates.set(c.zone, d = bookableDates(c.zone))
      return openIn(d, new Set((weekly(c.user_id)[0]?.hours ?? '').split(',')), new Map(change(c.user_id).map(r => [r.slot, !!r.open])), taken(c.user_id) as unknown as { slot: Slot; hours: number }[])(hours)
    },
  }
}
/** Approved cooks who take visits and come to this ZIP code, or without one, who work in this state. */
export function cooksNear(db: Db, zip: string, state = '') {
  const cooks = db.all(`SELECT c.*, u.name FROM cooks c JOIN users u ON u.id=c.user_id WHERE u.deleted=0 AND c.check_status='clear' AND c.suspended=0 AND c.paused=0 AND (?1='' OR c.state=?1) ORDER BY c.user_id`, zip ? '' : state).filter(c => !zip || isNear(c, zip, state))
  const s = shelf(db, cooks)
  return cooks.map(c => ({ c, menu: s.menu(c), card: (menu: MenuDish[]) => cardOf(db, c, menu, zip, s.rating(c)), open: (hours?: number) => s.open(c, hours) })).filter(k => screeningOf(k.c, k.menu.length).listed)
}

export function findCooks(db: Db, f: { q?: string; cuisine?: string; state?: string; date?: string; diets?: string; zip?: string }): CookCard[] {
  const words = (f.q ?? '').toLowerCase().split(/\s+/).filter(Boolean), diets = (f.diets ?? '').split(',').filter(Boolean), cuisine = f.cuisine?.toLowerCase()
  return cooksNear(db, f.zip ?? '', f.state).flatMap((k): CookCard[] => {
    const card = k.card(k.menu)
    if ((cuisine && !card.cuisines.some(x => x.toLowerCase() === cuisine)) || !diets.every(d => (card.diets as string[]).includes(d))) return []
    const text = [card.name, ...card.cuisines, ...card.diets, card.city, card.travel, ...k.menu.map(d => d.name)].join(' ').toLowerCase()
    if (!words.every(w => text.includes(w))) return []
    const open = k.open()
    return f.date && !open.some(s => slotDate(s) === f.date) ? [] : [{ ...card, nextOpen: open[0] ?? null }]
  })
}
