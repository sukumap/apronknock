import { citySlug } from '@cook/shared'
import type { CookCard } from '@cook/shared'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { CookList } from '../../components/CookList'
import { Page } from '../../components/Page'
import { Button, Row, T, Waiting } from '../../components/ui'
import { useLoad } from '../../lib/hooks'

/** The cooks who live in one town. People can find this page with a search engine. */
export default function City() {
  const { name } = useLocalSearchParams<{ name: string }>(), go = useRouter(), { data, error, load } = useLoad<CookCard[]>(`/cooks?state=${(name ?? '').slice(-2).toUpperCase()}`)
  const cooks = data?.filter(k => citySlug(k) === name), first = cooks?.[0]
  if (!cooks) return <Page title="Cooks near you"><Waiting error={error} retry={load} /></Page>
  if (!first) return <Page title="No cooks there yet"><T size="title">No cooks there yet</T><T>Leave your email, and we will write when there are. A cook from a town nearby may also come to you.</T><Row><Button kind="main" label="Find a cook" onPress={() => go.push('/cooks')} /><Button label="Join the waitlist" onPress={() => go.push('/waitlist')} /></Row></Page>
  return (
    <Page title={`Cooks in ${first.city}, ${first.state}`}>
      <T size="title">Home cooks in {first.city}, {first.state}</T>
      <T style={{ maxWidth: 680 }}>They come to your kitchen, cook the dishes you agreed on, and leave them in your fridge for the next two days. Cooks from towns nearby may come to you too.</T>
      <Row><Button kind="main" label="Search by ZIP code" onPress={() => go.push('/cooks')} /></Row>
      <CookList cooks={cooks} />
    </Page>
  )
}
