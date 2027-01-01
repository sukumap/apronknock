import { WENT } from '@cook/shared'
import type { Went } from '@cook/shared'
import { useState } from 'react'
import { Button, Choices, Field, Panel, Row, T } from '../ui'
import type { StepProps } from './types'

/** What a cook wants to remember about a kitchen. It shows on every visit with this client. */
export function KitchenNote({ b, act, busy }: StepProps) {
  const [open, setOpen] = useState(false), [text, setText] = useState(''), can = b.status === 'booked' || b.status === 'completed'
  const edit = () => { setText(b.kitchenNote); setOpen(true) }
  if (open) return (
    <Panel>
      <Field label="Your notes about this kitchen" value={text} onChangeText={setText} multiline maxLength={1000} placeholder="The oven runs hot. Big pots are under the sink." help="Only you can read this. Leave out door codes, health and anything private about the people." />
      <Row><Button kind="main" busy={busy} disabled={text.trim() === b.kitchenNote} label="Save the notes" onPress={async () => { if (await act('kitchenNote', { body: text })) setOpen(false) }} /><Button label="Never mind" onPress={() => setOpen(false)} /></Row>
    </Panel>
  )
  if (b.kitchenNote) return <Panel><T bold>Your notes about this kitchen</T><T>{b.kitchenNote}</T><T soft size="small">Only you can read this.</T>{can ? <Row><Button small label="Change the notes" onPress={edit} /></Row> : null}</Panel>
  return can ? <Row><Button label="Write a note about this kitchen" onPress={edit} /></Row> : null
}

/** The cook tells the team how it went. The client never sees it. */
export function Feedback({ b, act, busy }: StepProps) {
  const [open, setOpen] = useState(false), [went, setWent] = useState<Went | null>(b.feedback?.went ?? null), [text, setText] = useState(b.feedback?.body ?? '')
  if (b.feedback && !open) return <Panel><T bold>You told our team: {WENT[b.feedback.went].toLowerCase().replace(/^i /, 'I ')}</T>{b.feedback.body ? <T>{b.feedback.body}</T> : null}<Row><Button kind="quiet" label="Change my answer" onPress={() => setOpen(true)} /></Row></Panel>
  return (
    <Panel>
      <T bold>How did the visit go?</T>
      <T>Only our team sees your answer, not {b.with}</T>
      <Choices label="How did the visit go?" value={went} onChange={setWent} options={(Object.keys(WENT) as Went[]).map(value => ({ value, label: WENT[value] }))} />
      {went ? <Field label={went === 'good' ? 'Anything we should know? (optional)' : 'What happened? (optional)'} value={text} onChangeText={setText} multiline maxLength={1000} help="If you felt unsafe, call 911 first, then use “Report a problem” below." /> : null}
      <Row><Button kind="main" busy={busy} disabled={!went} label="Tell the team" onPress={async () => { if (await act('feedback', { key: went, body: text })) setOpen(false) }} /></Row>
    </Panel>
  )
}
