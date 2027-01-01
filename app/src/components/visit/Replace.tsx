import { dollars, longSlot } from '@cook/shared'
import { useRouter } from 'expo-router'
import { View } from 'react-native'
import { Face } from '../Face'
import { Button, Card, Row, Stack, T } from '../ui'
import type { StepProps } from './types'

/** For the client, after a cook cancelled: who else can come, and for how much. */
export function Replace({ b, act, busy }: StepProps) {
  const go = useRouter(), r = b.replacement!, other = <Row><Button label="Find a cook myself" onPress={() => go.push('/cooks')} /></Row>
  const open = (id: number) => go.push({ pathname: '/visits/[id]', params: { id } })
  if (r.nextId) return <Stack><T size="heading">Another cook is taking this visit</T><Row><Button kind="main" label="Open the new visit" onPress={() => open(r.nextId!)} /></Row></Stack>
  if (!r.open) return <Stack><T size="heading">This visit isn’t going ahead</T><T soft>{longSlot(b.slot!, b.hours)}</T>{other}</Stack>
  return (
    <Stack>
      <T size="heading">{r.offers.length ? 'Another cook can come' : r.waiting ? 'We are asking other cooks' : 'Nobody else can come then'}</T>
      <T>{longSlot(b.slot!, b.hours)}. You pay nothing for the visit {b.with} cancelled.</T>
      {r.offers.map(o => {
        const more = o.totalCents - b.totalCents
        return (
          <Card key={o.id}>
            <Row style={{ flexWrap: 'nowrap', alignItems: 'center' }}><Face id={o.face} name={o.name} /><View style={{ flexShrink: 1 }}><T size="heading">{o.name}</T><T soft>{[o.rating ? `${o.rating.stars.toFixed(1)} stars` : 'No reviews yet', o.miles === null ? '' : `${o.miles} ${o.miles === 1 ? 'mile' : 'miles'} away`].filter(Boolean).join(', ')}</T></View></Row>
            <T bold>{dollars(o.totalCents)} for {b.hours} hours. {more ? `That is ${dollars(Math.abs(more))} ${more > 0 ? 'more' : 'less'} than before.` : 'The same price as before.'}</T>
            <Row><Button kind="main" busy={busy} label={`Yes, ${dollars(o.totalCents)}`} hint={`Yes, ${dollars(o.totalCents)} for ${o.name}`} onPress={() => act('pickCook', { id: o.id })} /><Button label="See the profile" hint={`See the profile of ${o.name}`} onPress={() => go.push({ pathname: '/cooks/[id]', params: { id: o.id } })} /></Row>
          </Card>)
      })}
      {r.offers.length ? <T soft>Your dishes and list move over. The cook checks them, and then you book and choose how to pay.</T> : null}
      {r.waiting ? <T soft>{r.waiting === 1 ? 'One cook hasn’t' : `${r.waiting} cooks haven’t`} answered yet. We tell you when somebody can come.</T> : null}
      {other}
      {r.offers.length || r.waiting ? <Row><Button kind="quiet" disabled={busy} label="I don’t need another cook" onPress={() => act('noCook')} /></Row> : null}
    </Stack>
  )
}
