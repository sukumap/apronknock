import { longSlot } from '@cook/shared'
import { useState } from 'react'
import { Button, Choices, Panel, Row, Stack, T } from '../ui'
import type { StepProps } from './types'

/** Moving a visit that already has a time. It moves only when both people agree. */
export function Move({ b, act, busy }: StepProps) {
  const [slot, setSlot] = useState<string | null>(null)
  if (b.move) return b.move.by === b.role
    ? <Panel><T bold>You asked to move this visit to {longSlot(b.move.slot, b.hours)}</T><T>The visit stays at the old time until {b.with} agrees.</T><Row><Button busy={busy} label="Take it back" onPress={() => act('refuseMove')} /></Row></Panel>
    : <Panel><T bold>{b.with} asks to move this visit to {longSlot(b.move.slot, b.hours)}</T><Row><Button kind="main" busy={busy} label="Agree to the new time" onPress={() => act('acceptMove')} /><Button disabled={busy} label="Keep the old time" onPress={() => act('refuseMove')} /></Row></Panel>
  if (!b.alternatives.length) return null
  if (slot === null) return <Row><Button label="Move to another time" onPress={() => setSlot('')} /></Row>
  return (
    <Stack>
      <T bold>{b.role === 'cook' ? 'Choose one of your open times' : `Choose one of ${b.with}’s open times`}</T>
      <Choices small label="Open times" options={b.alternatives.slice(0, 15).map(s => ({ value: s, label: longSlot(s, b.hours) }))} value={slot} onChange={setSlot} />
      <Row><Button kind="main" busy={busy} disabled={!slot} label="Ask to move" onPress={async () => { if (await act('move', { slot })) setSlot(null) }} /><Button label="Never mind" onPress={() => setSlot(null)} /></Row>
    </Stack>
  )
}
