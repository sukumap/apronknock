import { MENU } from '@cook/shared'
import { useState } from 'react'
import { Platform, Pressable, View } from 'react-native'
import { corner, useTheme } from '../lib/theme'
import { DishPhoto } from './DishPhoto'
import { T } from './ui'

/** A cuisine as a photo of one of its dishes. */
export function CuisineTile({ name, on, onPress, size = 116 }: { name: string; on?: boolean; onPress(): void; size?: number }) {
  const c = useTheme(), [focus, setFocus] = useState(false), dish = MENU.find(d => d.cuisine === name)
  return (
    <Pressable role="button" aria-label={name} {...(on === undefined ? {} : { 'aria-pressed': on, accessibilityState: { selected: on } })} onPress={onPress} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
      style={({ pressed }) => [{ width: size, borderWidth: 2.5, borderRadius: corner.small, overflow: 'hidden', borderColor: on ? c.act : c.line, backgroundColor: on ? c.act : c.card, opacity: pressed ? 0.8 : 1 }, focus && Platform.OS === 'web' && { outlineWidth: 3, outlineStyle: 'solid', outlineColor: c.bad, outlineOffset: 1 }]}>
      <View aria-hidden><DishPhoto square photo={dish?.photo ?? null} name="" /></View>
      <T bold size="small" color={on ? c.onAct : c.ink} style={{ textAlign: 'center', paddingVertical: 8, paddingHorizontal: 4 }}>{name}</T>
    </Pressable>
  )
}
