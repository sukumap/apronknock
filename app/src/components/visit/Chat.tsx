import { MAX_REPLIES, OPEN_STATUSES } from '@cook/shared'
import type { Me, Message, Role } from '@cook/shared'
import { useRef, useState } from 'react'
import type { ComponentRef } from 'react'
import { ScrollView, View, useWindowDimensions } from 'react-native'
import { api } from '../../lib/api'
import { useAction } from '../../lib/hooks'
import { useSession } from '../../lib/session'
import { corner, useTheme } from '../../lib/theme'
import { Button, Field, Problem, Row, Stack, T } from '../ui'
import type { StepProps } from './types'

export function Chat({ b, act, busy, wide }: StepProps & { wide: boolean }) {
  return <ChatBox role={b.role} with={b.with} messages={b.messages} open={OPEN_STATUSES.includes(b.status) || b.status === 'completed'} busy={busy} wide={wide} send={body => act('message', { body })} />
}
interface BoxProps { role: Role; with: string; messages: Message[]; /** False when nobody can write any more. */ open: boolean; busy: boolean; wide: boolean; send(body: string): Promise<boolean> }
export function ChatBox({ role, with: name, messages, open: can, busy, wide, send: put }: BoxProps) {
  const c = useTheme(), { height } = useWindowDimensions(), log = useRef<ComponentRef<typeof ScrollView>>(null)
  const [text, setText] = useState('')
  const send = async () => { const body = text; if (!body.trim() || busy) return; setText(''); if (!(await put(body))) setText(t => t || body) }
  return (
    <View role="region" aria-label={`Messages with ${name}`} style={[{ borderWidth: 1.5, borderColor: c.line, borderRadius: corner.card, backgroundColor: c.card, overflow: 'hidden' }, wide && { flex: 1 }]}>
      <T size="heading" style={{ padding: 14, borderBottomWidth: 1.5, borderColor: c.line }}>Messages</T>
      <ScrollView ref={log} role="log" aria-label="Messages" aria-live="polite" tabIndex={0} nestedScrollEnabled style={{ height: wide ? 400 : Math.max(200, height - 540) }} contentContainerStyle={{ padding: 14, gap: 8 }}
        onContentSizeChange={() => log.current?.scrollToEnd({ animated: false })}>
        {messages.map(m => m.by
          ? <View key={m.id} style={{ alignSelf: m.by === role ? 'flex-end' : 'flex-start', maxWidth: '85%', borderRadius: corner.card, paddingHorizontal: 13, paddingVertical: 9, backgroundColor: m.by === role ? c.mine : c.field }}>
              <T color={m.by === role ? c.onMine : c.ink} aria-label={`${m.by === role ? 'You' : name}: ${m.body}`}>{m.body}</T>
            </View>
          : <T key={m.id} soft size="small" style={{ textAlign: 'center', paddingVertical: 3 }}>{m.body}</T>)}
      </ScrollView>
      {can && role === 'cook' ? <Replies text={text} fill={setText} /> : null}
      {can ? <View style={{ flexDirection: 'row', gap: 8, padding: 10, borderTopWidth: 1.5, borderColor: c.line, alignItems: 'flex-end' }}>
        <Field label={`Message to ${name}`} hideLabel placeholder="Write a message" value={text} onChangeText={setText} maxLength={2000} onSubmitEditing={send} submitBehavior="submit" returnKeyType="send" box={{ flex: 1 }} />
        <Button kind="main" label="Send" disabled={!text.trim()} onPress={send} />
      </View> : null}
    </View>
  )
}

/** Answers the cook uses often. Tapping one puts it in the message box, so it can be changed before sending. */
function Replies({ text, fill }: { text: string; fill(t: string): void }) {
  const { me, setMe } = useSession(), c = useTheme(), a = useAction(), [open, setOpen] = useState(false), list = me?.cook?.replies ?? [], typed = text.trim()
  const save = (replies: string[]) => void a.run(async () => setMe(await api<Me>('PUT', '/me/cook/replies', { replies })))
  return (
    <Stack gap={8} style={{ paddingHorizontal: 14, paddingVertical: 4, borderTopWidth: 1.5, borderColor: c.line }}>
      <Row><Button small kind="quiet" label={open ? 'Hide saved replies' : 'Saved replies'} onPress={() => setOpen(!open)} /></Row>
      {open ? <>
        {list.map(r => <View key={r} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Button small label={r} hint={`Use: ${r}`} onPress={() => { fill(r); setOpen(false) }} style={{ flex: 1, justifyContent: 'flex-start' }} /><Button small kind="quiet" label="Remove" hint={`Remove: ${r}`} disabled={a.busy} onPress={() => save(list.filter(x => x !== r))} /></View>)}
        {list.length < MAX_REPLIES ? <Row><Button small busy={a.busy} disabled={!typed || typed.length > 1000 || list.includes(typed)} label="Save what I typed" onPress={() => save([...list, typed])} /></Row> : null}
        {list.length || typed ? null : <T soft size="small">Type an answer you give often in the message box, then save it here.</T>}
        <Problem text={a.error} />
      </> : null}
    </Stack>
  )
}
