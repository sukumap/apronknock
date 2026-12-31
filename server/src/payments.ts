import { payLabel, serviceFee } from '@cook/shared'
import type { PayKind, PayMethod, PayMode, Payment, PaymentLine, Payments, Role } from '@cook/shared'
import { publicName } from './cooks.ts'
import type { Db, Row } from './db.ts'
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
  must(!db.get(`SELECT 1 FROM payments WHERE method_id=? AND client_id=? AND status IN ('saved','due')`, id, clientId), 'A booked visit uses this one. You can remove it after that visit is paid.', 409)
  db.run('DELETE FROM pay_methods WHERE id=? AND client_id=?', id, clientId)
}

/** Remembers how a visit will be paid. Nothing is charged yet. */
export function savePayment(db: Db, b: Row, methodId: number | undefined, status: 'saved' | 'due') {
  const m = methodId === undefined ? undefined : db.get('SELECT * FROM pay_methods WHERE id=? AND client_id=?', methodId, b.client_id)
  must(m, 'Choose how you want to pay first.', 422)
  db.run(`INSERT INTO payments(booking_id,client_id,cook_id,method_id,method,cents,status) VALUES(?1,?2,?3,?4,?5,?6,?7)
    ON CONFLICT DO UPDATE SET method_id=?4, method=?5, cents=?6, status=?7, at=CURRENT_TIMESTAMP`, b.id, b.client_id, b.cook_id, m.id, payLabel(m.kind), totalOf(b), status)
}
export const forgetPayment = (db: Db, bookingId: number) => db.run(`DELETE FROM payments WHERE booking_id=? AND status='saved'`, bookingId)
/** The visit is finished, so the saved payment can be charged. */
export const paymentDue = (db: Db, bookingId: number) => db.run(`UPDATE payments SET status='due', at=CURRENT_TIMESTAMP WHERE booking_id=? AND status='saved'`, bookingId)

const shape = (p: Row): Payment => ({ cents: p.cents, status: p.status, method: p.method, at: `${p.at.replace(' ', 'T')}Z` })
export const paymentOf = (db: Db, bookingId: number): Payment | null => { const p = db.get('SELECT * FROM payments WHERE booking_id=?', bookingId); return p ? shape(p) : null }

export function paymentsFor(db: Db, userId: number, role: Role, mode: PayMode): Payments {
  const them = role === 'client' ? 'cook' : 'client'
  const payments: PaymentLine[] = db.all(`SELECT p.*, b.slot, u.name FROM payments p JOIN bookings b ON b.id=p.booking_id JOIN users u ON u.id=p.${them}_id WHERE p.${role}_id=? ORDER BY p.booking_id DESC LIMIT 200`, userId)
    .map(p => ({ ...shape(p), method: role === 'client' ? p.method : '', bookingId: p.booking_id, with: publicName(p.name), slot: p.slot }))
  return { mode, methods: role === 'client' ? methodsOf(db, userId) : [], payments }
}

let running: Promise<void> | null = null
/** Charges every payment that is due. A second call waits for the first, so nothing is charged twice. */
export function chargeDue(db: Db, provider: Provider): Promise<void> {
  const next = (running ?? Promise.resolve()).then(async () => {
    for (const p of db.all(`SELECT p.*, m.ref FROM payments p LEFT JOIN pay_methods m ON m.id=p.method_id WHERE p.status='due'`)) {
      // If the company can't be reached, the payment stays due and is tried again with the same key.
      const r = p.ref ? await provider.charge(p.ref, p.cents, `visit-${p.booking_id}-${p.tries}`).catch(() => null) : { ok: false as const }
      if (r) db.run('UPDATE payments SET status=?, provider_ref=?, tries=tries+1, at=CURRENT_TIMESTAMP WHERE booking_id=?', r.ok ? 'paid' : 'failed', r.ok ? r.ref : null, p.booking_id)
    }
  })
  running = next.catch(() => {})
  return next
}
