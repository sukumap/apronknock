import { REFUND_RULE } from '@cook/shared'
import type { Me, Role } from '@cook/shared'
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { Page } from '../components/Page'
import { StateField, isState } from '../components/StateField'
import { ZipField, isZip } from '../components/ZipField'
import { Button, Choices, Field, Panel, Problem, Row, T } from '../components/ui'
import { api } from '../lib/api'
import { useAction, useLoad } from '../lib/hooks'
import { useSession } from '../lib/session'

export default function Signup() {
  const { as, cook, invite } = useLocalSearchParams<{ as?: string; cook?: string; invite?: string }>(), from = useLoad<{ name: string | null }>(invite ? `/invites/${encodeURIComponent(invite)}` : null).data?.name, { me, enter } = useSession(), go = useRouter(), a = useAction()
  const [role, setRole] = useState<Role>(as === 'cook' ? 'cook' : 'client')
  const [f, setF] = useState({ name: '', email: '', password: '', city: '', state: '', zip: '' })
  const set = (k: keyof typeof f) => (v: string) => setF(x => ({ ...x, [k]: v }))
  if (me) return <Redirect href={me.role === 'cook' ? '/approval' : cook ? { pathname: '/cooks/[id]', params: { id: cook } } : '/'} />
  const submit = () => void a.run(async () => enter(await api<{ token: string; me: Me }>('POST', '/signup', { ...f, email: f.email.trim(), role, ...(invite ? { invite: invite.slice(0, 40) } : {}) })))
  return (
    <Page title="Create an account" narrow>
      <T size="title">Create an account</T>
      {from ? <Panel><T bold>{from} invited you</T><T>Find a cook who comes to your home, or cook for other people.</T></Panel> : null}
      <Choices label="Account type" value={role} onChange={setRole} options={[{ value: 'client', label: 'I need a cook' }, { value: 'cook', label: 'I am a cook' }]} />
      <Field label={role === 'cook' ? 'Full legal name' : 'Full name'} value={f.name} onChangeText={set('name')} autoComplete="name" help="Other people see your first name and last initial." />
      <Field label="Email" value={f.email} onChangeText={set('email')} inputMode="email" autoCapitalize="none" autoComplete="email" autoCorrect={false} />
      <Field label="Password" value={f.password} onChangeText={set('password')} secureTextEntry autoComplete="new-password" help="At least 10 characters." />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Field label="Town" value={f.city} onChangeText={set('city')} box={{ flex: 1 }} />
        <StateField value={f.state} onChange={set('state')} />
        <ZipField value={f.zip} onChange={set('zip')} />
      </View>
      <T soft size="small">{role === 'cook' ? 'Clients near your ZIP code can find you. Nobody else sees it.' : 'We use your ZIP code to find cooks who come to you. You add the street later.'}</T>
      {role === 'cook' ? <Panel><T bold>Good to know about your pay</T><T>{REFUND_RULE}</T></Panel> : null}
      <Problem text={a.error} />
      <Row>
        <Button label="Create account" kind="main" busy={a.busy} onPress={submit} disabled={f.name.trim().length < 2 || !f.email || f.password.length < 10 || f.city.trim().length < 2 || !isState(f.state) || !isZip(f.zip)} />
        <Button label="Sign in instead" kind="quiet" onPress={() => go.push('/login')} />
      </Row>
    </Page>
  )
}
