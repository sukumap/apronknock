import { CHECKLIST, dollars, eatBy, localNow, longDate, longSlot, swapsFor } from '@cook/shared'
import type { CheckStage, Item, PayStatus, Step } from '@cook/shared'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Linking, Platform, View } from 'react-native'
import { useSession } from '../../lib/session'
import { useTheme } from '../../lib/theme'
import { Button, Choices, Fact, Panel, Row, Stack, T, Tick } from '../ui'
import { LateRule } from '../Late'
import { printText } from '../../lib/print'
import { calendarFile, receipt, saveFile } from '../../lib/files'
import { Arrival } from './Arrival'
import { TipForm } from './TipForm'
import { RegularVisits } from './RegularVisits'
import { ReviewForm } from './ReviewForm'
import { Feedback, KitchenNote } from './CookOnly'
import { avoiding } from './types'
import type { StepProps } from './types'

const by = (m: string) => (m ? ` with ${m}` : '')
const PAY: Record<PayStatus, (method: string) => string> = { saved: m => `Charged after the visit${by(m)}`, due: () => 'Being charged', paid: m => `Paid${by(m)}`, failed: () => 'Didn’t go through', waived: () => 'Cancelled by our team' }
const STAGES: Record<CheckStage, string> = { before: 'Before the visit', arrival: 'When you arrive', finish: 'Before you leave' }

export function VisitStep({ b, act, busy, open }: StepProps & { open(s: Step): void }) {
  const { me } = useSession(), go = useRouter(), cook = b.role === 'cook'
  const mine = b.items.filter(i => i.owner === b.role), theirs = b.items.filter(i => i.owner !== b.role)
  const cookShops = b.items.some(i => i.kind === 'ingredient' && i.owner === 'cook')
  const noAddress = !cook && !(me?.client?.street && me.client.zip), agreed = b.agreed.client && b.agreed.cook, going = b.status === 'booked'
  const started = !!b.slot && localNow(b.zone) >= b.slot
  const finished = CHECKLIST.filter(c => c.stage === 'finish').every(c => b.checks.includes(c.key))
  return (
    <Stack gap={18}>
      <T size="heading">{b.status === 'completed' ? 'This visit is finished' : going ? 'The visit is booked' : 'Check everything once more'}</T>
      {!cook && b.payment?.status === 'failed' ? <Panel><T bold bad>Your payment didn’t go through</T><Row><Button kind="main" label="Pay another way" onPress={() => go.push({ pathname: '/pay/[id]', params: { id: b.id } })} /></Row></Panel> : null}
      {b.status === 'completed' ? <ReviewForm key={b.review ? 'done' : 'new'} {...{ b, act, busy }} /> : null}
      {b.status === 'completed' && cook ? <Feedback key={b.feedback ? 'sent' : 'open'} {...{ b, act, busy }} /> : null}
      {b.status === 'completed' ? <TipForm {...{ b, act, busy }} /> : null}
      {b.status === 'completed' && !cook ? <Row><Button label={`Book ${b.cookName} again`} onPress={() => go.push({ pathname: '/cooks/[id]', params: { id: b.cookId, again: b.id } })} /></Row> : null}
      {b.status === 'completed' && !cook && b.payment?.status === 'paid' && Platform.OS === 'web' ? <Row><Button label="Print a receipt" onPress={() => printText('Receipt', receipt(b, me?.name ?? ''))} /></Row> : null}
      <Arrival {...{ b, act, busy }} />
      <Panel>
        <Fact name="When">{b.slot ? longSlot(b.slot, b.hours) : 'Not agreed yet'}</Fact>
        <Fact name="Where">{b.street ?? (b.stopped ? `${b.city}, ${b.state}. Our team has paused your account, so the address is hidden. Write to us.` : cook && !going && b.status !== 'completed' ? `${b.city}, ${b.state}. You get the address once it is booked.` : `${b.city}, ${b.state}`)}</Fact>
        {b.entryNotes ? <Fact name="Getting in">{b.entryNotes}</Fact> : null}
        <Fact name="Dishes"><Stack gap={2}>{b.dishes.length ? b.dishes.map(d => <T bold key={d.id}>{d.name}, {d.servings} servings</T>) : <T bold>None yet</T>}</Stack></Fact>
        <Fact name="Avoid">{avoiding(b)}</Fact>
        {b.slot ? <Fact name="Eat by">{longDate(eatBy(b.slot))}</Fact> : null}
        <Fact name={cook ? 'You earn' : 'Price'}>{`${dollars(cook ? b.rateCents * b.hours : b.totalCents)} for ${b.hours} hours${cookShops ? ', plus the grocery receipt' : ''}`}</Fact>
        {b.payMode === 'off' ? <T soft size="small">The app doesn’t take payment yet. Agree with {b.with} how you will pay.</T> : b.payment ? <Fact name="Payment">{PAY[b.payment.status](b.payment.method)}</Fact> : null}
        {b.payment?.back ? <Fact name={cook ? 'Taken off' : 'Given back'}>{dollars(b.payment.back)}</Fact> : null}
      </Panel>
      {cook && !b.stopped ? <KitchenNote {...{ b, act, busy }} /> : null}
      {going && b.slot ? <Row>
        {cook && b.street ? <Button label="Directions" onPress={() => void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(b.street!)}`)} /> : null}
        {Platform.OS === 'web' ? <Button label="Add to my calendar" onPress={() => saveFile(`visit-${b.slot!.slice(0, 10)}.ics`, 'text/calendar', calendarFile(b))} /> : null}
      </Row> : null}
      {going && b.late ? <View><LateRule late={b.late} role={b.role} name={b.with} /></View> : null}
      {b.status === 'planning' ? (cook ? <T soft>{agreed ? `Waiting for ${b.with} to book.` : 'The client books once you both agree to the list.'}</T>
        : !agreed ? <Stack gap={8}><T>You can book once you both agree to the list of who brings what.</T><Row><Button label="Open the list" onPress={() => open('supplies')} /></Row></Stack>
        : noAddress ? <Stack gap={8}><T>Add your street address so {b.with} can find you. Only a cook with a booked visit sees it.</T><Row><Button kind="main" label="Add my address" onPress={() => go.push('/account')} /></Row></Stack>
        : <Row><Button kind="main" busy={busy} label={b.payMode === 'off' ? 'Book this visit' : 'Choose how to pay'} onPress={() => { if (b.payMode === 'off') void act('book', { terms: b.terms }); else go.push({ pathname: '/pay/[id]', params: { id: b.id } }) }} /></Row>) : null}
      {going || b.status === 'completed' ? <RegularVisits {...{ b, act, busy }} /> : null}
      {b.slot && b.dishes.length && (b.status === 'booked' || b.status === 'completed') ? <Row><Button label="Storage labels to print" onPress={() => go.push({ pathname: '/labels/[id]', params: { id: b.id } })} /></Row> : null}
      {b.items.some(i => i.owner === b.role && i.kind === 'ingredient') && b.status !== 'completed' ? <Row><Button label="Shopping list to print or send" onPress={() => go.push({ pathname: '/shopping/[id]', params: { id: b.id } })} /></Row> : null}
      <Items title={cook ? 'You bring' : 'You have ready'} items={mine} {...{ b, act, busy }} tick={going} />
      {going && mine.filter(i => i.state === '').length > 1 ? <Row><Button busy={busy} label="I have all of it" onPress={() => act('allReady')} /></Row> : null}
      <Items title={cook ? `${b.with} has ready` : `${b.with} brings`} items={theirs} {...{ b, act, busy }} />
      {going ? (['before', 'arrival', 'finish'] as const).map(stage => {
        const lines = CHECKLIST.filter(x => x.stage === stage && x.who === b.role)
        return lines.length ? <Stack key={stage} gap={2}><T size="heading">{STAGES[stage]}</T>{lines.map(l => <Tick key={l.key} label={l.text} on={b.checks.includes(l.key)} disabled={busy} onPress={() => act('check', { key: l.key, on: !b.checks.includes(l.key) })} />)}</Stack> : null
      }) : null}
      {going && cook ? <Row><Button kind="main" busy={busy} disabled={!started || !finished} label={!started ? 'Finish after the visit starts' : finished ? 'Finish the visit' : 'Tick every line to finish'} onPress={() => act('complete')} /></Row> : null}
      {b.status === 'completed' && b.slot ? <Panel><T bold>Eat everything by {longDate(eatBy(b.slot))}</T><T>Reheat to 165°F, and keep the fridge at 40°F or below.</T></Panel> : null}
    </Stack>
  )
}
const STATES = { '': '', have: 'Ready', swapped: 'Swapped', missing: 'Couldn’t get it' }
function Items({ title, items, b, act, busy, tick }: StepProps & { title: string; items: Item[]; tick?: boolean }) {
  const c = useTheme()
  return (
    <Stack gap={4}>
      <T size="heading">{title}</T>
      {items.length ? items.map(i => (
        <View key={i.id} style={{ paddingVertical: 8, borderBottomWidth: 1.5, borderColor: c.line, flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <T style={{ flexGrow: 1, flexBasis: 140 }}>{i.name}{i.qty ? `, ${i.qty}` : ''}</T>
          {tick ? <Choices small label={i.name} value={i.state || null} onChange={s => { if (!busy) void act('itemState', { id: i.id, state: s === i.state ? '' : s }) }}
              options={i.kind === 'ingredient' ? [{ value: 'have', label: 'Ready' }, { value: 'swapped', label: 'Swapped' }, { value: 'missing', label: 'Can’t get it' }] : [{ value: 'have', label: 'Ready' }]} />
            : i.state && b.status === 'booked' ? <T bold bad={i.state === 'missing'}>{STATES[i.state]}</T> : null}
          {i.state === 'missing' && i.kind === 'ingredient' && b.status === 'booked' ? <Swaps {...{ i, b, act, busy }} /> : null}
        </View>)) : <T soft>Nothing</T>}
    </Stack>
  )
}
/** Ideas for something the store didn't have. Anything the person may have to avoid is left out, and the cook has the last word. */
function Swaps({ i, b, act, busy }: StepProps & { i: Item }) {
  const [asked, setAsked] = useState(''), ideas = swapsFor(i.name, b).filter(s => !s.risk)
  if (!ideas.length) return null
  const question = (s: string) => (b.role === 'cook' ? `I’d use this instead of ${i.name}: ${s}. Is that fine for you?` : `Would this work instead of ${i.name}: ${s}?`)
  return (
    <Stack gap={6} style={{ flexBasis: '100%' }}>
      <T soft size="small">{b.role === 'cook' ? `These often work instead. Ask ${b.with} first:` : 'These often work instead. Ask your cook first:'}</T>
      {asked ? <T role="status" bold>You asked about: {asked}</T> : <Row>{ideas.map(s => <Button key={s.name} small disabled={busy} label={s.name} hint={`Ask about ${s.name} instead of ${i.name}`} onPress={async () => { if (await act('message', { body: question(s.name) })) setAsked(s.name) }} />)}</Row>}
    </Stack>
  )
}
