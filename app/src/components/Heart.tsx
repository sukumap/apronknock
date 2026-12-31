import type { Me } from '@cook/shared'
import { api } from '../lib/api'
import { useAction } from '../lib/hooks'
import { useSession } from '../lib/session'
import { Button } from './ui'

/** Saves or removes a favorite cook. Only clients see it. */
export function Heart({ cookId, name }: { cookId: number; name: string }) {
  const { me, setMe } = useSession(), a = useAction()
  if (!me?.client) return null
  const on = me.client.favorites.includes(cookId)
  return <Button small on={on} busy={a.busy} label={on ? '♥ Saved' : '♡ Save'} hint={`${on ? 'Saved' : 'Save'} ${name} as a favorite`} onPress={() => void a.run(async () => setMe(await api<Me>('POST', '/me/client/favorite', { cookId, on: !on })))} />
}
