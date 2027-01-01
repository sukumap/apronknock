import { CONTACT_EMAIL, REFUND_RULE, dollars, longDate, slotDate } from '@cook/shared'
import type { PayStatus, Payments } from '@cook/shared'
import { useRouter } from 'expo-router'
import { View } from 'react-native'
import { PayMethods, PracticeNote } from '../components/PayMethods'
import { Page } from '../components/Page'
import { Button, Panel, Stack, T, Waiting } from '../components/ui'
import { useLoad } from '../lib/hooks'
import { useSession } from '../lib/session'
import { useTheme } from '../lib/theme'

const CLIENT: Record<PayStatus, string> = { saved: 'Charged after the visit', due: 'Being charged', paid: 'Paid', failed: 'Didn’t go through', waived: 'Cancelled, you pay nothing' }
const COOK: Record<PayStatus, string> = { saved: 'Ready, charged after the visit', due: 'Being charged', paid: 'Paid by the client', failed: 'The client has to try again', waived: 'Cancelled by our team' }

export default function PaymentsPage() {
  const { me } = useSession(), go = useRouter(), c = useTheme(), { data: p, error, load, put } = useLoad<Payments>('/me/payments'), cook = me?.role === 'cook'
  return (
    <Page title="Payments" role={['client', 'cook']} narrow>
      <T size="title">Payments</T>
      {!p ? <Waiting error={error} retry={load} /> : p.mode === 'off' ? <Panel><T>The app doesn’t take payment yet. Agree with the other person how you will pay.</T></Panel> : <>
        {cook ? null : <><T size="heading">Your ways to pay</T><PayMethods data={p} put={put} /></>}
        <T size="heading">{cook ? 'Payments for your visits' : 'Your visits'}</T>
        {p.payments.length ? <View>{p.payments.map(x => (
          <View key={`${x.bookingId} ${x.for}`} style={{ paddingVertical: 12, borderBottomWidth: 1.5, borderColor: c.line, flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <Stack gap={2} style={{ flex: 1, minWidth: 190 }}><T bold>{x.with}{x.slot ? `, ${longDate(slotDate(x.slot))}` : ''}{x.for === 'visit' ? '' : x.for === 'tip' ? ', tip' : ', cancelled late'}</T><T soft={x.status !== 'failed'} bad={x.status === 'failed'}>{(cook ? COOK : CLIENT)[x.status]}{x.method && x.status !== 'waived' ? `, ${x.method}` : ''}</T>{x.back ? <T>{cook ? `${dollars(x.back)} off your pay, because the client got money back` : `${dollars(x.back)} given back to you`}</T> : null}</Stack>
            <T bold>{dollars(x.cents)}</T>
            {!cook && x.status === 'failed' ? <Button kind="main" label={x.for === 'tip' ? 'Open the visit' : 'Pay now'} onPress={() => go.push({ pathname: x.for === 'tip' ? '/visits/[id]' : '/pay/[id]', params: { id: x.bookingId } })} /> : null}
          </View>))}</View> : <T soft>Nothing yet. A visit shows up here once it is booked.</T>}
        {cook ? <T soft size="small">{REFUND_RULE} If you think that is wrong, write to {CONTACT_EMAIL}.</T> : null}
        <PracticeNote />
      </>}
    </Page>
  )
}
