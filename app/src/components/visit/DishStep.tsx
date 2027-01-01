import { AVOID_NOTE, dishWarning, shortWarning } from '@cook/shared'
import type { CookPage, MenuDish } from '@cook/shared'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { api } from '../../lib/api'
import { useSession } from '../../lib/session'
import { useTheme } from '../../lib/theme'
import { useAvoidCheck, whoAvoids } from '../Avoid'
import { DishPhoto } from '../DishPhoto'
import { Menu } from '../Menu'
import { Button, Field, Panel, Row, Stack, T } from '../ui'
import type { StepProps } from './types'

export function DishStep({ b, act, busy }: StepProps) {
  const c = useTheme(), { me } = useSession(), [own, setOwn] = useState(''), [menu, setMenu] = useState<MenuDish[]>(me?.cook?.menu ?? [])
  const avoid = useAvoidCheck(whoAvoids(b)), suggest = (d: { name: string; ingredients: string[] }, args: object, done?: () => void) => avoid.check([dishWarning(d, b)], 'Suggest it anyway', async sure => { if (await act('addDish', { ...args, sure })) done?.() })
  const can = b.status === 'planning' || b.status === 'booked'
  useEffect(() => { if (b.role === 'client') void api<CookPage>('GET', `/cooks/${b.cookId}`).then(k => setMenu(k.menu)).catch(() => {}) }, [b.role, b.cookId])
  const left = menu.filter(u => !b.dishes.some(d => d.name.toLowerCase() === u.name.toLowerCase()))
  return (
    <Stack gap={18}>
      {avoid.box}
      <T size="heading">Dishes for this visit</T>
      {b.status === 'booked' ? <T soft>Changing a dish means you both agree and book again.</T> : null}
      {b.allergens.length || b.avoid ? <Panel><T bold>{whoAvoids(b)}</T><T soft size="small">{AVOID_NOTE}</T></Panel> : null}
      <View>{b.dishes.map(d => (
        <View key={d.id} style={{ flexDirection: 'row', gap: 14, paddingVertical: 14, borderBottomWidth: 1.5, borderColor: c.line }}>
          <DishPhoto photo={d.photo} name={d.name} size={92} />
          <Stack gap={7} style={{ flex: 1 }}>
            <T bold>{d.name}</T>
            <Row>
              {can ? <Button small label="−" hint={`Fewer servings of ${d.name}`} disabled={busy || d.servings < 2} onPress={() => act('servings', { id: d.id, servings: d.servings - 1 })} style={{ width: 44 }} /> : null}
              <T>{d.servings} serving{d.servings === 1 ? '' : 's'}</T>
              {can ? <Button small label="+" hint={`More servings of ${d.name}`} disabled={busy || d.servings >= 60} onPress={() => act('servings', { id: d.id, servings: d.servings + 1 })} style={{ width: 44 }} /> : null}
            </Row>
            {dishWarning(d, b) ? <T bold bad size="small">{dishWarning(d, b)}</T> : null}
            <T size="small" soft>{d.agreed ? 'Agreed by both of you' : d.by === b.role ? `Waiting for ${b.with} to agree` : `Suggested by ${b.with}`}</T>
            {can ? <Row>{!d.agreed && d.by !== b.role ? <Button kind="main" busy={busy} label="Agree" hint={`Agree to ${d.name}`} onPress={() => avoid.check([dishWarning(d, b)], 'Agree anyway', sure => act('agreeDish', { id: d.id, terms: b.terms, sure }))} /> : null}<Button kind="quiet" disabled={busy} label="Remove" hint={`Remove ${d.name}`} onPress={() => act('dropDish', { id: d.id })} /></Row> : null}
          </Stack>
        </View>))}
        {b.dishes.length ? null : <Panel><T>No dishes yet. Suggest one here, or talk it over in messages first.</T></Panel>}
      </View>
      {can && left.length ? <Stack><T size="heading">{b.role === 'cook' ? 'Suggest a dish from your menu' : `Suggest a dish from ${b.with}’s menu`}</T><Menu dishes={left} verb="Suggest" own={b.role === 'cook' ? 'Your own dishes' : `${b.with}’s own dishes`} disabled={() => busy} warn={d => shortWarning([...d.ingredients, d.name], b)} onPress={d => suggest(d, { dish: d.key })} /></Stack> : null}
      {can ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
        <Field label="Something else" value={own} onChangeText={setOwn} placeholder="Name a dish" maxLength={80} box={{ flex: 1 }} />
        <Button label="Suggest" disabled={busy || !own.trim()} onPress={() => suggest({ name: own.trim(), ingredients: [] }, { name: own }, () => setOwn(''))} />
      </View> : null}
    </Stack>
  )
}
