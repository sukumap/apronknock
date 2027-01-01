import { useRouter } from 'expo-router'
import { Image, View } from 'react-native'
import type { ImageSourcePropType } from 'react-native'
import { corner, useTheme } from '../lib/theme'
import { Rolling } from './Rolling'
import type { Picture } from './Rolling'
import { Button, Row, Stack, T } from './ui'

const ROLL: Picture[] = [
  { photo: require('../../assets/home/carrots.jpg'), alt: 'Bunches of fresh carrots', caption: 'Carrots from a market in Ann Arbor' },
  { photo: require('../../assets/home/rolling-pin.jpg'), alt: 'Hands rolling out yellow dough with a wooden rolling pin', caption: 'Dough, rolled by hand' },
  { photo: require('../../assets/home/peppers.jpg'), alt: 'Hands cutting red peppers on a board in a home kitchen', caption: 'Peppers, cut fresh' },
  { photo: require('../../assets/home/wok.jpg'), alt: 'Vegetables frying in a wok with a wooden spoon', caption: 'A quick turn in the wok' },
  { photo: require('../../assets/home/ravioli.jpg'), alt: 'Rows of fresh ravioli on a wooden board', caption: 'Ravioli, ready for the pot' },
  { photo: require('../../assets/home/dinner.jpg'), alt: 'A family table with bread rolls, meat and side dishes', caption: 'Dinner at your own table' },
]
const PLATES: [ImageSourcePropType, string][] = [
  [require('../../assets/dishes/greek-salad.jpg'), 'Greek salad'], [require('../../assets/dishes/pho.jpg'), 'Pho'], [require('../../assets/dishes/tacos.jpg'), 'Tacos'],
]
/** The first part of the home page: the promise, and a small wall of food. `edge` keeps it in line with the page below. */
export function Hero({ wide, edge }: { wide: boolean; edge: number }) {
  const c = useTheme(), go = useRouter(), gap = wide ? 12 : 10
  return (
    <View style={{ backgroundColor: c.hero, paddingHorizontal: edge, paddingVertical: wide ? 48 : 18, gap: wide ? 44 : 24, flexDirection: wide ? 'row' : 'column-reverse', alignItems: wide ? 'center' : 'stretch' }}>
      <Stack gap={20} style={wide ? { flex: 1 } : { paddingBottom: 12 }}>
        <T size="hero" color={c.onHero} style={wide ? { fontSize: 62, lineHeight: 66 } : { fontSize: 42, lineHeight: 45 }}>Come home to the smell of dinner</T>
        <T style={{ fontSize: 18, lineHeight: 28, maxWidth: 440 }}>A cook comes to your kitchen, makes the dishes you chose, and leaves them in your fridge for the next two days.</T>
        <Row style={{ gap: 18 }}>
          <Button label="Find a cook" onPress={() => go.push('/cooks')} style={{ backgroundColor: c.saffron, borderColor: c.saffron }} kind="main" ink={c.onSaffron} />
          <Button label="Cook with us" kind="quiet" onPress={() => go.push('/cook-with-us')} />
        </Row>
      </Stack>
      <View style={[{ gap }, wide && { flex: 1.15 }]}>
        <Rolling pictures={ROLL} style={{ height: wide ? 300 : 210, borderRadius: corner.card }} />
        <View style={{ flexDirection: 'row', gap }}>{PLATES.map(([photo, name]) => <Image key={name} role="img" source={photo} alt={name} aria-label={name} resizeMode="cover" style={{ flex: 1, height: wide ? 140 : 84, borderRadius: corner.card }} />)}</View>
      </View>
    </View>
  )
}
