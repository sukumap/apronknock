import { HIDE_REASONS, hideReason, shortDate } from '@cook/shared'
import type { TeamReview } from '@cook/shared'
import { useState } from 'react'
import { Stars } from './Stars'
import { Button, Card, Choices, Panel, Row, Stack, T } from './ui'

/** The team reads reviews, and can hide one for a reason from a fixed list. */
export function Reviews({ list, busy, decide }: { list: TeamReview[]; busy: boolean; decide(id: number, hidden: string): void }) {
  const open = list.filter(r => r.looked === 'open').length, [all, setAll] = useState(false), shown = all ? list : list.slice(0, Math.max(open, 10))
  return <>
    <Panel><T bold>A bad review is not a reason to hide it</T><T>US rules don’t let a business hide reviews because they are negative. Hide one only for a reason on the list, and use the list the same way for good reviews. If a cook thinks a review is unfair, they can answer it in public.</T></Panel>
    {list.length ? shown.map(r => <One key={`${r.id} ${r.hidden} ${r.looked}`} {...{ r, busy, decide }} />) : <T>No reviews yet.</T>}
    {shown.length < list.length ? <Row><Button label={`Show all ${list.length} reviews`} onPress={() => setAll(true)} /></Row> : null}
  </>
}
function One({ r, busy, decide }: { r: TeamReview; busy: boolean; decide(id: number, hidden: string): void }) {
  const [why, setWhy] = useState<string | null>(null), name = `the review by ${r.by} for ${r.cook}`
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}><T bold>{r.by} about {r.cook}</T>{r.hidden ? <T bold bad>Hidden</T> : null}</Row>
      <Row><Stars n={r.stars} /><T soft>{shortDate(r.at).split(', ')[1]}, {r.at.slice(0, 4)}, visit {r.id}</T></Row>
      <T>{r.body || 'Only stars, no words.'}</T>
      {r.reply ? <T soft>The cook answered: {r.reply}</T> : null}
      {r.ask ? <Panel><T bold>{r.looked === 'open' ? 'The cook asks you to look at this' : 'The cook asked about this'}</T><T>{r.ask}</T></Panel> : null}
      {r.hidden ? <T>Hidden because: {hideReason(r.hidden).toLowerCase()}.{r.looked === 'open' ? ' The client has changed it since.' : ''}</T> : null}
      {why !== null ? <Stack gap={8}>
        <T bold>Why should it be hidden?</T>
        <Choices small label="Reason" value={why} onChange={setWhy} options={HIDE_REASONS.map(x => ({ value: x.key as string, label: x.label }))} />
        <Row><Button kind="bad" busy={busy} disabled={!why} label={why ? 'Hide the review' : 'Choose a reason'} onPress={() => decide(r.id, why)} /><Button label="Never mind" onPress={() => setWhy(null)} /></Row>
      </Stack> : <Row>
        {r.hidden ? <Button busy={busy} label="Show it again" hint={`Show ${name} again`} onPress={() => decide(r.id, '')} /> : <Button label="Hide" hint={`Hide ${name}`} onPress={() => setWhy('')} />}
        {r.looked === 'open' ? <Button kind="main" busy={busy} label={r.hidden ? 'Keep it hidden' : 'It can stay'} onPress={() => decide(r.id, r.hidden)} /> : null}
      </Row>}
    </Card>
  )
}
