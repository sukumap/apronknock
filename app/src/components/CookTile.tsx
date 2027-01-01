import { awayText, dollars, shortSlot } from '@cook/shared'
import type { CookCard, MenuDish } from '@cook/shared'
import { useRouter } from 'expo-router'
import { View } from 'react-native'
import type { StyleProp, ViewStyle } from 'react-native'
import { useTheme } from '../lib/theme'
import { DishPhoto } from './DishPhoto'
import { Face } from './Face'
import { Heart } from './Heart'
import { RatingLine } from './Stars'
import { Button, Card, Row, T } from './ui'

/** One cook in a list, with a few of their dishes. */
export function CookTile({ k, style, zip, idea }: { k: CookCard; zip?: string; idea?: string; style?: StyleProp<ViewStyle> }) {
  const go = useRouter()
  return (
    <Card role="listitem" style={[{ padding: 0, overflow: 'hidden', gap: 0 }, style]}>
      <Pictures dishes={k.sample} />
      <View style={{ padding: 16, gap: 8, flex: 1 }}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><Face id={k.face} name={k.name} /><View style={{ flex: 1 }}><T size="heading">{k.name}</T><RatingLine rating={k.rating} /></View></View>
        <T bold>{dollars(k.rateCents)} an hour</T>
        <T>{k.cuisines.join(', ')} cooking, {k.city}, {k.state}{k.miles === null ? '' : `, ${awayText(k.miles)}`}</T>
        <T soft>{k.sample.map(d => d.name).join(', ')}{k.dishCount > k.sample.length ? ` and ${k.dishCount - k.sample.length} more` : ''}</T>
        {k.diets.length ? <T soft size="small">Says they cook: {k.diets.join(', ').toLowerCase()}</T> : null}
        <T soft size="small">{k.nextOpen ? `Next free: ${shortSlot(k.nextOpen)}` : 'No free times in the next two weeks'}</T>
        <Row style={{ marginTop: 'auto', paddingTop: 4 }}><Button kind="main" label={`See ${k.name}’s menu`} onPress={() => go.push({ pathname: '/cooks/[id]', params: { id: k.id, ...(zip ? { zip } : {}), ...(idea ? { idea } : {}) } })} /><Heart cookId={k.id} name={k.name} /></Row>
      </View>
    </Card>
  )
}

/** Up to three photos side by side. Dishes without a photo wait until the cook adds one. */
function Pictures({ dishes }: { dishes: MenuDish[] }) {
  const shown = dishes.filter(d => d.photo).slice(0, 3), c = useTheme()
  if (!shown.length) return <View style={{ padding: 16, backgroundColor: c.field }}><T soft>No photos yet</T></View>
  return <View style={{ flexDirection: 'row', gap: 3 }}>{shown.map(d => <View key={d.key} style={{ flex: 1 }}><DishPhoto square photo={d.photo} name={d.name} /></View>)}</View>
}
