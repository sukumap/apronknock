import { CHECK_WORDS, longDate, longSlot } from '@cook/shared'
import type { CheckStatus, CookProfile, Slot, TeamReview, TodayVisit } from '@cook/shared'
import { useState } from 'react'
import { History } from '../components/History'
import { FromCooks } from '../components/FromCooks'
import { MoneyBack } from '../components/MoneyBack'
import { Numbers } from '../components/Numbers'
import { Today } from '../components/Today'
import { Reviews } from '../components/Reviews'
import { SecondCode } from '../components/SecondCode'
import { Page } from '../components/Page'
import { Button, Card, Choices, Fact, Panel, Problem, Row, Stack, T, Tick, Waiting } from '../components/ui'
import { api } from '../lib/api'
import { useAction, useLoad } from '../lib/hooks'
import { useSession } from '../lib/session'

interface Entry { id: number; name: string; email: string; cook: CookProfile; /** Booked visits of a cook who is stopped. */ waiting: { id: number; slot: Slot; hours: number; name: string; email: string }[] }
interface Waiter { id: number; email: string; city: string; state: string; at: string }
interface Report { id: number; bookingId: number | null; talkId: number | null; body: string; name: string; role: string; email: string; resolved: boolean }
const CHECKS = (Object.keys(CHECK_WORDS) as CheckStatus[]).map(value => ({ value, label: CHECK_WORDS[value] }))
export default function Admin() {
  const { me } = useSession(), on = me?.role === 'admin' && (me.code?.on || !me.code?.needed), [tab, setTab] = useState<'numbers' | 'today' | 'cooks' | 'reviews' | 'feedback' | 'reports' | 'payments' | 'waitlist' | 'history'>('numbers')
  const cooks = useLoad<Entry[]>(on ? '/admin/cooks' : null, 30_000), reports = useLoad<Report[]>(on ? '/admin/reports' : null, 30_000), list = useLoad<Waiter[]>(on ? '/admin/waitlist' : null, 30_000), said = useLoad<TeamReview[]>(on ? '/admin/reviews' : null, 30_000), day = useLoad<TodayVisit[]>(on ? '/admin/today' : null, 30_000), worries = day.data?.filter(v => v.worry).length ?? 0, a = useAction()
  const waiting = reports.data?.filter(r => !r.resolved).length ?? 0, look = said.data?.filter(r => r.looked === 'open').length ?? 0
  if (me?.code?.needed && !me.code.on) return <Page title="Team" role="admin" narrow><T size="title">One more step</T><T>This page opens once you have a second code for signing in.</T><SecondCode /></Page>
  return (
    <Page title="Team" role="admin">
      <T size="title">Team</T>
      <Choices label="Show" value={tab} onChange={setTab} options={[{ value: 'numbers', label: 'Numbers' }, { value: 'today', label: worries ? `Today (${worries})` : 'Today' }, { value: 'cooks', label: 'Cooks' }, { value: 'reviews', label: look ? `Reviews (${look})` : 'Reviews' }, { value: 'feedback', label: 'From cooks' }, { value: 'reports', label: waiting ? `Reports (${waiting})` : 'Reports' }, { value: 'payments', label: 'Payments' }, { value: 'waitlist', label: list.data?.length ? `Waitlist (${list.data.length})` : 'Waitlist' }, { value: 'history', label: 'History' }]} />
      <Problem text={a.error} />
      {tab === 'numbers' ? <Numbers /> : tab === 'payments' ? <MoneyBack /> : tab === 'history' ? <History /> : tab === 'feedback' ? <FromCooks /> : tab === 'today' ? day.data ? <Today list={day.data} /> : <Waiting error={day.error} retry={day.load} /> : tab === 'cooks' ? !cooks.data ? <Waiting error={cooks.error} retry={cooks.load} /> : <>
        <Panel><T>Order each check in the screening company’s dashboard and record only the outcome here. Never paste a report or a Social Security number into this app.</T></Panel>
        {cooks.data.map(k => <CookCard key={k.id} k={k} busy={a.busy} save={more => void a.run(async () => { await api('PATCH', `/admin/cooks/${k.id}`, more); await cooks.load() })} />)}
      </> : tab === 'reviews' ? !said.data ? <Waiting error={said.error} retry={said.load} /> : <Reviews list={said.data} busy={a.busy} decide={(id, hidden) => void a.run(async () => said.put(await api<TeamReview[]>('POST', `/admin/reviews/${id}`, { hidden })))} /> : tab === 'waitlist' ? !list.data ? <Waiting error={list.error} retry={list.load} /> : <Waitlist list={list.data} busy={a.busy} remove={id => void a.run(async () => { await api('POST', `/admin/waitlist/${id}/remove`); await list.load() })} />
        : !reports.data ? <Waiting error={reports.error} retry={reports.load} /> : reports.data.length ? reports.data.map(r => (
        <Card key={r.id}><T bold>{r.name}, {r.role}, {r.bookingId ? `visit ${r.bookingId}` : `question ${r.talkId}`}</T><T soft>{r.email}</T><T>{r.body}</T>{r.resolved ? <T soft>Dealt with</T> : <Row><Button busy={a.busy} label="Mark as dealt with" onPress={() => void a.run(async () => { await api('POST', `/admin/reports/${r.id}/resolve`); await reports.load() })} /></Row>}</Card>
      )) : <T>No reports.</T>}
    </Page>
  )
}
/** The places with the most people first, because that is where to look for cooks next. */
function Waitlist({ list, busy, remove }: { list: Waiter[]; busy: boolean; remove(id: number): void }) {
  const states = Object.entries(Object.groupBy(list, w => w.state)).map(([state, people]) => ({ state, people: people! })).sort((a, b) => b.people.length - a.people.length)
  if (!list.length) return <T>Nobody is waiting yet. People can leave their email when there are no cooks near them.</T>
  return <>
    <Panel><T>Write to these people when cooks start in their area. They agreed to that and nothing else, so don’t send them other emails.</T></Panel>
    {states.map(({ state, people }) => <Card key={state}>
      <T size="heading">{state}: {people.length} {people.length === 1 ? 'person' : 'people'}</T>
      {people.map(w => <Row key={w.id} style={{ justifyContent: 'space-between' }}><T style={{ flexShrink: 1 }}>{w.city}, {w.email}</T><Button small kind="quiet" disabled={busy} label="Remove" hint={`Remove ${w.email}`} onPress={() => remove(w.id)} /></Row>)}
    </Card>)}
  </>
}
function CookCard({ k, busy, save }: { k: Entry; busy: boolean; save(more: object): void }) {
  const s = k.cook.screening, [open, setOpen] = useState(!s.listed)
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}><T size="heading">{k.name}</T><T bold>{s.listed ? 'Listed' : s.suspended ? 'Paused' : 'Hidden from clients'}</T></Row>
      <T soft>{k.email}, {k.cook.city}, {k.cook.state}</T>
      {k.waiting.length ? <Panel><T bold bad>Write to these clients</T><T>The cook can’t see their address while you look into this, and they don’t know yet.</T>{k.waiting.map(w => <T key={w.id}>{w.name}, {w.email}, {longSlot(w.slot, w.hours)}, visit {w.id}</T>)}</Panel> : null}
      {!open ? <Row><Button kind="quiet" label="Show details" hint={`Show details for ${k.name}`} onPress={() => setOpen(true)} /></Row> : <Stack>
        <Fact name="Profile">{s.profileReady ? 'Complete' : 'Not complete'}</Fact>
        <Fact name="Certificate">{s.certNumber ? `${s.certIssuer}, ${s.certNumber}, expires ${s.certExpires}` : 'Not added yet'}</Fact>
        <Fact name="Consent">{s.consentAt ? `Signed by ${s.consentName}, ${s.consentAt.slice(0, 10)}, wording ${s.consentVersion}` : 'Not signed yet'}</Fact>
        <Tick label="Certificate checked" on={s.certVerified} disabled={busy || !s.certNumber} onPress={() => save({ certVerified: !s.certVerified })} />
        <Tick label="Interview and trial cook passed" on={s.interviewPassed} disabled={busy} onPress={() => save({ interviewPassed: !s.interviewPassed })} />
        <Stack gap={6}><T bold>Background check{s.checkDate ? `, cleared ${longDate(s.checkDate)}` : ''}</T><Choices small label="Background check" value={s.check} options={CHECKS} onChange={v => { if (!busy && v !== s.check) save({ check: v }) }} /></Stack>
        <Row><Button kind={s.suspended ? 'plain' : 'bad'} disabled={busy} label={s.suspended ? 'Show to clients again' : 'Pause this cook'} onPress={() => save({ suspended: !s.suspended })} /></Row>
      </Stack>}
    </Card>
  )
}
