import { KEEP_DAYS, MAX_OFFERS, MAX_PICKS, lengthsText } from '@cook/shared'
import { useRouter } from 'expo-router'
import { Image, View } from 'react-native'
import type { ImageSourcePropType } from 'react-native'
import { Page } from '../components/Page'
import { Button, Panel, Row, Stack, T } from '../components/ui'
import { corner, useWide } from '../lib/theme'

const CLIENT: [title: string, text: string, photo: ImageSourcePropType, alt: string][] = [
  ['Find a cook', 'Search by dish, cuisine, town or day. Each cook’s page shows their menu, hourly price, reviews and when their background check was done.', require('../../assets/dishes/tacos.jpg'), 'Vegetable tacos'],
  ['Pick dishes and times', `Tap up to ${MAX_PICKS} dishes on the cook’s menu, and offer up to ${MAX_OFFERS} times that suit you. Tell the cook about any allergies.`, require('../../assets/dishes/biryani.jpg'), 'Vegetable biryani'],
  ['Agree the plan together', 'The cook chooses one of your times and agrees to the dishes. You can message each other to change dishes or servings until it is right.', require('../../assets/dishes/noodles.jpg'), 'Shrimp noodles'],
  ['Settle who brings what', 'The app makes a list from the dishes. You have the ingredients, pots and pans ready at home. The cook brings a small kit. You can move any item to the other person if you both agree.', require('../../assets/dishes/paneer.jpg'), 'Spinach paneer'],
  ['Book the visit', 'Choose how to pay and book. The cook sees your street address only now. You are charged after the visit.', require('../../assets/dishes/enchiladas.jpg'), 'Chicken enchiladas'],
  ['Come home to dinner', `The cook spends ${lengthsText} in your kitchen, packs and labels the food, puts it in your fridge and cleans up. Eat it within ${KEEP_DAYS} days, then leave a review.`, require('../../assets/dishes/jollof.jpg'), 'Jollof rice'],
]
const COOK: [string, string][] = [
  ['Make your profile', 'Choose the cuisines you are comfortable cooking, set your hourly price and add photos of your own dishes.'],
  ['Get approved', 'Add a current food safety certificate, then do an interview and a trial cook. After that we run an identity and criminal record check, which we pay for.'],
  ['Open your hours', 'Mark the times you can work. Clients can only ask for those.'],
  ['Choose your visits', 'You accept, suggest another time or decline. No dish is cooked unless you agree to it.'],
]

export default function HowItWorks() {
  const wide = useWide(720), go = useRouter()
  return (
    <Page title="How it works">
      <T size="title">How it works</T>
      <T style={{ maxWidth: 640 }}>A cook comes to your home, makes the dishes you chose, and leaves them in your fridge for the next {KEEP_DAYS} days.</T>
      <View role="list" style={{ gap: wide ? 30 : 26, marginTop: 8 }}>{CLIENT.map(([title, text, photo, alt], i) => (
        <View key={title} role="listitem" style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 28 : 12, alignItems: wide ? 'center' : 'stretch' }}>
          <Image role="img" source={photo} alt={alt} aria-label={alt} resizeMode="cover" style={{ width: wide ? 260 : '100%', height: 'auto', aspectRatio: wide ? 4 / 3 : 2, borderRadius: corner.card }} />
          <Stack gap={6} style={wide ? { flex: 1, maxWidth: 560 } : undefined}><T size="heading">{i + 1}. {title}</T><T>{text}</T></Stack>
        </View>))}
      </View>
      <Row><Button kind="main" label="Find a cook" onPress={() => go.push('/cooks')} /><Button kind="quiet" label="Read the questions and answers" onPress={() => go.push('/faq')} /><Button kind="quiet" label="See the benefits" onPress={() => go.push('/benefits')} /></Row>
      <Panel style={{ marginTop: 14, padding: wide ? 26 : 16, gap: 18 }}>
        <T size="title" aria-level={2}>If you want to cook</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 20 }}>{COOK.map(([title, text]) => <Stack key={title} gap={4} style={{ flexGrow: 1, flexBasis: wide ? '45%' : '100%' }}><T bold>{title}</T><T>{text}</T></Stack>)}</View>
        <Row><Button label="More about cooking with us" onPress={() => go.push('/cook-with-us')} /></Row>
      </Panel>
    </Page>
  )
}
