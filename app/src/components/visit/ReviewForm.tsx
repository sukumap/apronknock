import { hideReason } from '@cook/shared'
import { useState } from 'react'
import { Stars, StarPicker } from '../Stars'
import { Button, Field, Panel, Row, T } from '../ui'
import type { StepProps } from './types'

/** The client rates a finished visit. The cook sees the result, can answer it, and can ask the team to look at it. */
export function ReviewForm({ b, act, busy }: StepProps) {
  const [open, setOpen] = useState(false), [stars, setStars] = useState(b.review?.stars ?? 0), [body, setBody] = useState(b.review?.body ?? ''), r = b.review
  if (b.role === 'cook') return r ? <CookSide {...{ b, act, busy }} /> : null
  if (r && !open) return (
    <Panel>
      <T bold>Your review</T><Stars n={r.stars} />{r.body ? <T>{r.body}</T> : null}
      {r.hidden ? <T bold>{`Our team hid this review. Reason: ${hideReason(r.hidden).toLowerCase()}. ${r.looked === 'open' ? 'We will look at your new version.' : 'You can change it, and we will look at it again.'}`}</T> : null}
      {r.reply && !r.hidden ? <T>{b.with} answered: {r.reply}</T> : null}
      <Row><Button kind="quiet" label="Change my review" onPress={() => setOpen(true)} /></Row>
    </Panel>
  )
  return (
    <Panel>
      <T bold>How was {b.with}’s cooking?</T>
      <StarPicker value={stars} onChange={setStars} />
      <Field label="Tell other clients about it (optional)" value={body} onChangeText={setBody} multiline maxLength={1000} help={`Everyone can read this on ${b.with}’s page, next to your first name and last initial.`} />
      <Row><Button kind="main" busy={busy} disabled={!stars} label={stars ? 'Post my review' : 'Choose the stars first'} onPress={async () => { if (await act('review', { stars, body })) setOpen(false) }} /></Row>
    </Panel>
  )
}
function CookSide({ b, act, busy }: StepProps) {
  const r = b.review!, [doing, setDoing] = useState<'' | 'reply' | 'ask'>(''), [text, setText] = useState('')
  const send = async () => { if (await act(doing === 'reply' ? 'replyReview' : 'askReview', { body: text })) setDoing('') }
  return (
    <Panel>
      <T bold>{b.with} left a review</T><Stars n={r.stars} />{r.body ? <T>{r.body}</T> : null}
      {r.hidden ? <T bold>Our team hid this review. Clients don’t see it, and its stars don’t count.</T> : null}
      {r.reply && !r.hidden ? <T>Your answer: {r.reply}</T> : null}
      {r.looked === 'open' && !r.hidden ? <T>You asked our team to look at it. Clients can read it until they decide.</T> : r.looked === 'done' && !r.hidden ? <T>Our team looked at it, and it stays. You can still answer it.</T> : null}
      {doing ? <>
        <Field label={doing === 'reply' ? 'Your answer' : 'What is wrong with this review?'} value={text} onChangeText={setText} multiline maxLength={1000}
          help={doing === 'reply' ? 'Everyone can read this under the review. Stay friendly, and leave out anything private about the client.' : 'We can hide a review that is abusive, clearly false, shares private information or isn’t about the visit. We can’t hide one for being negative.'} />
        <Row><Button kind="main" busy={busy} disabled={!text.trim()} label={doing === 'reply' ? 'Post my answer' : 'Ask the team'} onPress={() => void send()} /><Button label="Never mind" onPress={() => setDoing('')} /></Row>
      </> : r.hidden ? null : <Row><Button label={r.reply ? 'Change my answer' : 'Answer in public'} onPress={() => { setText(r.reply); setDoing('reply') }} />{r.looked ? null : <Button kind="quiet" label="Ask our team to look at it" onPress={() => { setText(''); setDoing('ask') }} />}</Row>}
    </Panel>
  )
}
