import { MAX_COOKS, dollars } from '@cook/shared'
import type { AlsoCook } from '@cook/shared'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { Panel, Stack, T, Tick } from './ui'

interface Props { cookId: number; name: string; slots: string[]; hours: number; dishes: string[]; value: number[]; onChange(ids: number[]): void }
/** Offers to send the same request to other cooks. It shows only when someone else could really do it. */
export function AlsoAsk({ cookId, name, slots, hours, dishes, value, onChange }: Props) {
  const [found, setFound] = useState<AlsoCook[]>([]), wish = JSON.stringify({ cookId, slots, hours, dishes })
  useEffect(() => {
    let here = true
    const t = setTimeout(() => void (slots.length ? api<AlsoCook[]>('POST', '/cooks/also', JSON.parse(wish) as object) : Promise.resolve([])).then(l => { if (here) setFound(l) }, () => { if (here) setFound([]) }), 300)
    return () => { here = false; clearTimeout(t) }
  }, [wish, slots.length])
  // Someone who can't do it any more, after another time or dish was picked, drops out.
  const left = value.filter(id => found.some(k => k.id === id))
  useEffect(() => { if (left.length !== value.length) onChange(left) }, [left, value, onChange])
  if (!found.length) return null
  return (
    <Panel>
      <T bold>In a hurry? Ask more than one cook</T>
      <T>The first to accept gets the visit, and the others are told it is taken. Choose up to {MAX_COOKS - 1}.</T>
      <Stack gap={0}>{found.map(k => <Tick key={k.id} on={left.includes(k.id)} disabled={!left.includes(k.id) && left.length >= MAX_COOKS - 1} onPress={() => onChange(left.includes(k.id) ? left.filter(x => x !== k.id) : [...left, k.id])}
        label={`${k.name}, ${dollars(k.rateCents * hours)}${k.rating ? `, ${k.rating.stars.toFixed(1)} stars` : ''}${k.miles === null ? '' : `, ${k.miles} ${k.miles === 1 ? 'mile' : 'miles'} away`}${k.slots.length < slots.length ? `, free at ${k.slots.length} of your ${slots.length} times` : ''}`} />)}</Stack>
      {left.length ? <T soft size="small">Each cook has their own price. You pay the one who comes, not {name}’s price for everyone.</T> : null}
    </Panel>
  )
}
