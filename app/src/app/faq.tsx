import { CUISINES, KEEP_DAYS, LATE_CANCEL_HOURS, LATE_CANCEL_IS_EXAMPLE, LATE_CANCEL_PERCENT, MAX_COOKS, MAX_OFFERS, REFUND_RULE, lengthsText } from '@cook/shared'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Page } from '../components/Page'
import { Button, Row, Stack, T } from '../components/ui'
import { useTheme } from '../lib/theme'

/** Change an answer here when a decision changes. Leave out promises about anything that isn't settled. */
const FAQ: [group: string, list: [question: string, answer: string][]][] = [
  ['Booking a cook', [
    ['How do I choose a time?', `Offer up to ${MAX_OFFERS} of the cook’s open times. The cook picks one or suggests another. A visit is ${lengthsText}, and you choose how long.`],
    ['Can I ask several cooks at once?', `Yes, up to ${MAX_COOKS}. When you send a request, the app shows other cooks who can make the same dishes at one of your times. The first to accept gets the visit.`],
    ['How do I find a cook near me?', 'Enter your ZIP code on Find a cook. You see the cooks who travel to you, nearest first.'],
    ['Which dishes can I ask for?', `Every cook has a menu with photos, made from the cuisines they are comfortable with. There are ${CUISINES.length} cuisines in all, and cooks can add dishes of their own. You can also type in a dish that isn’t on the menu. The cook has to agree to each one.`],
    ['Can I ask a cook something before I book?', 'Yes. Open the cook’s page and choose to ask a question. It is free, and you find the answer under Visits.'],
    ['Can I book the same cook again?', 'Yes. Open a finished visit and choose to book again. It starts with the same dishes and number of people. You can also save a cook as a favorite.'],
    ['Can a cook come every week?', 'Yes. Once a visit is booked, open it and choose to make it regular, every week or every two weeks. When the cook agrees, each visit is booked for you with the same dishes and price. You can change or cancel any single visit, or end the regular visits, at any time.'],
    ['Where can I book?', 'The app is made for the whole United States. We are starting in the suburbs of Detroit, so that is where you will find cooks first.'],
    ['Can I change or cancel a visit?', 'Yes. Either of you can ask to move the visit to another of the cook’s open times, and it moves when the other person agrees. If you change a dish or the list, you both agree again and you book again.'],
    ['What if my cook cancels?', 'You pay nothing. If the visit was booked, we ask other cooks nearby who are free at that time. We tell you when one can come, with their price, and you say yes or no. Nothing is booked until you do.'],
    ['What does it cost to cancel?', `Nothing until ${LATE_CANCEL_HOURS} hours before a booked visit. If a client cancels later than that, they pay ${LATE_CANCEL_PERCENT}% of the cook’s price, and all of it goes to the cook, who kept the time free.${LATE_CANCEL_IS_EXAMPLE ? ' These numbers are examples for practice mode, and not decided yet.' : ''} If the cook cancels, the client pays nothing.`],
  ]],
  ['Food and ingredients', [
    ['Who buys the ingredients?', 'You do. The app makes a shopping list from the dishes, sorted the way a store is laid out. You can tick things off, print it, send it, or copy it into your store’s app, and you have everything ready before the cook arrives. If you both agree, the cook can bring some items instead.'],
    ['What does the cook bring?', 'A small kit: knives, a peeler, a food thermometer and labels. You provide pots, pans, cutting boards and containers. If anyone at home has a food allergy, the cook uses your knives and tools for everything that touches food.'],
    ['What if someone has an allergy?', 'Say so when you send your request. The cook sees it before choosing a time, and both of you check the food labels against it. The app also warns you both when a dish may contain something you avoid, but it only knows common words and can miss things. No warning doesn’t mean a dish is safe. We can’t promise a kitchen free of allergens, so talk to the cook first if the allergy is severe.'],
    ['Can I find a cook for my diet?', 'Yes. Choose a diet on Find a cook. Cooks tell us which diets they cook for and we don’t check it, so talk to the cook about what matters to you. Halal and kosher here don’t mean a certified kitchen.'],
    ['How long does the food keep?', `Eat it within ${KEEP_DAYS} days. Each container has a label with the date. Keep your fridge at 40°F or below and reheat food to 165°F.`],
  ]],
  ['Safety and trust', [
    ['How are cooks checked?', 'Every cook shows a current food safety certificate, does an interview and a trial cook, and completes an identity and criminal record check. The check is repeated every year. The cook’s page says when it was done.'],
    ['How do I know the right person is at the door?', 'Your booked visit shows the cook’s photo and a number that only you two have. Ask for the number before you open. The cook checks in and out in the app, and you see when.'],
    ['Who can leave a review?', 'Only a client whose visit with that cook is finished. Each visit gets one review.'],
    ['Do you remove bad reviews?', 'No. A cook can answer a review in public. Our team hides one only when it is abusive, clearly false, shares private information or isn’t about the visit, and then tells the person who wrote it why.'],
    ['Who sees my address?', 'Only the cook you booked, and only from booking until the visit is over. Before that they see your town.'],
    ['What if something goes wrong?', 'Open the visit and choose “Report a problem”. Only our team reads it. If someone is in danger, call 911 first.'],
    ['Are cooks insured and licensed?', 'We are still settling the insurance and licence rules for each state. We will put the answer here before we open.'],
  ]],
  ['Paying', [
    ['What does a visit cost?', `Each cook sets an hourly price, and you see the total for the length you choose before you book. You pay for groceries yourself.`],
    ['What does one meal cost?', 'The cook’s page shows an estimate for the number of people and the length you choose. Groceries are not in it.'],
    ['How can I pay?', 'Credit or debit card, Apple Pay, Google Pay, PayPal or a US bank account. The app is in practice mode for now, so no real money moves.'],
    ['Should I tip?', 'It is up to you. After a finished visit you can leave a tip in the app, and all of it goes to the cook.'],
    ['Can I get money back?', 'Write to us if something went wrong, or if you had to cancel late because of an emergency. Our team looks at each case and can cancel a late fee or give money back.'],
    ['When am I charged?', 'After the visit is finished. You choose how to pay when you book. If a payment fails, you can choose another way to pay.'],
  ]],
  ['Cooking with us', [
    ['How do I become a cook?', 'Join as a cook, fill in your profile, and follow the steps on the Approval page.'],
    ['Who pays for the checks?', 'We pay for the background check. You pay for your own food safety course, which costs about $15.'],
    ['What if a client gets money back?', `${REFUND_RULE} Our team looks at each case first, and you can tell us your side.`],
    ['What would I keep from a visit?', 'Before you accept a request, the app estimates what the drive and the self-employment tax cost you, what is left for each hour, and what the weather does to the drive. Only you see it. It is an estimate, not tax advice.'],
    ['Can I take a break?', 'Yes. Choose “Take a break” on your profile. New requests stop until you turn them back on, and visits you already have go ahead.'],
    ['Do I have to cook every dish in my cuisines?', 'No. Clients can ask for any dish in them, but you agree to each dish before a visit is booked.'],
  ]],
]

export default function Faq() {
  const go = useRouter()
  return (
    <Page title="Questions and answers" narrow>
      <T size="title">Questions and answers</T>
      {FAQ.map(([group, list]) => <Stack key={group} gap={2}><T size="heading" style={{ marginTop: 8 }}>{group}</T>{list.map(([q, a]) => <Question key={q} q={q} a={a} />)}</Stack>)}
      <Row style={{ marginTop: 8 }}><Button label="See how it works" onPress={() => go.push('/how-it-works')} /></Row>
    </Page>
  )
}
function Question({ q, a }: { q: string; a: string }) {
  const c = useTheme(), [open, setOpen] = useState(false)
  return (
    <View style={{ borderBottomWidth: 1.5, borderColor: c.line }}>
      <Pressable role="button" aria-label={q} aria-expanded={open} onPress={() => setOpen(!open)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 14, minHeight: 54, paddingVertical: 10 }}>
        <T bold style={{ flex: 1 }}>{q}</T><T bold aria-hidden style={{ fontSize: 24, lineHeight: 28 }}>{open ? '−' : '+'}</T>
      </Pressable>
      {open ? <T style={{ paddingBottom: 16 }}>{a}</T> : null}
    </View>
  )
}
