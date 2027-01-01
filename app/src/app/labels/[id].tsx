import { APP_NAME, eatBy, longDate, reheating, slotDate } from '@cook/shared'
import type { Booking } from '@cook/shared'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Platform, Share, View } from 'react-native'
import { Page } from '../../components/Page'
import { Button, Choices, Panel, Row, Stack, T, Waiting } from '../../components/ui'
import { useLoad } from '../../lib/hooks'
import { printLabels } from '../../lib/print'
import { useTheme } from '../../lib/theme'

/** A label for each dish: when it was cooked, until when to eat it, and how to warm it up. */
export default function Labels() {
  const { id } = useLocalSearchParams<{ id: string }>(), go = useRouter(), c = useTheme(), { data: b, error, load } = useLoad<Booking>(`/bookings/${id}`), [each, setEach] = useState(2)
  const back = <Row><Button kind="quiet" label="Back to the visit" onPress={() => go.dismissTo({ pathname: '/visits/[id]', params: { id } })} /></Row>
  if (!b) return <Page title="Storage labels" role={['client', 'cook']} narrow><Waiting error={error} retry={load} />{back}</Page>
  const labels = b.slot ? b.dishes.map(d => ({ title: d.name, lines: [`Cooked: ${longDate(slotDate(b.slot!))}`, `Eat by: ${longDate(eatBy(b.slot!))}`, reheating(d.key, d.name)] })) : [], CONTAINS = 'Contains:'
  const share = () => void Share.share({ title: 'Storage labels', message: labels.map(l => [l.title, ...l.lines, `${CONTAINS} ____________`].join('\n')).join('\n\n') }).catch(() => {})
  return (
    <Page title="Storage labels" role={['client', 'cook']} narrow>
      {back}
      <T size="title">Storage labels</T>
      {labels.length ? <>
        <T>One for each container. Cut them out, and tape them on once the food is in the fridge.</T>
        <Panel><T bold>Write the allergens in by hand</T><T>Only the person who cooked knows what went in, so the line “Contains” stays empty here. Check the packages: milk, eggs, fish, shellfish, tree nuts, peanuts, wheat, soy and sesame.</T></Panel>
        {Platform.OS === 'web' ? <>
          <Stack gap={5}><T bold>Labels for each dish</T><Choices small label="Labels for each dish" value={each} onChange={setEach} options={[1, 2, 3, 4, 6].map(value => ({ value, label: String(value) }))} /></Stack>
          <Row><Button kind="main" label={`Print ${labels.length * each} labels`} onPress={() => printLabels('Storage labels', labels.flatMap(l => Array.from({ length: each }, () => ({ ...l, lines: [...l.lines, `${CONTAINS} ______________________`] }))), APP_NAME)} /></Row>
        </> : <Row><Button kind="main" label="Send to a printer or a person" onPress={share} /></Row>}
        <View role="list" style={{ gap: 12 }}>{labels.map(l => <View key={l.title} role="listitem" style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.soft, borderRadius: 8, padding: 14, gap: 4 }}><T size="heading">{l.title}</T>{l.lines.map(x => <T key={x}>{x}</T>)}<T>{CONTAINS} ______________</T></View>)}</View>
      </> : <T>Labels show up here once the visit has a time and dishes.</T>}
    </Page>
  )
}
