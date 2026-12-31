import { ALLERGENS, MAX_OFFERS, VISIT_HOURS, dollars, longDate, longSlot, shortDate, slotOf } from '@cook/shared'
import type { Booking, CookPage } from '@cook/shared'
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { DishPhoto } from '../../components/DishPhoto'
import { Page } from '../../components/Page'
import { NoSlot, SlotButton, SlotGrid } from '../../components/SlotGrid'
import { Button, Choices, Field, Panel, Problem, Row, Stack, T, Tick, Waiting } from '../../components/ui'
import { api } from '../../lib/api'
import { useAction, useLoad } from '../../lib/hooks'
import { useSession } from '../../lib/session'
import { useWide } from '../../lib/theme'

export default function Cook() {
  const { id } = useLocalSearchParams<{ id: string }>(), { me } = useSession(), go = useRouter(), wide = useWide(900), a = useAction()
  const { data: k, error, load } = useLoad<CookPage>(`/cooks/${id}`)
  const [picks, setPicks] = useState<string[]>([]), [people, setPeople] = useState('2'), [message, setMessage] = useState('')
  const [none, setNone] = useState(false), [allergens, setAllergens] = useState<(typeof ALLERGENS)[number][]>([]), [avoid, setAvoid] = useState('')
  const [allDays, setAllDays] = useState(false)
  if (me?.role === 'cook') return <Redirect href="/visits" />
  if (!k) return <Page title="Cook"><Waiting error={error} retry={load} /><Row><Button kind="quiet" label="Back to all cooks" onPress={() => go.dismissTo('/cooks')} /></Row></Page>
  const chosen = picks.filter(s => k.open.includes(s)), count = Number(people), answered = none || allergens.length > 0 || avoid.trim() !== ''
  const pick = (s: string) => setPicks(chosen.includes(s) ? chosen.filter(x => x !== s) : chosen.length < MAX_OFFERS ? [...chosen, s] : chosen)
  const send = async () => {
    let made: Booking | undefined
    const ok = await a.run(async () => { made = await api<Booking>('POST', '/bookings', { cookId: k.id, slots: chosen, people: count, noAllergies: none, allergens, avoid, message }) })
    if (ok && made) go.replace({ pathname: '/visits/[id]', params: { id: made.id } }); else void load()
  }
  const missing = !chosen.length ? 'Choose at least one time' : !(count >= 1 && count <= 20) ? 'Say how many people' : !answered ? 'Answer the allergy question' : ''
  return (
    <Page title={k.name}>
      <Row><Button kind="quiet" label="Back to all cooks" onPress={() => go.dismissTo('/cooks')} /></Row>
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: 34 }}>
        <Stack style={wide ? { flex: 1.1 } : undefined}>
          <T size="title">{k.name}</T>
          <T>{k.bio}</T>
          <T soft>{k.cuisine} cooking, {k.city}, {k.state}.{k.years ? ` ${k.years} year${k.years > 1 ? 's' : ''} of experience.` : ''}{k.travel ? ` Travels to: ${k.travel}.` : ''}</T>
          <Panel>
            {k.checkedOn ? <T>Identity and criminal record check completed {longDate(k.checkedOn).split(', ')[1]!.split(' ')[0]} {k.checkedOn.slice(0, 4)}</T> : null}
            <T>Current food safety certificate</T>
          </Panel>
          <T size="heading">Usual dishes</T>
          <Stack gap={12}>{k.dishes.map(d => <View key={d.id} style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}><DishPhoto photo={d.photo} name={d.name} size={wide ? 150 : 112} /><View style={{ flex: 1 }}><T bold>{d.name}</T><T soft size="small">{d.ingredients.join(', ')}</T></View></View>)}</Stack>
        </Stack>
        <Stack gap={18} style={wide ? { flex: 1 } : undefined}>
          <Stack gap={8}>
            <T size="heading">Which times suit you?</T>
            <T soft>Tap up to {MAX_OFFERS} open times. {k.name} will choose one. Each visit is {VISIT_HOURS} hours.</T>
            {k.open.length ? <SlotGrid rows={k.dates.slice(0, allDays ? undefined : 7).map(d => ({ key: d, label: shortDate(d) }))} cell={(d, h) => {
              const s = slotOf(d, h), on = chosen.includes(s)
              return k.open.includes(s) ? <SlotButton on={on} label={on ? 'Chosen' : 'Open'} hint={longSlot(s)} disabled={!on && chosen.length === MAX_OFFERS} onPress={() => pick(s)} /> : <NoSlot hint="Not open" />
            }} /> : <T>No open times in the next two weeks.</T>}
            {k.open.length && !allDays ? <Row><Button kind="quiet" label="Show the week after" onPress={() => setAllDays(true)} /></Row> : null}
          </Stack>
          {me?.role === 'client' ? <>
            <Field label="How many people are eating?" value={people} onChangeText={setPeople} inputMode="numeric" maxLength={2} style={{ width: 90 }} />
            <Stack gap={8}>
              <T size="heading">Any food allergies at home?</T>
              <Tick label="No allergies" on={none} onPress={() => { setNone(!none); setAllergens([]); setAvoid('') }} />
              {none ? null : <>
                <Choices small label="Allergies" options={ALLERGENS.map(x => ({ value: x, label: x }))} value={allergens} onChange={x => setAllergens(allergens.includes(x) ? allergens.filter(y => y !== x) : [...allergens, x])} />
                <Field label="Anything else to avoid" value={avoid} onChangeText={setAvoid} maxLength={300} help="With any allergy, the cook uses your pans, boards and knives instead of their own." />
              </>}
            </Stack>
            <Field label={`Message to ${k.name} (optional)`} value={message} onChangeText={setMessage} multiline maxLength={2000} placeholder="What would you like cooked?" />
            <Problem text={a.error} />
            <Stack gap={8}>
              <T bold>{dollars(k.rateCents * VISIT_HOURS)} for {VISIT_HOURS} hours, plus your groceries</T>
              <Row><Button kind="main" busy={a.busy} disabled={!!missing} onPress={send} label={missing || `Send ${chosen.length} time${chosen.length > 1 ? 's' : ''} to ${k.name}`} /></Row>
            </Stack>
          </> : me ? null : <Panel><T>Create an account to send your times to {k.name}.</T><Row><Button kind="main" label="Create an account" onPress={() => go.push({ pathname: '/signup', params: { cook: k.id } })} /><Button kind="quiet" label="Sign in" onPress={() => go.push('/login')} /></Row></Panel>}
        </Stack>
      </View>
    </Page>
  )
}
