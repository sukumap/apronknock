import { OPEN_STATUSES, dollars } from '@cook/shared'
import type { Booking, Step } from '@cook/shared'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'
import { Chat } from '../../components/visit/Chat'
import { DishStep } from '../../components/visit/DishStep'
import { ListStep } from '../../components/visit/ListStep'
import { TimeStep } from '../../components/visit/TimeStep'
import { VisitStep } from '../../components/visit/VisitStep'
import type { StepProps } from '../../components/visit/types'
import { AvoidPanel } from '../../components/Avoid'
import { LateRule } from '../../components/Late'
import { Page } from '../../components/Page'
import { Button, Choices, Field, Panel, Problem, Row, Stack, T, Waiting } from '../../components/ui'
import { api } from '../../lib/api'
import { useAction, useLoad } from '../../lib/hooks'
import { useTheme, useWide } from '../../lib/theme'
import { statusText } from './index'

const STEPS: { value: Step; label: string }[] = [{ value: 'time', label: 'Time' }, { value: 'dishes', label: 'Dishes' }, { value: 'supplies', label: 'Who brings what' }, { value: 'book', label: 'Visit' }]

export default function Visit() {
  const { id } = useLocalSearchParams<{ id: string }>(), wide = useWide(940), c = useTheme(), a = useAction(), go = useRouter()
  const { data: b, error, load, put } = useLoad<Booking>(`/bookings/${id}`, 4000)
  const [chosen, setChosen] = useState<Step | null>(null), [side, setSide] = useState<'plan' | 'chat'>('plan')
  const act = useCallback((action: string, args: object = {}) => a.run(async () => {
    try { put(await api<Booking>('POST', `/bookings/${id}/${action}`, args)) } catch (e) { void load(); throw e }
  }), [a.run, id, load, put])

  const chatShown = wide || side === 'chat', last = b?.messages.at(-1)?.id ?? 0, unread = b?.unread ?? 0
  useEffect(() => { if (chatShown && unread) void api<Booking>('POST', `/bookings/${id}/read`, { id: last }).then(put).catch(() => {}) }, [chatShown, unread, last, id, put])
  // Follow the plan forward when a step is settled, so nobody is left on a finished step.
  const turnStep = b?.turn?.step, status = b?.status
  useEffect(() => { setChosen(null) }, [turnStep, status])

  if (!b) return <Page title="Visit" role={['client', 'cook']}><Waiting error={error} retry={load} /></Page>
  const mine = b.turn?.who === b.role, planned = b.status === 'planning' || b.status === 'booked' || b.status === 'completed'
  const step: Step = !planned ? 'time' : chosen ?? b.turn?.step ?? 'book'
  const p: StepProps = { b, act, busy: a.busy }
  const plan = (
    <Stack gap={18} style={wide ? { flex: 1.35 } : undefined}>
      {planned ? <Choices small label="Steps" options={STEPS} value={step} onChange={setChosen} /> : null}
      <Problem text={a.error} />
      {(step === 'time' || step === 'book') && (planned || OPEN_STATUSES.includes(b.status)) ? <AvoidPanel b={b} /> : null}
      {step === 'time' ? <TimeStep {...p} /> : step === 'dishes' ? <DishStep {...p} /> : step === 'supplies' ? <ListStep {...p} /> : <VisitStep {...p} open={setChosen} />}
      <Endings {...p} />
    </Stack>
  )
  return (
    <Page title={`Visit with ${b.with}`} role={['client', 'cook']} foot={b.turn ? (
      <View role="status" style={{ backgroundColor: mine ? c.saffron : c.field, paddingVertical: 10, paddingHorizontal: 18 }}>
        <View style={{ width: '100%', maxWidth: 1084, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 12, justifyContent: 'space-between', minHeight: 46 }}>
          <T bold color={mine ? c.onSaffron : c.ink} style={{ flex: 1 }}>{mine ? `Your turn: ${b.turn.text.toLowerCase()}` : `Waiting for ${b.with}: ${b.turn.text.toLowerCase()}`}</T>
          {mine && (step !== b.turn.step || (!wide && side === 'chat')) ? <Button small label="Show me" onPress={() => { setChosen(null); setSide('plan') }} /> : null}
        </View>
      </View>) : undefined}>
      <Row><Button kind="quiet" label="All visits" onPress={() => go.dismissTo('/visits')} /></Row>
      <Row style={{ justifyContent: 'space-between' }}><T size="title">Visit with {b.with}</T><T bold>{statusText(b.status, b.role)}</T></Row>
      {error ? <Problem text={error} /> : null}
      {wide ? null : <Choices label="Show" value={side} onChange={setSide} options={[{ value: 'plan', label: 'Plan' }, { value: 'chat', label: unread && side === 'plan' ? `Messages (${unread})` : 'Messages' }]} />}
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: 30, alignItems: wide ? 'flex-start' : 'stretch' }}>
        {wide || side === 'plan' ? plan : null}
        {chatShown ? <Chat {...p} wide={wide} /> : null}
      </View>
    </Page>
  )
}

/** Cancelling and reporting, kept away from the main steps. */
function Endings({ b, act, busy }: StepProps) {
  const [open, setOpen] = useState<'' | 'cancel' | 'report'>(''), [text, setText] = useState(''), [sent, setSent] = useState(false)
  const canCancel = OPEN_STATUSES.includes(b.status) && !(b.role === 'cook' && b.status === 'requested')
  const costs = b.role === 'client' && b.late?.now ? b.late.cents : 0
  if (open === 'cancel' && canCancel) return <Panel><T bold>Cancel this visit?</T><T>{b.with} will see that it is cancelled. You can’t undo this.</T>{costs ? <T bold bad>It starts in less than {b.late!.hours} hours, so you pay {dollars(costs)}. All of it goes to the cook.</T> : b.role === 'cook' && b.status === 'booked' ? <T>{b.with} pays nothing. If you only need another time, ask to move the visit instead.</T> : null}{b.late && b.role === 'client' ? <LateRule late={b.late} role="client" name={b.with} /> : null}<Row><Button kind="bad" busy={busy} label={costs ? `Cancel and pay ${dollars(costs)}` : 'Yes, cancel it'} onPress={() => { void act('cancel', costs ? { sure: true } : {}); setOpen('') }} /><Button label="Keep the visit" onPress={() => setOpen('')} /></Row></Panel>
  if (open === 'report') return (
    <Panel>
      <Field label="What went wrong?" value={text} onChangeText={setText} multiline maxLength={2000} help={`Only our team sees this, not ${b.with}. If someone is in danger, call 911 first.`} />
      <Row><Button kind="main" busy={busy} disabled={!text.trim()} label="Send report" onPress={async () => { if (await act('report', { body: text })) { setText(''); setSent(true); setOpen('') } }} /><Button label="Close" onPress={() => setOpen('')} /></Row>
    </Panel>
  )
  return <Row>{sent ? <T role="status" bold>Your report was sent to our team.</T> : null}{canCancel ? <Button kind="quiet" label="Cancel this visit" onPress={() => setOpen('cancel')} /> : null}<Button kind="quiet" label="Report a problem" onPress={() => { setSent(false); setOpen('report') }} /></Row>
}
