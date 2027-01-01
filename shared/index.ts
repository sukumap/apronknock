export { HOME_CREDITS, PHOTO_CREDITS } from './credits.ts'
export { CUISINES, MENU, menuPhoto } from './menu.ts'
export type { MenuDish } from './menu.ts'
import type { MenuDish } from './menu.ts'
export { IDEAS, ideaOn } from './ideas.ts'
export type { Idea } from './ideas.ts'
export * from './reviews.ts'
import type { VisitReview } from './reviews.ts'
export { reheating } from './labels.ts'
export { AVOID_NOTE, dishWarning, mayContain, planWarnings, shortWarning } from './avoid.ts'
export type { Avoiding } from './avoid.ts'
export { swapsFor } from './swaps.ts'
export { AISLES, aisleOf, byAisle } from './aisles.ts'
export * from './costs.ts'
export * from './payments.ts'
import type { PayMode, Payment, Tip } from './payments.ts'
/** Rules and types used by the server, the website and the phone apps. */

/** The name people see. The phone apps also read it from app/app.json. */
export const APP_NAME = 'ApronKnock'
/** Where people can write to the team. The contact page says there is no address yet while this is empty. */
export const CONTACT_EMAIL: string = 'hello@apronknock.com'

export type Role = 'client' | 'cook'
export type AnyRole = Role | 'admin'
export const other = (r: Role): Role => (r === 'client' ? 'cook' : 'client')

/* ---------- business rules that are easy to change ---------- */

/**
 * How long a visit can be, how many dishes usually fit, and how many meals each person gets from it.
 * The numbers of dishes and meals are estimates. Ask the first cooks whether they are right.
 */
export const LENGTHS: { hours: number; dishes: [least: number, most: number]; meals: number }[] = [
  { hours: 2, dishes: [2, 3], meals: 2 }, { hours: 3, dishes: [4, 5], meals: 4 }, { hours: 4, dishes: [6, 8], meals: 4 },
]
/** The length a request starts with. */
export const VISIT_HOURS = 3
/** A cook needs at least this many hours between two visits, to get from one to the other. */
export const GAP_HOURS = 1
/** The hours a visit can start, in the cook's local time. */
export const START_HOURS = [9, 13, 17] as const
/** How far ahead clients can book. */
export const DAYS_AHEAD = 14
/** How many times a client may offer in one request. */
export const MAX_OFFERS = 3
/** How many cooks one request can go to. The first to accept gets the visit. */
export const MAX_COOKS = 3
/** How many dishes a client may pick before sending a request, and how many one visit can have. */
export const MAX_PICKS = 8
export const MAX_DISHES = 12
/** "Eat by" is this many days after the visit. */
export const KEEP_DAYS = 2
/** How long a cook still sees what the client avoids after a visit, in case of questions about the food. A guess. */
export const NEEDS_DAYS = 30
/** The cook can say "on my way" this many hours before the visit, and check in this many hours before. */
export const WAY_HOURS = 3
export const CHECK_IN_HOURS = 1
/** The team sees a visit as late when nobody checked in this many hours after the start, or checked out this many hours after the planned end. */
export const LATE_HOURS = 0.5
export const OVERDUE_HOURS = 1
/** A background check has to be repeated after this long. */
export const CHECK_VALID_DAYS = 365

/**
 * What every visit needs apart from ingredients, and who brings it unless the pair changes it.
 * `touchesFood` items always come from the client's kitchen when someone has an allergy.
 */
export const BASE_UTENSILS: { name: string; owner: Role; touchesFood?: boolean }[] = [
  { name: 'Pots and pans', owner: 'client', touchesFood: true },
  { name: 'Cutting boards', owner: 'client', touchesFood: true },
  { name: 'Knives and peeler', owner: 'cook', touchesFood: true },
  { name: 'Food thermometer', owner: 'cook' },
  { name: 'Labels', owner: 'cook' },
  { name: 'Containers with lids', owner: 'client' },
]

/** The nine major US food allergens (FDA). */
export const ALLERGENS = ['Milk', 'Eggs', 'Fish', 'Shellfish', 'Tree nuts', 'Peanuts', 'Wheat', 'Soy', 'Sesame'] as const

/** Diets a cook can say they cook for. This is the cook's own word, and nobody checks it. */
export const DIETS = ['Vegetarian', 'Vegan', 'Halal', 'Kosher', 'Gluten-free', 'Dairy-free', 'Low-salt'] as const
/** How many ready-made answers a cook can save. */
export const MAX_REPLIES = 10
/** The furthest a cook can say they travel, in miles. */
export const MAX_RADIUS = 100

export type CheckStage = 'before' | 'arrival' | 'finish'
export const CHECKLIST: { key: string; who: Role; stage: CheckStage; text: string }[] = [
  { key: 'c-basics', who: 'client', stage: 'before', text: 'Oil, salt, pepper and everyday spices are at home' },
  { key: 'c-appliances', who: 'client', stage: 'before', text: 'Stove, oven and fridge are working' },
  { key: 'c-cold', who: 'client', stage: 'before', text: 'Cold groceries are in the fridge, and frozen meat is thawing there' },
  { key: 'c-labels', who: 'client', stage: 'before', text: 'Food labels are checked against the allergy list' },
  { key: 'c-space', who: 'client', stage: 'before', text: 'There is fridge space for the finished food' },
  { key: 'c-entry', who: 'client', stage: 'before', text: 'The cook knows about entry, parking and pets' },
  { key: 'k-read', who: 'cook', stage: 'before', text: 'I read the allergies and the client’s list' },
  { key: 'k-kit', who: 'cook', stage: 'before', text: 'Everything I bring is clean and packed' },
  { key: 'k-ingredients', who: 'cook', stage: 'arrival', text: 'Ingredients and dates match the list' },
  { key: 'k-labels', who: 'cook', stage: 'arrival', text: 'Food labels are checked again for allergens' },
  { key: 'k-fridge', who: 'cook', stage: 'finish', text: 'Food is in shallow containers and in the fridge within 2 hours of cooking' },
  { key: 'k-label', who: 'cook', stage: 'finish', text: 'Each container shows the dish, date cooked, allergens and eat-by date' },
  { key: 'k-reheat', who: 'cook', stage: 'finish', text: 'I left the note to reheat food to 165°F' },
  { key: 'k-clean', who: 'cook', stage: 'finish', text: 'The kitchen and tools are clean, and leftover ingredients stay with the client' },
]

/* ---------- places and times ---------- */

export const ZONES: Record<string, string> = {
  'America/New_York': 'Eastern', 'America/Chicago': 'Central', 'America/Denver': 'Mountain',
  'America/Phoenix': 'Arizona', 'America/Los_Angeles': 'Pacific', 'America/Anchorage': 'Alaska', 'Pacific/Honolulu': 'Hawaii',
}
const E = 'America/New_York', C = 'America/Chicago', M = 'America/Denver', P = 'America/Los_Angeles'
/** Every state with the time zone most of it uses. Cooks can correct the zone in their profile. */
export const STATES: Record<string, string> = {
  AL: C, AK: 'America/Anchorage', AZ: 'America/Phoenix', AR: C, CA: P, CO: M, CT: E, DE: E, DC: E, FL: E, GA: E,
  HI: 'Pacific/Honolulu', ID: M, IL: C, IN: E, IA: C, KS: C, KY: E, LA: C, ME: E, MD: E, MA: E, MI: E, MN: C, MS: C,
  MO: C, MT: M, NE: C, NV: P, NH: E, NJ: E, NM: M, NY: E, NC: E, ND: C, OH: E, OK: C, OR: P, PA: E, RI: E, SC: E,
  SD: C, TN: C, TX: C, UT: M, VT: E, VA: E, WA: P, WV: E, WI: C, WY: M,
}

/** A visit time is local wall time at the client's home, written "2027-01-05T09". */
export type Slot = string
const pad = (n: number) => String(n).padStart(2, '0')
export const slotOf = (date: string, hour: number): Slot => `${date}T${pad(hour)}`
export const slotDate = (s: Slot) => s.slice(0, 10)
export const slotHour = (s: Slot) => Number(s.slice(11, 13))

/** Whether two visits are too close together for one cook. */
export const clash = (a: Slot, aHours: number, b: Slot, bHours: number) => slotDate(a) === slotDate(b) && slotHour(a) < slotHour(b) + bHours + GAP_HOURS && slotHour(b) < slotHour(a) + aHours + GAP_HOURS

/** Making one of these takes far longer than using it, and one search for a cook needs hundreds. */
const clocks = new Map<string, Intl.DateTimeFormat>(), hours = new Map<string, Slot>()
const clockOf = (zone: string) => {
  let f = clocks.get(zone)
  if (!f) clocks.set(zone, f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit' }))
  return f
}
/** The current local time in a zone, in a form that sorts together with slots. */
export function localNow(zone: string, at: Date = new Date()): Slot {
  // The answer stays the same for a quarter of an hour, also where clocks are not a whole number of hours apart.
  const key = `${zone} ${Math.floor(at.getTime() / 900_000)}`, known = hours.get(key)
  if (known) return known
  const p = Object.fromEntries(clockOf(zone).formatToParts(at).map(x => [x.type, x.value]))
  if (hours.size > 500) hours.clear()
  const now = `${p.year}-${p.month}-${p.day}T${p.hour}`
  hours.set(key, now)
  return now
}
/** Hours from now until a visit starts, below zero once it has started. Both are local times, so a change of the clocks can make it an hour wrong. */
export function hoursUntil(s: Slot, zone: string, at: Date = new Date()): number {
  const now = localNow(zone, at), ms = (x: Slot) => Date.UTC(Number(x.slice(0, 4)), Number(x.slice(5, 7)) - 1, Number(x.slice(8, 10)), slotHour(x))
  // Every US zone is a whole number of hours from UTC, so the minutes are the same everywhere.
  return (ms(s) - ms(now)) / 3_600_000 - at.getUTCMinutes() / 60
}
export const clockTime = (iso: string, zone: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: zone })
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
/** 0 is Sunday. */
export const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay()
/** The dates clients can book: tomorrow onwards. */
export const bookableDates = (zone: string, at?: Date) =>
  Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(slotDate(localNow(zone, at)), i + 1))

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const WEEKDAYS = DAYS
export const longDate = (d: string) => `${DAYS[weekday(d)]}, ${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`
export const awayText = (miles: number) => (miles < 2 ? 'close to you' : `about ${miles} miles away`)
export const shortDate = (d: string) => `${DAYS[weekday(d)]!.slice(0, 3)}, ${MONTHS[Number(d.slice(5, 7)) - 1]!.slice(0, 3)} ${Number(d.slice(8, 10))}`
export const hourName = (h: number) => (h === 12 ? 'noon' : `${h > 12 ? h - 12 : h} ${h >= 12 ? 'pm' : 'am'}`)
export const hourRange = (h: number, hours = VISIT_HOURS) => `${hourName(h)} to ${hourName(h + hours)}`
export const longSlot = (s: Slot, hours = VISIT_HOURS) => `${longDate(slotDate(s))}, ${hourRange(slotHour(s), hours)}`
/** A name as it stands in a web address. */
export const slug = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export const citySlug = (c: { city: string; state: string }) => slug(`${c.city} ${c.state}`)
export const everyText = (weeks: number) => (weeks === 1 ? 'every week' : 'every two weeks')
export const shortSlot = (s: Slot) => `${shortDate(slotDate(s))}, ${hourName(slotHour(s))}`
export const eatBy = (s: Slot) => addDays(slotDate(s), KEEP_DAYS)
export const dollars = (cents: number) => `${cents < 0 ? '-' : ''}$${(Math.abs(cents) / 100).toLocaleString('en-US', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`

/** What one meal costs when everyone eats from the visit, rounded to ten cents. Groceries come on top. */
export const mealCents = (totalCents: number, people: number, hours: number) => Math.round(totalCents / (Math.max(1, people) * (LENGTHS.find(l => l.hours === hours)?.meals ?? 4)) / 10) * 10
export const lengthsText = `${LENGTHS.slice(0, -1).map(l => l.hours).join(', ')} or ${LENGTHS.at(-1)!.hours} hours`

/* ---------- what the API returns ---------- */

/** `photo` is the id of a picture served at /api/photos/:id. */
export interface Dish { id: number; name: string; photo: string | null; ingredients: string[]; utensils: string[] }

export interface CookCard {
  id: number; name: string; city: string; state: string; cuisines: string[]; bio: string
  rateCents: number; years: number; travel: string; nextOpen: Slot | null
  /** Up to three dishes to show on the card, and how many the full menu has. */
  sample: MenuDish[]; dishCount: number
  rating: Rating | null
  /** The id of the cook's own picture, and the diets they cook for. */
  face: string | null; diets: string[]
  /** The month and year the check finished, never what it contained. */
  checkedOn: string | null; foodCertificate: boolean
  /** How far the cook travels, or 0 when they haven't said. Miles from the ZIP code that was asked about, in a straight line. */
  radius: number; miles: number | null
}
/** Null until the first review. Only clients whose visit is finished can review a cook. */
export interface Rating { stars: number; count: number }
export interface Review { stars: number; body: string; by: string; at: string; /** The cook's public answer. */ reply: string }
export interface CookPage extends CookCard { /** Taking a break. Nobody can send a new request. */ paused: boolean; zone: string; dates: string[]; open: Slot[]; /** The open times that leave room for a visit of each length. */ fits: Record<number, Slot[]>; menu: MenuDish[]; reviews: Review[] }

export const CHECK_WORDS = { none: 'Not ordered', ordered: 'Ordered', clear: 'Clear', review: 'Needs review', notice_sent: 'First notice sent', rejected: 'Not approved' }
export type CheckStatus = 'none' | 'ordered' | 'clear' | 'review' | 'notice_sent' | 'rejected'
export interface Screening {
  profileReady: boolean
  certIssuer: string; certNumber: string; certExpires: string; certVerified: boolean
  interviewPassed: boolean
  consentName: string; consentAt: string | null; consentVersion: string
  check: CheckStatus; checkDate: string | null
  suspended: boolean
  /** True when clients can find and book this cook. */
  listed: boolean
}
export interface ClientProfile { street: string; city: string; state: string; zip: string; entryNotes: string }
/** Saved only when the client asks for it, and confirmed again with each request. */
export interface Household { people: number; noAllergies: boolean; allergens: string[]; avoid: string }
export interface CookProfile {
  face: string | null; diets: string[]; paused: boolean; replies: string[]
  /** `mileTenths` is what the cook counts for each mile, in tenths of a cent, and `extraCents` other costs of every visit. */
  zip: string; radius: number; mileTenths: number; extraCents: number
  city: string; state: string; zone: string; bio: string; rateCents: number; years: number; travel: string
  /** Cuisines from the shared menu, and one more in the cook's own words. */
  cuisines: string[]; cuisine: string; menu: MenuDish[]
  dishes: Dish[]; screening: Screening
}
/** `needed`: the team page stays closed without it. `backups`: how many one-time codes are left. */
export interface CodeState { on: boolean; needed: boolean; backups: number }
/** For the app on the phone. `qr` has one string of 0 and 1 for each line of the square. */
export interface CodeSetup { key: string; link: string; qr: string[] }
export interface Me { id: number; role: AnyRole; name: string; email: string; alerts: boolean; /** The kinds of alert that go to the phone. */ phone: NoticeKind[]; /** Only for the team: the second code for signing in. */ code?: CodeState; client?: ClientProfile & { household: Household | null; favorites: number[] }; cook?: CookProfile }

export type BookingStatus = 'requested' | 'countered' | 'planning' | 'booked' | 'completed' | 'declined' | 'cancelled' | 'expired'
export const OPEN_STATUSES: BookingStatus[] = ['requested', 'countered', 'planning', 'booked']
export interface BookingDish { id: number; /** Its key on the cook's menu, or null when someone typed it in. */ key: string | null; name: string; photo: string | null; /** From the recipe and the list for this visit. Empty for a dish someone typed in. */ ingredients: string[]; servings: number; by: Role; agreed: boolean }
export type ItemState = '' | 'have' | 'swapped' | 'missing'
export interface Item { id: number; kind: 'ingredient' | 'utensil'; name: string; qty: string; owner: Role; locked: boolean; state: ItemState }
export interface Message { id: number; by: Role | null; body: string; at: string }
export interface BookingSummary {
  id: number; status: BookingStatus; with: string; slot: Slot | null; offered: Slot[]; counter: Slot | null
  hours: number; city: string; state: string; unread: number; turn: Turn | null
  /** How many weeks lie between regular visits, when this is one of them. */
  every: number | null
  /** How many cooks got the same request, and whether another one has accepted. */
  group: { cooks: number; taken: boolean } | null
}
/** When a cook cancels a booked visit, this many cooks nearby are asked to take it, if there are still this many hours to go. */
export const MAX_ASKED = 6, REPLACE_HOURS = 3
/** What came of asking other cooks, for the client. An offer carries the whole new price. `nextId` is the visit with the cook they chose. */
export interface Replacement {
  asked: number; waiting: number; open: boolean; nextId: number | null
  offers: { id: number; name: string; face: string | null; rating: Rating | null; miles: number | null; totalCents: number }[]
}
/** A visit another cook cancelled, for a cook who could take it. It doesn't say who the client is or what the allergies are. */
export interface CookAsk { id: number; slot: Slot; hours: number; place: string; miles: number | null; people: number; dishes: string[]; allergies: boolean; earnCents: number; said: boolean }
/** How a visit went, from the cook to the team. */
export const WENT = { good: 'It went well', trouble: 'There was some trouble', never: 'I don’t want to go back' } as const
export type Went = keyof typeof WENT
export interface VisitFeedback { went: Went; body: string }
export interface TeamFeedback extends VisitFeedback { id: number; cook: string; cookEmail: string; client: string; at: string }
/** Another cook who could take the same visit, with the offered times that suit them. */
export interface AlsoCook { id: number; name: string; face: string | null; rating: Rating | null; miles: number | null; rateCents: number; slots: Slot[]; dishes: string[] }
export interface Invite { code: string; joined: number; visited: number }
/** The same visit every week or two. `asked` until the cook agrees. `slot` is the last date that was looked at. */
export interface Regular { every: number; status: 'asked' | 'on'; slot: Slot; next: Slot | null }
export interface Booking extends BookingSummary {
  role: Role; clientName: string; cookName: string; cookId: number
  people: number; allergens: string[]; avoid: string; hasAllergy: boolean
  /** The cook no longer sees what the client avoids, because the visit is over or never happened. */
  needsHidden: boolean
  /** The team has paused this cook, who then sees no address. Always false for the client. */
  stopped: boolean
  rateCents: number; zone: string
  /** Only sent to the cook once the visit is booked. */
  street: string | null; entryNotes: string | null
  dishes: BookingDish[]; items: Item[]; agreed: Record<Role, boolean>
  /** Goes up whenever dishes or items change. Agreeing and booking must quote the version on screen. */
  terms: number
  checks: string[]; messages: Message[]
  /** The cook's picture and the date of their background check, for the person who opens the door. */
  cookFace: string | null; cookCheckedOn: string | null
  /** From booking on. Both people have the same number, so each can tell that the other is the right person. */
  arrival: Arrival | null
  review: VisitReview | null
  /** Only for the client, after a cook cancelled. */
  replacement: Replacement | null
  /** Only for the cook: their own notes about this client's kitchen, and what they told the team about this visit. */
  kitchenNote: string; feedback: VisitFeedback | null
  /** What the client pays in total. */
  totalCents: number
  payMode: PayMode; payment: Payment | null; tip: Tip | null
  /** What the client pays the cook for cancelling within `hours` of the start. `now` when it is already that late. */
  late: { hours: number; cents: number; now: boolean } | null
  regular: Regular | null
  /** A new time someone suggested for a visit that already has one. */
  move: { slot: Slot; by: Role } | null
  /** The cook's open times: for the cook to suggest instead, or for either person to move the visit. */
  alternatives: Slot[]
}

/** What an alert is about. Each kind can be turned off for the phone. */
export type NoticeKind = 'visits' | 'messages' | 'reminders'
export const NOTICE_KINDS: { kind: NoticeKind; label: string }[] = [
  { kind: 'visits', label: 'Requests and changes to my visits' }, { kind: 'messages', label: 'Messages' }, { kind: 'reminders', label: 'Reminders before a visit' },
]
export interface Notice { id: number; kind: NoticeKind; text: string; /** The page in the app it leads to. */ path: string; at: string; seen: boolean; /** It would have shown on the phone too. */ phone: boolean }
export interface Notices { unread: number; list: Notice[] }

/** What the team did, for the History tab. */
export type LogKind = 'cooks' | 'reviews' | 'money' | 'signin' | 'other'
export interface LogLine { id: number; kind: LogKind; /** The email of whoever did it. */ by: string; text: string; bookingId: number | null; at: string }

export interface Arrival { code: string; wayAt: string | null; inAt: string | null; outAt: string | null }
/** One of today's visits on the team's page. */
export interface TodayVisit { id: number; cook: string; cookEmail: string; client: string; slot: Slot; hours: number; zone: string; place: string; done: boolean; arrival: Arrival; /** What needs a look, or empty. */ worry: '' | 'late' | 'overdue' }

/** Questions between a client and a cook before any booking. */
export interface TalkSummary { id: number; cookId: number; with: string; last: string; mine: boolean; unread: number }
export interface Talk extends TalkSummary { role: Role; open: boolean; messages: Message[] }

/** What a cook earned. `month` is written "2027-01", and the costs are estimates. */
export interface Earnings {
  mode: PayMode; all: { visits: number; cents: number }; month: { visits: number; cents: number }; ahead: { visits: number; cents: number }
  /** Finished visits whose payment hasn't come through. */
  waiting: number
  /** Tips and payments for late cancellations that came through. They are not in the amounts above. */
  tipCents: number; lateCents: number
  /** What came off the cook's pay because clients got money back. The other amounts are after this. */
  backCents: number
  next: { id: number; slot: Slot; hours: number; with: string; cents: number } | null
  months: { month: string; visits: number; cents: number; miles: number; carCents: number; keepCents: number }[]
}
export interface EarningLine { date: string; with: string; hours: number; visitCents: number; lateCents: number; tipCents: number; /** Money that went back to the client. */ backCents: number; miles: number | null; paid: boolean }
export interface TeamNumbers {
  requests: number; planning: number; booked: number; finished: number; lost: { declined: number; cancelled: number; expired: number }
  moneyCents: number; /** Given back to clients. */ backCents: number; customers: number; repeat: number; regular: number; rating: number | null; reviews: number
  clients: number; cooksListed: number; cooksWaiting: number; invited: number; waitlist: number; waitlistStates: { state: string; people: number }[]
  weeks: { from: string; requests: number; finished: number; people: number }[]
}

/* ---------- whose turn it is ---------- */

export type Step = 'time' | 'dishes' | 'supplies' | 'book'
export interface Turn { who: Role; text: string; step: Step }
export function turnOf(b: {
  status: BookingStatus; dishes: { by: Role; agreed: boolean }[]; agreed: Record<Role, boolean>; move?: { by: Role } | null
}): Turn | null {
  if (b.move && (b.status === 'planning' || b.status === 'booked')) return { who: other(b.move.by), text: 'Answer the new time', step: 'time' }
  if (b.status === 'requested') return { who: 'cook', text: 'Choose one of the times', step: 'time' }
  if (b.status === 'countered') return { who: 'client', text: 'Answer the suggested time', step: 'time' }
  if (b.status !== 'planning') return null
  if (!b.dishes.length) return { who: 'client', text: 'Suggest a dish', step: 'dishes' }
  const waiting = b.dishes.find(d => !d.agreed)
  if (waiting) return { who: other(waiting.by), text: 'Answer the suggested dish', step: 'dishes' }
  if (!b.agreed.cook) return { who: 'cook', text: 'Check the list and agree to it', step: 'supplies' }
  if (!b.agreed.client) return { who: 'client', text: 'Check the list and agree to it', step: 'supplies' }
  return { who: 'client', text: 'Book the visit', step: 'book' }
}
