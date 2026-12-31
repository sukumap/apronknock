import { KEEP_DAYS, VISIT_HOURS } from '@cook/shared'
import { Draft } from '../components/Draft'

export default function Terms() {
  return <Draft title="Terms" parts={[
    ['What the app does', 'It helps clients and cooks find each other, agree on a visit, and keep a record of what they agreed.'],
    ['A visit', `A visit is ${VISIT_HOURS} hours at the client’s home. Both people agree to the time, the dishes and who brings what before it is booked. Either person can cancel before it is finished.`],
    ['Food', `Eat the food within ${KEEP_DAYS} days. Clients say which allergies there are, and both people check the food labels. We can’t promise a kitchen free of allergens.`],
    ['Being fair', 'Give true information, be kind, and review only what happened. Our team can stop a cook from being listed.'],
    ['Not settled yet', 'Prices for our service, cancellation fees, refunds, insurance and licences. We will add them before we open.'],
  ]} />
}
