import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/** The middle of every ZIP code area, from the US Census Bureau (2022). ZIP codes with only PO boxes are missing. */
let zips: Map<string, [number, number]> | null = null
export function placeOf(zip: string): [lat: number, lon: number] | null {
  zips ??= new Map(readFileSync(resolve(import.meta.dirname, 'zips.txt'), 'utf8').trim().split('\n').map(l => { const [z, lat, lon] = l.split(' '); return [z!, [Number(lat), Number(lon)]] }))
  return zips.get(zip) ?? null
}
/** Whole miles in a straight line, or null when a ZIP code isn't known. */
export function milesBetween(a: string, b: string): number | null {
  const x = placeOf(a), y = placeOf(b), r = Math.PI / 180
  if (!x || !y) return null
  const h = Math.sin((y[0] - x[0]) * r / 2) ** 2 + Math.cos(x[0] * r) * Math.cos(y[0] * r) * Math.sin((y[1] - x[1]) * r / 2) ** 2
  return Math.round(2 * 3959 * Math.asin(Math.sqrt(h)))
}
