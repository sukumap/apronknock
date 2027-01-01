import { LENGTHS, dollars, longSlot } from '@cook/shared'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { useTheme } from '../../lib/theme'
import { Button, Choices, Fact, Panel, Row, Stack, T } from '../ui'
import { Costs } from './Costs'
import { Move } from './Move'
import { Replace } from './Replace'
import { avoiding } from './types'
import type { StepProps } from './types'

export function TimeStep({ b, act, busy }: StepProps) {
  const c = useTheme(), cook = b.role === 'cook', [other, setOther] = useState<string | null>(null), go = useRouter()
  const facts = <Panel><Fact name="Cooking for">{`${b.people} ${b.people === 1 ? 'person' : 'people'}`}</Fact><Fact name="Avoid">{avoiding(b)}</Fact>{b.dishes.length ? <Fact name="Dishes">{b.dishes.map(d => d.name).join(', ')}</Fact> : null}<Fact name="Length">{`${b.hours} hours`}</Fact><Fact name="Where">{`${b.city}, ${b.state}`}</Fact></Panel>
  const together = b.group && !b.group.taken ? <T soft>{cook ? `${b.with} asked ${b.group.cooks} cooks. The first to accept gets the visit.` : `You asked ${b.group.cooks} cooks. The first to accept gets the visit.`}</T> : null
  const costs = cook ? <Costs b={b} /> : null
  if (b.status === 'cancelled' && b.payment?.for === 'late') return <Stack><T size="heading">This visit was cancelled</T>{b.payment.status === 'waived' ? <T>Our team cancelled the late fee of {dollars(b.payment.cents)}. {cook ? 'Write to us if you have questions.' : 'You don’t pay anything.'}</T> : <><T>{cook ? `${b.with} cancelled late, so you get ${dollars(b.payment.cents)}.` : `You cancelled late, so ${dollars(b.payment.cents)} goes to your cook.`}</T><T bold bad={b.payment.status === 'failed'}>{b.payment.status === 'paid' ? 'Paid' : b.payment.status === 'failed' ? (cook ? 'The client has to try the payment again' : 'Your payment didn’t go through') : 'Being charged'}</T>{b.payment.back ? <T bold>{cook ? `${dollars(b.payment.back)} of it comes off your pay again, because the client got money back.` : `${dollars(b.payment.back)} was given back to you.`}</T> : null}</>}{!cook && b.payment.status === 'failed' ? <Row><Button kind="main" label="Pay another way" onPress={() => go.push({ pathname: '/pay/[id]', params: { id: b.id } })} /></Row> : null}</Stack>
  const off = b.status === 'cancelled' || b.status === 'expired'
  if (b.replacement) return <Replace {...{ b, act, busy }} />
  if (b.slot && !off) return <Stack><T size="heading">{longSlot(b.slot, b.hours)}</T><T>You both agreed this time.</T><Move {...{ b, act, busy }} />{b.status === 'planning' || b.status === 'booked' ? <Length {...{ b, act, busy }} /> : null}{facts}{costs}</Stack>
  if (b.status === 'countered') return (
    <Stack>
      <T size="heading">{cook ? 'You suggested another time' : `${b.with} suggests another time`}</T>
      <T bold>{longSlot(b.counter!, b.hours)}</T>
      {cook ? <T soft>{b.with} will accept it or ask for one of the first times.</T> : <Row><Button kind="main" busy={busy} label="Accept this time" onPress={() => act('acceptCounter')} /><Button label="It doesn’t work for me" disabled={busy} onPress={() => act('refuseCounter')} /></Row>}
      {facts}
      {costs}
    </Stack>
  )
  if (b.status !== 'requested') return <Stack><T size="heading">{b.group?.taken ? 'Another cook accepted this one first' : 'This visit isn’t going ahead'}</T>{b.offered.map(o => <T key={o} soft>{longSlot(o, b.hours)}</T>)}{cook ? null : <Row><Button kind="main" label="Find another cook" onPress={() => go.push('/cooks')} /></Row>}</Stack>
  if (!cook) return <Stack><T size="heading">You offered</T>{together}{b.offered.map(o => <T key={o} bold>{longSlot(o, b.hours)}</T>)}<T soft>{b.with} will choose one or suggest another. You can message each other in the meantime.</T>{facts}</Stack>
  return (
    <Stack>
      <T size="heading">Which of these times works?</T>
      {together}
      <View>{b.offered.map(o => <Row key={o} style={{ flexWrap: 'nowrap', justifyContent: 'space-between', paddingVertical: 9, borderBottomWidth: 1.5, borderColor: c.line }}><T style={{ flexShrink: 1 }}>{longSlot(o, b.hours)}</T><Button kind="main" busy={busy} label="Choose" hint={`Choose ${longSlot(o, b.hours)}`} onPress={() => act('accept', { slot: o })} /></Row>)}</View>
      {facts}
      {costs}
      {other === null
        ? <Row>{b.alternatives.length ? <Button label="Suggest another time" onPress={() => setOther('')} /> : null}<Button kind="quiet" disabled={busy} label="Decline this request" onPress={() => act('decline')} /></Row>
        : <Stack><T bold>Choose one of your open times</T><Choices small label="Your open times" options={b.alternatives.slice(0, 12).map(s => ({ value: s, label: longSlot(s, b.hours) }))} value={other} onChange={setOther} />
            <Row><Button kind="main" busy={busy} disabled={!other} label="Suggest this time" onPress={() => act('counter', { slot: other })} /><Button label="Back" onPress={() => setOther(null)} /></Row></Stack>}
    </Stack>
  )
}

/** The dishes may need more or less time than the client first thought. */
function Length({ b, act, busy }: StepProps) {
  const [hours, setHours] = useState<number | null>(null)
  if (hours === null) return <Row><Button label="Change the length" onPress={() => setHours(b.hours)} /></Row>
  return (
    <Panel>
      <T bold>How long should the visit be?</T>
      <Choices label="Length of the visit" value={hours} onChange={setHours} options={LENGTHS.map(l => ({ value: l.hours, label: `${l.hours} hours, ${dollars(b.rateCents * l.hours)}` }))} />
      <T soft>The price changes with it, so you both agree to the plan again{b.status === 'booked' ? ', and the client books again' : ''}.</T>
      <Row><Button kind="main" busy={busy} disabled={hours === b.hours} label="Change it" onPress={async () => { if (await act('setHours', { hours })) setHours(null) }} /><Button label="Keep it" onPress={() => setHours(null)} /></Row>
    </Panel>
  )
}
