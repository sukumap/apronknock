import type { ClientProfile, Household, Me } from '@cook/shared'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { Page } from '../components/Page'
import { SecondCode } from '../components/SecondCode'
import { MyData } from '../components/MyData'
import { StateField, isState } from '../components/StateField'
import { Button, Field, Panel, Problem, Row, Stack, T, Tick } from '../components/ui'
import { api } from '../lib/api'
import { useAction, useLoad } from '../lib/hooks'
import { useSession } from '../lib/session'

export default function Account() {
  const { me, leave } = useSession(), go = useRouter()
  return (
    <Page title="Account" role={['client', 'cook', 'admin']} narrow>
      <T size="title">Your account</T>
      <T soft>{me?.email}</T>
      {me?.client ? <Address key={me.id} me={me} p={me.client} /> : null}
      {me && me.role !== 'admin' ? <Row><Button label="Payments" onPress={() => go.push('/payments')} /><Button label="Invite a friend" onPress={() => go.push('/invite')} /><Button kind="quiet" label="Questions and answers" onPress={() => go.push('/faq')} /></Row> : null}
      {me?.client?.household ? <Remembered h={me.client.household} /> : null}
      {me && me.role !== 'admin' ? <Alerts on={me.alerts} /> : null}
      {me?.role === 'admin' ? <SecondCode /> : null}
      <Password />
      <Row><Button label="Sign out" onPress={() => void leave()} /></Row>
      {me && me.role !== 'admin' ? <><MyData /><Close /></> : null}
    </Page>
  )
}
function Address({ me, p }: { me: Me; p: ClientProfile }) {
  const { setMe } = useSession(), a = useAction(), [saved, setSaved] = useState(false), [f, setF] = useState({ name: me.name, street: p.street, city: p.city, state: p.state, zip: p.zip, entryNotes: p.entryNotes })
  const set = (k: keyof typeof f) => (v: string) => { setSaved(false); setF(x => ({ ...x, [k]: v })) }
  return (
    <Stack>
      <Field label="Full name" value={f.name} onChangeText={set('name')} autoComplete="name" maxLength={80} />
      <Field label="Street address" value={f.street} onChangeText={set('street')} autoComplete="street-address" maxLength={200} help="Only a cook with a booked visit sees this." />
      <View style={{ flexDirection: 'row', gap: 12 }}><Field label="Town" value={f.city} onChangeText={set('city')} maxLength={80} box={{ flex: 1 }} /><StateField value={f.state} onChange={set('state')} /><Field label="ZIP" value={f.zip} onChangeText={v => set('zip')(v.replace(/\D/g, ''))} inputMode="numeric" maxLength={5} box={{ width: 92 }} /></View>
      <Field label="Getting in" value={f.entryNotes} onChangeText={set('entryNotes')} multiline maxLength={1000} placeholder="Parking, door, pets" />
      <Problem text={a.error} />
      <Row><Button kind="main" busy={a.busy} disabled={f.name.trim().length < 2 || f.city.trim().length < 2 || !isState(f.state) || !/^(\d{5})?$/.test(f.zip)} label="Save" onPress={() => void a.run(async () => { setMe(await api<Me>('PUT', '/me/client', f)); setSaved(true) })} />{saved ? <T role="status" bold>Saved</T> : null}</Row>
    </Stack>
  )
}
function Remembered({ h }: { h: Household }) {
  const { setMe } = useSession(), a = useAction()
  return (
    <Panel>
      <T bold>Remembered for your next request</T>
      <T>{h.people} {h.people === 1 ? 'person' : 'people'}. {h.noAllergies ? 'No allergies.' : `Avoid: ${[...h.allergens, h.avoid].filter(Boolean).join(', ')}.`}</T>
      <Problem text={a.error} />
      <Row><Button busy={a.busy} label="Forget this" onPress={() => void a.run(async () => setMe(await api<Me>('POST', '/me/client/forget')))} /></Row>
    </Panel>
  )
}
interface Mail { id: number; subject: string; at: string }
function Alerts({ on }: { on: boolean }) {
  const go = useRouter(), { setMe } = useSession(), a = useAction(), [open, setOpen] = useState(false), { data } = useLoad<{ practice: boolean; emails: Mail[] }>('/me/emails')
  return (
    <Stack gap={8}>
      <T size="heading">Email alerts</T>
      <Tick label="Email me about requests, messages and changes to my visits" on={on} disabled={a.busy} onPress={() => void a.run(async () => setMe(await api<Me>('PUT', '/me/alerts', { on: !on })))} />
      <Problem text={a.error} />
      {data?.practice ? <Panel>
        <T>Practice mode: no email is really sent yet. You can see here what we would have sent you.</T>
        {data.emails.length ? <Row><Button small label={open ? 'Hide the emails' : `Show ${data.emails.length} email${data.emails.length > 1 ? 's' : ''}`} onPress={() => setOpen(!open)} /></Row> : <T soft>Nothing so far.</T>}
        {open ? data.emails.map(m => <Stack key={m.id} gap={0}><T bold>{m.subject}</T><T soft size="small">{new Date(m.at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</T></Stack>) : null}
      </Panel> : null}
      <Row><Button kind="quiet" label="Alerts on your phone" onPress={() => go.push('/alerts')} /></Row>
    </Stack>
  )
}
function Password() {
  const { replaceToken } = useSession(), a = useAction(), [open, setOpen] = useState(false), [done, setDone] = useState(false), [current, setCurrent] = useState(''), [password, setPassword] = useState('')
  if (!open) return <Row><Button label="Change password" onPress={() => { setDone(false); setOpen(true) }} />{done ? <T role="status" bold>Password changed. Other devices are signed out.</T> : null}</Row>
  return (
    <Panel>
      <Field label="Current password" value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" />
      <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" help="At least 10 characters." />
      <Problem text={a.error} />
      <Row><Button kind="main" busy={a.busy} disabled={!current || password.length < 10} label="Save password" onPress={async () => { if (await a.run(async () => replaceToken((await api<{ token: string }>('POST', '/me/password', { current, password })).token))) { setOpen(false); setDone(true); setCurrent(''); setPassword('') } }} /><Button label="Keep the old one" onPress={() => setOpen(false)} /></Row>
    </Panel>
  )
}
function Close() {
  const { leave } = useSession(), a = useAction(), [open, setOpen] = useState(false), [password, setPassword] = useState('')
  if (!open) return <Row><Button kind="quiet" label="Delete my account" onPress={() => setOpen(true)} /></Row>
  return (
    <Panel>
      <T bold>Delete your account?</T>
      <T>Open visits are cancelled, and your name, email, address and allergies are removed. The other person keeps the messages you wrote in your visits. You can’t undo this.</T>
      <Field label="Your password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />
      <Problem text={a.error} />
      <Row><Button kind="bad" busy={a.busy} disabled={!password} label="Delete my account" onPress={async () => { if (await a.run(() => api('POST', '/me/delete', { password }))) await leave() }} /><Button label="Keep my account" onPress={() => setOpen(false)} /></Row>
    </Panel>
  )
}
