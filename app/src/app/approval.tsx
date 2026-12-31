import { longDate } from '@cook/shared'
import type { Me, Screening } from '@cook/shared'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Page } from '../components/Page'
import { Button, Field, Panel, Problem, Row, Stack, T } from '../components/ui'
import { api } from '../lib/api'
import { useAction, useLoad } from '../lib/hooks'
import { useSession } from '../lib/session'
import { useTheme } from '../lib/theme'

export default function Approval() {
  const { me, setMe } = useSession(), { data } = useLoad<Me>(me?.role === 'cook' ? '/me' : null, 30_000)
  useEffect(() => { if (data) setMe(data) }, [data, setMe])
  return <Page title="Approval" role="cook">{me?.cook ? <Steps s={me.cook.screening} /> : null}</Page>
}
const CHECK: Record<Screening['check'], string> = {
  none: 'We order this once you give consent. We pay for it.', ordered: 'Ordered. Results usually take 1 to 5 days.', clear: '', review: 'Our team is reviewing your report. We will contact you.',
  notice_sent: 'We sent you your report and a summary of your rights. You can reply before we decide.', rejected: 'We can’t approve you right now. The notice we sent explains your rights, including how to dispute the report.',
}
function Steps({ s }: { s: Screening }) {
  const go = useRouter()
  return <>
    <T size="title">{s.listed ? 'You are approved' : 'Get approved to cook'}</T>
    <T>{s.suspended ? 'Your page is paused while our team looks into something. We will contact you.' : s.listed ? 'Clients can find you and send requests.' : 'Clients can find you once all of these are done.'}</T>
    <View style={{ maxWidth: 640 }}>
      <Step title="Fill in your profile" done={s.profileReady}>{s.profileReady ? null : <><T>Add your cuisine, your rate, a few words about your cooking and at least one dish.</T><Row><Button label="Open my profile" onPress={() => go.push('/profile')} /></Row></>}</Step>
      <Step title="Food safety certificate" done={s.certVerified}><Certificate s={s} key={s.certNumber} /></Step>
      <Step title="Interview and trial cook" done={s.interviewPassed}>{s.interviewPassed ? null : <T>Our team contacts you to set this up.</T>}</Step>
      <Step title="Consent to a background check" done={!!s.consentAt}>{s.consentAt ? <T soft>Signed by {s.consentName}</T> : s.interviewPassed ? <Row><Button label="Read and sign" onPress={() => go.push('/consent')} /></Row> : <T>This opens after your interview and trial cook.</T>}</Step>
      <Step title="Background check" done={s.check === 'clear'}>{s.check === 'clear' ? <T soft>Completed {longDate(s.checkDate!)}. We repeat it every year.</T> : <T>{CHECK[s.check]}</T>}</Step>
    </View>
  </>
}
function Step({ title, done, children }: { title: string; done: boolean; children: ReactNode }) {
  const c = useTheme()
  return <Stack gap={8} style={{ paddingVertical: 18, borderBottomWidth: 1.5, borderColor: c.line }}><Row style={{ justifyContent: 'space-between' }}><T size="heading">{title}</T><T bold={done} soft={!done}>{done ? '✓ Done' : 'Not done yet'}</T></Row>{children}</Stack>
}
function Certificate({ s }: { s: Screening }) {
  const { setMe } = useSession(), a = useAction(), [open, setOpen] = useState(false)
  const [issuer, setIssuer] = useState(s.certIssuer), [number, setNumber] = useState(s.certNumber), [expires, setExpires] = useState(s.certExpires)
  if (s.certNumber && !open) return <Stack gap={8}><T soft>{s.certIssuer}, expires {longDate(s.certExpires)}, {s.certExpires.slice(0, 4)}{s.certVerified ? '' : '. Our team is checking it.'}</T><Row><Button kind="quiet" label="Update it" onPress={() => setOpen(true)} /></Row></Stack>
  const save = () => void a.run(async () => { setMe(await api<Me>('PUT', '/me/cook/certificate', { issuer, number, expires })); setOpen(false) })
  return (
    <Stack>
      <T>A basic food handler course costs about $15 and you pay for it yourself. A food manager certificate counts too.</T>
      {s.certVerified ? <Panel><T>Clients can’t find you while our team checks a new certificate.</T></Panel> : null}
      <Field label="Who issued it" value={issuer} onChangeText={setIssuer} maxLength={100} />
      <Field label="Certificate number" value={number} onChangeText={setNumber} autoCapitalize="characters" autoCorrect={false} maxLength={100} />
      <Field label="Expiry date" value={expires} onChangeText={setExpires} placeholder="2029-06-30" help="Year, month and day, like 2029-06-30." maxLength={10} />
      <Problem text={a.error} />
      <Row><Button kind="main" busy={a.busy} label="Save certificate" disabled={issuer.trim().length < 2 || !number.trim() || !/^\d{4}-\d\d-\d\d$/.test(expires) || Number.isNaN(Date.parse(expires))} onPress={save} />{s.certNumber ? <Button label="Keep the old one" onPress={() => setOpen(false)} /> : null}</Row>
    </Stack>
  )
}
