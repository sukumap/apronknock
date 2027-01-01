import { ALLERGENS, AVOID_NOTE, IDEAS, LENGTHS, MAX_OFFERS, MAX_PICKS, VISIT_HOURS, awayText, dishWarning, dollars, ideaOn, longDate, longSlot, mealCents, shortDate, shortWarning, slotOf } from '@cook/shared'
import type { Booking, CookPage, Me, Talk } from '@cook/shared'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { AlsoAsk } from './AlsoAsk'
import { useAvoidCheck } from './Avoid'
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

/** What a client starts with when booking the same cook again, or coming from a meal idea. */
export interface Again { people?: number; hours?: number; dishes: string[] }
interface Props { k: CookPage; load(): unknown; again?: Again; /** The cook looks at their own page. Nothing can be sent. */ preview?: boolean }
/** A cook's page as clients see it. */
export function CookView({ k, load, again, preview }: Props) {
  const { me, setMe } = useSession(), go = useRouter(), wide = useWide(900), a = useAction(), saved = me?.client?.household ?? null, client = !!preview || me?.role === 'client'
  const [picks, setPicks] = useState<string[]>([]), [people, setPeople] = useState(String(again?.people ?? saved?.people ?? 2)), [message, setMessage] = useState('')
  const [none, setNone] = useState(saved?.noAllergies ?? false), [allergens, setAllergens] = useState<string[]>(saved?.allergens ?? []), [avoid, setAvoid] = useState(saved?.avoid ?? '')
  const [right, setRight] = useState(!saved), [remember, setRemember] = useState(false)
  const [allDays, setAllDays] = useState(false), [allReviews, setAllReviews] = useState(false), [also, setAlso] = useState<number[]>([]), [wanted, setWanted] = useState<string[]>(again?.dishes ?? [])
  const [hours, setHours] = useState(again?.hours ?? VISIT_HOURS), open = k.fits[hours] ?? k.open, length = LENGTHS.find(l => l.hours === hours)!, ideas = IDEAS.flatMap(x => { const keys = ideaOn(k.menu, x); return keys ? [{ ...x, keys }] : [] })
  const chosen = picks.filter(s => open.includes(s)), count = Number(people), answered = none || allergens.length > 0 || avoid.trim() !== ''
  const dishes = k.menu.filter(d => wanted.includes(d.key))
  const who = { allergens, avoid }, avoids = [...allergens, avoid.trim()].filter(Boolean).join(', '), risks = dishes.map(d => dishWarning(d, who)).filter(Boolean), check = useAvoidCheck(`You avoid: ${avoids}.`)
  const pick = (s: string) => setPicks(chosen.includes(s) ? chosen.filter(x => x !== s) : chosen.length < MAX_OFFERS ? [...chosen, s] : chosen)
  const send = async (sure: boolean) => {
    let made: Booking | undefined
    const ok = await a.run(async () => { made = await api<Booking>('POST', '/bookings', { cookId: k.id, slots: chosen, people: count, hours, noAllergies: none, allergens, avoid, message, dishes: dishes.map(d => d.key), remember, sure, ...(also.length ? { also } : {}) }); if (remember) setMe(await api<Me>('GET', '/me')) })
    if (ok && made && also.length) go.replace('/visits'); else if (ok && made) go.replace({ pathname: '/visits/[id]', params: { id: made.id } }); else void load()
  }
  const far = !preview && k.radius > 0 && k.miles !== null && k.miles > k.radius
  const missing = !chosen.length ? 'Choose at least one time' : !(count >= 1 && count <= 20) ? 'Say how many people' : !answered ? 'Answer the allergy question' : !right ? 'Check the saved allergies' : ''
  return (
    <Page title={preview ? 'Your page' : k.name}>
      {check.box}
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
          {ideas.length ? <Stack gap={5}><T bold>Start with a set</T><Row>{ideas.map(x => { const { keys } = x, on = keys.length === wanted.length && keys.every(d => wanted.includes(d)); return <Button small key={x.key} label={x.name} on={on} onPress={() => { setWanted(on ? [] : keys); if (!on) setHours(x.hours) }} /> })}</Row></Stack> : null}
          <Menu dishes={k.menu} verb="Pick" own={`${k.name}’s own dishes`} picked={dishes.map(d => d.key)} disabled={() => dishes.length >= MAX_PICKS} warn={d => shortWarning([...d.ingredients, d.name], who)} onPress={d => setWanted(l => (l.includes(d.key) ? l.filter(x => x !== d.key) : [...l, d.key]))} />
          {k.reviews.length ? <Stack>
            <T size="heading">Reviews</T>
            {k.reviews.slice(0, allReviews ? undefined : 3).map((r, i) => <Stack key={i} gap={3}><View style={{ flexDirection: 'row', gap: 9, alignItems: 'center' }}><Stars n={r.stars} size={16} /><T bold>{r.by}</T><T soft size="small">{shortDate(r.at).split(', ')[1]}, {r.at.slice(0, 4)}</T></View>{r.body ? <T>{r.body}</T> : null}{r.reply ? <T soft style={{ paddingLeft: 14 }}>{k.name} answered: {r.reply}</T> : null}</Stack>)}
            {k.reviews.length > 3 && !allReviews ? <Row><Button kind="quiet" label={`Show all ${k.reviews.length} reviews`} onPress={() => setAllReviews(true)} /></Row> : null}
          </Stack> : null}
        </Stack>
        <Stack gap={18} style={wide ? { flex: 1 } : undefined}>
          {k.paused || far ? null : <Stack gap={8}>
            <T size="heading">How long should the visit be?</T>
            <Choices label="Length of the visit" value={hours} onChange={setHours} options={LENGTHS.map(l => ({ value: l.hours, label: `${l.hours} hours, ${dollars(k.rateCents * l.hours)}` }))} />
            <T soft>{`Usually enough for ${length.dishes[0]} to ${length.dishes[1]} dishes. ${k.name} tells you if yours need more time.`}</T>
            {dishes.length > length.dishes[1] ? <T bold>{`${dishes.length} dishes may be a lot for ${hours} hours.`}</T> : null}
          </Stack>}
          {k.paused ? <Panel><T bold>{k.name} is taking a break</T><T>They aren’t taking new requests right now.{me?.client ? ' Save them as a favorite to find them again.' : ''}</T></Panel> : <Stack gap={8}>
            <T size="heading">Which times suit you?</T>
            <T soft>Tap up to {MAX_OFFERS} open times. {k.name} will choose one.</T>
            {open.length ? <SlotGrid rows={k.dates.slice(0, allDays ? undefined : 7).map(d => ({ key: d, label: shortDate(d) }))} cell={(d, h) => {
              const s = slotOf(d, h), on = chosen.includes(s)
              return open.includes(s) ? <SlotButton on={on} label={on ? 'Chosen' : 'Open'} hint={longSlot(s, hours)} disabled={!on && chosen.length === MAX_OFFERS} onPress={() => pick(s)} /> : <NoSlot hint="Not open" />
            }} /> : <T>No open times in the next two weeks.</T>}
            {open.length && !allDays ? <Row><Button kind="quiet" label="Show the week after" onPress={() => setAllDays(true)} /></Row> : null}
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
              {dishes.length && avoids ? <Panel>{risks.length ? <><T bold bad>Allergy warning</T>{risks.map(x => <T key={x}>{x}</T>)}</> : null}<T soft size="small">{AVOID_NOTE}</T></Panel> : null}
              <Tick label="Remember the number of people and allergies for next time" on={remember} onPress={() => setRemember(!remember)} />
            </Stack>
            <Field label={`Message to ${k.name} (optional)`} value={message} onChangeText={setMessage} multiline maxLength={2000} placeholder="Anything the cook should know about the dishes?" />
            {preview ? null : <AlsoAsk cookId={k.id} name={k.name} slots={chosen} hours={hours} dishes={dishes.map(d => d.key)} value={also} onChange={setAlso} />}
            <Problem text={a.error} />
            <Stack gap={8}>
              <T bold>{dollars(k.rateCents * hours)} for {hours} hours, plus your groceries</T>
              {count >= 1 && count <= 20 ? <T soft>{`About ${dollars(mealCents(k.rateCents * hours, count, hours))} a meal if ${count === 1 ? 'one person eats' : `${count} people eat`} ${length.meals} times from it. This is an estimate.`}</T> : null}
              <Row><Button kind="main" busy={a.busy} disabled={!!missing || preview} onPress={() => check.check(risks, 'Send it anyway', send)} label={preview ? 'Send the request' : missing || `Send ${chosen.length} time${chosen.length > 1 ? 's' : ''} to ${also.length ? `${also.length + 1} cooks` : k.name}`} /></Row>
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
