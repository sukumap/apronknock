import { CUISINES, VISIT_HOURS, dollars } from '@cook/shared'
import type { CookCard } from '@cook/shared'
import { Redirect, useRouter } from 'expo-router'
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native'
import type { ImageSourcePropType } from 'react-native'
import { CookTile } from '../components/CookTile'
import { CuisineTile } from '../components/CuisineTile'
import { Page } from '../components/Page'
import { Rolling } from '../components/Rolling'
import type { Picture } from '../components/Rolling'
import { Button, Fact, Panel, Row, Stack, T } from '../components/ui'
import { useLoad } from '../lib/hooks'
import { useSession } from '../lib/session'
import { AUBERGINE, useWide } from '../lib/theme'

const STEPS = [
  ['Offer a few times', 'Pick up to three that suit you. The cook chooses one.'],
  ['Agree the dishes', 'Talk it over in messages until the menu and servings are right.'],
  ['Settle who brings what', 'You have the ingredients ready from a shared list. The cook brings a small kit.'],
  ['Come home to dinner', 'Food is packed, labelled and in your fridge, ready to eat within two days.'],
]
const ROLL: Picture[] = [
  { photo: require('../../assets/home/rolling-pin.jpg'), alt: 'Hands rolling out yellow dough with a wooden rolling pin', caption: 'Dough, rolled by hand' },
  { photo: require('../../assets/home/carrots.jpg'), alt: 'Bunches of fresh carrots', caption: 'Carrots from a market in Ann Arbor' },
  { photo: require('../../assets/home/peppers.jpg'), alt: 'Hands cutting red peppers on a board in a home kitchen', caption: 'Peppers, cut fresh' },
  { photo: require('../../assets/home/wok.jpg'), alt: 'Vegetables frying in a wok with a wooden spoon', caption: 'A quick turn in the wok' },
  { photo: require('../../assets/home/ravioli.jpg'), alt: 'Rows of fresh ravioli on a wooden board', caption: 'Ravioli, ready for the pot' },
  { photo: require('../../assets/home/dinner.jpg'), alt: 'A family table with bread rolls, meat and side dishes', caption: 'Dinner at your own table' },
]
const CRAFT: [title: string, text: string, photo: ImageSourcePropType, alt: string][] = [
  ['It starts from scratch', 'Flour and eggs become pasta, flatbread or dumplings on your own counter.', require('../../assets/home/eggs.jpg'), 'Eggs in a ring of flour, with a fork'],
  ['It tastes the way you like it', 'Less heat for the children, more garlic for you. Tell the cook, and it goes in the pot that way.', require('../../assets/home/spices.jpg'), 'Small bowls of spices, herbs and chopped onion on a tray'],
  ['It gets the time it needs', 'Stews and sauces simmer while you are at work or with your family.', require('../../assets/home/pot.jpg'), 'A black pot on a stove, with a wooden spoon in it'],
  ['It is cooked with care', 'The cook brings a food thermometer, and labels every container with the date.', require('../../assets/home/roast.jpg'), 'A roast with carrots and squash, and a thermometer in it'],
]

export default function Home() {
  const { me, ready } = useSession(), go = useRouter(), wide = useWide()
  // Keeps the words in line with the page below, while the pictures run to the edge of the screen.
  const edge = Math.max(18, (useWindowDimensions().width - 1120) / 2 + 18)
  const { data } = useLoad<CookCard[]>(ready && !me ? '/cooks' : null), cooks = data ?? []
  const best = cooks.filter(k => k.nextOpen).sort((a, b) => (b.rating?.stars ?? 0) - (a.rating?.stars ?? 0) || (b.rating?.count ?? 0) - (a.rating?.count ?? 0)).slice(0, 3)
  // The price in the middle of what today's cooks ask, so the example stays true as cooks join.
  const rate = cooks.map(k => k.rateCents).sort((a, b) => a - b)[Math.floor(cooks.length / 2)]
  if (ready && me) return <Redirect href={me.role === 'admin' ? '/admin' : me.role === 'cook' ? '/visits' : '/cooks'} />
  return (
    <Page title="A cook who comes to you" full={
      <View style={{ backgroundColor: AUBERGINE, flexDirection: wide ? 'row' : 'column-reverse', justifyContent: 'flex-end' }}>
        <View style={wide ? { width: '44%' } : undefined}>
          <Stack gap={20} style={wide ? [s.words, { paddingLeft: edge, paddingRight: 40, paddingVertical: 64 }] : [s.words, { paddingTop: 26, paddingBottom: 34 }]}>
            <T size="hero" color="#fff" style={wide ? { fontSize: 58, lineHeight: 60 } : { fontSize: 40, lineHeight: 42 }}>Come home to the smell of dinner</T>
            <T color="#fff" style={{ fontSize: 18, lineHeight: 28, maxWidth: 440 }}>A cook comes to your kitchen, makes the dishes you chose, and leaves them in your fridge for the next two days.</T>
            <Row style={{ gap: 18 }}>
              <Button label="Find a cook" onPress={() => go.push('/cooks')} style={{ backgroundColor: '#ffc531', borderColor: '#ffc531' }} kind="main" ink="#2a0f28" />
              <Button label="Cook with us" kind="quiet" ink="#fff" onPress={() => go.push('/cook-with-us')} />
            </Row>
          </Stack>
        </View>
        <Rolling pictures={ROLL} style={wide ? { width: '56%', minHeight: 540 } : { width: '100%', aspectRatio: 1.25 }} />
      </View>
    }>
      <View style={{ paddingVertical: wide ? 44 : 12, gap: wide ? 30 : 22 }}>
        <T size="title" aria-level={2} style={wide ? { fontSize: 40, lineHeight: 44, maxWidth: 620 } : undefined}>Real cooking, in your own kitchen</T>
        <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: wide ? 24 : 18 }}>
          {CRAFT.map(([title, text, photo, alt], i) => (
            <View key={title} role="listitem" style={wide ? { flexBasis: i === 0 || i === 3 ? '54%' : '40%', flexGrow: 1, gap: 12 } : { width: '100%', gap: 10 }}>
              <Image role="img" source={photo} alt={alt} aria-label={alt} resizeMode="cover" style={{ width: '100%', height: wide ? 300 : 210, borderRadius: 14 }} />
              <Stack gap={4}><T size="heading" aria-level={3}>{title}</T><T soft style={{ maxWidth: 460 }}>{text}</T></Stack>
            </View>))}
        </View>
      </View>
      <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'center' : 'stretch', gap: wide ? 48 : 18, paddingVertical: wide ? 28 : 8 }}>
        <Image role="img" source={require('../../assets/home/table.jpg')} alt="A long table set for dinner, with bread and fruit in the middle" aria-label="A long table set for dinner, with bread and fruit in the middle" resizeMode="cover" style={wide ? { flex: 1, height: 400, borderRadius: 14 } : { width: '100%', height: 240, borderRadius: 14 }} />
        <Stack gap={12} style={wide ? { flex: 1 } : undefined}>
          <T size="title" aria-level={2} style={wide ? { fontSize: 36, lineHeight: 40 } : undefined}>Then everyone sits down together</T>
          <T style={{ maxWidth: 460 }}>The cooking is done and the kitchen is clean. What is left is the good part: a warm plate, your own table, and the people you like to eat with.</T>
          <Row><Button label="What’s in it for you, and for the cook" onPress={() => go.push('/benefits')} /></Row>
        </Stack>
      </View>
      <View style={{ paddingVertical: wide ? 24 : 8, gap: 14 }}>
        <T size="title" aria-level={2}>What do you feel like eating?</T>
        <View role="group" aria-label="Cuisines" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{CUISINES.map(x => <CuisineTile key={x} name={x} size={wide ? 142 : 104} onPress={() => go.push({ pathname: '/cooks', params: { cuisine: x } })} />)}</View>
        <Row><Button label="See ready-made meal ideas" onPress={() => go.push('/ideas')} /></Row>
      </View>
      <View style={{ paddingVertical: wide ? 34 : 8, gap: 24 }}>
        <T size="title" aria-level={2}>How a visit works</T>
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 34 : 20 }}>
          {STEPS.map(([h, t]) => <Stack key={h} gap={6} style={wide ? { flex: 1 } : undefined}><T size="heading" aria-level={3}>{h}</T><T soft>{t}</T></Stack>)}
        </View>
        <Row><Button label="See every step" onPress={() => go.push('/how-it-works')} /></Row>
      </View>
      {rate ? <View style={{ paddingVertical: wide ? 24 : 8, gap: 14 }}>
        <T size="title" aria-level={2}>What a visit costs</T>
        <Panel style={{ maxWidth: 640 }}>
          <T bold>An example</T>
          <Fact name="Cook’s price">{`${dollars(rate)} an hour`}</Fact>
          <Fact name="Visit">{`${VISIT_HOURS} hours`}</Fact>
          <Fact name="You pay">{`${dollars(rate * VISIT_HOURS)}, plus the groceries you buy yourself`}</Fact>
          <T soft size="small">{Math.min(...cooks.map(k => k.rateCents)) < Math.max(...cooks.map(k => k.rateCents)) ? `Each cook sets their own price. Today they ask ${dollars(Math.min(...cooks.map(k => k.rateCents)))} to ${dollars(Math.max(...cooks.map(k => k.rateCents)))} an hour.` : 'Each cook sets their own price.'} You see the total before you book.</T>
        </Panel>
      </View> : null}
      {best.length ? <View style={{ paddingVertical: wide ? 24 : 8, gap: 14 }}>
        <T size="title" aria-level={2}>Meet some of our cooks</T>
        <View role="list" style={{ flexDirection: wide ? 'row' : 'column', gap: 18 }}>{best.map(k => <CookTile key={k.id} k={k} style={wide ? { flex: 1 } : undefined} />)}</View>
        <Row><Button label="See all cooks" onPress={() => go.push('/cooks')} /></Row>
      </View> : null}
      <View style={{ paddingVertical: wide ? 24 : 8, gap: 10, maxWidth: 640 }}>
        <T size="title" aria-level={2}>Before a cook is listed</T>
        <T>Each cook shows a current food safety certificate, does an interview and trial cook, and completes an identity and criminal record check. Their page says when that check was done.</T>
      </View>
    </Page>
  )
}
const s = StyleSheet.create({ words: { width: '100%', paddingHorizontal: 18, justifyContent: 'center', flexGrow: 1 } })
