import { MAX_COOKS, VISIT_HOURS } from '@cook/shared'
import type { AlsoCook, Slot } from '@cook/shared'
import { cookPage, cooksNear } from './cooks.ts'
import type { Db, Row } from './db.ts'

export interface Wish { cookId: number; slots: Slot[]; hours?: number; dishes?: string[] }

/** Other cooks who could take the same visit: free at one of the times, near enough, and able to make every dish. */
export function alsoCooks(db: Db, clientId: number, r: Wish): AlsoCook[] {
  const { zip, state } = db.get('SELECT zip, state FROM clients WHERE user_id=?', clientId)!, hours = r.hours ?? VISIT_HOURS
  const first = cookPage(db, r.cookId, false, zip), names = (r.dishes ?? []).map(key => first?.menu.find(d => d.key === key)?.name.toLowerCase())
  if (!first || !r.slots.length || names.some(n => !n)) return []
  const busy = new Set(db.all(`SELECT cook_id FROM bookings WHERE client_id=? AND status IN ('requested','countered')`, clientId).map(b => b.cook_id as number))
  return cooksNear(db, zip, state).flatMap(({ c, menu, card, open }): AlsoCook[] => {
    if (c.user_id === r.cookId || busy.has(c.user_id) || c.zone !== first.zone) return []
    const dishes = names.map(n => menu.find(d => d.name.toLowerCase() === n)?.key)
    if (dishes.some(d => !d)) return []
    const free = open(hours), slots = r.slots.filter(s => free.includes(s)), k = card(menu)
    // Without any dish picked yet, a shared cuisine is what makes another cook a fair choice.
    if (!slots.length || (!dishes.length && !k.cuisines.some(x => first.cuisines.includes(x)))) return []
    return [{ id: k.id, name: k.name, face: k.face, rating: k.rating, miles: k.miles, rateCents: k.rateCents, slots, dishes: dishes as string[] }]
  }).sort((a, b) => (b.rating?.stars ?? 0) - (a.rating?.stars ?? 0) || a.rateCents - b.rateCents).slice(0, 6)
}
export const MOST_OTHERS = MAX_COOKS - 1

/** The same visit asked of several cooks. `taken` when one of them has accepted. */
export function groupOf(db: Db, b: Row): { cooks: number; taken: boolean } | null {
  if (!b.group_id) return null
  const g = db.get('SELECT count(*) n, max(slot IS NOT NULL AND id<>?) taken FROM bookings WHERE group_id=?', b.id, b.group_id)!
  return { cooks: g.n, taken: !!g.taken }
}
