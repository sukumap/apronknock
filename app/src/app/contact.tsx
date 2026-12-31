import { CONTACT_EMAIL } from '@cook/shared'
import { useRouter } from 'expo-router'
import { Linking } from 'react-native'
import { Page } from '../components/Page'
import { Button, Panel, Row, T } from '../components/ui'

export default function Contact() {
  const go = useRouter()
  return (
    <Page title="Contact" narrow>
      <T size="title">Contact us</T>
      {CONTACT_EMAIL
        ? <><T>Write to us and we will answer by email.</T><Row><Button kind="main" label={CONTACT_EMAIL} hint={`Email ${CONTACT_EMAIL}`} onPress={() => void Linking.openURL(`mailto:${CONTACT_EMAIL}`)} /></Row></>
        : <Panel><T bold>We don’t have a contact address yet</T><T>We will add it here before we open.</T></Panel>}
      <T size="heading">A problem with a visit</T>
      <T>Open the visit and choose “Report a problem”. Our team sees which visit it is about, and the other person doesn’t see your report.</T>
      <T bold>If someone is in danger, call 911 first.</T>
      <Row><Button label="Read the questions and answers" onPress={() => go.push('/faq')} /></Row>
    </Page>
  )
}
