import { MILE_TENTHS, addDays, localNow, roadMiles, slotDate, visitCosts } from '@cook/shared'
import type { EarningLine, Earnings, PayMode, TeamNumbers } from '@cook/shared'
import { cookProfile, publicName } from './cooks.ts'
import type { Db } from './db.ts'
import { milesBetween } from './places.ts'

/** A cook's finished and coming visits, month by month. The amounts are the cook's own price, without any service fee, and after money that went back to clients. */
export function earnings(db: Db, cookId: number, mode: PayMode): Earnings {
  const k = db.get('SELECT * FROM cooks WHERE user_id=?', cookId)!, now = localNow(k.zone), sum = () => ({ visits: 0, cents: 0 })
  const all = sum(), month = sum(), ahead = sum(), months = new Map<string, Earnings['months'][number]>()
  let waiting = 0, next: Earnings['next'] = null
  for (const b of db.all(`SELECT b.*, u.name, p.status paid, (SELECT sum(cents) FROM refunds r WHERE r.booking_id=b.id AND r.what='visit' AND r.status='paid' AND r.payer='cook') back FROM bookings b JOIN users u ON u.id=b.client_id LEFT JOIN payments p ON p.booking_id=b.id WHERE b.cook_id=? AND b.status IN ('booked','completed') ORDER BY b.slot`, cookId)) {
    const cents = b.rate_cents * b.hours - (b.back ?? 0), add = (x: { visits: number; cents: number }) => { x.visits++; x.cents += cents }
    if (b.status === 'booked') { add(ahead); if (!next && b.slot > now) next = { id: b.id, slot: b.slot, hours: b.hours, with: publicName(b.name), cents }; continue }
    const m = b.slot.slice(0, 7) as string, straight = milesBetween(k.zip, b.zip)
    const c = visitCosts({ earnCents: cents, hours: b.hours, miles: straight === null ? null : roadMiles(straight), mileTenths: k.mile_tenths ?? MILE_TENTHS, extraCents: k.extra_cents })
    const row = months.get(m) ?? { month: m, visits: 0, cents: 0, miles: 0, carCents: 0, keepCents: 0 }
    add(all); add(row); if (m === now.slice(0, 7)) add(month)
    if (b.paid && b.paid !== 'paid') waiting += cents
    row.miles += (c.miles ?? 0) * 2; row.carCents += c.carCents; row.keepCents += c.keepCents
    months.set(m, row)
  }
  const got = (sql: string) => Number(db.get(sql, cookId)!.n ?? 0)
  const back = (what: 'visit' | 'late' | 'tip') => got(`SELECT sum(r.cents) n FROM refunds r JOIN bookings b ON b.id=r.booking_id WHERE b.cook_id=? AND r.status='paid' AND r.payer='cook' AND r.what='${what}'`)
  return { tipCents: got("SELECT sum(cents) n FROM tips WHERE cook_id=? AND status='paid'") - back('tip'), lateCents: got("SELECT sum(cents) n FROM payments WHERE cook_id=? AND status='paid' AND what='late'") - back('late'), backCents: back('visit') + back('tip') + back('late'), mode, all, month, ahead, waiting, next, months: [...months.values()].reverse().slice(0, 24) }
}

/** Every finished visit and late cancellation, for a cook's own records and tax return. */
export function earningLines(db: Db, cookId: number): EarningLine[] {
  const k = db.get('SELECT * FROM cooks WHERE user_id=?', cookId)!
  return db.all(`SELECT b.slot, b.hours, b.zip, b.rate_cents, b.status, u.name, p.what, p.cents, p.status paid, t.cents tip, (SELECT sum(cents) FROM refunds r WHERE r.booking_id=b.id AND r.status='paid' AND r.payer='cook') back FROM bookings b JOIN users u ON u.id=b.client_id LEFT JOIN payments p ON p.booking_id=b.id LEFT JOIN tips t ON t.booking_id=b.id AND t.status='paid'
    WHERE b.cook_id=? AND (b.status='completed' OR (p.what='late' AND p.status<>'waived')) ORDER BY b.slot`, cookId).map(b => {
    const late = b.what === 'late', straight = late ? null : milesBetween(k.zip, b.zip)
    return { date: slotDate(b.slot), with: publicName(b.name), hours: late ? 0 : b.hours, visitCents: late ? 0 : b.rate_cents * b.hours, lateCents: late ? b.cents : 0, tipCents: b.tip ?? 0, backCents: b.back ?? 0, miles: straight === null ? null : roadMiles(straight) * 2, paid: b.paid === 'paid' }
  })
}

/** How the business is doing, for the team. Only counts, no names. */
export function teamNumbers(db: Db): TeamNumbers {
  const n = (sql: string, ...v: (string | number)[]) => Number(db.get(sql, ...v)!.n ?? 0), today = slotDate(localNow('America/New_York'))
  const by = Object.fromEntries(db.all('SELECT status, count(*) n FROM bookings GROUP BY status').map(r => [r.status, r.n as number])), s = (...l: string[]) => l.reduce((a, x) => a + (by[x] ?? 0), 0)
  const visits = db.all(`SELECT client_id, count(*) n FROM bookings WHERE status='completed' GROUP BY client_id`)
  const cooks = db.all('SELECT user_id FROM cooks c JOIN users u ON u.id=c.user_id WHERE u.deleted=0').map(r => cookProfile(db, r.user_id).screening.listed)
  const monday = addDays(today, -((new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7))
  return {
    requests: s('requested', 'countered'), planning: s('planning'), booked: s('booked'), finished: s('completed'), lost: { declined: s('declined'), cancelled: s('cancelled'), expired: s('expired') },
    moneyCents: n(`SELECT sum(rate_cents*hours) n FROM bookings WHERE status='completed'`),
    backCents: n("SELECT sum(cents) n FROM refunds WHERE status='paid'"), customers: visits.length, repeat: visits.filter(v => v.n > 1).length, regular: n(`SELECT count(*) n FROM series WHERE status='on'`),
    rating: db.get("SELECT avg(stars) n FROM reviews WHERE hidden=''")!.n, reviews: n("SELECT count(*) n FROM reviews WHERE hidden=''"),
    clients: n(`SELECT count(*) n FROM users WHERE role='client' AND deleted=0`), cooksListed: cooks.filter(Boolean).length, cooksWaiting: cooks.filter(x => !x).length,
    invited: n('SELECT count(*) n FROM users WHERE invited_by IS NOT NULL AND deleted=0'),
    waitlist: n('SELECT count(*) n FROM waitlist'), waitlistStates: db.all('SELECT state, count(*) n FROM waitlist GROUP BY state ORDER BY n DESC, state LIMIT 5').map(r => ({ state: r.state, people: r.n })),
    weeks: Array.from({ length: 8 }, (_, i) => {
      const from = addDays(monday, -7 * i), to = addDays(from, 7)
      return { from, requests: n('SELECT count(*) n FROM bookings WHERE created_at>=? AND created_at<? AND series_id IS NULL', from, to), finished: n(`SELECT count(*) n FROM bookings WHERE status='completed' AND slot>=? AND slot<?`, from, to), people: n(`SELECT count(*) n FROM users WHERE role<>'admin' AND created_at>=? AND created_at<?`, from, to) }
    }),
  }
}
