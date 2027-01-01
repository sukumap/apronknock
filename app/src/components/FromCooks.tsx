import { WENT } from '@cook/shared'
import type { TeamFeedback } from '@cook/shared'
import { useLoad } from '../lib/hooks'
import { Card, Panel, Row, T, Waiting } from './ui'

/** For the team: how cooks say their visits went. */
export function FromCooks() {
  const { data, error, load } = useLoad<TeamFeedback[]>('/admin/feedback', 30_000)
  if (!data) return <Waiting error={error} retry={load} />
  return <>
    <Panel><T>Cooks tell us how a visit went. Clients never see this, so don’t quote it to them. Hear both people before you decide anything.</T></Panel>
    {data.length ? data.map(f => (
      <Card key={f.id}>
        <Row style={{ justifyContent: 'space-between' }}><T bold>{f.cook} at {f.client}</T><T bold bad={f.went !== 'good'}>{WENT[f.went]}</T></Row>
        {f.body ? <T>{f.body}</T> : null}
        <T soft>{f.at}, visit {f.id}, {f.cookEmail}</T>
      </Card>
    )) : <T>No cook has told us anything yet.</T>}
  </>
}
