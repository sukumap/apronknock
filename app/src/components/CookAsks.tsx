import { dollars, longSlot } from '@cook/shared'
import type { CookAsk } from '@cook/shared'
import { api } from '../lib/api'
import { useAction, useLoad } from '../lib/hooks'
import { Button, Fact, Panel, Problem, Row, T } from './ui'

/** Visits that another cook cancelled, for a cook who is free then. */
export function CookAsks() {
  const { data, put, load } = useLoad<CookAsk[]>('/me/cook/asks', 30_000), a = useAction()
  const answer = (id: number, yes: boolean) => void a.run(async () => { try { put(await api<CookAsk[]>('POST', `/me/cook/asks/${id}`, { yes })) } catch (e) { void load(); throw e } })
  return <>
    <Problem text={a.error} />
    {data?.map(k => (
      <Panel key={k.id}>
        <T size="heading">{k.said ? 'You said you can come' : 'Can you take this visit?'}</T>
        <T>{k.said ? 'The client sees your price and decides. We tell you if they choose you. Keep the time free until then.' : 'Another cook can’t come, and you are free at this time.'}</T>
        <Fact name="When">{longSlot(k.slot, k.hours)}</Fact>
        <Fact name="Where">{`${k.place}${k.miles === null ? '' : `, ${k.miles} ${k.miles === 1 ? 'mile' : 'miles'} away`}`}</Fact>
        <Fact name="Cooking for">{`${k.people} ${k.people === 1 ? 'person' : 'people'}`}</Fact>
        {k.dishes.length ? <Fact name="Dishes">{k.dishes.join(', ')}</Fact> : null}
        <Fact name="Allergies">{k.allergies ? 'Yes. You see which ones before you agree to the plan.' : 'None'}</Fact>
        <Fact name="You earn">{dollars(k.earnCents)}</Fact>
        <Row>{k.said ? <Button busy={a.busy} label="I can’t any more" onPress={() => answer(k.id, false)} /> : <><Button kind="main" busy={a.busy} label="Yes, I can come" onPress={() => answer(k.id, true)} /><Button disabled={a.busy} label="No" hint="No, I can’t take this visit" onPress={() => answer(k.id, false)} /></>}</Row>
      </Panel>
    ))}
  </>
}
