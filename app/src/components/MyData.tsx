import { useState } from 'react'
import { Platform } from 'react-native'
import { api } from '../lib/api'
import { saveFile } from '../lib/files'
import { useAction } from '../lib/hooks'
import { Button, Field, Panel, Problem, Row, T } from './ui'

/** One file with everything the app holds about this person. */
export function MyData() {
  const a = useAction(), [open, setOpen] = useState(false), [done, setDone] = useState(false), [password, setPassword] = useState('')
  if (Platform.OS !== 'web') return <T soft>You can download a copy of your data on our website, on this same page.</T>
  if (!open) return <Row><Button label="Download my data" onPress={() => { setDone(false); setOpen(true) }} />{done ? <T role="status" bold>Saved to your downloads.</T> : null}</Row>
  const get = async () => { if (await a.run(async () => saveFile(`apronknock-my-data-${new Date().toISOString().slice(0, 10)}.json`, 'application/json', JSON.stringify(await api('POST', '/me/data', { password }), null, 2)))) { setOpen(false); setDone(true); setPassword('') } }
  return (
    <Panel>
      <T bold>A copy of what we hold about you</T>
      <T>You get one file with your account, visits, messages, reviews and payments. It holds private things like your address, so keep it safe. Any text editor can open it.</T>
      <Field label="Your password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />
      <Problem text={a.error} />
      <Row><Button kind="main" busy={a.busy} disabled={!password} label="Download" onPress={() => void get()} /><Button label="Never mind" onPress={() => setOpen(false)} /></Row>
    </Panel>
  )
}
