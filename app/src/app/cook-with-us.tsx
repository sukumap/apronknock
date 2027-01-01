import { REFUND_RULE, lengthsText } from '@cook/shared'
import { useRouter } from 'expo-router'
import { Image, View } from 'react-native'
import { Page } from '../components/Page'
import { Button, Fact, Panel, Row, Stack, T } from '../components/ui'
import { useSession } from '../lib/session'
import { corner, useWide } from '../lib/theme'

const WHY: [string, string][] = [
  ['You set your price', 'Choose what you ask for an hour. Clients see it before they send a request.'],
  ['You choose your hours', `Open only the times you want to work. Each visit is ${lengthsText}, and you can take a break whenever you like.`],
  ['You cook what you know', 'Pick the cuisines you are comfortable with and add your own dishes. Nothing is on the menu for a visit until you agree to it.'],
  ['You arrive without groceries', 'The client has the ingredients, pots and pans ready. You bring a small kit: knives, a peeler, a food thermometer and labels.'],
]
const STEPS: [title: string, text: string, pays: string][] = [
  ['Make your profile', 'Your cuisines, price, hours and a few words about your cooking.', 'Free'],
  ['Food safety course', 'You need a current food safety certificate. If you don’t have one, you can take a course online.', 'You pay, about $15'],
  ['Interview and trial cook', 'We talk, and you cook a dish or two for us.', 'Free'],
  ['Background check', 'With your written permission, a screening company checks your identity and criminal record. A record doesn’t rule you out by itself. You get a copy and can explain or correct it before we decide.', 'We pay'],
]

export default function CookWithUs() {
  const { me } = useSession(), go = useRouter(), wide = useWide(760)
  const join = me ? null : <Row><Button kind="main" label="Join as a cook" onPress={() => go.push('/signup?as=cook')} /><Button kind="quiet" label="Read the questions and answers" onPress={() => go.push('/faq')} /></Row>
  return (
    <Page title="Cook with us">
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 40 : 20, alignItems: wide ? 'center' : 'stretch' }}>
        <Stack style={wide ? { flex: 1 } : undefined}>
          <T size="title">Get paid to cook in people’s homes</T>
          <T>Busy people near you want good home cooking for the next two days. You come over, cook the dishes you agreed on, and leave the food in the fridge.</T>
          {join}
        </Stack>
        <Image role="img" source={require('../../assets/dishes/enchiladas.jpg')} alt="Chicken enchiladas" aria-label="Chicken enchiladas" resizeMode="cover" style={{ width: wide ? 380 : '100%', height: 'auto', aspectRatio: wide ? 4 / 3 : 2, borderRadius: corner.card }} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 24, marginTop: 10 }}>{WHY.map(([title, text]) => <Stack key={title} gap={4} style={{ flexGrow: 1, flexBasis: wide ? '45%' : '100%' }}><T size="heading">{title}</T><T>{text}</T></Stack>)}</View>
      <T size="title" aria-level={2} style={{ marginTop: 14 }}>Before clients can find you</T>
      <T>We ask this of every cook, because clients let you into their home.</T>
      <Stack style={{ maxWidth: 720 }}>{STEPS.map(([title, text, pays], i) => <Panel key={title}><T bold>{i + 1}. {title}</T><T>{text}</T><Fact name="Who pays">{pays}</Fact></Panel>)}</Stack>
      <T size="title" aria-level={2} style={{ marginTop: 14 }}>When a client gets money back</T>
      <T style={{ maxWidth: 720 }}>{REFUND_RULE} Our team looks at each case before deciding, and you can tell us your side.</T>
      <T soft style={{ maxWidth: 720 }}>We are still settling the insurance and licence rules for each state, and we will add them here before we open.</T>
      {join}
    </Page>
  )
}
