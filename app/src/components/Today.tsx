import { clockTime, longSlot } from '@cook/shared'
import type { TodayVisit } from '@cook/shared'
import { Card, Panel, Row, T } from './ui'

const WORRY = { '': '', late: 'Nobody checked in', overdue: 'Should be over' }
/** Today's visits for the team, so that someone notices when a cook didn't arrive or didn't leave. */
export const Today = ({ list }: { list: TodayVisit[] }) => <>
  <Panel><T>Visits that need a look come first: nobody checked in half an hour after the start, or the visit is still open an hour after it should be over. Write to the cook first, because people also just forget to tap.</T></Panel>
  {list.length ? list.map(v => {
    const at = (t: string) => clockTime(t, v.zone), a = v.arrival
    return (
      <Card key={v.id}>
        <Row style={{ justifyContent: 'space-between' }}><T bold>{v.cook} at {v.client}</T><T bold bad={!!v.worry}>{v.worry ? WORRY[v.worry] : v.done ? 'Done' : a.inAt ? 'There now' : a.wayAt ? 'On the way' : 'Booked'}</T></Row>
        <T>{longSlot(v.slot, v.hours)}, {v.place}</T>
        <T soft>{[a.wayAt && `On the way ${at(a.wayAt)}`, a.inAt && `In ${at(a.inAt)}`, a.outAt && `Out ${at(a.outAt)}`].filter(Boolean).join(', ') || 'No check-in yet'}. Visit {v.id}, {v.cookEmail}</T>
      </Card>)
  }) : <T>No visits today.</T>}
</>
