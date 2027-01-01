import { CHECK_IN_HOURS, WAY_HOURS, clockTime, hoursUntil, longDate } from '@cook/shared'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { corner, useTheme } from '../../lib/theme'
import { Face } from '../Face'
import { Button, Panel, Row, Stack, T } from '../ui'
import type { StepProps } from './types'

/** Who is coming, the number that proves it, and where the visit stands on the day. */
export function Arrival({ b, act, busy }: StepProps) {
  const go = useRouter(), c = useTheme(), a = b.arrival
  if (!a || !b.slot) return null
  const cook = b.role === 'cook', until = hoursUntil(b.slot, b.zone), at = (iso: string) => clockTime(iso, b.zone), booked = b.status === 'booked'
  const steps: [string, string | null][] = [[cook ? 'You are on the way' : 'On the way', a.wayAt], [cook ? 'You checked in' : 'Arrived', a.inAt], [cook ? 'You checked out' : 'Left', a.outAt]]
  const seen = steps.filter(([, t]) => t)
  return (
    <Panel>
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <Face id={b.cookFace} name={b.cookName} size={cook ? 56 : 92} />
        <Stack gap={4} style={{ flex: 1 }}>
          <T size="heading">{cook ? 'At the door' : booked && !a.outAt ? `${b.cookName} is coming to you` : `${b.cookName} came to you`}</T>
          {cook || !b.cookCheckedOn ? null : <T>Identity and criminal record check completed on {longDate(b.cookCheckedOn).split(', ')[1]}, {b.cookCheckedOn.slice(0, 4)}.</T>}
        </Stack>
      </View>
      {b.cookFace || !booked || a.inAt ? null : cook ? <><T bold>Add a photo of yourself, so that {b.with} knows who is at the door.</T><Row><Button label="Add my photo" onPress={() => go.push('/profile')} /></Row></> : <T>{b.cookName} hasn’t added a photo yet. Ask for the number below before you let anyone in.</T>}
      {booked && !a.inAt ? <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <View style={{ backgroundColor: c.card, borderWidth: 1.5, borderColor: c.line, borderRadius: corner.small, paddingHorizontal: 14, paddingVertical: 8 }}><T size="title" role="none" aria-label={`Door number ${[...a.code].join(' ')}`}>{a.code}</T></View>
        <T style={{ flex: 1 }}>{cook ? `Say this number at the door. ${b.with} has the same one.` : 'Ask the cook for this number at the door. Only you two have it.'}</T>
      </View> : null}
      {seen.length ? <Stack gap={2}>{seen.map(([name, t]) => <T key={name} bold>{name}, {at(t!)}</T>)}</Stack> : booked && !cook && until < 0 ? <T bold>{b.with} hasn’t checked in yet. Send a message, or report a problem if nobody comes.</T> : null}
      {cook && booked ? <Row>
        {!a.wayAt && !a.inAt && until <= WAY_HOURS ? <Button busy={busy} label="I’m on my way" onPress={() => act('onWay')} /> : null}
        {!a.inAt && until <= CHECK_IN_HOURS ? <Button kind="main" busy={busy} label="Check in" onPress={() => act('arrive')} /> : null}
        {a.inAt && !a.outAt ? <Button busy={busy} label="Check out" onPress={() => act('leave')} /> : null}
        {seen.length ? <Button kind="quiet" disabled={busy} label="Take the last one back" onPress={() => act('undoArrival')} /> : null}
      </Row> : null}
      {cook && booked && until > WAY_HOURS ? <T soft size="small">On the day you can tell {b.with} here that you are on your way, and check in and out. Our team sees it too, so that someone notices when a visit goes wrong.</T> : null}
      {booked && until <= WAY_HOURS ? <Danger {...{ b, act, busy }} /> : null}
    </Panel>
  )
}

/** One tap tells the team. What to do right now comes first. */
function Danger({ b, act, busy }: StepProps) {
  const [open, setOpen] = useState(false), [sent, setSent] = useState(false), cook = b.role === 'cook'
  const name = cook ? 'I don’t feel safe' : 'This isn’t the right person'
  if (!open) return <Row><Button kind="quiet" label={name} onPress={() => setOpen(true)} /></Row>
  return (
    <View role="alert" style={{ gap: 10 }}>
      <T bold bad>{cook ? 'Leave if you don’t feel safe. You don’t have to finish the visit.' : 'Don’t let them in, and keep the door closed.'}</T>
      <T>Call 911 if anyone is in danger. Our team may not see your report straight away.</T>
      {sent ? <T role="status" bold>Your report was sent to our team.</T> : <Row><Button kind="main" busy={busy} label="Tell the team" onPress={async () => { if (await act('report', { body: cook ? 'The cook doesn’t feel safe at this visit.' : 'The person at the door isn’t the cook in the photo.' })) setSent(true) }} /><Button label="Close" onPress={() => setOpen(false)} /></Row>}
    </View>
  )
}
