import { bookableDates, dollars, shortDate, shortSlot } from '@cook/shared'
import type { CookCard, Dish } from '@cook/shared'
import { useRouter } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { DishPhoto } from '../../components/DishPhoto'
import { Page } from '../../components/Page'
import { StateField, isState } from '../../components/StateField'
import { Button, Card, Field, Panel, Row, T, Waiting } from '../../components/ui'
import { useLoad } from '../../lib/hooks'
import { useSession } from '../../lib/session'
import { useTheme, useWide } from '../../lib/theme'

const useSlow = (v: string) => { const [d, setD] = useState(v); useEffect(() => { const t = setTimeout(() => setD(v), 300); return () => clearTimeout(t) }, [v]); return d }

export default function Cooks() {
  const { me } = useSession(), go = useRouter(), c = useTheme(), wide = useWide(700)
  const [q, setQ] = useState(''), [state, setState] = useState<string | null>(null), [date, setDate] = useState('')
  const place = state ?? me?.client?.state ?? '', dates = useMemo(() => bookableDates(Intl.DateTimeFormat().resolvedOptions().timeZone), [])
  const text = useSlow(q.trim())
  const { data, error, load } = useLoad<CookCard[]>(`/cooks?${new URLSearchParams({ q: text, state: isState(place) ? place : '', date })}`)
  return (
    <Page title="Find a cook">
      <T size="title">Find a cook who comes to you</T>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Field label="Dish, cuisine or town" value={q} onChangeText={setQ} placeholder="Try rice" inputMode="search" box={{ flex: 1 }} />
        <StateField any value={place} onChange={setState} />
      </View>
      <View style={{ gap: 5 }}>
        <T bold>Free on</T>
        <ScrollView horizontal role="group" aria-label="Free on" showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 4 }}>
          <Button small label="Any day" on={!date} onPress={() => setDate('')} />
          {dates.map(d => <Button small key={d} label={shortDate(d)} on={date === d} onPress={() => setDate(d)} />)}
        </ScrollView>
      </View>
      {!data ? <Waiting error={error} retry={load} /> : data.length ? (
        <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18 }}>
          {data.map(k => (
            <Card key={k.id} style={{ width: wide ? '48%' : '100%', flexGrow: 1, maxWidth: wide ? '49%' : '100%', padding: 0, overflow: 'hidden', gap: 0 }}>
              <Pictures dishes={k.dishes} />
              <View style={{ padding: 16, gap: 8, flex: 1 }}>
                <Row style={{ justifyContent: 'space-between' }}><T size="heading">{k.name}</T><T bold>{dollars(k.rateCents)} an hour</T></Row>
                <T>{k.cuisine} cooking, {k.city}, {k.state}</T>
                <T soft>{k.dishes.map(d => d.name).join(', ')}</T>
                <T soft size="small">{k.nextOpen ? `Next free: ${shortSlot(k.nextOpen)}` : 'No free times in the next two weeks'}</T>
                <Row style={{ marginTop: 'auto', paddingTop: 4 }}><Button kind="main" label={`See ${k.name}’s times`} onPress={() => go.push({ pathname: '/cooks/[id]', params: { id: k.id } })} /></Row>
              </View>
            </Card>
          ))}
        </View>
      ) : <Panel><T>No cook matches that yet. Try fewer words, another day, or a nearby state.</T></Panel>}
    </Page>
  )
}

/** Up to three photos side by side. Dishes without a photo wait until the cook adds one. */
function Pictures({ dishes }: { dishes: Dish[] }) {
  const shown = dishes.filter(d => d.photo).slice(0, 3), c = useTheme()
  if (!shown.length) return <View style={{ padding: 16, backgroundColor: c.field }}><T soft>No photos yet</T></View>
  return <View style={{ flexDirection: 'row', gap: 3 }}>{shown.map(d => <View key={d.id} style={{ flex: 1 }}><DishPhoto square photo={d.photo} name={d.name} /></View>)}</View>
}
