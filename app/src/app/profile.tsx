import { STATES, ZONES } from '@cook/shared'
import type { CookProfile, Me } from '@cook/shared'
import { useState } from 'react'
import { View } from 'react-native'
import { DishPhoto } from '../components/DishPhoto'
import { Page } from '../components/Page'
import { StateField, isState } from '../components/StateField'
import { Button, Card, Choices, Field, Problem, Row, Stack, T } from '../components/ui'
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
  const { setMe } = useSession(), a = useAction(), [saved, setSaved] = useState(false)
  const [f, setF] = useState({ name: me.name, city: cook.city, state: cook.state, zone: cook.zone, cuisine: cook.cuisine, bio: cook.bio, rate: cook.rateCents ? String(cook.rateCents / 100) : '', years: String(cook.years), travel: cook.travel })
  const toText = (c: CookProfile) => c.dishes.map(d => ({ key: String(d.id), id: d.id as number | undefined, name: d.name, photo: d.photo, ingredients: d.ingredients.join(', '), utensils: d.utensils.join(', ') }))
  const [dishes, setDishes] = useState(() => toText(cook))
  const set = (k: keyof typeof f) => (v: string) => { setSaved(false); setF(x => ({ ...x, [k]: v })) }
  const edit = (key: string, more: object) => { setSaved(false); setDishes(l => l.map(d => (d.key === key ? { ...d, ...more } : d))) }
  const rate = Number(f.rate), good = f.name.trim().length > 1 && f.city.trim().length > 1 && isState(f.state) && rate >= 0 && rate <= 500 && /^\d*$/.test(f.years) && Number(f.years) <= 80 && dishes.every(d => d.name.trim())
  const save = () => void a.run(async () => {
    const m = await api<Me>('PUT', '/me/cook', { name: f.name, city: f.city, state: f.state, zone: f.zone, cuisine: f.cuisine, bio: f.bio, travel: f.travel, rateCents: Math.round(rate * 100), years: Number(f.years),
      dishes: dishes.map(d => ({ ...(d.id === undefined ? {} : { id: d.id }), name: d.name, photo: d.photo, ingredients: split(d.ingredients), utensils: split(d.utensils) })) })
    setMe(m); setDishes(toText(m.cook!)); setSaved(true)
  })
  const addPhoto = (key: string) => void a.run(async () => {
    const data = await choosePhoto()
    if (data) edit(key, { photo: (await api<{ id: string }>('POST', '/me/cook/photo', { data })).id })
  })
  return <>
    <T size="title">Your profile</T>
    <T soft>This is what clients see. Your last name is shortened to an initial.</T>
    <Stack style={{ maxWidth: 640 }}>
      <Field label="Full legal name" value={f.name} onChangeText={set('name')} maxLength={80} />
      <View style={{ flexDirection: 'row', gap: 12 }}><Field label="Town" value={f.city} onChangeText={set('city')} maxLength={80} box={{ flex: 1 }} /><StateField value={f.state} onChange={v => { set('state')(v); if (isState(v)) set('zone')(STATES[v]!) }} /></View>
      <Stack gap={5}><T bold>Time zone</T><Choices small label="Time zone" value={f.zone} onChange={set('zone')} options={Object.entries(ZONES).map(([value, label]) => ({ value, label }))} /></Stack>
      <Field label="Cuisine" value={f.cuisine} onChangeText={set('cuisine')} placeholder="Indian" maxLength={60} />
      <Field label="About your cooking" value={f.bio} onChangeText={set('bio')} multiline maxLength={600} placeholder="Say what you like to cook and what reheats well." />
      <View style={{ flexDirection: 'row', gap: 12 }}><Field label="Dollars an hour" value={f.rate} onChangeText={set('rate')} inputMode="decimal" box={{ flex: 1 }} /><Field label="Years of experience" value={f.years} onChangeText={set('years')} inputMode="numeric" maxLength={2} box={{ flex: 1 }} /></View>
      <Field label="Where you travel" value={f.travel} onChangeText={set('travel')} placeholder="Troy, Royal Oak and nearby" maxLength={200} />
    </Stack>
    <T size="heading">Your usual dishes</T>
    <T soft>When a client picks one of these, its ingredients go straight onto the shared list. Use photos of food you cooked yourself.</T>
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
