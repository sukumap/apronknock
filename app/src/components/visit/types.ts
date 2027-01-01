import type { Booking } from '@cook/shared'
export interface StepProps { b: Booking; act(action: string, args?: object): Promise<boolean>; busy: boolean }
/** What the person is avoiding, in words. */
export const avoiding = (b: Booking) => b.needsHidden ? 'Shown only while the visit is open' : [...b.allergens, b.avoid].filter(Boolean).join(', ') || 'No allergies'
