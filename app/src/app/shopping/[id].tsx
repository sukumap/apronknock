import { APP_NAME, AVOID_NOTE, byAisle, longSlot, shortWarning } from '@cook/shared'
import type { Booking, Item } from '@cook/shared'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Linking, Platform, Share, View } from 'react-native'
import { AvoidPanel } from '../../components/Avoid'
import { Page } from '../../components/Page'
import { Button, Panel, Problem, Row, T, Tick, Waiting } from '../../components/ui'
import { api } from '../../lib/api'
import { useAction, useLoad } from '../../lib/hooks'
import { printText } from '../../lib/print'
import { useTheme } from '../../lib/theme'

/** What the client has to have ready, in the order of a store, to tick off, print or send to whoever does the shopping. */
export default function Shopping() {
  const { id } = useLocalSearchParams<{ id: string }>(), go = useRouter(), c = useTheme(), { data: b, error, load, put } = useLoad<Booking>(`/bookings/${id}`, 15_000), [note, setNote] = useState(''), [asked, setAsked] = useState(false), a = useAction()
  if (!b) return <Page title="Shopping list" role={['client', 'cook']} narrow><Waiting error={error} retry={load} /></Page>
  const line = (i: Item) => { const risk = i.kind === 'ingredient' ? shortWarning([i.name], b) : ''; return `${i.name}${i.qty ? `, ${i.qty}` : ''}${risk ? ` (${risk.toLowerCase()})` : ''}` }
  const pick = (kind: string) => b.items.filter(i => i.kind === kind && i.owner === b.role), buy = pick('ingredient'), ready = pick('utensil'), left = buy.filter(i => i.state !== 'have' && i.state !== 'swapped')
  const vague = buy.filter(i => !i.qty && i.state !== 'have' && i.state !== 'swapped')
  // Ticks are the same ones as on the visit, so the cook sees them too. They start once the visit is booked.
  const ticks = b.status === 'booked', got = (i: Item) => void a.run(async () => { put(await api<Booking>('POST', `/bookings/${id}/itemState`, { id: i.id, state: i.state === 'have' || i.state === 'swapped' ? '' : 'have' })) })
  const title = `Shopping list for ${b.slot ? longSlot(b.slot, b.hours) : 'your visit'}`
  const groups: [string, Item[]][] = [...byAisle(buy), ['To have ready', ready]]
  const text = [title, `Dishes: ${b.dishes.map(d => `${d.name} (${d.servings} servings)`).join(', ') || 'none yet'}`, `Avoid: ${[...b.allergens, b.avoid].filter(Boolean).join(', ') || 'nothing'}`,
    ...groups.filter(([, l]) => l.length).map(([h, l]) => `${h}:\n${l.map(x => `- ${line(x)}`).join('\n')}`), ...(b.hasAllergy ? [AVOID_NOTE] : []), `From ${APP_NAME}`].join('\n\n')
  const send = async () => {
    if (Platform.OS !== 'web') { await Share.share({ message: text, title }).catch(() => {}); return }
    if (navigator.share) { await navigator.share({ title, text }).catch(() => {}); return }
    await copy(text, 'Copied. Paste it into a message.')
  }
  const copy = (what: string, done: string) => navigator.clipboard.writeText(what).then(() => setNote(done), () => setNote('Your browser didn’t allow copying. Use Email instead.'))
  /** Only what is still missing, one item on each line, which is how store apps take a pasted list. */
  const plain = left.map(i => `${i.name}${i.qty ? `, ${i.qty}` : ''}`).join('\n')
  return (
    <Page title="Shopping list" role={['client', 'cook']} narrow>
      <Row><Button kind="quiet" label="Back to the visit" onPress={() => go.dismissTo({ pathname: '/visits/[id]', params: { id } })} /></Row>
      <T size="title">Shopping list</T>
      {b.slot ? <T>{longSlot(b.slot, b.hours)}</T> : null}
      <T soft>{b.dishes.map(d => `${d.name}, ${d.servings} servings`).join('; ')}</T>
      {b.hasAllergy ? <T bold>Avoid: {[...b.allergens, b.avoid].filter(Boolean).join(', ')}. Check every label.</T> : null}
      <AvoidPanel b={b} />
      <Row>
        {Platform.OS === 'web' ? <Button kind="main" label="Print" onPress={() => printText(title, text)} /> : null}
        <Button kind={Platform.OS === 'web' ? 'plain' : 'main'} label="Send or copy" onPress={() => void send()} />
        <Button label="Email" onPress={() => void Linking.openURL(`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(text)}`)} />
        {Platform.OS === 'web' && left.length ? <Button label="Copy for a store’s app" onPress={() => void copy(plain, 'Copied, one item on each line. Paste it into the search or list of your store’s app.')} /> : null}
      </Row>
      {note ? <T role="status" bold>{note}</T> : null}
      <Problem text={a.error} />
      {vague.length && (b.status === 'planning' || ticks) ? <Panel><T bold>{vague.length === 1 ? '1 thing has' : `${vague.length} things have`} no amount yet</T>{asked ? <T role="status">You asked {b.with} how much to buy.</T> : <Row><Button busy={a.busy} label={`Ask ${b.with} how much`} onPress={() => void a.run(async () => { put(await api<Booking>('POST', `/bookings/${id}/message`, { body: `How much should I buy of these? ${vague.map(i => i.name).join(', ')}. You can fill in the amounts under “Who brings what”.` })); setAsked(true) })} /></Row>}</Panel> : null}
      {ticks && buy.length ? <T bold role="status">{left.length ? `${buy.length - left.length} of ${buy.length} things bought` : 'You have everything'}</T> : null}
      {groups.map(([h, l]) => l.length ? <View key={h}><T size="heading">{h}</T>{l.map(i => <View key={i.id} style={{ borderBottomWidth: 1.5, borderColor: c.line, paddingVertical: ticks ? 2 : 9 }}>{ticks ? <Tick label={line(i)} on={i.state === 'have' || i.state === 'swapped'} onPress={() => got(i)} /> : <T>{line(i)}</T>}</View>)}</View> : null)}
      {buy.length ? null : <T>Nothing to buy yet. The list fills up when you add dishes.</T>}
    </Page>
  )
}
