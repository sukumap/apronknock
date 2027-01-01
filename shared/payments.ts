/**
 * Payment rules. All of these are guesses until the business decides them.
 * The client saves a way to pay when booking and is charged after the visit is finished.
 */

/** Added to the cook's price, in percent. 0 means the client pays exactly what the cook charges. */
export const SERVICE_FEE_PERCENT = 0
export const serviceFee = (cents: number) => Math.round(cents * SERVICE_FEE_PERCENT / 100)

/**
 * EXAMPLE VALUES, to be decided by the business. When a client cancels a booked visit this many hours or less before it starts,
 * they pay this part of the cook's price, and all of it goes to the cook. 0 percent turns it off.
 * Each booking keeps the rule it was booked with, so a change here only counts for new bookings.
 */
export const LATE_CANCEL_HOURS = 24
export const LATE_CANCEL_PERCENT = 50
/** Shows a note that the amount isn't final. Set it to false once it is decided. */
export const LATE_CANCEL_IS_EXAMPLE = true
export const lateCents = (cookCents: number) => Math.round(cookCents * LATE_CANCEL_PERCENT / 100)

/** What a client can tap as a tip, in percent of the cook's price, and the limits for an amount of their own. */
export const TIP_PERCENTS = [10, 15, 20]
export const MIN_TIP = 100, MAX_TIP = 50_000

/** `practice` moves no money and never asks for card details. `off` means the pair agrees how to pay themselves. */
export type PayMode = 'practice' | 'off'
export type PayKind = 'card' | 'apple' | 'google' | 'paypal' | 'bank' | 'declined'
export const PAY_KINDS: { kind: PayKind; label: string; about: string }[] = [
  { kind: 'card', label: 'Credit or debit card', about: 'Visa, Mastercard, American Express or Discover' },
  { kind: 'apple', label: 'Apple Pay', about: 'On an iPhone, iPad or Mac' },
  { kind: 'google', label: 'Google Pay', about: 'On Android or in Chrome' },
  { kind: 'paypal', label: 'PayPal', about: 'Your PayPal balance or a card saved there' },
  { kind: 'bank', label: 'US bank account', about: 'Paid straight from your checking account' },
  { kind: 'declined', label: 'Card that gets declined', about: 'Only in practice mode, to see what happens when a payment fails' },
]
export const payLabel = (k: PayKind) => PAY_KINDS.find(x => x.kind === k)!.label

/** saved: charged after the visit. due: being charged now. waived: the team cancelled a late fee before it was paid. */
export type PayStatus = 'saved' | 'due' | 'paid' | 'failed' | 'waived'
export interface PayMethod { id: number; kind: PayKind; label: string }
/** visit: the visit itself. late: for the cook, after a late cancellation. */
export type PayFor = 'visit' | 'late'
/** `back` is what was given back. The client sees all of it, the cook only what was taken off their pay. */
export interface Tip { cents: number; status: PayStatus; back: number }
export interface Payment { for: PayFor; cents: number; status: PayStatus; method: string; at: string; back: number }
export interface PaymentLine extends Omit<Payment, 'for'> { for: PayFor | 'tip'; bookingId: number; with: string; slot: string | null }
export interface Payments { mode: PayMode; methods: PayMethod[]; payments: PaymentLine[] }

/**
 * Why the team gives money back or cancels a late fee. Only the team sees the reason.
 * DECIDED on January 1, 2027: money that goes back to a client comes off the cook's pay. A lawyer has to check that before real money moves.
 * When a client gets money back isn't decided, so the team looks at each case.
 */
export const REFUND_RULE = 'If our team gives a client money back, it comes off your pay for that visit. If you were already paid, it comes off your next pay.'
export const REFUND_REASONS = [
  { key: 'emergency', label: 'Illness or an emergency' },
  { key: 'visit', label: 'Something went wrong with the visit' },
  { key: 'food', label: 'Something was wrong with the food' },
  { key: 'mistake', label: 'Charged by mistake' },
  { key: 'goodwill', label: 'Goodwill' },
] as const
export const REFUND_KEYS = REFUND_REASONS.map(r => r.key)
export const refundReason = (key: string) => REFUND_REASONS.find(r => r.key === key)?.label ?? ''
/** cook: it is taken off the cook's pay. us: the business pays. That is only for a service fee, which the cook never got, and for refunds from before the rule. */
export type RefundPayer = 'cook' | 'us'
/** One charge on the team's page. */
export interface TeamPayment {
  bookingId: number; what: PayFor | 'tip'; client: string; clientEmail: string; cook: string; slot: string | null; cents: number; status: PayStatus
  /** Given back already. */
  back: number
  refunds: { cents: number; payer: RefundPayer; status: 'due' | 'paid' | 'failed'; at: string }[]
}
