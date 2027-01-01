import { CUISINES, DIETS, MAX_RADIUS, MENU, STATES, ZONES } from '@cook/shared'
import type { CookProfile, Me } from '@cook/shared'
import { useState } from 'react'
import { View } from 'react-native'
import { useRouter } from 'expo-router'
import { Face } from '../components/Face'
import { DishPhoto } from '../components/DishPhoto'
import { Page } from '../components/Page'
import { StateField, isState } from '../components/StateField'
import { ZipField } from '../components/ZipField'
import { Button, Card, Choices, Field, Panel, Problem, Row, Stack, T } from '../components/ui'
import { api } from '../lib/api'
import { useAction } from '../lib/hooks'
import { choosePhoto } from '../lib/photo'
import { useSession } from '../lib/session'

export default function Profile() {
  const { me } = useSession()
  return <Page title="Your profile" role="cook">{me?.cook ? <Form key={me.id} me={me} cook={me.cook} /> : null}</Page>
}
const split = (t: string) => [...new Set(t.split(/[,\n]/).map(x => x.trim()).filter(Boolean))]
function Form({ me, cook }: { me: Me; cook: CookProfile }) {
  const { setMe } = useSession(), go = useRouter(), a = useAction(), [face, setFace] = useState(cook.face), [diets, setDiets] = useState(cook.diets), [saved, setSaved] = useState(false)
  const [f, setF] = useState({ name: me.name, city: cook.city, state: cook.state, zone: cook.zone, cuisine: cook.cuisine, bio: cook.bio, rate: cook.rateCents ? String(cook.rateCents / 100) : '', years: String(cook.years), travel: cook.travel, zip: cook.zip, radius: cook.radius ? String(cook.radius) : '' })
  const toText = (c: CookProfile) => c.dishes.map(d => ({ key: String(d.id), id: d.id as number | undefined, name: d.name, photo: d.photo, ingredients: d.ingredients.join(', '), utensils: d.utensils.join(', ') }))
  const [cuisines, setCuisines] = useState(cook.cuisines), count = MENU.filter(d => cuisines.includes(d.cuisine)).length
  const [dishes, setDishes] = useState(() => toText(cook))
  const set = (k: keyof typeof f) => (v: string) => { setSaved(false); setF(x => ({ ...x, [k]: v })) }
  const edit = (key: string, more: object) => { setSaved(false); setDishes(l => l.map(d => (d.key === key ? { ...d, ...more } : d))) }
  const rate = Number(f.rate), good = f.name.trim().length > 1 && f.city.trim().length > 1 && isState(f.state) && rate >= 0 && rate <= 500 && /^\d*$/.test(f.years) && Number(f.years) <= 80 && /^(\d{5})?$/.test(f.zip) && /^\d*$/.test(f.radius) && Number(f.radius) <= MAX_RADIUS && dishes.every(d => d.name.trim())
  const save = () => void a.run(async () => {
    const m = await api<Me>('PUT', '/me/cook', { name: f.name, city: f.city, state: f.state, zone: f.zone, cuisines, cuisine: f.cuisine, bio: f.bio, travel: f.travel, zip: f.zip, radius: Number(f.radius), rateCents: Math.round(rate * 100), years: Number(f.years), face, diets,
      dishes: dishes.map(d => ({ ...(d.id === undefined ? {} : { id: d.id }), name: d.name, photo: d.photo, ingredients: split(d.ingredients), utensils: split(d.utensils) })) })
    setMe(m); setDishes(toText(m.cook!)); setSaved(true)
  })
  const addPhoto = (key: string) => void a.run(async () => {
    const data = await choosePhoto()
    if (data) edit(key, { photo: (await api<{ id: string }>('POST', '/me/cook/photo', { data })).id })
  })
  const addFace = () => void a.run(async () => {
    const data = await choosePhoto()
    if (data) { setFace((await api<{ id: string }>('POST', '/me/cook/photo', { data })).id); setSaved(false) }
  })
  const pause = () => void a.run(async () => setMe(await api<Me>('PUT', '/me/cook/pause', { paused: !cook.paused })))
  return <>
    <T size="title">Your profile</T>
    <T soft>This is what clients see. Your last name is shortened to an initial.</T>
    <Row><Button label="See my page as a client" onPress={() => go.push('/preview')} /><Button label={cook.paused ? 'Take requests again' : 'Take a break'} busy={a.busy} onPress={pause} /></Row>
    {cook.paused ? <Panel><T bold>You are taking a break</T><T>Clients can’t send you new requests, and you are not in Find a cook. Visits you already have go ahead.</T></Panel> : null}
    <Stack style={{ maxWidth: 640 }}>
      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}><Face id={face} name={f.name || 'You'} size={84} /><Stack gap={6} style={{ flex: 1 }}><Row><Button label={face ? 'Change your photo' : 'Add a photo of you'} disabled={a.busy} onPress={addFace} />{face ? <Button kind="quiet" label="Remove" hint="Remove your photo" onPress={() => { setSaved(false); setFace(null) }} /> : null}</Row><T soft size="small">A clear picture of your face helps clients know who is coming.</T></Stack></View>
      <Field label="Full legal name" value={f.name} onChangeText={set('name')} maxLength={80} />
      <View style={{ flexDirection: 'row', gap: 12 }}><Field label="Town" value={f.city} onChangeText={set('city')} maxLength={80} box={{ flex: 1 }} /><StateField value={f.state} onChange={v => { set('state')(v); if (isState(v)) set('zone')(STATES[v]!) }} /></View>
      <Stack gap={5}><T bold>Time zone</T><Choices small label="Time zone" value={f.zone} onChange={set('zone')} options={Object.entries(ZONES).map(([value, label]) => ({ value, label }))} /></Stack>
      <Stack gap={5}>
        <T bold>Cuisines you are comfortable cooking</T>
        <Choices small label="Cuisines you are comfortable cooking" value={cuisines} options={CUISINES.map(x => ({ value: x, label: x }))} onChange={x => { setSaved(false); setCuisines(l => (l.includes(x) ? l.filter(y => y !== x) : [...l, x])) }} />
        <T soft size="small">{count ? `Clients can pick from ${count} dishes in these cuisines. You still agree to each dish before a visit is booked.` : 'Clients pick dishes from the cuisines you choose here.'}</T>
      </Stack>
      <Stack gap={5}>
        <T bold>Diets you cook for</T>
        <Choices small label="Diets you cook for" value={diets} options={DIETS.map(x => ({ value: x as string, label: x }))} onChange={x => { setSaved(false); setDiets(l => (l.includes(x) ? l.filter(y => y !== x) : [...l, x])) }} />
        <T soft size="small">Choose only the ones you know well. Clients see this as your own word.</T>
      </Stack>
      <Field label="Another cuisine (optional)" value={f.cuisine} onChangeText={set('cuisine')} placeholder="Peruvian" maxLength={60} />
      <Field label="About your cooking" value={f.bio} onChangeText={set('bio')} multiline maxLength={600} placeholder="Say what you like to cook and what reheats well." />
      <View style={{ flexDirection: 'row', gap: 12 }}><Field label="Dollars an hour" value={f.rate} onChangeText={set('rate')} inputMode="decimal" box={{ flex: 1 }} /><Field label="Years of experience" value={f.years} onChangeText={set('years')} inputMode="numeric" maxLength={2} box={{ flex: 1 }} /></View>
      <View style={{ flexDirection: 'row', gap: 12 }}><ZipField value={f.zip} onChange={set('zip')} /><Field label="Miles you travel" value={f.radius} onChangeText={set('radius')} inputMode="numeric" maxLength={3} placeholder="25" box={{ flex: 1 }} /></View>
      <T soft size="small">{/^\d{5}$/.test(f.zip) ? 'Clients search by ZIP code and see cooks nearby first. They see how many miles away you are, not your ZIP code.' : 'Add your ZIP code, or clients who search near them may not find you.'} The most you can say is {MAX_RADIUS} miles.</T>
      <Field label="Where you travel" value={f.travel} onChangeText={set('travel')} placeholder="Troy, Royal Oak and nearby" maxLength={200} />
    </Stack>
    <T size="heading">Your own dishes</T>
    <T soft>Add dishes that aren’t on the shared menu, or your own version of one that is. When a client picks one, its ingredients go straight onto the shared list. Use photos of food you cooked yourself.</T>
    <Stack style={{ maxWidth: 640 }}>
      {dishes.map((d, i) => <Card key={d.key}>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-end' }}><DishPhoto photo={d.photo} name={d.name || 'Dish'} size={104} /><Field label="Dish" value={d.name} onChangeText={v => edit(d.key, { name: v })} maxLength={80} box={{ flex: 1 }} /></View>
        <Field label="Ingredients, separated by commas" value={d.ingredients} onChangeText={v => edit(d.key, { ingredients: v })} multiline style={{ minHeight: 70 }} />
        <Field label="Special equipment (optional)" value={d.utensils} onChangeText={v => edit(d.key, { utensils: v })} placeholder="Baking dish" />
        <Row><Button label={d.photo ? 'Change photo' : 'Add a photo'} hint={`${d.photo ? 'Change' : 'Add a'} photo for dish ${i + 1}`} disabled={a.busy} onPress={() => addPhoto(d.key)} /><Button kind="quiet" label="Remove this dish" hint={`Remove dish ${i + 1}`} onPress={() => { setSaved(false); setDishes(l => l.filter(x => x.key !== d.key)) }} /></Row>
      </Card>)}
      <Row><Button label="Add a dish" onPress={() => { setSaved(false); setDishes(l => [...l, { key: `new-${Date.now()}`, id: undefined, name: '', photo: null, ingredients: '', utensils: '' }]) }} /></Row>
    </Stack>
    <Problem text={a.error} />
    <Row><Button kind="main" busy={a.busy} disabled={!good} label="Save profile" onPress={save} />{saved ? <T role="status" bold>Saved</T> : null}</Row>
  </>
}
