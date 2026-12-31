import { Redirect, useRouter } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { FoodBox } from '../components/FoodBox'
import { Page } from '../components/Page'
import { Button, Row, Stack, T } from '../components/ui'
import { useSession } from '../lib/session'
import { useTheme, useWide } from '../lib/theme'

const STEPS = [
  ['Offer a few times', 'Pick up to three that suit you. The cook chooses one.'],
  ['Agree the dishes', 'Talk it over in messages until the menu and servings are right.'],
  ['Settle who brings what', 'You have the ingredients ready from a shared list. The cook brings a small kit.'],
  ['Come home to dinner', 'Food is packed, labelled and in your fridge, ready to eat within two days.'],
]
const SHELF = ['Chicken tamale pie', 'Red lentil dal', 'Vegetable enchiladas', 'Sesame noodles', 'Braised greens', 'Spinach paneer']

export default function Home() {
  const { me, ready } = useSession(), go = useRouter(), c = useTheme(), wide = useWide()
  if (ready && me) return <Redirect href={me.role === 'admin' ? '/admin' : me.role === 'cook' ? '/visits' : '/cooks'} />
  return (
    <Page title="A cook who comes to you" full={
      <View style={{ backgroundColor: c.saffron }}>
        <View style={[s.hero, wide && { flexDirection: 'row', alignItems: 'center', paddingVertical: 64 }]}>
          <Stack gap={18} style={wide ? { flex: 1 } : undefined}>
            <T size={wide ? 'hero' : 'title'} color={c.onSaffron} style={wide ? { fontSize: 54, lineHeight: 56 } : { fontSize: 38, lineHeight: 40 }}>Home-cooked food for the next two days</T>
            <T color={c.onSaffron} style={{ fontSize: 18, lineHeight: 27, maxWidth: 480 }}>Book a cook who comes to your home, cooks the dishes you agreed on, and leaves them in your fridge.</T>
            <Row>
              <Button label="Find a cook" onPress={() => go.push('/cooks')} style={{ backgroundColor: '#451741', borderColor: '#451741' }} kind="main" ink="#fff" />
              <Button label="Cook with us" kind="quiet" ink={c.onSaffron} onPress={() => go.push('/signup?as=cook')} style={{ paddingHorizontal: 8 }} />
            </Row>
          </Stack>
          <View style={[s.shelf, wide && { flex: 1 }]}>{SHELF.slice(0, wide ? 6 : 3).map(n => <View key={n} style={s.box}><FoodBox name={n} /></View>)}</View>
        </View>
      </View>
    }>
      <View style={{ paddingVertical: wide ? 34 : 8, gap: 24 }}>
        <T size="title" aria-level={2}>How a visit works</T>
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 34 : 20 }}>
          {STEPS.map(([h, t]) => <Stack key={h} gap={6} style={wide ? { flex: 1 } : undefined}><T size="heading" aria-level={3}>{h}</T><T soft>{t}</T></Stack>)}
        </View>
      </View>
      <View style={{ paddingVertical: wide ? 24 : 8, gap: 10, maxWidth: 640 }}>
        <T size="title" aria-level={2}>Before a cook is listed</T>
        <T>Each cook shows a current food safety certificate, does an interview and trial cook, and completes an identity and criminal record check. Their page says when that check was done.</T>
      </View>
    </Page>
  )
}
const s = StyleSheet.create({
  hero: { width: '100%', maxWidth: 1120, alignSelf: 'center', paddingHorizontal: 18, paddingVertical: 34, gap: 30 },
  shelf: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  box: { flexBasis: '30%', flexGrow: 1 },
})
