import type { Rating } from '@cook/shared'
import { Pressable, View } from 'react-native'
import { useTheme } from '../lib/theme'
import { T } from './ui'

const words = (n: number) => `${n} star${n === 1 ? '' : 's'}`
/** Stars filled to the nearest whole one. Screen readers get the number. */
export function Stars({ n, size = 18 }: { n: number; size?: number }) {
  const c = useTheme()
  return <View role="img" aria-label={`${n} out of 5 stars`} style={{ flexDirection: 'row' }}>{[1, 2, 3, 4, 5].map(i => <T key={i} aria-hidden color={i <= Math.round(n) ? c.star : c.line} style={{ fontSize: size, lineHeight: size + 6 }}>★</T>)}</View>
}
export const RatingLine = ({ rating }: { rating: Rating | null }) => (rating
  ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Stars n={rating.stars} /><T bold>{rating.stars.toFixed(1)}</T><T soft>({rating.count} review{rating.count === 1 ? '' : 's'})</T></View>
  : <T soft>New here, no reviews yet</T>)

export function StarPicker({ value, onChange }: { value: number; onChange(n: number): void }) {
  const c = useTheme()
  return <View role="radiogroup" aria-label="Stars" style={{ flexDirection: 'row' }}>{[1, 2, 3, 4, 5].map(i => (
    <Pressable key={i} role="radio" aria-label={words(i)} aria-checked={value === i} onPress={() => onChange(i)} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
      <T color={i <= value ? c.star : c.line} style={{ fontSize: 34, lineHeight: 42 }}>★</T>
    </Pressable>))}</View>
}
