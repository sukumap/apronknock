import { longSlot } from '@cook/shared'
import { useState } from 'react'
import { View } from 'react-native'
import { useTheme } from '../../lib/theme'
import { Button, Choices, Fact, Panel, Row, Stack, T } from '../ui'
import { Costs } from './Costs'
import { Move } from './Move'
import { avoiding } from './types'
import type { StepProps } from './types'

export function TimeStep({ b, act, busy }: StepProps) {
  const c = useTheme(), cook = b.role === 'cook', [other, setOther] = useState<string | null>(null)
  const facts = <Panel><Fact name="Cooking for">{`${b.people} ${b.people === 1 ? 'person' : 'people'}`}</Fact><Fact name="Avoid">{avoiding(b)}</Fact>{b.dishes.length ? <Fact name="Dishes">{b.dishes.map(d => d.name).join(', ')}</Fact> : null}<Fact name="Where">{`${b.city}, ${b.state}`}</Fact></Panel>
  const costs = cook ? <Costs b={b} /> : null
  if (b.slot) return <Stack><T size="heading">{longSlot(b.slot)}</T><T>You both agreed this time.</T><Move {...{ b, act, busy }} />{facts}{costs}</Stack>
  if (b.status === 'countered') return (
    <Stack>
      <T size="heading">{cook ? 'You suggested another time' : `${b.with} suggests another time`}</T>
      <T bold>{longSlot(b.counter!)}</T>
      {cook ? <T soft>{b.with} will accept it or ask for one of the first times.</T> : <Row><Button kind="main" busy={busy} label="Accept this time" onPress={() => act('acceptCounter')} /><Button label="It doesn’t work for me" disabled={busy} onPress={() => act('refuseCounter')} /></Row>}
      {facts}
      {costs}
    </Stack>
  )
  if (b.status !== 'requested') return <Stack><T size="heading">This visit isn’t going ahead</T>{b.offered.map(o => <T key={o} soft>{longSlot(o)}</T>)}</Stack>
  if (!cook) return <Stack><T size="heading">You offered</T>{b.offered.map(o => <T key={o} bold>{longSlot(o)}</T>)}<T soft>{b.with} will choose one or suggest another. You can message each other in the meantime.</T>{facts}</Stack>
  return (
    <Stack>
      <T size="heading">Which of these times works?</T>
      <View>{b.offered.map(o => <Row key={o} style={{ flexWrap: 'nowrap', justifyContent: 'space-between', paddingVertical: 9, borderBottomWidth: 1.5, borderColor: c.line }}><T style={{ flexShrink: 1 }}>{longSlot(o)}</T><Button kind="main" busy={busy} label="Choose" hint={`Choose ${longSlot(o)}`} onPress={() => act('accept', { slot: o })} /></Row>)}</View>
      {facts}
      {costs}
      {other === null
        ? <Row>{b.alternatives.length ? <Button label="Suggest another time" onPress={() => setOther('')} /> : null}<Button kind="quiet" disabled={busy} label="Decline this request" onPress={() => act('decline')} /></Row>
        : <Stack><T bold>Choose one of your open times</T><Choices small label="Your open times" options={b.alternatives.slice(0, 12).map(s => ({ value: s, label: longSlot(s) }))} value={other} onChange={setOther} />
            <Row><Button kind="main" busy={busy} disabled={!other} label="Suggest this time" onPress={() => act('counter', { slot: other })} /><Button label="Back" onPress={() => setOther(null)} /></Row></Stack>}
    </Stack>
  )
}
