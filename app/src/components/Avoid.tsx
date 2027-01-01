import { AVOID_NOTE, planWarnings } from '@cook/shared'
import type { Booking } from '@cook/shared'
import { useState } from 'react'
import { Modal, ScrollView, View } from 'react-native'
import { corner, useTheme } from '../lib/theme'
import { Button, Panel, Row, Stack, T } from './ui'

/** Asks before going on with something the client may have to avoid. `check` runs the step at once when there is nothing to warn about. */
export function useAvoidCheck(whose: string) {
  const c = useTheme(), [ask, setAsk] = useState<{ lines: string[]; yes: string; go(sure: boolean): unknown } | null>(null)
  const check = (lines: string[], yes: string, go: (sure: boolean) => unknown) => { const l = lines.filter(Boolean); if (l.length) setAsk({ lines: l, yes, go }); else void go(false) }
  const box = ask ? (
    <Modal transparent visible onRequestClose={() => setAsk(null)}>
      <View style={{ flex: 1, justifyContent: 'center', padding: 18, backgroundColor: 'rgba(0,0,0,0.55)' }}>
        <View role="alertdialog" aria-label="Allergy warning" style={{ width: '100%', maxWidth: 480, maxHeight: '100%', alignSelf: 'center', backgroundColor: c.card, borderRadius: corner.card, overflow: 'hidden' }}>
          <ScrollView contentContainerStyle={{ padding: 20 }}><Stack>
            <T size="heading">Check this first</T>
            <T bold>{whose}</T>
            {ask.lines.map(l => <T key={l}>{l}</T>)}
            <T soft size="small">{AVOID_NOTE}</T>
            <Row><Button kind="main" label="Go back" onPress={() => setAsk(null)} /><Button label={ask.yes} onPress={() => { const { go } = ask; setAsk(null); void go(true) }} /></Row>
          </Stack></ScrollView>
        </View>
      </View>
    </Modal>) : null
  return { check, box }
}

/** "You avoid: Soy" for the client, "Sam T. avoids: Soy" for the cook. */
export const whoAvoids = (b: Booking) => `${b.role === 'client' ? 'You avoid' : `${b.with} avoids`}: ${[...b.allergens, b.avoid].filter(Boolean).join(', ')}.`

/** Everything in the plan to look at again. It also shows on visits that were agreed before this check existed. */
export function AvoidPanel({ b }: { b: Booking }) {
  if (!b.hasAllergy || !(b.allergens.length || b.avoid)) return null
  const lines = planWarnings(b)
  return (
    <Panel>
      {lines.length ? <><T bold bad>Allergy warning</T><T>{whoAvoids(b)}</T>{lines.map(l => <T key={l}>{l}</T>)}{b.status === 'completed' ? <T bold>{b.role === 'client' ? `Ask ${b.with} what went in before anyone with the allergy eats it.` : `Tell ${b.with} exactly what went in.`}</T> : <T>Talk about it in messages. Change the dish, or agree on a swap.</T>}</> : <T bold>{whoAvoids(b)}</T>}
      <T soft size="small">{AVOID_NOTE}</T>
    </Panel>
  )
}
