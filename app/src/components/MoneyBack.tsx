import { REFUND_REASONS, dollars, longDate, slotDate } from '@cook/shared'
import type { PayStatus, RefundPayer, TeamPayment } from '@cook/shared'
import { useState } from 'react'
import { api } from '../lib/api'
import { useAction, useLoad } from '../lib/hooks'
import { Button, Card, Choices, Field, Panel, Problem, Row, Stack, T, Waiting } from './ui'

const STATUS: Record<PayStatus, string> = { saved: 'Not charged yet', due: 'Being charged', paid: 'Paid', failed: 'Not paid, the charge failed', waived: 'Cancelled by the team' }
const WHAT = { visit: 'Visit', late: 'Late cancellation', tip: 'Tip' }
const REASONS = REFUND_REASONS.map(r => ({ value: r.key as string, label: r.label }))

/** The team gives money back, or cancels a late fee that wasn't paid. */
export function MoneyBack() {
  const [find, setFind] = useState(''), [asked, setAsked] = useState(''), { data, error, load } = useLoad<TeamPayment[]>(`/admin/payments?find=${encodeURIComponent(asked)}`)
  return <>
    <Panel><T bold>There is no refund rule yet</T><T>Decide each case yourself, and treat similar cases the same way. The client hears about it. The cook hears about it only when it changes their pay.</T></Panel>
    <Row style={{ alignItems: 'flex-end' }}><Field label="Visit number, name or email" value={find} onChangeText={setFind} maxLength={100} autoCorrect={false} box={{ flexGrow: 1, flexBasis: 220 }} onSubmitEditing={() => setAsked(find.trim())} /><Button label="Search" onPress={() => setAsked(find.trim())} /></Row>
    {!data ? <Waiting error={error} retry={load} /> : data.length ? data.map(p => <One key={`${p.bookingId} ${p.what}`} p={p} load={load} />) : <T>{asked ? 'No payment matches that.' : 'No payments yet.'}</T>}
    <T soft size="small">Practice mode: no real money moves.</T>
  </>
}
function One({ p, load }: { p: TeamPayment; load(): Promise<void> }) {
  const [open, setOpen] = useState<'back' | 'waive' | null>(null), a = useAction(), left = p.cents - p.back, name = `visit ${p.bookingId}, ${WHAT[p.what].toLowerCase()}`
  const send = (path: string, body: object) => void a.run(async () => { try { await api('POST', `/admin/payments/${p.bookingId}/${path}`, body); setOpen(null) } finally { await load() } })
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}><T bold style={{ flexShrink: 1 }}>{WHAT[p.what]}, {p.client} with {p.cook}</T><T bold>{dollars(p.cents)}</T></Row>
      <T soft>Visit {p.bookingId}{p.slot ? `, ${longDate(slotDate(p.slot))}` : ''}, {p.clientEmail}</T>
      <T bad={p.status === 'failed'}>{STATUS[p.status]}</T>
      {p.refunds.map((r, i) => <T key={i} bad={r.status === 'failed'}>{r.status === 'paid' ? `${dollars(r.cents)} given back on ${longDate(r.at.slice(0, 10))}, ${r.payer === 'us' ? 'paid by us' : 'taken off the cook’s pay'}` : r.status === 'due' ? `${dollars(r.cents)} is on its way back` : `Giving back ${dollars(r.cents)} didn’t work. Try again.`}</T>)}
      <Problem text={a.error} />
      {open === 'back' ? <Back {...{ p, left }} busy={a.busy} send={b => send('refund', b)} close={() => setOpen(null)} /> : open === 'waive' ? <Waive busy={a.busy} cents={p.cents} send={reason => send('waive', { reason })} close={() => setOpen(null)} />
        : p.status === 'paid' && left ? <Row><Button label="Give money back" hint={`Give money back for ${name}`} onPress={() => setOpen('back')} /></Row>
        : p.status === 'failed' && p.what === 'late' ? <Row><Button label="Cancel this fee" hint={`Cancel this fee for ${name}`} onPress={() => setOpen('waive')} /></Row> : null}
    </Card>
  )
}
function Back({ p, left, busy, send, close }: { p: TeamPayment; left: number; busy: boolean; send(b: object): void; close(): void }) {
  const [all, setAll] = useState<boolean | null>(null), [typed, setTyped] = useState(''), [payer, setPayer] = useState<RefundPayer | null>(null), [reason, setReason] = useState<string | null>(null)
  const cents = all ? left : /^\d{1,5}(\.\d\d?)?$/.test(typed.trim()) ? Math.round(Number(typed) * 100) : 0, tooMuch = payer === 'cook' && cents > p.cookLeft, ok = cents > 0 && cents <= left && !tooMuch && payer && reason
  return (
    <Stack>
      <Stack gap={6}><T bold>How much?</T><Choices small label="How much" value={all === null ? null : all ? 'all' : 'part'} onChange={v => setAll(v === 'all')} options={[{ value: 'all', label: `All of it, ${dollars(left)}` }, { value: 'part', label: 'Another amount' }]} />
        {all === false ? <Field label="Dollars" value={typed} onChangeText={setTyped} inputMode="decimal" maxLength={8} style={{ width: 120 }} help={`Up to ${dollars(left)}.`} /> : null}</Stack>
      <Stack gap={6}><T bold>Who pays for it?</T><Choices small label="Who pays for it" value={payer} onChange={setPayer} options={[{ value: 'us', label: 'We do, the cook keeps the pay' }, { value: 'cook', label: 'It comes off the cook’s pay' }]} />{tooMuch ? <T bad>At most {dollars(p.cookLeft)} can come off the cook’s pay.</T> : null}</Stack>
      <Stack gap={6}><T bold>Why?</T><Choices small label="Why" value={reason} onChange={setReason} options={REASONS} /><T soft size="small">Only the team sees the reason.</T></Stack>
      <Row><Button kind="main" busy={busy} disabled={!ok} label={ok ? `Give ${dollars(cents)} back` : 'Answer all three first'} onPress={() => send({ what: p.what, cents, left, payer, reason })} /><Button label="Never mind" onPress={close} /></Row>
    </Stack>
  )
}
function Waive({ cents, busy, send, close }: { cents: number; busy: boolean; send(reason: string): void; close(): void }) {
  const [reason, setReason] = useState<string | null>(null)
  return (
    <Stack>
      <T>The client then doesn’t have to pay the {dollars(cents)}, and the cook doesn’t get it. Both hear about it.</T>
      <Stack gap={6}><T bold>Why?</T><Choices small label="Why" value={reason} onChange={setReason} options={REASONS} /><T soft size="small">Only the team sees the reason.</T></Stack>
      <Row><Button kind="bad" busy={busy} disabled={!reason} label={reason ? 'Cancel the fee' : 'Choose a reason'} onPress={() => send(reason!)} /><Button label="Never mind" onPress={close} /></Row>
    </Stack>
  )
}
