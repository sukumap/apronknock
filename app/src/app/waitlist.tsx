import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { Page } from '../components/Page'
import { StateField, isState } from '../components/StateField'
import { Button, Field, Panel, Problem, Row, T } from '../components/ui'
import { api } from '../lib/api'
import { useAction } from '../lib/hooks'
import { useSession } from '../lib/session'

/** For people in places without cooks. It shows the team where to look for cooks next. */
export default function Waitlist() {
  const { state: first } = useLocalSearchParams<{ state?: string }>(), { me } = useSession(), go = useRouter(), a = useAction()
  const [email, setEmail] = useState(me?.email ?? ''), [city, setCity] = useState(me?.client?.city ?? ''), [state, setState] = useState(first ?? me?.client?.state ?? ''), [done, setDone] = useState('')
  const typed = email.trim(), good = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(typed)
  const send = (path: string, args: object, text: string) => void a.run(async () => { await api('POST', path, args); setDone(text) })
  return (
    <Page title="Join the waitlist" narrow>
      <T size="title">No cook near you yet?</T>
      {done ? <Panel><T role="status" bold>{done}</T><Row><Button label="See all cooks" onPress={() => go.push('/cooks')} /></Row></Panel> : <>
        <T>Leave your email, and we will write to you when there are cooks in your area. We don’t use it for anything else.</T>
        <Field label="Email" value={email} onChangeText={setEmail} inputMode="email" autoCapitalize="none" autoComplete="email" autoCorrect={false} maxLength={200} />
        <View style={{ flexDirection: 'row', gap: 12 }}><Field label="Town" value={city} onChangeText={setCity} maxLength={80} box={{ flex: 1 }} /><StateField value={state} onChange={setState} /></View>
        <Problem text={a.error} />
        <Row>
          <Button kind="main" busy={a.busy} disabled={!good || city.trim().length < 2 || !isState(state)} label="Join the waitlist" onPress={() => send('/waitlist', { email: typed, city, state }, `You are on the waitlist for ${city.trim()}, ${state}.`)} />
          <Button kind="quiet" disabled={!good || a.busy} label="Take my email off the list" onPress={() => send('/waitlist/leave', { email: typed }, 'That email is not on the waitlist now.')} />
        </Row>
      </>}
    </Page>
  )
}
