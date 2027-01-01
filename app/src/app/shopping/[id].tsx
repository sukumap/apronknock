import { APP_NAME, AVOID_NOTE, longSlot, shortWarning } from '@cook/shared'
import type { Booking, Item } from '@cook/shared'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Linking, Platform, Share, View } from 'react-native'
import { AvoidPanel } from '../../components/Avoid'
import { Page } from '../../components/Page'
import { Button, Row, T, Waiting } from '../../components/ui'
import { useLoad } from '../../lib/hooks'
import { printText } from '../../lib/print'
import { useTheme } from '../../lib/theme'

/** What the client has to have ready, to print or to send to whoever does the shopping. */
export default function Shopping() {
  const { id } = useLocalSearchParams<{ id: string }>(), go = useRouter(), c = useTheme(), { data: b, error, load } = useLoad<Booking>(`/bookings/${id}`), [note, setNote] = useState('')
  if (!b) return <Page title="Shopping list" role={['client', 'cook']} narrow><Waiting error={error} retry={load} /></Page>
  const line = (i: Item) => { const risk = i.kind === 'ingredient' ? shortWarning([i.name], b) : ''; return `${i.name}${i.qty ? `, ${i.qty}` : ''}${risk ? ` (${risk.toLowerCase()})` : ''}` }
  const pick = (kind: string) => b.items.filter(i => i.kind === kind && i.owner === b.role).map(line), buy = pick('ingredient'), ready = pick('utensil')
  const title = `Shopping list for ${b.slot ? longSlot(b.slot, b.hours) : 'your visit'}`
  const groups: [string, string[]][] = [['To buy', buy], ['To have ready', ready]]
  const text = [title, `Dishes: ${b.dishes.map(d => `${d.name} (${d.servings} servings)`).join(', ') || 'none yet'}`, `Avoid: ${[...b.allergens, b.avoid].filter(Boolean).join(', ') || 'nothing'}`,
    ...groups.filter(([, l]) => l.length).map(([h, l]) => `${h}:\n${l.map(x => `- ${x}`).join('\n')}`), ...(b.hasAllergy ? [AVOID_NOTE] : []), `From ${APP_NAME}`].join('\n\n')
  const send = async () => {
    if (Platform.OS !== 'web') { await Share.share({ message: text, title }).catch(() => {}); return }
    if (navigator.share) { await navigator.share({ title, text }).catch(() => {}); return }
    await navigator.clipboard.writeText(text).then(() => setNote('Copied. Paste it into a message.'), () => setNote('Your browser didn’t allow copying. Use Email instead.'))
  }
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
      </Row>
      {note ? <T role="status" bold>{note}</T> : null}
      {groups.map(([h, l]) => l.length ? <View key={h}><T size="heading">{h}</T>{l.map(x => <T key={x} style={{ paddingVertical: 9, borderBottomWidth: 1.5, borderColor: c.line }}>{x}</T>)}</View> : null)}
      {buy.length ? null : <T>Nothing to buy yet. The list fills up when you add dishes.</T>}
    </Page>
  )
}
