import { MAX_TIP, MIN_TIP, TIP_PERCENTS, dollars } from '@cook/shared'
import type { Payments } from '@cook/shared'
import { useState } from 'react'
import { useLoad } from '../../lib/hooks'
import { PayMethods } from '../PayMethods'
import { Button, Choices, Field, Panel, Row, T, Waiting } from '../ui'
import type { StepProps } from './types'

/** A tip after a finished visit. Nothing is chosen in advance, and "no" takes no tap at all. */
export function TipForm({ b, act, busy }: StepProps) {
  const [open, setOpen] = useState(false), price = b.rateCents * b.hours
  if (b.payMode === 'off') return null
  const t = b.tip
  if (b.role === 'cook') return t?.status === 'paid' ? <Panel><T bold>{b.with} left you a tip of {dollars(t.cents)}</T><T>{t.back ? `${dollars(t.back)} of it was given back.` : 'All of it is yours.'}</T></Panel> : null
  if (t && t.status !== 'failed') return <Panel><T bold>{t.status === 'paid' ? `You left ${b.with} a tip of ${dollars(t.cents)}` : `Your tip of ${dollars(t.cents)} is being charged`}</T>{t.back ? <T>{dollars(t.back)} was given back to you.</T> : null}</Panel>
  return <>
    {t ? <Panel><T bold bad>Your tip of {dollars(t.cents)} didn’t go through</T></Panel> : null}
    {open ? <Form {...{ b, act, busy, price }} close={() => setOpen(false)} /> : <Row><Button label={t ? 'Try the tip again' : `Leave ${b.with} a tip`} onPress={() => setOpen(true)} /></Row>}
  </>
}
function Form({ b, act, busy, price, close }: StepProps & { price: number; close(): void }) {
  const mine = useLoad<Payments>('/me/payments'), [choice, setChoice] = useState<number | 'own' | null>(null), [own, setOwn] = useState(''), [picked, setPicked] = useState<number | null>(null)
  // Whole dollars, because nobody tips $17.10.
  const of = (percent: number) => Math.round(price * percent / 10_000) * 100
  const typed = /^\d{1,3}(\.\d\d?)?$/.test(own.trim()) ? Math.round(Number(own) * 100) : 0, cents = choice === 'own' ? typed : choice === null ? 0 : of(choice), ok = cents >= MIN_TIP && cents <= MAX_TIP
  const usable = mine.data?.methods.filter(m => !(b.tip && m.kind === 'declined')) ?? [], method = usable.find(m => m.id === picked) ?? usable[0]
  return (
    <Panel>
      <T bold>A tip for {b.with}</T>
      <T>It is up to you, and all of it goes to your cook.</T>
      <Choices label="Amount" value={choice} onChange={setChoice} options={[...TIP_PERCENTS.map(p => ({ value: p as number | 'own', label: dollars(of(p)) })), { value: 'own', label: 'Another amount' }]} />
      {choice === 'own' ? <Field label="Dollars" value={own} onChangeText={setOwn} inputMode="decimal" maxLength={6} style={{ width: 110 }} help={`From ${dollars(MIN_TIP)} to ${dollars(MAX_TIP)}.`} /> : null}
      {!mine.data ? <Waiting error={mine.error} retry={mine.load} /> : ok ? <PayMethods data={{ ...mine.data, methods: usable }} put={mine.put} value={method?.id ?? null} onChange={setPicked} /> : null}
      <Row><Button kind="main" busy={busy} disabled={!ok || !method} label={!ok ? 'Choose an amount' : !method ? 'Choose a way to pay' : `Give ${dollars(cents)}`} onPress={async () => { if (await act('tip', { cents, method: method!.id })) close() }} /><Button label="Not now" onPress={close} /></Row>
      {b.payMode === 'practice' ? <T soft size="small">Practice mode: no real money moves.</T> : null}
    </Panel>
  )
}
