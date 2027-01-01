import { dollars, shortDate } from '@cook/shared'
import type { TeamNumbers } from '@cook/shared'
import { View } from 'react-native'
import { useLoad } from '../lib/hooks'
import { useTheme, useWide } from '../lib/theme'
import { Card, Fact, Stack, T, Waiting } from './ui'

/** How the business is doing, on one page. */
export function Numbers() {
  const { data: n, error, load } = useLoad<TeamNumbers>('/admin/numbers', 60_000), c = useTheme(), wide = useWide(760)
  if (!n) return <Waiting error={error} retry={load} />
  const share = n.customers ? Math.round(n.repeat / n.customers * 100) : 0, width = wide ? '48%' as const : '100%' as const
  const box = (name: string, big: string, more: string) => <Card style={{ width: wide ? '31%' : '46%', flexGrow: 1, gap: 2, padding: wide ? 16 : 12 }}><T soft>{name}</T><T size="title" role="none">{big}</T><T>{more}</T></Card>
  const cell = (t: string | number, bold?: boolean, first?: boolean) => <T role={bold ? 'columnheader' : 'cell'} bold={bold} style={{ flex: first ? 1.4 : 1, textAlign: first ? 'left' : 'right' }}>{t}</T>
  return <Stack gap={22}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      {box('Finished visits', String(n.finished), `${dollars(n.moneyCents)} for the cooks${n.backCents ? `, ${dollars(n.backCents)} given back to clients` : ''}`)}
      {box('Repeat customers', `${share}%`, `${n.repeat} of ${n.customers} came back for another visit`)}
      {box('Booked ahead', String(n.booked), `${n.regular} regular ${n.regular === 1 ? 'visit' : 'visits'} running`)}
      {box('Rating', n.rating ? n.rating.toFixed(1) : 'None yet', `From ${n.reviews} reviews`)}
      {box('Cooks clients can find', String(n.cooksListed), `${n.cooksWaiting} still in approval`)}
      {box('Waitlist', String(n.waitlist), n.waitlistStates.map(s => `${s.state} ${s.people}`).join(', ') || 'Nobody is waiting')}
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 22 }}>
      <Stack gap={6} style={{ width, flexGrow: 1 }}>
        <T size="heading">What happens to requests</T>
        <Fact name="Waiting">{String(n.requests)}</Fact><Fact name="Planning">{String(n.planning)}</Fact><Fact name="Booked">{String(n.booked)}</Fact><Fact name="Finished">{String(n.finished)}</Fact>
        <Fact name="Declined">{String(n.lost.declined)}</Fact><Fact name="Cancelled">{String(n.lost.cancelled)}</Fact><Fact name="Time passed">{String(n.lost.expired)}</Fact>
      </Stack>
      <Stack gap={6} style={{ width, flexGrow: 1 }}>
        <T size="heading">The last eight weeks</T>
        <View role="table" aria-label="The last eight weeks">
          <View role="row" style={{ flexDirection: 'row', gap: 8, paddingVertical: 6 }}>{cell('Week from', true, true)}{cell('Requests', true)}{cell('Finished', true)}{cell('Joined', true)}</View>
          {n.weeks.map(w => <View key={w.from} role="row" style={{ flexDirection: 'row', gap: 8, paddingVertical: 6, borderTopWidth: 1.5, borderColor: c.line }}>{cell(shortDate(w.from).split(', ')[1]!, false, true)}{cell(w.requests)}{cell(w.finished)}{cell(w.people)}</View>)}
        </View>
      </Stack>
    </View>
    <T soft size="small">{n.clients} clients have an account. {n.invited} {n.invited === 1 ? 'person' : 'people'} joined through a friend’s link. Payments are in practice mode, so the amounts are what the visits would have cost.</T>
  </Stack>
}
