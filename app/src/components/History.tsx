import type { LogKind, LogLine } from '@cook/shared'
import { useState } from 'react'
import { View } from 'react-native'
import { api } from '../lib/api'
import { useAction, useLoad } from '../lib/hooks'
import { useTheme } from '../lib/theme'
import { Button, Choices, Problem, Row, Stack, T, Waiting } from './ui'

const KINDS: { value: LogKind | 'all'; label: string }[] = [{ value: 'all', label: 'Everything' }, { value: 'cooks', label: 'Cooks' }, { value: 'reviews', label: 'Reviews' }, { value: 'money', label: 'Money' }, { value: 'signin', label: 'Signing in' }, { value: 'other', label: 'Other' }]
const PAGE = 100
/** Who in the team did what, and when. Nobody can change or delete a line. */
export function History() {
  const { data, error, load, put } = useLoad<LogLine[]>('/admin/history'), c = useTheme(), a = useAction(), [kind, setKind] = useState<LogKind | 'all'>('all'), [end, setEnd] = useState(false)
  if (!data) return <Waiting error={error} retry={load} />
  const list = data.filter(l => kind === 'all' || l.kind === kind)
  const older = () => void a.run(async () => { const more = await api<LogLine[]>('GET', `/admin/history?before=${data.at(-1)!.id}`); setEnd(more.length < PAGE); put([...data, ...more]) })
  return (
    <Stack>
      <T>Everything the team decides is written down here. Nobody can change or delete a line.</T>
      <Choices small label="Show only" value={kind} onChange={setKind} options={KINDS} />
      {list.length ? <View>{list.map(l => <View key={l.id} style={{ paddingVertical: 11, borderBottomWidth: 1.5, borderColor: c.line, gap: 2 }}>
        <T bold>{l.text}{l.bookingId ? `, visit ${l.bookingId}` : ''}</T>
        <T soft size="small">{l.by}, {new Date(l.at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</T>
      </View>)}</View> : <T soft>Nothing here yet.</T>}
      <Problem text={a.error} />
      {data.length >= PAGE && !end ? <Row><Button busy={a.busy} label="Show older ones" onPress={older} /></Row> : null}
    </Stack>
  )
}
