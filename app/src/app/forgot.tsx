import { CONTACT_EMAIL } from '@cook/shared'
import { useLocalSearchParams, useRouter } from 'expo-router'
import type { Href } from 'expo-router'
import { useState } from 'react'
import { Page } from '../components/Page'
import { Button, Field, Panel, Problem, Row, T } from '../components/ui'
import { api } from '../lib/api'
import { useAction } from '../lib/hooks'

/** Asks for an email with a link to choose a new password. */
export default function Forgot() {
  const { email: first } = useLocalSearchParams<{ email?: string }>(), go = useRouter(), a = useAction(), [email, setEmail] = useState(first ?? ''), [sent, setSent] = useState<{ link?: string | null } | null>(null)
  const send = () => void a.run(async () => setSent(await api<{ link?: string | null }>('POST', '/forgot', { email: email.trim() })))
  return (
    <Page title="Forgot your password" narrow>
      <T size="title">Forgot your password?</T>
      {sent ? <>
        <T role="status">If {email.trim()} has an account, we sent a link to choose a new password. It works once, for one hour.</T>
        <T soft>Nothing after a few minutes? Check your spam folder, or write to {CONTACT_EMAIL}.</T>
        {sent.link !== undefined ? <Panel><T bold>Practice mode</T><T>{sent.link ? 'No email is really sent yet. This is the link it would contain.' : 'No email is really sent yet, and nobody has an account with this address.'}</T>{sent.link ? <Row><Button kind="main" label="Open the link" onPress={() => go.push(sent.link as Href)} /></Row> : null}</Panel> : null}
        <Row><Button label="Use another email" onPress={() => setSent(null)} /><Button kind="quiet" label="Back to sign in" onPress={() => go.dismissTo('/login')} /></Row>
      </> : <>
        <T>Type your email, and we will send you a link to choose a new one.</T>
        <Field label="Email" value={email} onChangeText={setEmail} inputMode="email" autoCapitalize="none" autoComplete="email" autoCorrect={false} onSubmitEditing={() => { if (email.trim()) send() }} />
        <Problem text={a.error} />
        <Row><Button kind="main" busy={a.busy} disabled={!email.trim()} label="Send me a link" onPress={send} /><Button kind="quiet" label="Back to sign in" onPress={() => go.dismissTo('/login')} /></Row>
      </>}
    </Page>
  )
}
