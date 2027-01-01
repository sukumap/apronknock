import { MONTHS, REFUND_RULE, dollars, longSlot } from '@cook/shared'
import type { EarningLine, Earnings as Data } from '@cook/shared'
import { useRouter } from 'expo-router'
import { Platform, View } from 'react-native'
import { Page } from '../components/Page'
import { Button, Card, Fact, Panel, Problem, Row, Stack, T, Waiting } from '../components/ui'
import { api } from '../lib/api'
import { csv, saveFile } from '../lib/files'
import { useAction, useLoad } from '../lib/hooks'
import { useTheme, useWide } from '../lib/theme'

/** What a cook has earned and what is coming up. */
export default function Earnings() {
  const go = useRouter(), c = useTheme(), wide = useWide(700), { data: e, error, load } = useLoad<Data>('/me/earnings'), a = useAction()
  const sheet = () => a.run(async () => {
    const usd = (cents: number) => (cents / 100).toFixed(2), l = await api<EarningLine[]>('GET', '/me/earnings/lines')
    saveFile('my-visits.csv', 'text/csv', csv([['Date', 'Client', 'Hours', 'Visit ($)', 'Late cancellation ($)', 'Tip ($)', 'Taken off ($)', 'Miles there and back (estimate)', 'Paid'], ...l.map(x => [x.date, x.with, x.hours, usd(x.visitCents), usd(x.lateCents), usd(x.tipCents), usd(x.backCents), x.miles ?? '', x.paid ? 'Yes' : 'No'])]))
  })
  const big = (name: string, cents: number, visits: number) => <Card style={{ flexBasis: wide ? '30%' : name === 'Coming up' ? '100%' : '44%', flexGrow: 1, gap: 2, padding: wide ? 16 : 12 }}><T soft>{name}</T><T size="title" role="none">{dollars(cents)}</T><T>{visits} {visits === 1 ? 'visit' : 'visits'}</T></Card>
  return (
    <Page title="Your earnings" role="cook">
      <T size="title">Your earnings</T>
      {!e ? <Waiting error={error} retry={load} /> : <>
        {e.mode === 'practice' ? <Panel><T bold>Practice mode</T><T>No real money moves yet, so these amounts show what you would have been paid.</T></Panel> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{big('Coming up', e.ahead.cents, e.ahead.visits)}{big('This month', e.month.cents, e.month.visits)}{big('All finished visits', e.all.cents, e.all.visits)}</View>
        {e.tipCents || e.lateCents ? <T>{[e.tipCents && `${dollars(e.tipCents)} in tips`, e.lateCents && `${dollars(e.lateCents)} for late cancellations`].filter(Boolean).join(' and ')} on top of that.</T> : null}
        {e.backCents ? <T>{dollars(e.backCents)} went back to clients. It is already taken off the amounts here.</T> : null}
        {e.waiting ? <T>{dollars(e.waiting)} is for finished visits that aren’t paid yet.</T> : null}
        {e.next ? <Panel><T bold>Your next visit</T><T>You earn {dollars(e.next.cents)} on {longSlot(e.next.slot, e.next.hours)}, with {e.next.with}</T><Row><Button label="Open the visit" onPress={() => go.push({ pathname: '/visits/[id]', params: { id: e.next!.id } })} /></Row></Panel> : null}
        {e.months.length ? <Stack>
          <T size="heading">Month by month</T>
          {e.months.map(m => <View key={m.month} style={{ borderBottomWidth: 1.5, borderColor: c.line, paddingBottom: 12, gap: 3 }}>
            <Row style={{ justifyContent: 'space-between' }}><T bold style={{ fontSize: 18 }}>{MONTHS[Number(m.month.slice(5)) - 1]} {m.month.slice(0, 4)}</T><T bold style={{ fontSize: 18 }}>{dollars(m.cents)}</T></Row>
            <Fact name="Visits">{String(m.visits)}</Fact>
            <Fact name="Driving">{m.miles ? `About ${m.miles} miles, ${dollars(m.carCents)}` : 'Not known'}</Fact>
            <Fact name="Left for you">{`About ${dollars(m.keepCents)}`}</Fact>
          </View>)}
          <T soft size="small">{REFUND_RULE} We tell you each time.</T>
          <T soft size="small">Driving and what is left are estimates. They take away the cost of your car, your other costs and self-employment tax, but not income tax. Keep your own record of miles and receipts for your tax return.</T>
          {Platform.OS === 'web' ? <Row><Button busy={a.busy} label="Download as a spreadsheet" onPress={() => void sheet()} /></Row> : null}
          <Problem text={a.error} />
        </Stack> : <T>Your first finished visit shows up here.</T>}
      </>}
    </Page>
  )
}
