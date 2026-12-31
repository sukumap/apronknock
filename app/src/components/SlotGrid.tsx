import { START_HOURS, hourName } from '@cook/shared'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { Button, T } from './ui'

/** One row per day and one column per start time. */
export function SlotGrid({ rows, cell }: { rows: { key: string; label: string }[]; cell(row: string, hour: number): ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <View style={s.row}><View style={s.day} />{START_HOURS.map(h => <T key={h} bold size="small" style={s.head}>{hourName(h)}</T>)}</View>
      {rows.map(r => <View key={r.key} style={s.row}><T bold size="small" style={s.day}>{r.label}</T>{START_HOURS.map(h => <View key={h} style={s.cell}>{cell(r.key, h)}</View>)}</View>)}
    </View>
  )
}
export const SlotButton = ({ on, label, hint, onPress, disabled }: { on: boolean; label: string; hint: string; onPress(): void; disabled?: boolean }) =>
  <Button small on={on} label={label} hint={hint} onPress={onPress} disabled={disabled} style={{ paddingHorizontal: 2 }} />
export const NoSlot = ({ text = '–', hint }: { text?: string; hint: string }) => <T soft size="small" aria-label={hint} style={{ textAlign: 'center' }}>{text}</T>
const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6, alignItems: 'center', minHeight: 24 },
  day: { flex: 1.25 }, cell: { flex: 1 }, head: { flex: 1, textAlign: 'center' },
})
