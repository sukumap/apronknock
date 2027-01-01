import { IDEAS, ideaOn, MAX_PICKS } from '@cook/shared'
import type { Booking, CookPage } from '@cook/shared'
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router'
import { CookView } from '../../components/CookView'
import { Page } from '../../components/Page'
import { Button, Row, Waiting } from '../../components/ui'
import { useLoad } from '../../lib/hooks'
import { useSession } from '../../lib/session'

/** `again` is a finished visit to start from: the same dishes and number of people. */
export default function Cook() {
  const { id, again, zip, idea } = useLocalSearchParams<{ id: string; again?: string; zip?: string; idea?: string }>(), { me, ready } = useSession(), go = useRouter(), near = me?.client?.zip || zip
  const { data: k, error, load } = useLoad<CookPage>(ready ? `/cooks/${id}${near ? `?zip=${near}` : ''}` : null), last = useLoad<Booking>(again && me?.role === 'client' ? `/bookings/${again}` : null)
  if (me?.role === 'cook') return <Redirect href="/visits" />
  if (!k || !ready || (again && me && !last.data && !last.error)) return <Page title="Cook"><Waiting error={error} retry={load} /><Row><Button kind="quiet" label="Back to all cooks" onPress={() => go.dismissTo('/cooks')} /></Row></Page>
  const b = last.data, from = IDEAS.find(x => x.key === idea), set = ideaOn(k.menu, from)
  return <CookView key={me?.id ?? 'guest'} k={k} load={load} again={b ? { people: b.people, hours: b.hours, dishes: b.dishes.flatMap(d => (d.key && k.menu.some(m => m.key === d.key) ? [d.key] : [])).slice(0, MAX_PICKS) } : from && set ? { dishes: set, hours: from.hours } : undefined} />
}
