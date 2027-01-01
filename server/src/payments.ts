import { LATE_CANCEL_HOURS, MAX_TIP, MIN_TIP, dollars, lateCents, payLabel, serviceFee } from '@cook/shared'
import type { PayFor, PayKind, PayMethod, PayMode, Payment, PaymentLine, Payments, RefundPayer, Role, TeamPayment, Tip } from '@cook/shared'
import { publicName } from './cooks.ts'
import type { Db, Row } from './db.ts'
import { alertOther, tellTeam } from './email.ts'
import { must } from './errors.ts'
import { log } from './log.ts'

/**
 * What a payment company has to do for us. The company keeps the card details and gives us only a reference.
 * `key` is the same each time one charge is tried again, so a client is never charged twice for one try.
 */
type Answer = Promise<{ ok: true; ref: string } | { ok: false }>
export interface Provider { charge(ref: string, cents: number, key: string): Answer; /** `ref` is what the charge answered. */ refund(ref: string, cents: number, key: string): Answer }

/** Moves no money. Every charge works, apart from the method made to be declined. */
export const practice: Provider = {
  charge: async (ref, _cents, key) => (ref === 'practice-declined' ? { ok: false } : { ok: true, ref: `practice-${key}` }),
  refund: async (_ref, _cents, key) => ({ ok: true, ref: `practice-${key}` }),
}

export const totalOf = (b: Row) => { const cook = b.rate_cents * b.hours; return cook + serviceFee(cook) }

const methodsOf = (db: Db, clientId: number): PayMethod[] =>
  db.all('SELECT * FROM pay_methods WHERE client_id=? ORDER BY id', clientId).map(m => ({ id: m.id, kind: m.kind, label: payLabel(m.kind) }))

export function addMethod(db: Db, clientId: number, kind: PayKind) {
  must(!db.get('SELECT 1 FROM pay_methods WHERE client_id=? AND kind=?', clientId, kind), 'You already saved that one.', 409)
  db.run('INSERT INTO pay_methods(client_id,kind,ref) VALUES(?,?,?)', clientId, kind, `practice-${kind}`)
}
export function removeMethod(db: Db, clientId: number, id: number) {
  must(!db.get(`SELECT 1 FROM payments WHERE method_id=?1 AND client_id=?2 AND status IN ('saved','due') UNION SELECT 1 FROM bookings WHERE late_method=?1 AND client_id=?2 AND status IN ('planning','booked')`, id, clientId), 'A booked visit uses this one. You can remove it after that visit is paid.', 409)
  db.run('DELETE FROM pay_methods WHERE id=? AND client_id=?', id, clientId)
}

/** Remembers how a visit will be paid. Nothing is charged yet. */
export function savePayment(db: Db, b: Row, methodId: number | undefined, status: 'saved' | 'due') {
  const m = methodId === undefined ? undefined : db.get('SELECT * FROM pay_methods WHERE id=? AND client_id=?', methodId, b.client_id)
  must(m, 'Choose how you want to pay first.', 422)
  db.run(`INSERT INTO payments(booking_id,client_id,cook_id,method_id,method,cents,status) VALUES(?1,?2,?3,?4,?5,?6,?7)
    ON CONFLICT DO UPDATE SET method_id=?4, method=?5, cents=?6, status=?7, what='visit', at=CURRENT_TIMESTAMP`, b.id, b.client_id, b.cook_id, m.id, payLabel(m.kind), totalOf(b), status)
  // The booking keeps today's rule for late cancellations, and the way to pay for it.
  if (status === 'saved') db.run('UPDATE bookings SET late_hours=?, late_cents=?, late_method=? WHERE id=?', LATE_CANCEL_HOURS, lateCents(b.rate_cents * b.hours), m.id, b.id)
}
/** The client cancelled too late, so they pay the cook what the booking says. */
export function chargeLate(db: Db, b: Row) {
  const m = db.get('SELECT * FROM pay_methods WHERE id=? AND client_id=?', b.late_method, b.client_id)
  db.run(`INSERT INTO payments(booking_id,client_id,cook_id,method_id,method,cents,status,what) VALUES(?1,?2,?3,?4,?5,?6,'due','late')
    ON CONFLICT DO UPDATE SET method_id=?4, method=?5, cents=?6, status='due', what='late', at=CURRENT_TIMESTAMP`, b.id, b.client_id, b.cook_id, m?.id ?? null, m ? payLabel(m.kind) : 'way to pay', b.late_cents)
}
/** Another try after a payment failed, for the same amount. */
export function payAgain(db: Db, b: Row, methodId: number | undefined) {
  const m = methodId === undefined ? undefined : db.get('SELECT * FROM pay_methods WHERE id=? AND client_id=?', methodId, b.client_id)
  must(m, 'Choose how you want to pay first.', 422)
  db.run(`UPDATE payments SET method_id=?, method=?, status='due', at=CURRENT_TIMESTAMP WHERE booking_id=?`, m.id, payLabel(m.kind), b.id)
}

type What = PayFor | 'tip'
/** What was given back, as far as this person is concerned. The cook isn't told about money that came from us. */
const backOf = (db: Db, bookingId: number, what: What, role: Role): number =>
  db.get(`SELECT coalesce(sum(cents),0) n FROM refunds WHERE booking_id=? AND what=? AND status='paid' AND (?='client' OR payer='cook')`, bookingId, what, role)!.n

export const tipOf = (db: Db, bookingId: number, role: Role): Tip | null => { const t = db.get('SELECT cents, status FROM tips WHERE booking_id=?', bookingId); return t ? { cents: t.cents, status: t.status, back: backOf(db, bookingId, 'tip', role) } : null }
/** One tip for each visit. A failed one can be tried again. */
export function addTip(db: Db, b: Row, cents: number, methodId: number | undefined) {
  const m = methodId === undefined ? undefined : db.get('SELECT * FROM pay_methods WHERE id=? AND client_id=?', methodId, b.client_id), old = tipOf(db, b.id, 'client')
  must(m, 'Choose how you want to pay first.', 422)
  must(cents >= MIN_TIP && cents <= MAX_TIP, `A tip can be ${dollars(MIN_TIP)} to ${dollars(MAX_TIP)}.`)
  must(!old || old.status === 'failed', 'You already left a tip for this visit.', 409)
  db.run(`INSERT INTO tips(booking_id,client_id,cook_id,method_id,method,cents,status) VALUES(?1,?2,?3,?4,?5,?6,'due')
    ON CONFLICT DO UPDATE SET method_id=?4, method=?5, cents=?6, status='due', at=CURRENT_TIMESTAMP`, b.id, b.client_id, b.cook_id, m.id, payLabel(m.kind), cents)
}
export const forgetPayment = (db: Db, bookingId: number) => db.run(`DELETE FROM payments WHERE booking_id=? AND status='saved'`, bookingId)
/** The visit is finished, so the saved payment can be charged. */
export const paymentDue = (db: Db, bookingId: number) => db.run(`UPDATE payments SET status='due', at=CURRENT_TIMESTAMP WHERE booking_id=? AND status='saved'`, bookingId)

const shape = (db: Db, p: Row, role: Role): Payment => ({ for: p.what, cents: p.cents, status: p.status, method: p.method, at: `${p.at.replace(' ', 'T')}Z`, back: backOf(db, p.booking_id, p.what, role) })
export const paymentOf = (db: Db, bookingId: number, role: Role): Payment | null => { const p = db.get('SELECT * FROM payments WHERE booking_id=?', bookingId); return p ? shape(db, p, role) : null }

export function paymentsFor(db: Db, userId: number, role: Role, mode: PayMode): Payments {
  const them = role === 'client' ? 'cook' : 'client'
  const payments: PaymentLine[] = db.all(`SELECT p.*, b.slot, u.name FROM (SELECT booking_id, client_id, cook_id, method, cents, status, at, what FROM payments UNION ALL SELECT booking_id, client_id, cook_id, method, cents, status, at, 'tip' FROM tips) p JOIN bookings b ON b.id=p.booking_id JOIN users u ON u.id=p.${them}_id WHERE p.${role}_id=? ORDER BY p.booking_id DESC, p.what='tip' LIMIT 200`, userId)
    .map(p => ({ ...shape(db, p, role), method: role === 'client' ? p.method : '', bookingId: p.booking_id, with: publicName(p.name), slot: p.slot }))
  return { mode, methods: role === 'client' ? methodsOf(db, userId) : [], payments }
}

/* ---------- the team gives money back ---------- */
/** Charges the team may have to undo, the newest first. `find` is a visit number or part of a name or email. */
export function teamPayments(db: Db, find = ''): TeamPayment[] {
  const word = find.trim().toLowerCase(), number = /^#?\d+$/.test(word) ? Number(word.replace('#', '')) : null
  return db.all(`SELECT p.*, b.slot, b.rate_cents*b.hours price, u.name client, u.email, k.name cook FROM (SELECT booking_id, client_id, cook_id, cents, status, at, what FROM payments WHERE status<>'saved' UNION ALL SELECT booking_id, client_id, cook_id, cents, status, at, 'tip' FROM tips) p
      JOIN bookings b ON b.id=p.booking_id JOIN users u ON u.id=p.client_id JOIN users k ON k.id=p.cook_id
      WHERE ?1='' OR p.booking_id=?2 OR instr(lower(u.name),?1)>0 OR instr(lower(u.email),?1)>0 OR instr(lower(k.name),?1)>0 ORDER BY p.at DESC, p.booking_id DESC LIMIT 100`, word, number)
    .map(p => ({ bookingId: p.booking_id, what: p.what, client: p.client, clientEmail: p.email, cook: p.cook, slot: p.slot, cents: p.cents, status: p.status, back: gone(db, p).back,
      refunds: db.all('SELECT cents, payer, status, at FROM refunds WHERE booking_id=? AND what=? ORDER BY id', p.booking_id, p.what).map(r => ({ cents: r.cents, payer: r.payer, status: r.status, at: `${r.at.replace(' ', 'T')}Z` })) }))
}
/** Refunds on their way count too, or two people could give the same money back. `cookLeft` is the most that can still come off the cook's pay: a service fee never went there. */
function gone(db: Db, p: Row): { back: number; cookLeft: number } {
  const r = db.get(`SELECT coalesce(sum(cents),0) back, coalesce(sum(CASE payer WHEN 'cook' THEN cents END),0) cook FROM refunds WHERE booking_id=? AND what=? AND status<>'failed'`, p.booking_id, p.what)!
  return { back: r.back, cookLeft: Math.max(0, (p.what === 'visit' ? Math.min(p.cents, p.price) : p.cents) - r.cook) }
}
const charge = (db: Db, id: number, what: What) => { const p = db.get(`SELECT p.*, ${what === 'tip' ? "'tip' what," : ''} b.rate_cents*b.hours price FROM ${what === 'tip' ? 'tips' : 'payments'} p JOIN bookings b ON b.id=p.booking_id WHERE p.booking_id=?`, id); must(p && p.what === what, 'We couldn’t find that payment.', 404); return p }

/** `left` is what the person saw as still paid, so a second tap or a colleague can't give the same money back twice. */
export interface Refund { what: What; cents: number; left: number; reason: string }
export function giveBack(db: Db, by: number, id: number, r: Refund) {
  db.tx(() => {
    const p = charge(db, id, r.what), g = gone(db, p), left = p.cents - g.back
    must(p.status === 'paid', 'Only a payment that went through can be given back.', 409)
    must(r.left === left, 'Somebody else just changed this payment. Look at it again first.', 409)
    must(r.cents > 0 && r.cents <= left, `You can give back up to ${dollars(left)}.`)
    const fromCook = Math.min(r.cents, g.cookLeft), parts: [RefundPayer, number][] = [['cook', fromCook], ['us', r.cents - fromCook]]
    for (const [payer, cents] of parts) if (cents) db.run('INSERT INTO refunds(booking_id,what,cents,payer) VALUES(?,?,?,?)', id, r.what, cents, payer)
    log(db, by, 'refund', { user: p.client_id, booking: id, cents: r.cents, detail: `${r.what} cook ${r.reason}` })
  })
}
/** Cancels a late fee that wasn't paid. One that was paid is given back instead. */
export function waiveFee(db: Db, by: number, id: number, reason: string) {
  db.tx(() => {
    const p = charge(db, id, 'late')
    must(p.status === 'failed', p.status === 'paid' ? 'This fee was paid. Give the money back instead.' : 'This fee can’t be cancelled right now. Try again in a minute.', 409)
    db.run(`UPDATE payments SET status='waived', at=CURRENT_TIMESTAMP WHERE booking_id=?`, id)
    log(db, by, 'waive', { user: p.client_id, booking: id, cents: p.cents, detail: reason })
    alertOther(db, id, 'cook', 'waived', '')
    alertOther(db, id, 'client', 'waivedForCook', '')
  })
}

let running: Promise<void> | null = null
/** Charges every payment that is due. A second call waits for the first, so nothing is charged twice. */
export function chargeDue(db: Db, provider: Provider): Promise<void> {
  const next = (running ?? Promise.resolve()).then(async () => {
    for (const p of db.all(`SELECT p.*, m.ref, u.name cook FROM payments p LEFT JOIN pay_methods m ON m.id=p.method_id JOIN users u ON u.id=p.cook_id WHERE p.status='due'`)) {
      // If the company can't be reached, the payment stays due and is tried again with the same key.
      const r = p.ref ? await provider.charge(p.ref, p.cents, `visit-${p.booking_id}-${p.tries}`).catch(() => null) : { ok: false as const }
      if (!r) continue
      db.run('UPDATE payments SET status=?, provider_ref=?, tries=tries+1, at=CURRENT_TIMESTAMP WHERE booking_id=?', r.ok ? 'paid' : 'failed', r.ok ? r.ref : null, p.booking_id)
      if (!r.ok) alertOther(db, p.booking_id, 'cook', 'payFailed', publicName(p.cook))
    }
    for (const t of db.all(`SELECT t.*, m.ref, u.name, k.name cook FROM tips t LEFT JOIN pay_methods m ON m.id=t.method_id JOIN users u ON u.id=t.client_id JOIN users k ON k.id=t.cook_id WHERE t.status='due'`)) {
      const r = t.ref ? await provider.charge(t.ref, t.cents, `tip-${t.booking_id}-${t.tries}`).catch(() => null) : { ok: false as const }
      if (!r) continue
      db.run('UPDATE tips SET status=?, provider_ref=?, tries=tries+1, at=CURRENT_TIMESTAMP WHERE booking_id=?', r.ok ? 'paid' : 'failed', r.ok ? r.ref : null, t.booking_id)
      if (r.ok) alertOther(db, t.booking_id, 'client', 'tip', publicName(t.name)); else alertOther(db, t.booking_id, 'cook', 'tipFailed', publicName(t.cook))
    }
    for (const f of db.all(`SELECT r.*, CASE r.what WHEN 'tip' THEN t.provider_ref ELSE p.provider_ref END ref FROM refunds r LEFT JOIN payments p ON p.booking_id=r.booking_id LEFT JOIN tips t ON t.booking_id=r.booking_id WHERE r.status='due'`)) {
      const r = f.ref ? await provider.refund(f.ref, f.cents, `refund-${f.id}`).catch(() => null) : { ok: false as const }
      if (!r) continue
      db.run('UPDATE refunds SET status=?, provider_ref=?, at=CURRENT_TIMESTAMP WHERE id=?', r.ok ? 'paid' : 'failed', r.ok ? r.ref : null, f.id)
      if (!r.ok) { tellTeam(db, `Giving money back for visit ${f.booking_id} didn’t work`); continue }
      alertOther(db, f.booking_id, 'cook', 'refunded', dollars(f.cents))
      if (f.payer === 'cook') alertOther(db, f.booking_id, 'client', 'refundFromCook', dollars(f.cents))
    }
  })
  running = next.catch(() => {})
  return next
}
