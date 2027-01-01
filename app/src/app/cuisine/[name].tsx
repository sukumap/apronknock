import { CUISINES, MENU, slug } from '@cook/shared'
import type { CookCard } from '@cook/shared'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { View } from 'react-native'
import { CookList } from '../../components/CookList'
import { DishPhoto } from '../../components/DishPhoto'
import { Page } from '../../components/Page'
import { Button, Panel, Row, T, Waiting } from '../../components/ui'
import { useLoad } from '../../lib/hooks'
import { useWide } from '../../lib/theme'

/** One cuisine: its dishes and the cooks who make them. People can find this page with a search engine. */
export default function Cuisine() {
  const { name } = useLocalSearchParams<{ name: string }>(), go = useRouter(), wide = useWide(700), cuisine = CUISINES.find(x => slug(x) === name)
  const { data, error, load } = useLoad<CookCard[]>(cuisine ? `/cooks?cuisine=${encodeURIComponent(cuisine)}` : null)
  if (!cuisine) return <Page title="Cuisine"><T size="title">We don’t have that cuisine yet</T><Row><Button kind="main" label="Find a cook" onPress={() => go.push('/cooks')} /></Row></Page>
  return (
    <Page title={`${cuisine} cooks who come to your home`}>
      <T size="title">{cuisine} cooks who come to your home</T>
      <T style={{ maxWidth: 680 }}>Choose the dishes, have the groceries ready, and a cook makes them in your own kitchen. The food keeps in your fridge for two days.</T>
      <Row><Button kind="main" label="Find one near you" onPress={() => go.push({ pathname: '/cooks', params: { cuisine } })} /></Row>
      <T size="heading">{cuisine} dishes you can ask for</T>
      <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        {MENU.filter(d => d.cuisine === cuisine).map(d => <View role="listitem" key={d.key} style={{ width: wide ? '23%' : '47%', flexGrow: 1, maxWidth: wide ? '24.5%' : '49%', gap: 6 }}><DishPhoto square photo={d.photo} name="" /><T bold>{d.name}</T></View>)}
      </View>
      <T size="heading">Cooks</T>
      {!data ? <Waiting error={error} retry={load} /> : data.length ? <CookList cooks={data} /> : <Panel><T>Nobody offers {cuisine} food yet. Leave your email, and we will write when there are cooks in your area.</T><Row><Button label="Join the waitlist" onPress={() => go.push('/waitlist')} /></Row></Panel>}
    </Page>
  )
}
