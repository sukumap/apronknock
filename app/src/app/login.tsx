import { Redirect, useRouter } from 'expo-router'
import { useState } from 'react'
import { Page } from '../components/Page'
import { Button, Field, Problem, Row, T } from '../components/ui'
import { CodeForm } from '../components/SecondCode'
import { api } from '../lib/api'
import type { SignIn } from '../lib/api'
import { useAction } from '../lib/hooks'
import { useSession } from '../lib/session'

export default function Login() {
  const { me, enter } = useSession(), go = useRouter(), a = useAction()
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [ticket, setTicket] = useState('')
  if (me) return <Redirect href="/" />
  const submit = () => void a.run(async () => { const r = await api<SignIn>('POST', '/login', { email: email.trim(), password }); if ('ticket' in r) { setPassword(''); setTicket(r.ticket) } else await enter(r) })
  if (ticket) return <Page title="Enter your code" narrow><CodeForm ticket={ticket} restart={() => setTicket('')} /></Page>
  return (
    <Page title="Sign in" narrow>
      <T size="title">Sign in</T>
      <Field label="Email" value={email} onChangeText={setEmail} inputMode="email" autoCapitalize="none" autoComplete="email" autoCorrect={false} />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" onSubmitEditing={submit} />
      <Problem text={a.error} />
      <Row><Button label="Sign in" kind="main" busy={a.busy} disabled={!email || !password} onPress={submit} /><Button label="Create an account" kind="quiet" onPress={() => go.push('/signup')} /></Row>
      <Row><Button label="Forgot your password?" kind="quiet" onPress={() => go.push({ pathname: '/forgot', params: email.trim() ? { email: email.trim() } : {} })} /></Row>
    </Page>
  )
}
