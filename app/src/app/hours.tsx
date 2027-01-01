import { WEEKDAYS, hourRange, longSlot, shortDate, slotOf } from '@cook/shared'
import type { Slot } from '@cook/shared'
import { View } from 'react-native'
import { Page } from '../components/Page'
import { NoSlot, SlotButton, SlotGrid } from '../components/SlotGrid'
import { Problem, Stack, T, Waiting } from '../components/ui'
import { api } from '../lib/api'
import { useAction, useLoad } from '../lib/hooks'
import { useSession } from '../lib/session'
import { useWide } from '../lib/theme'

interface Hours { weekly: { weekday: number; hour: number }[]; dates: string[]; open: Slot[]; taken: Slot[] }
export default function HoursPage() {
  const { me } = useSession(), wide = useWide(900), a = useAction()
  const { data, error, load, put } = useLoad<Hours>(me?.role === 'cook' ? '/me/cook/hours' : null)
  const save = (path: string, body: object) => void a.run(async () => put(await api<Hours>('PUT', path, body)))
  return (
    <Page title="Your hours" role="cook">
      <T size="title">Your open hours</T>
      <T>Clients offer you times from the ones you open here, and you choose which to accept.</T>
      <Problem text={a.error} />
      {!data ? <Waiting error={error} retry={load} /> : (
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: 40 }}>
          <Stack style={wide ? { flex: 1 } : undefined}>
            <T size="heading">Your usual week</T>
            <SlotGrid rows={WEEKDAYS.map((d, i) => ({ key: String(i), label: d.slice(0, 3) }))} cell={(d, h) => {
              const on = data.weekly.some(w => w.weekday === Number(d) && w.hour === h)
              return <SlotButton on={on} label={on ? 'Open' : 'Closed'} hint={`Every ${WEEKDAYS[Number(d)]}, ${hourRange(h)}`} onPress={() => save('/me/cook/weekly', { weekday: Number(d), hour: h, open: !on })} />
            }} />
          </Stack>
          <Stack style={wide ? { flex: 1 } : undefined}>
            <T size="heading">The next two weeks</T>
            <T soft>Change single days here. Your usual week stays the same. Close a time here to skip a regular visit that isn’t booked yet.</T>
            <SlotGrid rows={data.dates.map(d => ({ key: d, label: shortDate(d) }))} cell={(d, h) => {
              const s = slotOf(d, h), on = data.open.includes(s)
              return data.taken.includes(s) ? <NoSlot text="Visit" hint={`${longSlot(s)}: you have a visit`} /> : <SlotButton on={on} label={on ? 'Open' : 'Closed'} hint={longSlot(s)} onPress={() => save('/me/cook/slot', { slot: s, open: !on })} />
            }} />
          </Stack>
        </View>
      )}
    </Page>
  )
}
