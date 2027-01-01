import { useFocusEffect } from 'expo-router'
import type { ReactNode } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, Image, Platform, Pressable, StyleSheet, View } from 'react-native'
import type { ImageSourcePropType, StyleProp, ViewStyle } from 'react-native'
import { look } from '../lib/theme'
import { T } from './ui'

export interface Picture { photo: ImageSourcePropType; alt: string; caption: string }
const EVERY = 5000, NATIVE = Platform.OS !== 'web'

/** True when someone asked their phone or computer for less movement. It starts as true, so nothing moves before we know. */
function useStill() {
  const [still, setStill] = useState(true)
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setStill, () => {})
    const on = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill)
    return () => on?.remove()
  }, [])
  return still
}

/** Pictures that roll by themselves. They wait while someone points at them, and stay put for people who asked for less movement. */
export function Rolling({ pictures, first = 0, over, style }: { pictures: readonly Picture[]; /** Which picture is there first. */ first?: number; /** Lies over the pictures, under the buttons. */ over?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const still = useStill(), [width, setWidth] = useState(0), [at, setAt] = useState({ now: first, was: first, way: 1 })
  const [wanted, setWanted] = useState<boolean | null>(null), [held, setHeld] = useState(false), [front, setFront] = useState(true)
  const move = useRef(new Animated.Value(1)).current, playing = wanted ?? !still
  const go = useCallback((way: 1 | -1) => setAt(a => ({ was: a.now, now: (a.now + way + pictures.length) % pictures.length, way })), [pictures.length])
  useFocusEffect(useCallback(() => { setFront(true); return () => setFront(false) }, []))
  useEffect(() => {
    if (at.now === at.was) return
    move.setValue(still ? 1 : 0)
    if (!still) Animated.timing(move, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.cubic), useNativeDriver: NATIVE }).start()
  }, [at, move, still])
  useEffect(() => {
    if (!playing || held || !front) return
    const timer = setTimeout(() => go(1), EVERY)
    return () => clearTimeout(timer)
  }, [playing, held, front, go, at])
  const button = (label: string, press: () => void, icon: React.ReactNode) => <Control label={label} onPress={press} onHold={setHeld}>{icon}</Control>
  return (
    <View role="group" aria-label="Pictures of home cooking" style={[{ overflow: 'hidden', backgroundColor: '#2a0f28' }, style]} onLayout={e => setWidth(e.nativeEvent.layout.width)}
      onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)}>
      {pictures.map((p, i) => {
        const now = i === at.now, was = i === at.was && !now
        const x = now && at.now !== at.was ? move.interpolate({ inputRange: [0, 1], outputRange: [at.way * width, 0] }) : was ? move.interpolate({ inputRange: [0, 1], outputRange: [0, -at.way * width] }) : 0
        return (
          <Animated.View key={p.caption} aria-hidden={!now} style={[StyleSheet.absoluteFill, { opacity: now || was ? 1 : 0, transform: [{ translateX: x }] }]}>
            <Image role="img" source={p.photo} alt={p.alt} aria-label={p.alt} resizeMode="cover" style={{ width: '100%', height: '100%' }} />
          </Animated.View>
        )
      })}
      {over ? <View pointerEvents="none" style={StyleSheet.absoluteFill}>{over}</View> : null}
      <View style={s.bar}>
        <View style={s.caption}><T bold size="small" color="#fff">{pictures[at.now]!.caption}</T></View>
        <View style={s.controls}>
          {button('Previous picture', () => go(-1), <Arrow left />)}
          {button(playing ? 'Pause the pictures' : 'Play the pictures', () => setWanted(!playing), playing ? <View style={{ flexDirection: 'row', gap: 4 }}><View style={s.stick} /><View style={s.stick} /></View> : <View style={s.play} />)}
          {button('Next picture', () => go(1), <Arrow />)}
        </View>
      </View>
    </View>
  )
}
const Arrow = ({ left }: { left?: boolean }) => <View style={[s.arrow, { transform: [{ rotate: left ? '-135deg' : '45deg' }], marginLeft: left ? 4 : -4 }]} />
function Control({ label, onPress, onHold, children }: { label: string; onPress(): void; onHold(on: boolean): void; children: React.ReactNode }) {
  const [focus, setFocus] = useState(false)
  return (
    <Pressable role="button" aria-label={label} onPress={onPress} onFocus={() => { setFocus(true); onHold(true) }} onBlur={() => { setFocus(false); onHold(false) }}
      style={({ pressed }) => [s.control, { opacity: pressed ? 0.7 : 1 }, focus && Platform.OS === 'web' && { outlineWidth: 3, outlineStyle: 'solid', outlineColor: '#ffc531', outlineOffset: -3 }]}>{children}</Pressable>
  )
}
const s = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  caption: { backgroundColor: look.bar.ink === '#ffffff' ? look.bar.bg : 'rgba(0,0,0,0.62)', paddingHorizontal: 16, paddingVertical: 12, flexShrink: 1, borderTopRightRadius: 12 },
  controls: { flexDirection: 'row', backgroundColor: look.bar.ink === '#ffffff' ? look.bar.bg : 'rgba(0,0,0,0.62)', borderTopLeftRadius: 12 },
  control: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  arrow: { width: 11, height: 11, borderTopWidth: 2.5, borderRightWidth: 2.5, borderColor: '#fff' },
  stick: { width: 4, height: 14, borderRadius: 1, backgroundColor: '#fff' },
  play: { width: 0, height: 0, marginLeft: 3, borderTopWidth: 8, borderBottomWidth: 8, borderLeftWidth: 13, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: '#fff' },
})
