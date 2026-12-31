import { CUISINES, DIETS, bookableDates, shortDate } from '@cook/shared'
import type { CookCard } from '@cook/shared'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { CookTile } from '../../components/CookTile'
import { CuisineTile } from '../../components/CuisineTile'
import { Page } from '../../components/Page'
import { StateField, isState } from '../../components/StateField'
import { Button, Choices, Field, Panel, Row, T, Waiting } from '../../components/ui'
import { useLoad } from '../../lib/hooks'
import { useSession } from '../../lib/session'
import { useWide } from '../../lib/theme'

const byRating = (a: CookCard, b: CookCard) => (b.rating?.stars ?? 0) - (a.rating?.stars ?? 0) || (b.rating?.count ?? 0) - (a.rating?.count ?? 0)
const SORTS = {
  rating: { label: 'Best rated', by: byRating },
  price: { label: 'Lowest price', by: (a: CookCard, b: CookCard) => a.rateCents - b.rateCents || byRating(a, b) },
  soon: { label: 'Free soonest', by: (a: CookCard, b: CookCard) => (a.nextOpen ?? '9').localeCompare(b.nextOpen ?? '9') || byRating(a, b) },
}
type Sort = keyof typeof SORTS
const useSlow = (v: string) => { const [d, setD] = useState(v); useEffect(() => { const t = setTimeout(() => setD(v), 300); return () => clearTimeout(t) }, [v]); return d }

export default function Cooks() {
  const { me } = useSession(), go = useRouter(), wide = useWide(700)
  const [q, setQ] = useState(''), [state, setState] = useState<string | null>(null), [date, setDate] = useState(''), { cuisine: first } = useLocalSearchParams<{ cuisine?: string }>(), [cuisine, setCuisine] = useState(first ?? ''), [sort, setSort] = useState<Sort>('rating'), [diets, setDiets] = useState<string[]>([]), [mine, setMine] = useState(false)
  const place = state ?? me?.client?.state ?? '', dates = useMemo(() => bookableDates(Intl.DateTimeFormat().resolvedOptions().timeZone), [])
  const text = useSlow(q.trim())
  const { data: all, error, load } = useLoad<CookCard[]>(`/cooks?${new URLSearchParams({ q: text, state: isState(place) ? place : '', date, cuisine, diets: diets.join(',') })}`)
  const favorites = me?.client?.favorites ?? [], found = mine && favorites.length ? all?.filter(k => favorites.includes(k.id)) : all, data = found && [...found].sort(SORTS[sort].by)
  return (
    <Page title="Find a cook">
      <T size="title">Find a cook who comes to you</T>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Field label="Dish, cuisine or town" value={q} onChangeText={setQ} placeholder="Try rice" inputMode="search" box={{ flex: 1 }} />
        <StateField any value={place} onChange={setState} />
      </View>
      <View style={{ gap: 5 }}>
        <T bold>Cuisine</T>
        <ScrollView horizontal role="group" aria-label="Cuisine" showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, padding: 4 }}>
          {CUISINES.map(x => <CuisineTile key={x} name={x} on={cuisine === x} onPress={() => setCuisine(cuisine === x ? '' : x)} />)}
        </ScrollView>
        {cuisine ? <Row><Button kind="quiet" label="Show every cuisine" onPress={() => setCuisine('')} /></Row> : null}
      </View>
      <View style={{ gap: 5 }}>
        <T bold>Diet</T>
        <ScrollView horizontal role="group" aria-label="Diet" showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 4 }}>
          {DIETS.map(x => <Button small key={x} label={x} on={diets.includes(x)} onPress={() => setDiets(l => (l.includes(x) ? l.filter(y => y !== x) : [...l, x]))} />)}
        </ScrollView>
        {diets.length ? <T soft size="small">Cooks tell us which diets they cook for. We don’t check it, so ask the cook.</T> : null}
      </View>
      <View style={{ gap: 5 }}>
        <T bold>Free on</T>
        <ScrollView horizontal role="group" aria-label="Free on" showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 4 }}>
          <Button small label="Any day" on={!date} onPress={() => setDate('')} />
          {dates.map(d => <Button small key={d} label={shortDate(d)} on={date === d} onPress={() => setDate(d)} />)}
        </ScrollView>
      </View>
      <View style={{ gap: 5 }}>
        <T bold>Show first</T>
        <Choices small label="Show first" value={sort} onChange={setSort} options={(Object.keys(SORTS) as Sort[]).map(value => ({ value, label: SORTS[value].label }))} />
      </View>
      {favorites.length ? <Row><Button small on={mine} label="Only my favorites" onPress={() => setMine(!mine)} /></Row> : null}
      {!data ? <Waiting error={error} retry={load} /> : data.length ? (
        <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18 }}>
          {data.map(k => (
            <CookTile key={k.id} k={k} style={{ width: wide ? '48%' : '100%', flexGrow: 1, maxWidth: wide ? '49%' : '100%' }} />
          ))}
        </View>
      ) : <Panel><T>No cook matches that yet. Try fewer words, another day or diet, or a nearby state.</T></Panel>}
      {data ? <Panel><T bold>No cook near you?</T><T>Leave your email, and we will write when there are cooks in your area.</T><Row><Button label="Join the waitlist" onPress={() => go.push({ pathname: '/waitlist', params: isState(place) ? { state: place } : {} })} /></Row></Panel> : null}
    </Page>
  )
}
