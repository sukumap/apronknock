import { Redirect, useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Page } from '../components/Page'
import { Button, Field, Problem, Row, T } from '../components/ui'
import { CodeForm } from '../components/SecondCode'
import { api } from '../lib/api'
import type { SignIn } from '../lib/api'
import { useAction } from '../lib/hooks'
import { useSession } from '../lib/session'

/** Where the link in the email leads. */
export default function Reset() {
  const { token } = useLocalSearchParams<{ token?: string }>(), { enter } = useSession(), go = useRouter(), a = useAction(), [password, setPassword] = useState(''), [done, setDone] = useState(false), [ticket, setTicket] = useState('')
  if (done) return <Redirect href="/" />
  const save = () => void a.run(async () => { const r = await api<SignIn>('POST', '/reset', { token: token ?? '', password }); if ('ticket' in r) return setTicket(r.ticket); await enter(r); setDone(true) })
  if (ticket) return <Page title="Enter your code" narrow><T role="status" bold>Your new password is saved.</T><CodeForm ticket={ticket} restart={() => go.replace('/login')} done={() => setDone(true)} /></Page>
  return (
    <Page title="Choose a new password" narrow>
      <T size="title">Choose a new password</T>
      <T>You will be signed in here, and signed out everywhere else.</T>
      <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" help="At least 10 characters." onSubmitEditing={() => { if (password.length >= 10) save() }} />
      <Problem text={a.error} />
      <Row><Button kind="main" busy={a.busy} disabled={password.length < 10} label="Save and sign in" onPress={save} /><Button kind="quiet" label="Ask for a new link" onPress={() => go.push('/forgot')} /></Row>
    </Page>
  )
}
