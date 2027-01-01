import { KEEP_DAYS, LENGTHS, REFUND_RULE, VISIT_HOURS, dollars, lengthsText, mealCents } from '@cook/shared'
import type { CookCard } from '@cook/shared'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Image, View } from 'react-native'
import { Page } from '../components/Page'
import { Button, Choices, Panel, Row, Stack, T } from '../components/ui'
import { useLoad } from '../lib/hooks'
import { useSession } from '../lib/session'
import { corner, useTheme, useWide } from '../lib/theme'

type Point = [title: string, text: string]
const CLIENT: Point[] = [
  ['Your evenings back', `The cook spends ${lengthsText} in your kitchen, so you don’t have to. Cooking, packing, labels and cleaning up are all part of the visit.`],
  ['Food you would make yourself', 'You choose the dishes and buy the ingredients, so you know what is in every meal.'],
  ['Made for the people at your table', 'The cook knows about allergies before agreeing to come, and can make things milder, softer or spicier.'],
  ['Dishes from many kitchens', 'Ask for the food you grew up with, or something you have never cooked.'],
  ['Someone you can trust', 'Every cook has a food safety certificate, an interview, a trial cook and a background check before you can find them.'],
  ['A clear price', 'You see the total before you book, and you pay after the visit.'],
]
const COOK: Point[] = [
  ['Your own price and hours', 'You decide what you ask for an hour and which times you open. Take a break whenever you like.'],
  ['The food you love to cook', 'You pick your cuisines and add your own dishes. Nothing is cooked that you didn’t agree to.'],
  ['One home at a time', `A visit is ${lengthsText} with one menu for one family. There is no dinner rush.`],
  ['Less to buy and carry', 'The client has the ingredients, pots and pans ready. You bring a small kit.'],
  ['Clients who come back', 'People can book you for regular visits, every week or every two weeks. Your reviews stay on your page.'],
  ['We pay for the check', 'The background check costs you nothing. You pay for your own food safety course, about $15.'],
]
const MEALS = LENGTHS.find(l => l.hours === VISIT_HOURS)!.meals

export default function Benefits() {
  const wide = useWide(), go = useRouter(), c = useTheme(), { me } = useSession(), [people, setPeople] = useState(4)
  const { data } = useLoad<CookCard[]>('/cooks'), cooks = data ?? []
  const rate = cooks.map(k => k.rateCents).sort((a, b) => a - b)[Math.floor(cooks.length / 2)], total = (rate ?? 0) * VISIT_HOURS
  const points = (list: Point[]) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 36, rowGap: 22 }}>{list.map(([title, text]) => <Stack key={title} gap={4} style={{ flexGrow: 1, flexBasis: wide ? '42%' : '100%' }}><T bold style={{ fontSize: 18 }}>{title}</T><T>{text}</T></Stack>)}</View>
  return (
    <Page title="Benefits for clients and cooks">
      <Stack gap={10} style={{ maxWidth: 920, paddingVertical: wide ? 18 : 0 }}>
        <T size="title" style={wide ? { fontSize: 44, lineHeight: 47 } : undefined}>Good for your table, good for your cook</T>
        <T style={{ fontSize: 18, lineHeight: 27, maxWidth: 680 }}>One family gets home-cooked food without the work. One cook gets paid to do what they are good at. Here is what each of you gets.</T>
      </Stack>

      <View style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 48 : 18, paddingVertical: wide ? 20 : 8 }}>
        <Image role="img" source={require('../../assets/home/dinner.jpg')} alt="A family table with bread rolls, meat and side dishes" aria-label="A family table with bread rolls, meat and side dishes" resizeMode="cover" style={wide ? { width: 360, height: 430, borderRadius: corner.card } : { width: '100%', height: 220, borderRadius: corner.card }} />
        <Stack gap={22} style={wide ? { flex: 1 } : undefined}>
          <T size="title" aria-level={2}>If you want home-cooked food</T>
          {points(CLIENT)}
          <Row><Button kind={me?.role === 'cook' ? 'plain' : 'main'} label="Find a cook" onPress={() => go.push('/cooks')} /></Row>
        </Stack>
      </View>

      {rate ? <Panel style={{ padding: wide ? 28 : 16, gap: 16 }}>
        <T size="heading">What it could cost for each meal</T>
        <Stack gap={8}><T bold>How many people eat at home?</T>
          <Choices label="How many people eat at home?" options={[1, 2, 3, 4, 5, 6].map(value => ({ value, label: String(value) }))} value={people} onChange={setPeople} /></Stack>
        <View role="status" style={{ gap: 2 }}><T size="title" role="none">About {dollars(mealCents(total, people, VISIT_HOURS))} a meal, plus groceries</T>
          <T>{`${people * MEALS} meals from one visit of ${dollars(total)}`}</T></View>
        <T soft size="small" style={{ maxWidth: 680 }}>{`This is an example, not a quote. It uses a cook who asks ${dollars(rate)} an hour, and lunch and dinner for ${KEEP_DAYS} days. A visit costs the same for one person or six, so it works best for a household. It has no service fee in it. You always see the full price before you book.`}</T>
      </Panel> : null}

      <View style={{ flexDirection: wide ? 'row-reverse' : 'column', gap: wide ? 48 : 18, paddingVertical: wide ? 34 : 14 }}>
        <Image role="img" source={require('../../assets/home/apron.jpg')} alt="A cook in a dark red apron with crossed arms" aria-label="A cook in a dark red apron with crossed arms" resizeMode="cover" style={wide ? { width: 360, height: 430, borderRadius: corner.card } : { width: '100%', height: 260, borderRadius: corner.card }} />
        <Stack gap={22} style={wide ? { flex: 1 } : undefined}>
          <T size="title" aria-level={2}>If you love to cook</T>
          {points(COOK)}
          <Stack gap={4} style={{ borderLeftWidth: 4, borderColor: c.saffron, paddingLeft: 14 }}><T bold>Good to know first</T><T>Visits depend on clients asking for you, so we can’t promise steady work. Driving costs and the tax on what you earn are yours to cover.</T><T>{REFUND_RULE}</T></Stack>
          <Row><Button label="More about cooking with us" onPress={() => go.push('/cook-with-us')} /></Row>
        </Stack>
      </View>
    </Page>
  )
}
