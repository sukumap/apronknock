import { Image, View } from 'react-native'
import { photoUrl } from '../lib/api'
import { useTheme } from '../lib/theme'
import { T } from './ui'

/** The cook's own picture in a circle, or their first letter until they add one. */
export function Face({ id, name, size = 56 }: { id: string | null; name: string; size?: number }) {
  const c = useTheme(), shape = { width: size, height: size, borderRadius: size / 2 }
  if (id) return <Image role="img" source={{ uri: photoUrl(id) }} alt={`Photo of ${name}`} aria-label={`Photo of ${name}`} resizeMode="cover" style={[shape, { backgroundColor: c.field }]} />
  return <View aria-hidden style={[shape, { backgroundColor: c.saffron, alignItems: 'center', justifyContent: 'center' }]}><T bold color={c.onSaffron} style={{ fontSize: size * 0.42, lineHeight: size * 0.56 }}>{name[0]}</T></View>
}
