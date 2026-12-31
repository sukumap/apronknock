/**
 * Payment rules. All of these are guesses until the business decides them.
 * The client saves a way to pay when booking and is charged after the visit is finished.
 */

/** Added to the cook's price, in percent. 0 means the client pays exactly what the cook charges. */
export const SERVICE_FEE_PERCENT = 0
export const serviceFee = (cents: number) => Math.round(cents * SERVICE_FEE_PERCENT / 100)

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

/** saved: charged after the visit. due: being charged now. */
export type PayStatus = 'saved' | 'due' | 'paid' | 'failed'
export interface PayMethod { id: number; kind: PayKind; label: string }
export interface Payment { cents: number; status: PayStatus; method: string; at: string }
export interface PaymentLine extends Payment { bookingId: number; with: string; slot: string | null }
export interface Payments { mode: PayMode; methods: PayMethod[]; payments: PaymentLine[] }
