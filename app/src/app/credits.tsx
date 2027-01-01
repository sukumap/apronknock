import { HOME_CREDITS, PHOTO_CREDITS } from '@cook/shared'
import { Link } from 'expo-router'
import type { Href } from 'expo-router'
import { Page } from '../components/Page'
import { Stack, T } from '../components/ui'

const A = ({ href, children }: { href: string; children: string }) => <Link href={href as Href} target="_blank" asChild><T role="link" style={{ textDecorationLine: 'underline' }}>{children}</T></Link>

export default function Credits() {
  return (
    <Page title="Photo credits" narrow>
      <T size="title" aria-level={1}>Photo credits</T>
      <T>These people took the photos on the menu, the home page and the benefits page. Each photo was cropped and made smaller. Photos on other cooks’ pages come from the cooks themselves.</T>
      {[...HOME_CREDITS, ...PHOTO_CREDITS].map(p => (
        <Stack key={p.file} gap={2}>
          <T bold>{p.dish}</T>
          <T><A href={p.page}>{p.title}</A> by {p.artist}</T>
          <T soft><A href={p.licenceUrl}>{p.licence}</A></T>
        </Stack>
      ))}
    </Page>
  )
}
