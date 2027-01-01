import { LATE_CANCEL_IS_EXAMPLE, dollars } from '@cook/shared'
import type { Booking } from '@cook/shared'
import { T } from './ui'

/** The rule for cancelling late, for the person reading it. */
export function LateRule({ late, role, name }: { late: NonNullable<Booking['late']>; role: Booking['role']; name: string }) {
  return <>
    <T>{role === 'client' ? `You can cancel for free until ${late.hours} hours before the visit. After that you pay ${dollars(late.cents)}, and all of it goes to the cook.` : `If ${name} cancels less than ${late.hours} hours before the visit, you get ${dollars(late.cents)}.`}</T>
    {LATE_CANCEL_IS_EXAMPLE ? <T soft size="small">The amount and the time are examples for practice mode, and not decided yet.</T> : null}
  </>
}
