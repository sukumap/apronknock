import type { Talk } from '@cook/shared'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Page } from '../../components/Page'
import { Button, Field, Panel, Problem, Row, T, Waiting } from '../../components/ui'
import { ChatBox } from '../../components/visit/Chat'
import { api } from '../../lib/api'
import { useAction, useLoad } from '../../lib/hooks'

/** Messages between a client and a cook before any booking. */
export default function Question() {
  const { id } = useLocalSearchParams<{ id: string }>(), go = useRouter(), a = useAction(), { data: t, error, load, put } = useLoad<Talk>(`/talks/${id}`, 4000)
  const [report, setReport] = useState<string | null>(null), [sent, setSent] = useState(false)
  const last = t?.messages.at(-1)?.id ?? 0, unread = t?.unread ?? 0
  useEffect(() => { if (unread) void api<Talk>('POST', `/talks/${id}/read`, { id: last }).then(put).catch(() => {}) }, [unread, last, id, put])
  if (!t) return <Page title="Question" role={['client', 'cook']} narrow><Waiting error={error} retry={load} /></Page>
  const post = (action: string, body: string) => a.run(async () => put(await api<Talk>('POST', `/talks/${id}/${action}`, { body })))
  return (
    <Page title={`Messages with ${t.with}`} role={['client', 'cook']} narrow>
      <Row><Button kind="quiet" label="All visits" onPress={() => go.dismissTo('/visits')} /></Row>
      <T size="title">{t.role === 'client' ? `Your question for ${t.with}` : `${t.with} has a question`}</T>
      <T soft>{t.role === 'client' ? 'Nothing is booked yet. When you are ready, pick dishes and times on the cook’s page.' : 'Nothing is booked yet. You get a request with times if they decide to book.'} Don’t share addresses or payment details here.</T>
      {t.role === 'client' && t.open ? <Row><Button label={`See ${t.with}’s menu and times`} onPress={() => go.push({ pathname: '/cooks/[id]', params: { id: t.cookId } })} /></Row> : null}
      <Problem text={a.error || error} />
      <ChatBox role={t.role} with={t.with} messages={t.messages} open={t.open} busy={a.busy} wide={false} send={body => post('message', body)} />
      {t.open ? null : <T soft>You can’t write to {t.with} any more.</T>}
      {report === null ? <Row>{sent ? <T role="status" bold>Your report was sent to our team.</T> : null}<Button kind="quiet" label="Report a problem" onPress={() => { setSent(false); setReport('') }} /></Row> : (
        <Panel>
          <Field label="What went wrong?" value={report} onChangeText={setReport} multiline maxLength={2000} help={`Only our team sees this, not ${t.with}. If someone is in danger, call 911 first.`} />
          <Row><Button kind="main" busy={a.busy} disabled={!report.trim()} label="Send report" onPress={async () => { if (await post('report', report)) { setReport(null); setSent(true) } }} /><Button label="Close" onPress={() => setReport(null)} /></Row>
        </Panel>)}
    </Page>
  )
}
