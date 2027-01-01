import { DAYS_AHEAD, WEEKDAYS, everyText, hourName, longSlot, slotDate, slotHour, weekday } from '@cook/shared'
import { useState } from 'react'
import { Button, Choices, Panel, Row, T } from '../ui'
import type { StepProps } from './types'

/** The same visit every week or two. The client asks, the cook agrees, and either of them can stop it. */
export function RegularVisits({ b, act, busy }: StepProps) {
  const [open, setOpen] = useState(false), [every, setEvery] = useState<1 | 2>(1), [stop, setStop] = useState(false), cook = b.role === 'cook', r = b.regular, slot = r?.slot ?? b.slot!
  const at = `${WEEKDAYS[weekday(slotDate(slot))]} at ${hourName(slotHour(slot))}`
  const how = `Same dishes, list and price each time, booked up to ${DAYS_AHEAD} days ahead. ${cook ? 'You' : 'You and the cook'} can still change, move or cancel any single visit.`
  if (!r) {
    if (cook) return null
    if (!open) return <Row><Button label="Make this a regular visit" onPress={() => setOpen(true)} /></Row>
    return (
      <Panel>
        <T bold>How often should {b.with} come on {at}?</T>
        <Choices label="How often" value={every} onChange={setEvery} options={[{ value: 1, label: 'Every week' }, { value: 2, label: 'Every two weeks' }]} />
        <T>{how}{b.payMode === 'off' ? '' : ' You are charged after each visit, the same way as for this one.'}</T>
        <Row><Button kind="main" busy={busy} label={`Ask ${b.with}`} onPress={async () => { if (await act('regular', { every })) setOpen(false) }} /><Button label="Not now" onPress={() => setOpen(false)} /></Row>
      </Panel>
    )
  }
  if (r.status === 'asked') return cook
    ? <Panel><T bold>{b.with} asks for this visit {everyText(r.every)}, on {at}</T><T>{how} If you close a time on your Hours page before it is booked, that visit is skipped.</T><Row><Button kind="main" busy={busy} label="Agree to regular visits" onPress={() => act('agreeRegular')} /><Button disabled={busy} label="No, just this visit" onPress={() => act('stopRegular')} /></Row></Panel>
    : <Panel><T bold>You asked {b.with} to come {everyText(r.every)}, on {at}</T><T>Nothing more is booked until {b.with} agrees.</T><Row><Button busy={busy} label="Take it back" onPress={() => act('stopRegular')} /></Row></Panel>
  return (
    <Panel>
      <T bold>Regular visits: {everyText(r.every)}, on {at}</T>
      <T>{r.next ? `The next one is ${longSlot(r.next, b.hours)}.` : 'The next one is booked when it is less than two weeks away.'}</T>
      {stop ? <><T>No more visits will be added. Visits that are already booked stay until someone cancels them.</T><Row><Button kind="bad" busy={busy} label="Yes, end them" onPress={async () => { await act('stopRegular'); setStop(false) }} /><Button label="Keep them" onPress={() => setStop(false)} /></Row></>
        : <Row><Button kind="quiet" label="End the regular visits" onPress={() => setStop(true)} /></Row>}
    </Panel>
  )
}
