import { PAY_KINDS } from '@cook/shared'
import type { PayKind, Payments } from '@cook/shared'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { api } from '../lib/api'
import { useAction } from '../lib/hooks'
import { corner, useTheme } from '../lib/theme'
import { Button, Panel, Problem, Row, Stack, T } from './ui'

export const PracticeNote = () => <Panel><T bold>Practice mode</T><T>No real money moves. Pick any way to pay to see how it works. We never ask for a card number here.</T></Panel>

interface Props { data: Payments; put(p: Payments): void; value?: number | null; onChange?: (id: number) => void }
/** The client's saved ways to pay. With `onChange` one can be chosen, otherwise they can be removed. */
export function PayMethods({ data, put, value, onChange }: Props) {
  const c = useTheme(), a = useAction(), [adding, setAdding] = useState(false)
  const left = PAY_KINDS.filter(k => !data.methods.some(m => m.kind === k.kind)), open = adding || !data.methods.length
  const add = (kind: PayKind) => void a.run(async () => {
    const p = await api<Payments>('POST', '/me/payments/methods', { kind })
    put(p); setAdding(false); onChange?.(p.methods.find(m => m.kind === kind)!.id)
  })
  return (
    <Stack>
      {data.methods.length ? <View role={onChange ? 'radiogroup' : 'list'} aria-label="Your ways to pay" style={{ gap: 9 }}>{data.methods.map(m => {
        const on = value === m.id
        return onChange ? (
          <Pressable key={m.id} role="radio" aria-label={m.label} aria-checked={on} onPress={() => onChange(m.id)} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 54, borderWidth: 2, borderRadius: corner.small, paddingHorizontal: 14, borderColor: on ? c.act : c.line, backgroundColor: on ? c.field : c.card }}>
            <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: on ? c.act : c.soft, alignItems: 'center', justifyContent: 'center' }}>{on ? <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: c.act }} /> : null}</View>
            <T bold>{m.label}</T>
          </Pressable>
        ) : (
          <View key={m.id} role="listitem" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 54, borderBottomWidth: 1.5, borderColor: c.line }}>
            <T bold>{m.label}</T><Button kind="quiet" label="Remove" hint={`Remove ${m.label}`} disabled={a.busy} onPress={() => void a.run(async () => put(await api<Payments>('POST', `/me/payments/methods/${m.id}/remove`)))} />
          </View>)
      })}</View> : null}
      {open ? <View role="group" aria-label="Add a way to pay" style={{ gap: 9 }}>
        <T bold>Add a way to pay</T>
        {left.map(k => <Pressable key={k.kind} role="button" disabled={a.busy} onPress={() => add(k.kind)} style={({ pressed }) => ({ borderWidth: 1.5, borderRadius: corner.small, borderColor: c.line, paddingHorizontal: 14, paddingVertical: 10, opacity: pressed ? 0.7 : 1 })}><T bold>{k.label}</T><T soft size="small">{k.about}</T></Pressable>)}
        {data.methods.length ? <Row><Button kind="quiet" label="Never mind" onPress={() => setAdding(false)} /></Row> : null}
      </View> : left.length ? <Row><Button label="Add another way to pay" onPress={() => setAdding(true)} /></Row> : null}
      <Problem text={a.error} />
    </Stack>
  )
}
