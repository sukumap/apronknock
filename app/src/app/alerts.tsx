import { NOTICE_KINDS } from '@cook/shared'
import type { Me, Notices, NoticeKind } from '@cook/shared'
import { Link } from 'expo-router'
import type { Href } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { Page } from '../components/Page'
import { Button, Panel, Problem, Row, Stack, T, Tick, Waiting } from '../components/ui'
import { api } from '../lib/api'
import { useAction, useLoad } from '../lib/hooks'
import { popups, useNotices } from '../lib/notices'
import { useSession } from '../lib/session'
import { useTheme } from '../lib/theme'

/** Everything that happened, newest first. Opening the page marks it as read. */
export default function Alerts() {
  const { me } = useSession(), c = useTheme(), { load: refresh } = useNotices(), { data, error, load } = useLoad<Notices>(me ? '/me/notices' : null), top = data?.list[0]?.id, unread = data?.unread ?? 0
  useEffect(() => { if (top && unread) void api('POST', '/me/notices/read', { id: top }).then(refresh).catch(() => {}) }, [top, unread, refresh])
  return (
    <Page title="Alerts" role={['client', 'cook', 'admin']} narrow>
      <T size="title">Alerts</T>
      {!data ? <Waiting error={error} retry={load} /> : data.list.length ? <View role="list">{data.list.map(n => (
        <View key={n.id} role="listitem"><Link href={n.path as Href} asChild><Pressable role="link" style={{ borderBottomWidth: 1.5, borderColor: c.line, paddingVertical: 13, gap: 3 }}>
          <T bold={!n.seen}>{n.seen ? '' : 'New: '}{n.text}</T>
          <T soft size="small">{new Date(n.at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</T>
        </Pressable></Link></View>))}</View> : <T>Nothing yet. Requests, messages and reminders show up here.</T>}
      {me ? <Phone on={me.phone} /> : null}
    </Page>
  )
}
function Phone({ on }: { on: NoticeKind[] }) {
  const { setMe } = useSession(), a = useAction(), [can, setCan] = useState(popups)
  return (
    <Stack gap={8}>
      <T size="heading">On your phone</T>
      {NOTICE_KINDS.map(k => <Tick key={k.kind} label={k.label} on={on.includes(k.kind)} disabled={a.busy} onPress={() => void a.run(async () => setMe(await api<Me>('PUT', '/me/phone', { kinds: on.includes(k.kind) ? on.filter(x => x !== k.kind) : [...on, k.kind] })))} />)}
      <Problem text={a.error} />
      <Panel><T bold>Practice mode</T><T>Your phone doesn’t show alerts yet, because that needs the apps in the app stores. This page lists what we would have sent.</T></Panel>
      {can === 'default' ? <><T>This browser can show them already, as long as the website is open in a tab.</T><Row><Button label="Show alerts in this browser" onPress={() => void Notification.requestPermission().then(setCan, () => {})} /></Row></>
        : can === 'granted' ? <T>This browser shows new alerts while the website is open in a tab you aren’t looking at.</T>
        : can === 'denied' ? <T>This browser blocks our alerts. You can allow them in its settings for this website.</T> : null}
    </Stack>
  )
}
