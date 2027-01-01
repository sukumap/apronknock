/**
 * What one visit costs the cook. All of it is an estimate to help a cook decide, and only the cook sees it.
 */

/** The IRS business mileage rate for 2027, in tenths of a cent. It covers fuel, wear, insurance and repairs. Check it every January. */
export const MILE_TENTHS = 765, MILE_YEAR = 2027
/** Roads are longer than a straight line between two ZIP codes. */
const ROAD = 1.3
/** People who work for themselves pay 15.3% on 92.35% of what is left after costs. Income tax comes on top. */
const SELF_EMPLOYMENT = 0.153 * 0.9235

export const roadMiles = (straight: number) => Math.max(1, Math.round(straight * ROAD))
/** Minutes one way: slow for the first five miles, then faster. */
export const driveMinutes = (road: number) => Math.round(Math.min(road, 5) / 24 * 60 + Math.max(road - 5, 0) / 45 * 60)

export interface VisitWeather {
  slot: string
  /** `later`: the forecast doesn't reach that far yet. `unknown`: it couldn't be looked up. */
  state: 'known' | 'later' | 'unknown'
  /** For example "Light snow, 28°F". */
  text: string
  /** Extra minutes one way, and what to look out for. */
  delay: number; warning: string
}
export interface VisitCosts {
  /** Miles by road and minutes, both one way. Null when a ZIP code is missing. */
  miles: number | null; minutes: number | null
  earnCents: number; carCents: number; extraCents: number; taxCents: number
  /** What is left after all of these, before income tax, and the same for each hour including the drive. */
  keepCents: number; hourCents: number
  mileTenths: number; weather: VisitWeather[]
}
export function visitCosts(v: { earnCents: number; hours: number; miles: number | null; mileTenths: number; extraCents: number }): Omit<VisitCosts, 'weather'> {
  const minutes = v.miles === null ? null : driveMinutes(v.miles), carCents = Math.round((v.miles ?? 0) * 2 * v.mileTenths / 10)
  const left = v.earnCents - carCents - v.extraCents, taxCents = Math.max(0, Math.round(left * SELF_EMPLOYMENT)), keepCents = left - taxCents
  return { miles: v.miles, minutes, earnCents: v.earnCents, carCents, extraCents: v.extraCents, taxCents, keepCents, hourCents: Math.round(keepCents / (v.hours + (minutes ?? 0) * 2 / 60)), mileTenths: v.mileTenths }
}
