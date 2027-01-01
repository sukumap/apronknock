import type { CookCard } from '@cook/shared'
import { View } from 'react-native'
import { useWide } from '../lib/theme'
import { CookTile } from './CookTile'

export function CookList({ cooks, zip, idea }: { cooks: CookCard[]; zip?: string; idea?: string }) {
  const wide = useWide(700)
  return <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18 }}>{cooks.map(k => <CookTile key={k.id} k={k} zip={zip} idea={idea} style={{ width: wide ? '48%' : '100%', flexGrow: 1, maxWidth: wide ? '49%' : '100%' }} />)}</View>
}
