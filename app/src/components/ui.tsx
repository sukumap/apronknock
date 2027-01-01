import { useState } from 'react'
import type { ReactNode } from 'react'
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import type { StyleProp, TextInputProps, TextProps, ViewStyle } from 'react-native'
import { font, look, round, useTheme } from '../lib/theme'

type Size = 'hero' | 'title' | 'heading' | 'body' | 'small'
const SIZES = { hero: [44, 46], title: [30, 34], heading: [20, 25], body: [16, 24], small: [14, 20] } as const
export function T({ size = 'body', bold, soft, bad, color, style, ...p }: TextProps & { size?: Size; bold?: boolean; soft?: boolean; bad?: boolean; color?: string }) {
  const c = useTheme(), head = size === 'hero' || size === 'title' || size === 'heading', [fontSize, lineHeight] = SIZES[size]
  return <Text {...(head && !p.role?.match(/none|presentation/) ? { role: 'heading' as const, 'aria-level': size === 'heading' ? 2 : 1 } : {})} {...p}
    style={[{ fontSize, lineHeight, fontFamily: head ? font.head : bold ? font.medium : font.body, color: color ?? (bad ? c.bad : soft ? c.soft : c.ink) }, style]} />
}

type Kind = 'main' | 'plain' | 'quiet' | 'bad'
export interface ButtonProps { label: string; onPress(): void; kind?: Kind; busy?: boolean; disabled?: boolean; hint?: string; on?: boolean; small?: boolean; ink?: string; style?: StyleProp<ViewStyle> }
export function Button({ label, onPress, kind = 'plain', busy, disabled, hint, on, small, ink, style }: ButtonProps) {
  const c = useTheme(), [focus, setFocus] = useState(false)
  const filled = kind === 'main' || on
  return (
    <Pressable role="button" aria-label={nameOf(label, hint)} aria-disabled={!!(disabled || busy)} {...(on === undefined ? {} : { 'aria-pressed': on, accessibilityState: { selected: on } })}
      disabled={disabled || busy} onPress={onPress} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
      style={({ pressed }) => [s.button, small && s.small, {
        backgroundColor: filled ? c.act : kind === 'quiet' ? 'transparent' : c.card, borderColor: filled ? c.act : kind === 'quiet' ? 'transparent' : kind === 'bad' ? c.bad : c.line,
        opacity: disabled ? 0.5 : pressed ? 0.8 : 1 }, kind === 'quiet' && { paddingHorizontal: 0, marginRight: 6 }, focus && ring(c.bad), style]}>
      {busy ? <ActivityIndicator color={filled ? c.onAct : c.ink} /> : null}
      <T bold size={small ? 'small' : 'body'} color={ink ?? (filled ? c.onAct : kind === 'bad' ? c.bad : c.ink)} style={[{ textAlign: 'center' }, kind === 'quiet' && { textDecorationLine: 'underline' }]}>{label}</T>
    </Pressable>
  )
}
/** What a screen reader says. It has to contain the words on the button, or voice control can’t find it. */
const nameOf = (label: string, hint?: string) => { const w = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').trim(); return !hint ? label : w(hint).includes(w(label)) ? hint : `${label}, ${hint}` }
const ring = (color: string): ViewStyle => (Platform.OS === 'web' ? { outlineWidth: 3, outlineStyle: 'solid', outlineColor: color, outlineOffset: 2 } : {})

export function Field({ label, hideLabel, help, box, style, ...p }: TextInputProps & { label: string; hideLabel?: boolean; help?: string; box?: StyleProp<ViewStyle> }) {
  const c = useTheme(), [focus, setFocus] = useState(false), [shown, setShown] = useState(false), secret = !!p.secureTextEntry
  return (
    <View style={[{ gap: 5 }, box]}>
      {hideLabel ? null : <T bold aria-hidden>{label}</T>}
      <View>
      <TextInput aria-label={label} placeholderTextColor={c.soft} {...p} secureTextEntry={secret && !shown} {...(secret ? { autoCapitalize: 'none' as const, autoCorrect: false } : {})}
        onFocus={e => { setFocus(true); p.onFocus?.(e) }} onBlur={e => { setFocus(false); p.onBlur?.(e) }}
        style={[s.input, { borderColor: focus ? c.act : c.line, backgroundColor: c.bg, color: c.ink }, p.multiline && { minHeight: 96, textAlignVertical: 'top' }, Platform.OS === 'web' && { outlineStyle: 'none' } as object, focus && ring(c.bad), secret && { paddingRight: 54 }, style]} />
      {secret ? <Eye on={shown} onPress={() => setShown(!shown)} /> : null}
      </View>
      {help ? <T size="small" soft>{help}</T> : null}
    </View>
  )
}

/** Shows or hides a typed password. The eye has a line through it while the password is visible. */
function Eye({ on, onPress }: { on: boolean; onPress(): void }) {
  const c = useTheme(), [focus, setFocus] = useState(false)
  return (
    <Pressable role="button" aria-label={on ? 'Hide password' : 'Show password'} onPress={onPress} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} style={[s.eye, focus && ring(c.bad)]}>
      <View style={[s.eyeShape, { borderColor: c.ink }]}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.ink }} /></View>
      {on ? <View style={[s.eyeLine, { backgroundColor: c.ink, borderColor: c.bg }]} /> : null}
    </Pressable>
  )
}

/** Buttons where one (or several) can be on. */
export function Choices<V extends string | number>({ label, options, value, onChange, small }: { label: string; options: readonly { value: V; label: string }[]; value: NoInfer<V> | readonly NoInfer<V>[] | null; onChange(v: NoInfer<V>): void; small?: boolean }) {
  const isOn = (v: V) => (Array.isArray(value) ? value.includes(v) : value === v)
  return <View role="group" aria-label={label} style={s.row}>{options.map(o => <Button key={String(o.value)} label={o.label} on={isOn(o.value)} onPress={() => onChange(o.value)} small={small} />)}</View>
}

export function Tick({ label, on, onPress, disabled }: { label: string; on: boolean; onPress(): void; disabled?: boolean }) {
  const c = useTheme(), [focus, setFocus] = useState(false)
  return (
    <Pressable role="checkbox" aria-label={label} aria-checked={on} aria-disabled={!!disabled} disabled={disabled} onPress={onPress} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} style={[s.tick, focus && ring(c.bad)]}>
      <View style={[s.tickBox, { borderColor: on ? c.act : c.soft, backgroundColor: on ? c.act : 'transparent', opacity: disabled ? 0.6 : 1 }]}>{on ? <T bold size="small" color={c.onAct}>✓</T> : null}</View>
      <T style={{ flex: 1 }}>{label}</T>
    </Pressable>
  )
}

export const Card = ({ children, style, role }: { children: ReactNode; style?: StyleProp<ViewStyle>; role?: 'listitem' }) => {
  const c = useTheme()
  return <View role={role} style={[s.card, { borderColor: c.line, backgroundColor: c.card }, style]}>{children}</View>
}
export const Panel = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.panel, { backgroundColor: useTheme().field }, style]}>{children}</View>
export const Row = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.row, style]}>{children}</View>
export const Stack = ({ children, gap = 14, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) => <View style={[{ gap }, style]}>{children}</View>
export const Problem = ({ text }: { text: string }) => (text ? <T bad bold role="alert">{text}</T> : null)
export const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <View style={s.fact}><T soft style={{ width: 118 }}>{name}</T><View style={{ flex: 1 }}>{typeof children === 'string' ? <T bold>{children}</T> : children}</View></View>
)
export const Waiting = ({ error, retry }: { error: string; retry(): void }) => (error
  ? <Stack><Problem text={error} /><Row><Button label="Try again" onPress={retry} /></Row></Stack>
  : <ActivityIndicator aria-label="Loading" color={useTheme().ink} style={{ marginVertical: 40 }} />)

const s = StyleSheet.create({
  button: { minHeight: 46, borderRadius: look.button, borderWidth: 1.5, paddingHorizontal: 15, paddingVertical: 9, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  small: { minHeight: 44, paddingHorizontal: 11 },
  input: { minHeight: 46, borderWidth: 1.5, borderRadius: Math.min(look.button, 14), paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, fontFamily: font.body },
  eye: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  eyeShape: { width: 26, height: 17, borderWidth: 2, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  eyeLine: { position: 'absolute', width: 28, height: 4, borderBottomWidth: 1.5, transform: [{ rotate: '-40deg' }] },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, alignItems: 'center' },
  card: { borderWidth: 1.5, borderRadius: round(16), padding: 16, gap: 10 },
  panel: { borderRadius: round(14), padding: 16, gap: 10 },
  fact: { flexDirection: 'row', gap: 12 },
  tick: { flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 46, paddingVertical: 6, borderRadius: 8 },
  tickBox: { width: 26, height: 26, borderRadius: Math.min(look.button, 7), borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
})
