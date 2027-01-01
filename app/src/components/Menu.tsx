import type { MenuDish } from '@cook/shared'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { corner, useTheme, useWide } from '../lib/theme'
import { DishPhoto } from './DishPhoto'
import { Button, Choices, Row, Stack, T } from './ui'

const FIRST = 6
/** The cook's own first few, then one dish from each cuisine in turn, so a short list still shows all of them. */
const mix = (dishes: MenuDish[]) => {
  const seen: Record<string, number> = {}
  return dishes.map(d => ({ d, turn: (seen[d.cuisine] = (seen[d.cuisine] ?? 0) + 1) })).map(x => (x.d.cuisine || x.turn > 3 ? x : { ...x, turn: 0 })).sort((a, b) => a.turn - b.turn).map(x => x.d)
}
interface Props {
  dishes: MenuDish[]
  /** What tapping a dish does, for example "Pick". Read out with the dish's name. */
  verb: string
  onPress(d: MenuDish): void
  /** Keys that are picked. Leave out when tapping acts at once. */
  picked?: string[]
  disabled?: (d: MenuDish) => boolean
  /** A few words when a dish may contain something to avoid. */
  warn?: (d: MenuDish) => string
  /** The heading for the cook's own dishes. */
  own: string
}
/** Dishes as photos to choose from, with a button for each cuisine. */
export function Menu({ dishes, verb, onPress, picked, disabled, warn, own }: Props) {
  const c = useTheme(), three = useWide(1040), [cuisine, setCuisine] = useState(''), [all, setAll] = useState(false)
  const cuisines = [...new Set(dishes.map(d => d.cuisine))]
  const here = cuisine !== '' && !cuisines.includes(cuisine === own ? '' : cuisine) ? '' : cuisine
  const matching = here ? dishes.filter(d => (d.cuisine || own) === here) : dishes, shown = all || here ? matching : mix(matching).slice(0, FIRST)
  return (
    <Stack>
      {cuisines.length > 1 ? <Choices small label="Cuisine" value={here} onChange={setCuisine} options={[{ value: '', label: 'All' }, ...cuisines.map(x => ({ value: x || own, label: x || own }))]} /> : null}
      <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6, rowGap: 14 }}>
        {shown.map(d => {
          const on = picked?.includes(d.key), off = !on && disabled?.(d), risk = warn?.(d) ?? ''
          return (
            <View key={d.key} role="listitem" style={{ width: three ? '33.333%' : '50%', paddingHorizontal: 6 }}>
              <Pressable role={picked ? 'checkbox' : 'button'} aria-label={`${verb} ${d.name}${risk ? `. ${risk}` : ''}`} {...(picked ? { 'aria-checked': !!on } : {})} aria-disabled={!!off} disabled={!!off} onPress={() => onPress(d)}
                style={({ pressed }) => ({ flex: 1, borderWidth: 2.5, borderRadius: corner.card, overflow: 'hidden', borderColor: on ? c.act : c.line, backgroundColor: on ? c.field : c.card, opacity: off ? 0.5 : pressed ? 0.8 : 1 })}>
                <DishPhoto square photo={d.photo} name="" />
                {on ? <View aria-hidden style={{ position: 'absolute', top: 8, right: 8, backgroundColor: c.act, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 }}><T bold size="small" color={c.onAct}>Picked</T></View> : null}
                <View style={{ padding: 10, gap: 2 }}><T bold>{d.name}</T><T soft size="small" numberOfLines={3}>{d.ingredients.join(', ')}</T>{risk ? <T bold bad size="small">{risk}</T> : null}</View>
              </Pressable>
            </View>)
        })}
      </View>
      {shown.length < matching.length ? <Row><Button label={`Show all ${matching.length} dishes`} onPress={() => setAll(true)} /></Row> : null}
    </Stack>
  )
}
