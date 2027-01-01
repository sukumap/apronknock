import { LATE_CANCEL_HOURS, MAX_TIP, MIN_TIP, dollars, lateCents, payLabel, serviceFee } from '@cook/shared'
import type { PayKind, PayMethod, PayMode, Payment, PaymentLine, Payments, Role, Tip } from '@cook/shared'
import { publicName } from './cooks.ts'
import type { Db, Row } from './db.ts'
import { alertOther } from './email.ts'
import { must } from './errors.ts'

/**
 * What a payment company has to do for us. The company keeps the card details and gives us only a reference.
 * `key` is the same each time one charge is tried again, so a client is never charged twice for one try.
 */
export interface Provider { charge(ref: string, cents: number, key: string): Promise<{ ok: true; ref: string } | { ok: false }> }

/** Moves no money. Every charge works, apart from the method made to be declined. */
export const practice: Provider = {
  charge: async (ref, _cents, key) => (ref === 'practice-declined' ? { ok: false } : { ok: true, ref: `practice-${key}` }),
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

export const tipOf = (db: Db, bookingId: number): Tip | null => (db.get('SELECT cents, status FROM tips WHERE booking_id=?', bookingId) as Tip | undefined) ?? null
/** One tip for each visit. A failed one can be tried again. */
export function addTip(db: Db, b: Row, cents: number, methodId: number | undefined) {
  const m = methodId === undefined ? undefined : db.get('SELECT * FROM pay_methods WHERE id=? AND client_id=?', methodId, b.client_id), old = tipOf(db, b.id)
  must(m, 'Choose how you want to pay first.', 422)
  must(cents >= MIN_TIP && cents <= MAX_TIP, `A tip can be ${dollars(MIN_TIP)} to ${dollars(MAX_TIP)}.`)
  must(!old || old.status === 'failed', 'You already left a tip for this visit.', 409)
  db.run(`INSERT INTO tips(booking_id,client_id,cook_id,method_id,method,cents,status) VALUES(?1,?2,?3,?4,?5,?6,'due')
    ON CONFLICT DO UPDATE SET method_id=?4, method=?5, cents=?6, status='due', at=CURRENT_TIMESTAMP`, b.id, b.client_id, b.cook_id, m.id, payLabel(m.kind), cents)
}
export const forgetPayment = (db: Db, bookingId: number) => db.run(`DELETE FROM payments WHERE booking_id=? AND status='saved'`, bookingId)
/** The visit is finished, so the saved payment can be charged. */
export const paymentDue = (db: Db, bookingId: number) => db.run(`UPDATE payments SET status='due', at=CURRENT_TIMESTAMP WHERE booking_id=? AND status='saved'`, bookingId)

const shape = (p: Row): Payment => ({ for: p.what, cents: p.cents, status: p.status, method: p.method, at: `${p.at.replace(' ', 'T')}Z` })
export const paymentOf = (db: Db, bookingId: number): Payment | null => { const p = db.get('SELECT * FROM payments WHERE booking_id=?', bookingId); return p ? shape(p) : null }

export function paymentsFor(db: Db, userId: number, role: Role, mode: PayMode): Payments {
  const them = role === 'client' ? 'cook' : 'client'
  const payments: PaymentLine[] = db.all(`SELECT p.*, b.slot, u.name FROM (SELECT booking_id, client_id, cook_id, method, cents, status, at, what FROM payments UNION ALL SELECT booking_id, client_id, cook_id, method, cents, status, at, 'tip' FROM tips) p JOIN bookings b ON b.id=p.booking_id JOIN users u ON u.id=p.${them}_id WHERE p.${role}_id=? ORDER BY p.booking_id DESC, p.what='tip' LIMIT 200`, userId)
    .map(p => ({ ...shape(p), method: role === 'client' ? p.method : '', bookingId: p.booking_id, with: publicName(p.name), slot: p.slot }))
  return { mode, methods: role === 'client' ? methodsOf(db, userId) : [], payments }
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
  })
  running = next.catch(() => {})
  return next
}
