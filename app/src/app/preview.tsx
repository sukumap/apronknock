import type { CookPage } from '@cook/shared'
import { CookView } from '../components/CookView'
import { Page } from '../components/Page'
import { Waiting } from '../components/ui'
import { useLoad } from '../lib/hooks'

/** A cook's own page, as clients see it. It works before the page is listed. */
export default function Preview() {
  const { data, error, load } = useLoad<CookPage>('/me/cook/preview')
  return data ? <CookView k={data} load={load} preview /> : <Page title="Your page" role="cook"><Waiting error={error} retry={load} /></Page>
}
