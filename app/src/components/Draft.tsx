import { Page } from './Page'
import { Panel, Stack, T } from './ui'

/** A page of rules that a lawyer still has to check. */
export const Draft = ({ title, parts }: { title: string; parts: [string, string][] }) => (
  <Page title={title} narrow>
    <T size="title">{title}</T>
    <Panel><T bold>This is a draft</T><T>It says in plain words how the app works today. A lawyer has to replace it before we open.</T></Panel>
    {parts.map(([h, t]) => <Stack key={h} gap={4}><T size="heading">{h}</T><T>{t}</T></Stack>)}
  </Page>
)
