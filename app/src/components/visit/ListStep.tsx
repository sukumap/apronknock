import { other, planWarnings, shortWarning } from '@cook/shared'
import type { Item, Role } from '@cook/shared'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { useTheme } from '../../lib/theme'
import { AvoidPanel, useAvoidCheck, whoAvoids } from '../Avoid'
import { Button, Choices, Field, Panel, Row, Stack, T } from '../ui'
import type { StepProps } from './types'

export function ListStep({ b, act, busy }: StepProps) {
  const can = b.status === 'planning' || b.status === 'booked', ing = b.items.filter(i => i.kind === 'ingredient'), tools = b.items.filter(i => i.kind === 'utensil')
  const shopper: Role | 'mix' = ing.every(i => i.owner === 'client') ? 'client' : ing.every(i => i.owner === 'cook') ? 'cook' : 'mix'
  const ready = b.dishes.length > 0 && b.dishes.every(d => d.agreed)
  const avoid = useAvoidCheck(whoAvoids(b))
  const bare = b.dishes.length > 0 && !ing.length
  return (
    <Stack gap={18}>
      {avoid.box}
      <T size="heading">Who brings what</T>
      {b.status === 'booked' ? <T soft>Changing this list means you both agree and book again. Filling in a missing amount doesn’t.</T> : null}
      {can && b.role === 'cook' && ing.some(i => i.owner === 'client' && !i.qty) ? <T bold>Fill in the amounts, so that {b.with} knows how much to buy.</T> : null}
      <AvoidPanel b={b} />
      {can && ing.length ? <Stack gap={8}>
        <T bold>Who buys the ingredients?</T>
        <Choices small label="Who buys the ingredients?" value={shopper === 'mix' ? null : shopper} onChange={o => { if (!busy) void act('setOwner', { ids: ing.map(i => i.id), owner: o }) }}
          options={[{ value: 'client', label: b.role === 'client' ? 'I do' : `${b.with} does` }, { value: 'cook', label: b.role === 'cook' ? 'I do' : `${b.with} does` }]} />
        {shopper === 'client' ? null : <T soft size="small">When the cook buys something, the client repays the store receipt on top of the visit price.</T>}
      </Stack> : null}
      <Group title="Ingredients" kind="ingredient" items={ing} {...{ b, act, busy, can }} empty={bare ? 'These dishes have no ingredients listed yet. Add what is needed.' : 'Ingredients appear here once you add a dish.'} />
      <Group title="Utensils and containers" kind="utensil" items={tools} {...{ b, act, busy, can }} empty="Nothing here yet." />
      {b.hasAllergy ? <T soft size="small">Because of an allergy, everything that touches food comes from the client’s kitchen.</T> : null}
      {b.status !== 'planning' ? null : b.agreed[b.role]
        ? <Panel><T bold>You agreed to this list.</T><T>{b.agreed[other(b.role)] ? `${b.with} agreed too.` : `Waiting for ${b.with} to agree.`}</T></Panel>
        : <Stack gap={8}><Row><Button kind="main" busy={busy} disabled={!ready} label={ready ? 'Agree to this list' : 'Agree the dishes first'} onPress={() => avoid.check(planWarnings(b), 'Agree anyway', sure => act('agreeList', { terms: b.terms, sure }))} /></Row>{b.agreed[other(b.role)] ? <T>{b.with} already agreed.</T> : null}</Stack>}
    </Stack>
  )
}
type GroupProps = StepProps & { title: string; kind: Item['kind']; items: Item[]; can: boolean; empty: string }
function Group({ title, kind, items, b, act, busy, can, empty }: GroupProps) {
  const [name, setName] = useState(''), avoid = useAvoidCheck(whoAvoids(b))
  const add = () => { const risk = kind === 'ingredient' ? shortWarning([name], b) : ''; avoid.check([risk && `${name.trim()}: ${risk.toLowerCase()}.`], 'Add it anyway', async sure => { if (await act('addItem', { kind, name, sure })) setName('') }) }
  return (
    <Stack gap={4}>
      {avoid.box}
      <T bold>{title}</T>
      {items.length ? items.map(i => <Line key={i.id} {...{ i, b, act, busy, can }} />) : <T soft>{empty}</T>}
      {can ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 8 }}>
        <Field hideLabel label={kind === 'ingredient' ? 'Add an ingredient' : 'Add a utensil'} placeholder={kind === 'ingredient' ? 'Add an ingredient' : 'Add a utensil'} value={name} onChangeText={setName} maxLength={80} box={{ flex: 1 }} />
        <Button label="Add" hint={kind === 'ingredient' ? 'Add ingredient' : 'Add utensil'} disabled={busy || !name.trim()} onPress={add} />
      </View> : null}
    </Stack>
  )
}
function Line({ i, b, act, busy, can }: StepProps & { i: Item; can: boolean }) {
  const c = useTheme(), [qty, setQty] = useState(i.qty)
  useEffect(() => setQty(i.qty), [i.qty])
  const save = async () => { if (qty.trim() !== i.qty && !(await act('setQty', { id: i.id, qty }))) setQty(i.qty) }
  const risk = i.kind === 'ingredient' ? shortWarning([i.name], b) : ''
  const person = (r: Role) => (r === b.role ? 'Me' : b.with)
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1.5, borderColor: c.line }}>
      <View style={{ flexGrow: 1, flexBasis: 130 }}><T>{i.name}</T>{risk ? <T bold bad size="small">{risk}</T> : null}</View>
      {i.kind === 'ingredient' ? can ? <Field hideLabel label={`Amount of ${i.name}`} placeholder="Amount" value={qty} onChangeText={setQty} onBlur={save} onSubmitEditing={save} maxLength={60} box={{ width: 100 }} /> : <T soft>{i.qty}</T> : null}
      {can && !i.locked ? <Choices small label={`Who brings ${i.name}`} value={i.owner} onChange={o => { if (!busy && o !== i.owner) void act('setOwner', { ids: [i.id], owner: o }) }} options={(['client', 'cook'] as const).map(r => ({ value: r, label: person(r) }))} /> : <T bold>{person(i.owner)}</T>}
      {can ? <Button small kind="quiet" label="Remove" hint={`Remove ${i.name}`} disabled={busy} onPress={() => act('dropItem', { id: i.id })} /> : null}
    </View>
  )
}
