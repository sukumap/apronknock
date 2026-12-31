import { OPEN_STATUSES } from '@cook/shared'
import { useRef, useState } from 'react'
import type { ComponentRef } from 'react'
import { ScrollView, View, useWindowDimensions } from 'react-native'
import { useTheme } from '../../lib/theme'
import { Button, Field, T } from '../ui'
import type { StepProps } from './types'

export function Chat({ b, act, busy, wide }: StepProps & { wide: boolean }) {
  const c = useTheme(), { height } = useWindowDimensions(), log = useRef<ComponentRef<typeof ScrollView>>(null)
  const [text, setText] = useState(''), can = OPEN_STATUSES.includes(b.status) || b.status === 'completed'
  const send = async () => { const body = text; if (!body.trim() || busy) return; setText(''); if (!(await act('message', { body }))) setText(t => t || body) }
  return (
    <View role="region" aria-label={`Messages with ${b.with}`} style={[{ borderWidth: 1.5, borderColor: c.line, borderRadius: 16, backgroundColor: c.card, overflow: 'hidden' }, wide && { flex: 1 }]}>
      <T size="heading" style={{ padding: 14, borderBottomWidth: 1.5, borderColor: c.line }}>Messages</T>
      <ScrollView ref={log} nestedScrollEnabled style={{ height: wide ? 400 : Math.max(200, height - 540) }} contentContainerStyle={{ padding: 14, gap: 8 }}
        onContentSizeChange={() => log.current?.scrollToEnd({ animated: false })}>
        {b.messages.map(m => m.by
          ? <View key={m.id} style={{ alignSelf: m.by === b.role ? 'flex-end' : 'flex-start', maxWidth: '85%', borderRadius: 14, paddingHorizontal: 13, paddingVertical: 9, backgroundColor: m.by === b.role ? c.mine : c.field }}>
              <T color={m.by === b.role ? '#fff' : c.ink} aria-label={`${m.by === b.role ? 'You' : b.with}: ${m.body}`}>{m.body}</T>
            </View>
          : <T key={m.id} soft size="small" style={{ textAlign: 'center', paddingVertical: 3 }}>{m.body}</T>)}
      </ScrollView>
      {can ? <View style={{ flexDirection: 'row', gap: 8, padding: 10, borderTopWidth: 1.5, borderColor: c.line, alignItems: 'flex-end' }}>
        <Field label={`Message to ${b.with}`} hideLabel placeholder="Write a message" value={text} onChangeText={setText} maxLength={2000} onSubmitEditing={send} submitBehavior="submit" returnKeyType="send" box={{ flex: 1 }} />
        <Button kind="main" label="Send" disabled={!text.trim()} onPress={send} />
      </View> : null}
    </View>
  )
}
