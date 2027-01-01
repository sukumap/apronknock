import { ALLERGENS, MAX_OFFERS, MAX_PICKS, VISIT_HOURS, awayText, dollars, longDate, longSlot, shortDate, slotOf } from '@cook/shared'
import type { Booking, CookPage, Me, Talk } from '@cook/shared'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { Face } from './Face'
import { Heart } from './Heart'
import { Menu } from './Menu'
import { Page } from './Page'
import { NoSlot, SlotButton, SlotGrid } from './SlotGrid'
import { RatingLine, Stars } from './Stars'
import { Button, Choices, Field, Panel, Problem, Row, Stack, T, Tick, Waiting } from './ui'
import { api } from '../lib/api'
import { useAction, useLoad } from '../lib/hooks'
import { useSession } from '../lib/session'
import { useWide } from '../lib/theme'

/** What a client starts with when booking the same cook again. */
export interface Again { people: number; dishes: string[] }
interface Props { k: CookPage; load(): unknown; again?: Again; /** The cook looks at their own page. Nothing can be sent. */ preview?: boolean }
/** A cook's page as clients see it. */
export function CookView({ k, load, again, preview }: Props) {
  const { me, setMe } = useSession(), go = useRouter(), wide = useWide(900), a = useAction(), saved = me?.client?.household ?? null, client = !!preview || me?.role === 'client'
  const [picks, setPicks] = useState<string[]>([]), [people, setPeople] = useState(String(again?.people ?? saved?.people ?? 2)), [message, setMessage] = useState('')
  const [none, setNone] = useState(saved?.noAllergies ?? false), [allergens, setAllergens] = useState<string[]>(saved?.allergens ?? []), [avoid, setAvoid] = useState(saved?.avoid ?? '')
  const [right, setRight] = useState(!saved), [remember, setRemember] = useState(false)
  const [allDays, setAllDays] = useState(false), [allReviews, setAllReviews] = useState(false), [wanted, setWanted] = useState<string[]>(again?.dishes ?? [])
  const chosen = picks.filter(s => k.open.includes(s)), count = Number(people), answered = none || allergens.length > 0 || avoid.trim() !== ''
  const dishes = k.menu.filter(d => wanted.includes(d.key))
  const pick = (s: string) => setPicks(chosen.includes(s) ? chosen.filter(x => x !== s) : chosen.length < MAX_OFFERS ? [...chosen, s] : chosen)
  const send = async () => {
    let made: Booking | undefined
    const ok = await a.run(async () => { made = await api<Booking>('POST', '/bookings', { cookId: k.id, slots: chosen, people: count, noAllergies: none, allergens, avoid, message, dishes: dishes.map(d => d.key), remember }); if (remember) setMe(await api<Me>('GET', '/me')) })
    if (ok && made) go.replace({ pathname: '/visits/[id]', params: { id: made.id } }); else void load()
  }
  const far = !preview && k.radius > 0 && k.miles !== null && k.miles > k.radius
  const missing = !chosen.length ? 'Choose at least one time' : !(count >= 1 && count <= 20) ? 'Say how many people' : !answered ? 'Answer the allergy question' : !right ? 'Check the saved allergies' : ''
  return (
    <Page title={preview ? 'Your page' : k.name}>
      {preview ? <Panel><T bold>This is your page as clients see it</T><T>Nothing you tap here is sent.</T><Row><Button label="Back to your profile" onPress={() => go.dismissTo('/profile')} /></Row></Panel>
        : <Row><Button kind="quiet" label="Back to all cooks" onPress={() => go.dismissTo('/cooks')} /></Row>}
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: 34 }}>
        <Stack style={wide ? { flex: 1.1 } : undefined}>
          <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}><Face id={k.face} name={k.name} size={84} /><Stack gap={4} style={{ flex: 1 }}><T size="title">{k.name}</T><RatingLine rating={k.rating} /></Stack></View>
          <T>{k.bio}</T>
          <T soft>{k.cuisines.join(', ')} cooking, {k.city}, {k.state}{k.miles === null ? '' : `, ${awayText(k.miles)}`}.{k.years ? ` ${k.years} year${k.years > 1 ? 's' : ''} of experience.` : ''}{k.radius ? ` Travels up to ${k.radius} miles.` : ''}{k.travel ? ` ${k.radius ? 'Usually goes to' : 'Travels to'}: ${k.travel}.` : ''}</T>
          {preview ? null : <Ask k={k} />}
          {k.diets.length ? <T>{k.name} says they cook for these diets: {k.diets.join(', ').toLowerCase()}. We don’t check this, so ask about anything that matters to you.</T> : null}
          <Panel>
            {k.checkedOn ? <T>Identity and criminal record check completed {longDate(k.checkedOn).split(', ')[1]!.split(' ')[0]} {k.checkedOn.slice(0, 4)}</T> : null}
            <T>Current food safety certificate</T>
          </Panel>
          <T size="heading">Menu</T>
          <T soft>{client ? `Tap up to ${MAX_PICKS} dishes you would like. ${k.name} has to agree to each one, and you can change them later.` : `Dishes ${k.name} can cook at your home.`}</T>
          <Menu dishes={k.menu} verb="Pick" own={`${k.name}’s own dishes`} picked={dishes.map(d => d.key)} disabled={() => dishes.length >= MAX_PICKS} onPress={d => setWanted(l => (l.includes(d.key) ? l.filter(x => x !== d.key) : [...l, d.key]))} />
          {k.reviews.length ? <Stack>
            <T size="heading">Reviews</T>
            {k.reviews.slice(0, allReviews ? undefined : 3).map((r, i) => <Stack key={i} gap={3}><View style={{ flexDirection: 'row', gap: 9, alignItems: 'center' }}><Stars n={r.stars} size={16} /><T bold>{r.by}</T><T soft size="small">{shortDate(r.at).split(', ')[1]}, {r.at.slice(0, 4)}</T></View>{r.body ? <T>{r.body}</T> : null}</Stack>)}
            {k.reviews.length > 3 && !allReviews ? <Row><Button kind="quiet" label={`Show all ${k.reviews.length} reviews`} onPress={() => setAllReviews(true)} /></Row> : null}
          </Stack> : null}
        </Stack>
        <Stack gap={18} style={wide ? { flex: 1 } : undefined}>
          {k.paused ? <Panel><T bold>{k.name} is taking a break</T><T>They aren’t taking new requests right now.{me?.client ? ' Save them as a favorite to find them again.' : ''}</T></Panel> : <Stack gap={8}>
            <T size="heading">Which times suit you?</T>
            <T soft>Tap up to {MAX_OFFERS} open times. {k.name} will choose one. Each visit is {VISIT_HOURS} hours.</T>
            {k.open.length ? <SlotGrid rows={k.dates.slice(0, allDays ? undefined : 7).map(d => ({ key: d, label: shortDate(d) }))} cell={(d, h) => {
              const s = slotOf(d, h), on = chosen.includes(s)
              return k.open.includes(s) ? <SlotButton on={on} label={on ? 'Chosen' : 'Open'} hint={longSlot(s)} disabled={!on && chosen.length === MAX_OFFERS} onPress={() => pick(s)} /> : <NoSlot hint="Not open" />
            }} /> : <T>No open times in the next two weeks.</T>}
            {k.open.length && !allDays ? <Row><Button kind="quiet" label="Show the week after" onPress={() => setAllDays(true)} /></Row> : null}
          </Stack>}
          {k.paused ? null : far ? <Panel><T bold>You are too far away</T><T>{k.name} travels up to {k.radius} miles, and you are {awayText(k.miles!)}. You can ask if they would make an exception, or look for a cook nearer to you.</T><Row><Button label="Find a cook near you" onPress={() => go.dismissTo('/cooks')} /></Row></Panel> : client ? <>
            {dishes.length ? <Panel><T bold>Dishes you picked</T><T>{dishes.map(d => d.name).join(', ')}</T></Panel> : null}
            <Field label="How many people are eating?" value={people} onChangeText={setPeople} inputMode="numeric" maxLength={2} style={{ width: 90 }} />
            <Stack gap={8}>
              <T size="heading">Any food allergies at home?</T>
              <Tick label="No allergies" on={none} onPress={() => { setNone(!none); setAllergens([]); setAvoid('') }} />
              {none ? null : <>
                <Choices small label="Allergies" options={ALLERGENS.map(x => ({ value: x as string, label: x }))} value={allergens} onChange={x => setAllergens(allergens.includes(x) ? allergens.filter(y => y !== x) : [...allergens, x])} />
                <Field label="Anything else to avoid" value={avoid} onChangeText={setAvoid} maxLength={300} help="With any allergy, the cook uses your pans, boards and knives instead of their own." />
              </>}
              {saved ? <Panel><T>We filled this in from last time.</T><Tick label="These allergies are still right" on={right} onPress={() => setRight(!right)} /></Panel> : null}
              <Tick label="Remember the number of people and allergies for next time" on={remember} onPress={() => setRemember(!remember)} />
            </Stack>
            <Field label={`Message to ${k.name} (optional)`} value={message} onChangeText={setMessage} multiline maxLength={2000} placeholder="Anything the cook should know about the dishes?" />
            <Problem text={a.error} />
            <Stack gap={8}>
              <T bold>{dollars(k.rateCents * VISIT_HOURS)} for {VISIT_HOURS} hours, plus your groceries</T>
              <Row><Button kind="main" busy={a.busy} disabled={!!missing || preview} onPress={send} label={preview ? 'Send the request' : missing || `Send ${chosen.length} time${chosen.length > 1 ? 's' : ''} to ${k.name}`} /></Row>
            </Stack>
          </> : me ? null : <Panel><T>Create an account to pick dishes and send your times.</T><Row><Button kind="main" label="Create an account" onPress={() => go.push({ pathname: '/signup', params: { cook: k.id } })} /><Button kind="quiet" label="Sign in" onPress={() => go.push('/login')} /></Row></Panel>}
        </Stack>
      </View>
    </Page>
  )
}

/** A question before booking. It opens the messages with this cook, where the two can go on writing. */
function Ask({ k }: { k: CookPage }) {
  const { me } = useSession(), go = useRouter(), a = useAction(), [open, setOpen] = useState(false), [text, setText] = useState('')
  const send = async () => {
    let t: Talk | undefined
    if (await a.run(async () => { t = await api<Talk>('POST', '/talks', { cookId: k.id, body: text }) }) && t) { setText(''); setOpen(false); go.push({ pathname: '/questions/[id]', params: { id: t.id } }) }
  }
  if (!open) return <Row><Button label={`Ask ${k.name} a question`} onPress={() => setOpen(true)} /><Heart cookId={k.id} name={k.name} /></Row>
  if (me?.role !== 'client') return <Panel><T>Create an account to write to {k.name}. It is free, and you don’t have to book.</T><Row><Button kind="main" label="Create an account" onPress={() => go.push({ pathname: '/signup', params: { cook: k.id } })} /><Button kind="quiet" label="Sign in" onPress={() => go.push('/login')} /></Row></Panel>
  return (
    <Panel>
      <Field label={`Your question for ${k.name}`} value={text} onChangeText={setText} multiline maxLength={2000} help="You don’t have to book anything. Don’t share your street address or payment details here." />
      <Problem text={a.error} />
      <Row><Button kind="main" busy={a.busy} disabled={!text.trim()} label="Send the question" onPress={() => void send()} /><Button label="Close" onPress={() => setOpen(false)} /></Row>
    </Panel>
  )
}
