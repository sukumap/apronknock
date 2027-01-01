import { addDays, localNow, slotDate, slotHour, slotOf } from '@cook/shared'
import type { Slot, VisitWeather } from '@cook/shared'

/** One hour of forecast. `at` is local time at the place, written like a visit time. */
export interface Hour { at: Slot; temp: number; text: string; wind: number; chance: number }
export type Forecast = (lat: number, lon: number) => Promise<Hour[]>

/** The US National Weather Service. It is free, needs no key and asks callers to say who they are. */
export function weatherService(who = 'home-visit-app', get: typeof fetch = fetch): Forecast {
  const kept = new Map<string, { until: number; hours: Promise<Hour[]> }>()
  const json = async (url: string) => {
    const r = await get(url, { headers: { 'User-Agent': who, Accept: 'application/geo+json' }, signal: AbortSignal.timeout(4000) })
    if (!r.ok) throw new Error(`The forecast answered ${r.status}`)
    return await r.json() as { properties: any }
  }
  return (lat, lon) => {
    const key = `${lat.toFixed(2)},${lon.toFixed(2)}`, old = kept.get(key)
    if (old && old.until > Date.now()) return old.hours
    if (kept.size > 500) kept.clear()
    const hours = json(`https://api.weather.gov/points/${key}`).then(p => json(p.properties.forecastHourly)).then(f => (f.properties.periods as any[]).map(p => ({
      at: String(p.startTime).slice(0, 13), temp: Number(p.temperature), text: String(p.shortForecast), wind: Math.max(0, ...(String(p.windSpeed).match(/\d+/g) ?? []).map(Number)), chance: Number(p.probabilityOfPrecipitation?.value ?? 0) })))
    // An hour is long enough for a forecast. After a failure, try again in five minutes.
    kept.set(key, { until: Date.now() + 3_600_000, hours })
    hours.catch(() => kept.set(key, { until: Date.now() + 300_000, hours }))
    return hours
  }
}

/** How much longer the drive takes, in percent, and why. These are guesses, to be changed when cooks tell us more. */
function trouble(h: Hour): [percent: number, warning: string] {
  const t = h.text.toLowerCase(), likely = h.chance >= 30 || !/chance/.test(t)
  if (likely && /blizzard|ice|freezing|sleet|wintry|heavy snow/.test(t)) return [60, 'Ice or heavy snow. Check the roads before you leave, and talk to the client about another day.']
  if (likely && /snow|flurr/.test(t)) return [30, 'Snow. Leave early.']
  if (likely && /thunder|heavy rain/.test(t)) return [20, 'Storms or heavy rain. Leave early.']
  if (/fog/.test(t)) return [15, 'Fog. Leave early.']
  if (h.wind >= 30) return [10, `Strong wind, up to ${h.wind} miles an hour.`]
  if (likely && /rain|shower|drizzle/.test(t)) return [10, 'Rain. Allow a little more time.']
  if (h.temp <= 10) return [0, 'Very cold. Keep food and your car warm.']
  if (h.temp >= 95) return [0, 'Very hot. Keep cold food on ice on the way.']
  return [0, '']
}

/** The weather around one visit, from an hour before it starts until an hour after it ends. */
export function weatherFor(hours: Hour[] | null, slot: Slot, length: number, minutes: number | null, zone: string): VisitWeather {
  const none = { slot, text: '', delay: 0, warning: '' }
  const last = hours?.at(-1)?.at
  // Without a forecast we still know that nobody can forecast more than a week ahead.
  if (slotDate(slot) > addDays(slotDate(localNow(zone)), 7) || (last && slot > last)) return { ...none, state: 'later' }
  const from = slotOf(slotDate(slot), slotHour(slot) - 1), to = slotOf(slotDate(slot), Math.min(23, slotHour(slot) + length + 1))
  const near = hours?.filter(h => h.at >= from && h.at <= to) ?? [], start = near.find(h => h.at === slot) ?? near[0]
  if (!start) return { ...none, state: 'unknown' }
  const [percent, warning] = near.map(trouble).sort((a, b) => b[0] - a[0] || Number(!!b[1]) - Number(!!a[1]))[0]!
  return { slot, state: 'known', text: `${start.text}, ${start.temp}°F`, delay: Math.ceil((minutes ?? 0) * percent / 100), warning }
}
