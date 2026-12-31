import { useState } from 'react'
import { Stars, StarPicker } from '../Stars'
import { Button, Field, Panel, Row, T } from '../ui'
import type { StepProps } from './types'

/** The client rates a finished visit. The cook sees the result. */
export function ReviewForm({ b, act, busy }: StepProps) {
  const [open, setOpen] = useState(false), [stars, setStars] = useState(b.review?.stars ?? 0), [body, setBody] = useState(b.review?.body ?? '')
  if (b.role === 'cook') return b.review ? <Panel><T bold>{b.with} left a review</T><Stars n={b.review.stars} />{b.review.body ? <T>{b.review.body}</T> : null}</Panel> : null
  if (b.review && !open) return <Panel><T bold>Your review</T><Stars n={b.review.stars} />{b.review.body ? <T>{b.review.body}</T> : null}<Row><Button kind="quiet" label="Change my review" onPress={() => setOpen(true)} /></Row></Panel>
  return (
    <Panel>
      <T bold>How was {b.with}’s cooking?</T>
      <StarPicker value={stars} onChange={setStars} />
      <Field label="Tell other clients about it (optional)" value={body} onChangeText={setBody} multiline maxLength={1000} help={`Everyone can read this on ${b.with}’s page, next to your first name and last initial.`} />
      <Row><Button kind="main" busy={busy} disabled={!stars} label={stars ? 'Post my review' : 'Choose the stars first'} onPress={async () => { if (await act('review', { stars, body })) setOpen(false) }} /></Row>
    </Panel>
  )
}
