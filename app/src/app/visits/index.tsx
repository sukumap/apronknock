import { OPEN_STATUSES, everyText, longSlot, shortSlot } from '@cook/shared'
import { CookAsks } from '../../components/CookAsks'
import type { BookingStatus, BookingSummary, TalkSummary } from '@cook/shared'
import { Link, useRouter } from 'expo-router'
import { Pressable, View } from 'react-native'
import { Page } from '../../components/Page'
import { Button, Panel, Row, T, Waiting } from '../../components/ui'
import { useLoad } from '../../lib/hooks'
import { useSession } from '../../lib/session'
import { useTheme } from '../../lib/theme'

const STATUS: Record<BookingStatus, string> = {
  requested: 'Waiting for the cook', countered: 'New time suggested', planning: 'Planning', booked: 'Booked', completed: 'Finished', declined: 'Declined', cancelled: 'Cancelled', expired: 'Time passed',
}
/** The same state, in words that fit the person reading it. */
export const statusText = (s: BookingStatus, role: string | undefined) => (s === 'requested' && role === 'cook' ? 'New request' : STATUS[s])
export default function Visits() {
  const { me } = useSession(), go = useRouter(), role = me?.role
  const { data, error, load } = useLoad<BookingSummary[]>(role === 'client' || role === 'cook' ? '/bookings' : null, 15_000)
  const talks = useLoad<TalkSummary[]>(role === 'client' || role === 'cook' ? '/talks' : null, 15_000).data ?? []
  const now = (b: BookingSummary) => OPEN_STATUSES.includes(b.status) || (!!role && b.turn?.who === role)
  const open = data?.filter(now) ?? [], past = data?.filter(b => !now(b)) ?? []
  return (
    <Page title="Visits" role={['client', 'cook']}>
      <Row style={{ justifyContent: 'space-between' }}><T size="title">Your visits</T>{role === 'cook' ? <Button label="Your earnings" onPress={() => go.push('/earnings')} /> : null}</Row>
      {role === 'cook' && me?.cook && !me.cook.screening.listed ? <Panel><T bold>Clients can’t find you yet</T><T>Finish the approval steps to start getting requests.</T><Row><Button kind="main" label="See the steps" onPress={() => go.push('/approval')} /></Row></Panel> : null}
      {role === 'cook' ? <CookAsks /> : null}
      {!data ? <Waiting error={error} retry={load} /> : <>
        {open.length ? <View>{open.map(b => <Line key={b.id} b={b} mine={b.turn?.who === role} role={role} />)}</View>
          : <Panel><T>{role === 'cook' ? 'No visits right now. New requests show up here with the times, group size and allergies.' : 'No visits right now.'}</T>{role === 'client' ? <Row><Button kind="main" label="Find a cook" onPress={() => go.push('/cooks')} /></Row> : <Row><Button label="Check your open hours" onPress={() => go.push('/hours')} /></Row>}</Panel>}
        {talks.length ? <><T size="heading">Questions</T><View>{talks.map(t => <Question key={t.id} t={t} />)}</View></> : null}
        {past.length ? <><T size="heading">Past visits</T><View>{past.map(b => <Line key={b.id} b={b} mine={false} role={role} />)}</View></> : null}
      </>}
    </Page>
  )
}
/** A question to or from a cook, before any booking. */
function Question({ t }: { t: TalkSummary }) {
  const c = useTheme()
  return (
    <Link href={{ pathname: '/questions/[id]', params: { id: t.id } }} asChild>
      <Pressable role="link" style={{ borderBottomWidth: 1.5, borderColor: c.line, paddingVertical: 13, gap: 3 }}>
        <T bold style={{ fontSize: 18 }}>{t.with}</T>
        <T soft numberOfLines={1}>{t.mine ? 'You: ' : ''}{t.last}</T>
        {t.unread ? <T bold>{t.unread} new message{t.unread > 1 ? 's' : ''}</T> : null}
      </Pressable>
    </Link>
  )
}
function Line({ b, mine, role }: { b: BookingSummary; mine: boolean; role: string | undefined }) {
  const c = useTheme()
  const when = b.slot ? longSlot(b.slot, b.hours) : b.counter ? longSlot(b.counter, b.hours) : `Offered: ${b.offered.map(shortSlot).join('; ')}`
  return (
    <Link href={{ pathname: '/visits/[id]', params: { id: b.id } }} asChild>
      <Pressable role="link" style={{ borderBottomWidth: 1.5, borderColor: c.line, paddingVertical: 15, gap: 4 }}>
        <Row style={{ justifyContent: 'space-between' }}><T size="heading" role="none">{b.with}</T><T bold>{statusText(b.status, role)}</T></Row>
        <T>{when}</T>
        <T soft>{b.city}, {b.state}{b.every ? `, ${everyText(b.every)}` : ''}</T>
        {b.group && !b.slot && !b.group.taken ? <T soft>{`One of ${b.group.cooks} cooks asked`}</T> : null}
        {mine ? <T bold>Your turn: {b.turn!.text.toLowerCase()}</T> : null}
        {b.unread ? <T bold>{b.unread} new message{b.unread > 1 ? 's' : ''}</T> : null}
      </Pressable>
    </Link>
  )
}
