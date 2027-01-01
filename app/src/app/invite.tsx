import { APP_NAME } from '@cook/shared'
import type { Invite as Data } from '@cook/shared'
import { useState } from 'react'
import { Linking, Platform, Share } from 'react-native'
import { Page } from '../components/Page'
import { Button, Panel, Row, T, Waiting } from '../components/ui'
import { siteUrl } from '../lib/api'
import { useLoad } from '../lib/hooks'
import { useSession } from '../lib/session'

/** A personal link to send to friends. Whether there is a reward is still to be decided. */
export default function Invite() {
  const { me } = useSession(), { data, error, load } = useLoad<Data>('/me/invite'), [note, setNote] = useState(''), cook = me?.role === 'cook'
  if (!data) return <Page title="Invite a friend" role={['client', 'cook']} narrow><Waiting error={error} retry={load} /></Page>
  const link = `${siteUrl()}/signup?invite=${data.code}`
  const text = cook ? `I cook for people in their homes with ${APP_NAME}. Join here, as a cook or to have one come to you: ${link}` : `I book cooks who come to my home with ${APP_NAME}. Have a look: ${link}`
  const copy = () => void navigator.clipboard.writeText(link).then(() => setNote('Copied. Paste it into a message.'), () => setNote('Your browser didn’t allow copying. Select the link above instead.'))
  return (
    <Page title="Invite a friend" role={['client', 'cook']} narrow>
      <T size="title">Invite a friend</T>
      <T>{cook ? 'Do you know someone who cooks well, or someone who is too busy to? Send them your link.' : 'Do you know someone who would love to come home to dinner? Send them your link.'}</T>
      <Panel><T bold>Your link</T><T selectable>{link}</T></Panel>
      <Row>
        {Platform.OS === 'web' ? <Button kind="main" label="Copy the link" onPress={copy} /> : <Button kind="main" label="Send the link" onPress={() => void Share.share({ message: text }).catch(() => {})} />}
        <Button label="Email" onPress={() => void Linking.openURL(`mailto:?subject=${encodeURIComponent(`Try ${APP_NAME}`)}&body=${encodeURIComponent(text)}`)} />
      </Row>
      {note ? <T role="status" bold>{note}</T> : null}
      <T size="heading">{data.joined ? `${data.joined} ${data.joined === 1 ? 'friend has' : 'friends have'} joined` : 'Nobody has joined with your link yet'}</T>
      {data.visited ? <T>{data.visited} of them {data.visited === 1 ? 'has' : 'have'} had a visit.</T> : null}
      <T soft size="small">Friends see your first name and last initial when they open the link. You see how many joined, not who.</T>
    </Page>
  )
}
