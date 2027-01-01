import { IDEAS } from '@cook/shared'
import type { Idea } from '@cook/shared'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { DishPhoto } from '../components/DishPhoto'
import { Page } from '../components/Page'
import { Button, Card, Choices, Row, T } from '../components/ui'
import { useWide } from '../lib/theme'

/** Sets of dishes for people who don't want to choose one by one. */
export default function Ideas() {
  const wide = useWide(760), [cuisine, setCuisine] = useState(''), shown = IDEAS.filter(x => !cuisine || x.cuisine === cuisine)
  return (
    <Page title="Meal ideas">
      <T size="title">Meal ideas</T>
      <T style={{ maxWidth: 640 }}>Dishes that go well together and keep for two days. Pick a set, then a cook who makes it. You can still swap any dish.</T>
      <Choices small label="Cuisine" value={cuisine} onChange={setCuisine} options={[{ value: '', label: 'All' }, ...[...new Set(IDEAS.map(x => x.cuisine))].map(x => ({ value: x, label: x }))]} />
      <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18 }}>{shown.map(x => <Tile key={x.key} x={x} width={wide ? '48%' : '100%'} max={wide ? '49%' : '100%'} />)}</View>
    </Page>
  )
}
function Tile({ x, width, max }: { x: Idea; width: '48%' | '100%'; max: '49%' | '100%' }) {
  const go = useRouter()
  return (
    <Card role="listitem" style={{ padding: 0, overflow: 'hidden', gap: 0, width, maxWidth: max, flexGrow: 1 }}>
      <View style={{ flexDirection: 'row', gap: 3 }}>{x.dishes.slice(0, 3).map(d => <View key={d.key} style={{ flex: 1 }}><DishPhoto square photo={d.photo} name={d.name} /></View>)}</View>
      <View style={{ padding: 16, gap: 8, flex: 1 }}>
        <T size="heading">{x.name}</T>
        <T>{x.about}</T>
        <T soft>{x.dishes.map(d => d.name).join(', ')}</T>
        <T soft size="small">{x.cuisine}, a visit of {x.hours} hours</T>
        <Row style={{ marginTop: 'auto', paddingTop: 4 }}><Button kind="main" label="Find a cook for this" hint={`Find a cook for this: ${x.name}`} onPress={() => go.push({ pathname: '/cooks', params: { idea: x.key } })} /></Row>
      </View>
    </Card>
  )
}
