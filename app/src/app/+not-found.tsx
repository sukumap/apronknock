import { useRouter } from 'expo-router'
import { Page } from '../components/Page'
import { Button, Row, T } from '../components/ui'

export default function NotFound() {
  const go = useRouter()
  return <Page title="Page not found"><T size="title">We couldn’t find that page</T><Row><Button kind="main" label="Go to the start" onPress={() => go.replace('/')} /></Row></Page>
}
