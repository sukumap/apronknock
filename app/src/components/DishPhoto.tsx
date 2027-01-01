import { Image, View } from 'react-native'
import { photoUrl } from '../lib/api'
import { corner, useTheme } from '../lib/theme'
import { T } from './ui'

/** The cook's own photo of a dish, or a plain tile until there is one. */
export function DishPhoto({ photo, name, size, square }: { photo: string | null; name: string; size?: number; square?: boolean }) {
  const c = useTheme(), box = { width: size ?? ('100%' as const), aspectRatio: 4 / 3, borderRadius: square ? 0 : corner.small, backgroundColor: c.field }
  if (photo) return <Image {...(name ? { role: 'img' as const } : { 'aria-hidden': true })} source={{ uri: photoUrl(photo) }} alt={name} aria-label={name || undefined} resizeMode="cover" style={box} />
  return <View aria-hidden style={[box, { alignItems: 'center', justifyContent: 'center', padding: 4 }]}><T soft style={{ fontSize: 12, lineHeight: 15, textAlign: 'center' }}>No photo yet</T></View>
}
