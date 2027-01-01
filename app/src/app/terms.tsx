import { KEEP_DAYS, LATE_CANCEL_HOURS, LATE_CANCEL_PERCENT, lengthsText } from '@cook/shared'
import { Draft } from '../components/Draft'

export default function Terms() {
  return <Draft title="Terms" parts={[
    ['What the app does', 'It helps clients and cooks find each other, agree on a visit, and keep a record of what they agreed.'],
    ['A visit', `A visit is ${lengthsText} at the client’s home. Both people agree to the time, the dishes and who brings what before it is booked. Either person can cancel before it is finished.`],
    ['Food', `Eat the food within ${KEEP_DAYS} days. Clients say which allergies there are, and both people check the food labels. We can’t promise a kitchen free of allergens.`],
    ['Being fair', 'Give true information, be kind, and review only what happened. Our team can stop a cook from being listed.'],
    ['Cancelling late', `A client who cancels a booked visit less than ${LATE_CANCEL_HOURS} hours before it starts pays the cook ${LATE_CANCEL_PERCENT}% of the cook’s price. These numbers are examples.`],
    ['Money back', 'Our team decides each case. What goes back to the client comes off the cook’s pay for that visit, or off the cook’s next pay if the cook was already paid.'],
    ['Not settled yet', 'Prices for our service, the final cancellation rule, when a client gets money back, insurance and licences. We will add them before we open.'],
  ]} />
}
