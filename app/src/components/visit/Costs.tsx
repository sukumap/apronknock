import { MILE_TENTHS, MILE_YEAR, dollars, shortSlot } from '@cook/shared'
import type { Booking, Me, VisitCosts } from '@cook/shared'
import { useState } from 'react'
import { View } from 'react-native'
import { api } from '../../lib/api'
import { useAction, useLoad } from '../../lib/hooks'
import { useSession } from '../../lib/session'
import { useTheme } from '../../lib/theme'
import { Button, Field, Panel, Problem, Row, Stack, T, Waiting } from '../ui'

/** What the visit costs the cook and what is left. The client never sees this. */
export function Costs({ b }: { b: Booking }) {
  const { me } = useSession(), { data: c, error, load } = useLoad<VisitCosts>(`/bookings/${b.id}/costs`, 600_000), [open, setOpen] = useState(false)
  if (!c) return <Panel><T size="heading">What you would keep</T><Waiting error={error} retry={load} /></Panel>
  const far = c.miles !== null && c.minutes !== null, risky = c.weather.filter(w => w.state === 'known'), unknown = c.weather.filter(w => w.state === 'unknown')
  return (
    <Panel>
      <T size="heading">{b.status === 'completed' ? 'What you kept' : 'What you would keep'}</T>
      <T soft size="small">An estimate that only you can see.</T>
      <View>
        <Line name={`${b.hours} hours of cooking`} cents={c.earnCents} />
        {far ? <Line name={`Driving, ${c.miles! * 2} miles there and back`} cents={-c.carCents} /> : null}
        {c.extraCents ? <Line name="Tolls, parking and other costs" cents={-c.extraCents} /> : null}
        <Line name="Self-employment tax" cents={-c.taxCents} />
        <Line name="Left for you" cents={c.keepCents} total />
      </View>
      <T>{far ? `That is ${dollars(c.hourCents)} an hour, counting about ${c.minutes} minutes of driving each way.` : `That is ${dollars(c.hourCents)} an hour before driving. To count the drive, ${!me?.cook?.zip ? 'add your ZIP code on your Profile page' : `ask ${b.with} to add a ZIP code to their account`}.`}</T>
      {risky.map(w => <Stack key={w.slot} gap={2}>
        <T><T bold>{c.weather.length > 1 ? shortSlot(w.slot) : 'Weather'}: </T>{w.text}{w.delay ? `. Allow about ${w.delay} more minutes each way` : ''}</T>
        {w.warning ? <T bold>{w.warning}</T> : null}
      </Stack>)}
      {c.weather.some(w => w.state === 'later') ? <T soft>{risky.length ? 'For the later times, the' : 'The'} weather forecast isn’t out yet. It shows here about a week before.</T> : null}
      {unknown.length ? <T soft>The weather forecast isn’t available right now.</T> : null}
      {open ? <Mine c={c} done={() => { setOpen(false); void load() }} /> : <Row><Button kind="quiet" label="How is this worked out?" onPress={() => setOpen(true)} /></Row>}
    </Panel>
  )
}
function Line({ name, cents, total }: { name: string; cents: number; total?: boolean }) {
  const c = useTheme()
  return <View style={[{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 5 }, total && { borderTopWidth: 1.5, borderColor: c.soft, marginTop: 4 }]}><T bold={total} style={{ flex: 1 }}>{name}</T><T bold={total}>{cents < 0 ? `−${dollars(-cents)}` : dollars(cents)}</T></View>
}
/** The cook's own numbers, used for every visit. */
function Mine({ c, done }: { c: VisitCosts; done(): void }) {
  const { setMe } = useSession(), a = useAction(), [mile, setMile] = useState(String(c.mileTenths / 10)), [extra, setExtra] = useState(c.extraCents ? String(c.extraCents / 100) : '')
  const good = /^\d+(\.\d)?$/.test(mile.trim()) && Number(mile) <= 300 && /^(\d+(\.\d\d?)?)?$/.test(extra.trim()) && Number(extra) <= 500
  const save = async () => { if (await a.run(async () => setMe(await api<Me>('PUT', '/me/cook/costs', { mileTenths: Math.round(Number(mile) * 10), extraCents: Math.round(Number(extra) * 100) })))) done() }
  return (
    <Stack>
      <T>We measure from your ZIP code to the client’s, so the real drive can be longer or shorter. You see the street address after the visit is booked.</T>
      <T>Driving uses the IRS business rate for {MILE_YEAR}, {MILE_TENTHS / 10} cents a mile. It covers fuel, wear, repairs and insurance. Put in your own number if you know it.</T>
      <T>Self-employment tax is 15.3% on most of what is left after costs. Income tax comes on top and depends on your household, so it isn’t counted here. Ask a tax adviser about your own case.</T>
      <Field label="Cents for each mile" value={mile} onChangeText={setMile} inputMode="decimal" maxLength={5} style={{ width: 110 }} />
      <Field label="Tolls, parking and other costs of a visit, in dollars" value={extra} onChangeText={setExtra} inputMode="decimal" maxLength={6} placeholder="0" style={{ width: 110 }} />
      <Problem text={a.error} />
      <Row><Button kind="main" label="Use these numbers" busy={a.busy} disabled={!good} onPress={() => void save()} /><Button label="Close" onPress={done} /></Row>
    </Stack>
  )
}
