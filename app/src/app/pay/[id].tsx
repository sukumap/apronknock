import { LATE_CANCEL_HOURS, dollars, lateCents, longSlot, serviceFee } from '@cook/shared'
import type { Booking, Payments } from '@cook/shared'
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { PayMethods, PracticeNote } from '../../components/PayMethods'
import { AvoidPanel } from '../../components/Avoid'
import { LateRule } from '../../components/Late'
import { Page } from '../../components/Page'
import { Button, Fact, Panel, Problem, Row, T, Waiting } from '../../components/ui'
import { api } from '../../lib/api'
import { useAction, useLoad } from '../../lib/hooks'

/** Choosing how to pay while booking, or after a payment failed. */
export default function Pay() {
  const { id } = useLocalSearchParams<{ id: string }>(), go = useRouter(), a = useAction()
  const visit = useLoad<Booking>(`/bookings/${id}`), mine = useLoad<Payments>('/me/payments'), [picked, setPicked] = useState<number | null>(null)
  const b = visit.data, p = mine.data, back = () => go.dismissTo({ pathname: '/visits/[id]', params: { id } })
  if (!b || !p) return <Page title="Payment" role="client" narrow><Waiting error={visit.error || mine.error} retry={() => { void visit.load(); void mine.load() }} /></Page>
  const failed = b.payment?.status === 'failed', booking = b.status === 'planning' && b.agreed.client && b.agreed.cook
  if (b.payMode === 'off' || !(failed || booking)) return <Redirect href={{ pathname: '/visits/[id]', params: { id } }} />
  const late = failed && b.payment!.for === 'late', due = failed ? b.payment!.cents : b.totalCents
  const usable = p.methods.filter(m => !(failed && m.label === b.payment!.method)), method = usable.find(m => m.id === picked) ?? (failed ? undefined : usable[0]), fee = serviceFee(b.rateCents * b.hours)
  const send = () => void a.run(async () => {
    try { await api('POST', `/bookings/${id}/${failed ? 'pay' : 'book'}`, { method: method!.id, ...(failed ? {} : { terms: b.terms }) }); back() }
    catch (e) { void visit.load(); throw e }
  })
  return (
    <Page title="Payment" role="client" narrow>
      <Row><Button kind="quiet" label="Back to the visit" onPress={back} /></Row>
      <T size="title">{failed ? late ? 'Pay for cancelling late' : 'Pay for your visit' : 'How do you want to pay?'}</T>
      {failed ? <T>Your {b.payment!.method} didn’t go through. Choose another way to pay.</T> : null}
      <Panel>
        <Fact name="Cook">{b.with}</Fact>
        <Fact name="When">{longSlot(b.slot!, b.hours)}</Fact>
        {late ? null : <Fact name={`${b.hours} hours`}>{dollars(b.rateCents * b.hours)}</Fact>}
        {fee && !late ? <Fact name="Service fee">{dollars(fee)}</Fact> : null}
        <Fact name="Total">{dollars(due)}</Fact>
      </Panel>
      {booking ? <AvoidPanel b={b} /> : null}
      <PayMethods data={{ ...p, methods: usable }} put={mine.put} value={method?.id ?? null} onChange={setPicked} />
      <T>{late ? `You cancelled late, so this goes to your cook.` : failed ? 'You pay now, because the visit is finished.' : 'You pay nothing today. We charge this after the visit is finished.'}</T>
      {booking && lateCents(1000) ? <LateRule late={{ hours: LATE_CANCEL_HOURS, cents: lateCents(b.rateCents * b.hours), now: false }} role="client" name={b.with} /> : null}
      {b.items.some(i => i.kind === 'ingredient' && i.owner === 'cook') ? <T soft>Groceries the cook buys aren’t included. Agree with {b.with} how you will pay the receipt.</T> : null}
      <Problem text={a.error} />
      <Row><Button kind="main" busy={a.busy} disabled={!method} label={!method ? 'Choose a way to pay' : failed ? `Pay ${dollars(due)}` : 'Book this visit'} onPress={send} /></Row>
      <PracticeNote />
    </Page>
  )
}
