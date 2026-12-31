import type { Me } from '@cook/shared'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Page } from '../components/Page'
import { Button, Field, Panel, Problem, Row, T, Tick } from '../components/ui'
import { api } from '../lib/api'
import { useAction } from '../lib/hooks'
import { useSession } from '../lib/session'

/** Stored with each signature. Change it whenever the wording changes. */
const VERSION = 'draft-1'
/**
 * DRAFT WORDING. US law (FCRA) wants this disclosure on its own, with nothing else on the screen.
 * A lawyer has to replace this text before real cooks sign it.
 */
export default function Consent() {
  const { me, setMe } = useSession(), go = useRouter(), a = useAction(), [name, setName] = useState(''), [yes, setYes] = useState(false)
  const s = me?.cook?.screening
  return (
    <Page title="Background check disclosure" role="cook" narrow bare>
      <T size="title">Background check disclosure</T>
      <Panel><T bold>Draft wording for testing. A lawyer must approve the final text.</T></Panel>
      <T>We may obtain a consumer report about you, for the purpose of deciding whether you can offer cooking visits through this service. The report may include your identity, address history, criminal records and sex offender registry records.</T>
      {s?.consentAt ? <T bold>Signed by {s.consentName}</T> : s && !s.interviewPassed ? <T>You can sign after your interview and trial cook.</T> : <>
        <Tick label="I authorize you to obtain this report about me" on={yes} onPress={() => setYes(!yes)} />
        <Field label="Type your full legal name to sign" value={name} onChangeText={setName} autoComplete="name" maxLength={120} />
        <Problem text={a.error} />
        <Row><Button kind="main" busy={a.busy} disabled={!yes || name.trim().length < 2} label="Sign" onPress={async () => { if (await a.run(async () => setMe(await api<Me>('POST', '/me/cook/consent', { name, version: VERSION })))) go.dismissTo('/approval') }} /><Button label="Not now" onPress={() => go.dismissTo('/approval')} /></Row>
      </>}
    </Page>
  )
}
