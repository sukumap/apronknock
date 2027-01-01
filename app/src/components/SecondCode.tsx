import { APP_NAME } from '@cook/shared'
import type { CodeSetup, Me } from '@cook/shared'
import { useState } from 'react'
import { Image, Linking, Platform } from 'react-native'
import { api } from '../lib/api'
import type { SignedIn } from '../lib/api'
import { useAction } from '../lib/hooks'
import { printText } from '../lib/print'
import { useSession } from '../lib/session'
import { Button, Card, Field, Panel, Problem, Row, Stack, T } from './ui'

const CodeField = ({ value, set, send, help }: { value: string; set(v: string): void; send(): void; help?: string }) =>
  <Field label="Code" value={value} onChangeText={set} autoComplete="one-time-code" autoCapitalize="none" autoCorrect={false} maxLength={20} style={{ maxWidth: 220 }} onSubmitEditing={() => { if (value.trim().length > 5) send() }} {...(help ? { help } : {})} />

/** The second step of signing in, after the right password. */
export function CodeForm({ ticket, restart, done }: { ticket: string; restart(): void; done?(): void }) {
  const { enter } = useSession(), a = useAction(), [code, setCode] = useState(''), [lost, setLost] = useState(false)
  const send = () => void a.run(async () => { await enter(await api<{ token: string; me: Me }>('POST', '/login/code', { ticket, code })); done?.() })
  return <>
    <T size="title">Enter your code</T>
    <T>Open the code app on your phone and type the six digits for {APP_NAME}. A backup code works too.</T>
    <CodeField value={code} set={setCode} send={send} />
    <Problem text={a.error} />
    <Row><Button kind="main" label="Sign in" busy={a.busy} disabled={code.trim().length < 6} onPress={send} /><Button kind="quiet" label="Start again" onPress={restart} /></Row>
    {lost ? <Panel><T bold>Without your phone</T><T>Use one of the backup codes you saved when you set this up. Without those, ask the person who runs the server to remove your second code. Then you sign in with your password and set up your new phone.</T></Panel> : <Row><Button kind="quiet" label="I don’t have my phone" onPress={() => setLost(true)} /></Row>}
  </>
}

type Step = '' | 'start' | 'scan' | 'codes' | 'backups' | 'off'
/** Turning the second code on, moving it to another phone, and new backup codes. */
export function SecondCode() {
  const { me, setMe, replaceToken } = useSession(), a = useAction(), [step, setStep] = useState<Step>(''), [password, setPassword] = useState(''), [code, setCode] = useState('')
  const [setup, setSetup] = useState<CodeSetup | null>(null), [made, setMade] = useState<{ codes: string[]; me: Me } | null>(null), s = me?.code
  if (!s) return null
  const show = (next: Step) => { setStep(next); setPassword(''); setCode(''); a.setError('') }, stop = <Button label="Never mind" onPress={() => show('')} />
  const start = () => void a.run(async () => { setSetup(await api<CodeSetup>('POST', '/me/code/start', { password, ...(s.on ? { code } : {}) })); show('scan') })
  // The account is updated only after the codes were on screen, because the page may change with it.
  const confirm = () => void a.run(async () => { const r = await api<SignedIn & { codes: string[] }>('POST', '/me/code/confirm', { code }); await replaceToken(r.token); setMade(r); show('codes') })
  const backups = () => void a.run(async () => { setMade(await api<{ codes: string[]; me: Me }>('POST', '/me/code/backups', { code })); show('codes') })
  const off = () => void a.run(async () => { setMe(await api<Me>('POST', '/me/code/off', { code })); show('') })
  return (
    <Stack gap={10}>
      <T size="heading">Second sign-in code</T>
      {step === 'start' ? <Panel>
        <T>You need an app that shows codes, such as Google Authenticator, Microsoft Authenticator or your password manager. Put it on your phone first.</T>
        <Field label="Your password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />
        {s.on ? <CodeField value={code} set={setCode} send={start} help="From the phone you use now, or a backup code." /> : null}
        <Problem text={a.error} />
        <Row><Button kind="main" busy={a.busy} disabled={!password || (s.on && code.trim().length < 6)} label="Go on" onPress={start} />{stop}</Row>
      </Panel> : step === 'scan' && setup ? <Panel>
        <T bold>Add {APP_NAME} to your code app</T>
        {Platform.OS === 'web' ? <><T>Scan this picture with the app on your phone.</T><Image accessibilityLabel="Square code to scan with your phone" source={{ uri: picture(setup.qr) }} style={{ width: 220, height: 220, borderRadius: 8 }} /><T>If you can’t scan it, type this key into the app instead:</T></>
          : <><Row><Button label="Open my code app" onPress={() => void Linking.openURL(setup.link).catch(() => a.setError('No code app was found on this phone. Type the key in yourself.'))} /></Row><T>Or type this key into the app:</T></>}
        <T bold selectable>{setup.key}</T>
        <CodeField value={code} set={setCode} send={confirm} help="The six digits the app shows now." />
        <Problem text={a.error} />
        <Row><Button kind="main" busy={a.busy} disabled={code.trim().length < 6} label="Turn it on" onPress={confirm} />{stop}</Row>
      </Panel> : step === 'codes' && made ? <Panel>
        <T bold role="status">Save your backup codes</T>
        <T>If you lose your phone, each of these lets you sign in once. Keep them on paper or in a password manager, not on that phone. You can’t see them again.</T>
        <Card><T selectable style={{ fontVariant: ['tabular-nums'], lineHeight: 28 }}>{made.codes.join('\n')}</T></Card>
        <Row><Button kind="main" label="I saved them" onPress={() => { setMe(made.me); setMade(null); setSetup(null); show('') }} />{Platform.OS === 'web' ? <Button label="Print them" onPress={() => printText('Backup codes', `${APP_NAME} backup codes for ${made.me.email}\nEach one works once.\n\n${made.codes.join('\n')}`)} /> : null}</Row>
      </Panel> : step === 'backups' || step === 'off' ? <Panel>
        <T>{step === 'off' ? 'Without it, your password alone opens the team page.' : 'The old backup codes stop working.'}</T>
        <CodeField value={code} set={setCode} send={step === 'off' ? off : backups} help="From your phone, or a backup code." />
        <Problem text={a.error} />
        <Row><Button kind={step === 'off' ? 'bad' : 'main'} busy={a.busy} disabled={code.trim().length < 6} label={step === 'off' ? 'Turn it off' : 'Make new codes'} onPress={step === 'off' ? off : backups} />{stop}</Row>
      </Panel> : s.on ? <>
        <T>It is on. You have {s.backups} backup {s.backups === 1 ? 'code' : 'codes'} left.</T>
        <Row><Button label="New backup codes" onPress={() => show('backups')} /><Button label="Use another phone" onPress={() => show('start')} />{s.needed ? null : <Button kind="quiet" label="Turn off the code" onPress={() => show('off')} />}</Row>
      </> : <>
        <T>The team page shows private details. With a code from your phone, a stolen password isn’t enough to open it.</T>
        <Row><Button kind={s.needed ? 'main' : 'plain'} label="Turn on the second code" onPress={() => show('start')} /></Row>
      </>}
    </Stack>
  )
}

/** Black on white in every color scheme, with the empty border that phones need to find the square. */
function picture(lines: string[]): string {
  const n = lines.length + 8, d = lines.flatMap((l, y) => [...l].flatMap((x, i) => (x === '1' ? [`M${i + 4} ${y + 4}h1v1h-1z`] : []))).join('')
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path d="${d}"/></svg>`)}`
}
