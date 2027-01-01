import { APP_NAME } from '@cook/shared'
import type { AnyRole } from '@cook/shared'
import { Link, Redirect, useFocusEffect, usePathname } from 'expo-router'
import type { Href } from 'expo-router'
import Head from 'expo-router/head'
import { useCallback, useRef, useState } from 'react'
import type { ComponentRef, ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNotices } from '../lib/notices'
import { useSession } from '../lib/session'
import { font, useTheme, useWide } from '../lib/theme'
import { Mark } from './Mark'
import { T, Waiting } from './ui'

const LINKS: Record<AnyRole | 'guest', { href: Href; label: string }[]> = {
  guest: [{ href: '/cooks', label: 'Find a cook' }, { href: '/how-it-works', label: 'How it works' }, { href: '/login', label: 'Sign in' }, { href: '/signup', label: 'Join' }],
  client: [{ href: '/cooks', label: 'Find a cook' }, { href: '/visits', label: 'Visits' }, { href: '/account', label: 'Account' }],
  cook: [{ href: '/visits', label: 'Visits' }, { href: '/hours', label: 'Hours' }, { href: '/profile', label: 'Profile' }, { href: '/approval', label: 'Approval' }, { href: '/account', label: 'Account' }],
  admin: [{ href: '/admin', label: 'Team' }, { href: '/account', label: 'Account' }],
}

function Nav({ bottom }: { bottom?: boolean }) {
  const { me } = useSession(), path = usePathname(), c = useTheme()
  return (
    <View role="navigation" aria-label="Main" style={bottom ? s.tabs : s.links}>
      {LINKS[me?.role ?? 'guest'].map(l => {
        const here = path === l.href || path.startsWith(`${String(l.href)}/`)
        return (
          <Link key={l.label} href={l.href} asChild>
            <Pressable role="link" aria-current={here ? 'page' : undefined} style={StyleSheet.flatten([bottom ? s.tab : s.link, { borderColor: here ? (bottom ? c.act : c.saffron) : 'transparent' }])}>
              <T bold maxFontSizeMultiplier={bottom ? 1.3 : undefined} size={bottom ? 'small' : 'body'} color={c.ink} numberOfLines={1}>{l.label}</T>
            </Pressable>
          </Link>
        )
      })}
    </View>
  )
}

/** Leads to the alerts, with the number of new ones. */
function Bell() {
  const { me } = useSession(), n = useNotices().data?.unread ?? 0, here = usePathname() === '/alerts', c = useTheme()
  if (!me) return null
  return <Link href="/alerts" asChild><Pressable role="link" aria-current={here ? 'page' : undefined} style={StyleSheet.flatten([s.link, { flexDirection: 'row', alignItems: 'center', gap: 7, borderColor: here ? c.saffron : 'transparent' }])}>
    <T bold>Alerts</T>{n ? <View style={{ backgroundColor: c.saffron, borderRadius: 11, minWidth: 22, height: 22, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' }}><T bold size="small" maxFontSizeMultiplier={1.2} color={c.onSaffron}>{n > 99 ? '99+' : n}</T></View> : null}
  </Pressable></Link>
}

const FOOT: { href: Href; label: string }[] = [{ href: '/ideas', label: 'Meal ideas' }, { href: '/how-it-works', label: 'How it works' }, { href: '/benefits', label: 'Benefits' }, { href: '/faq', label: 'Questions and answers' }, { href: '/cook-with-us', label: 'Cook with us' }, { href: '/contact', label: 'Contact' }, { href: '/privacy', label: 'Privacy' }, { href: '/terms', label: 'Terms' }, { href: '/credits', label: 'Photo credits' }]
const Footer = () => {
  const c = useTheme()
  return <View role="contentinfo" style={{ borderTopWidth: 1.5, borderColor: c.line, marginTop: 26, paddingTop: 8, flexDirection: 'row', flexWrap: 'wrap', columnGap: 24 }}>{FOOT.map(l => <Link key={l.label} href={l.href} asChild><Pressable role="link" style={{ minHeight: 44, justifyContent: 'center' }}><T soft size="small" style={{ textDecorationLine: 'underline' }}>{l.label}</T></Pressable></Link>)}</View>
}

let opened = false
/**
 * On the website, a new screen leaves the keyboard and the screen reader on the link of the old one.
 * This moves them to the new content, so its title is read out. The first screen is left to the browser.
 */
function useMainFocus() {
  const main = useRef<ComponentRef<typeof ScrollView>>(null)
  const go = useCallback(() => { (main.current?.getScrollableNode() as HTMLElement | undefined)?.focus({ preventScroll: true }) }, [])
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'web') return
    if (!opened) { opened = true; return }
    const timer = setTimeout(() => { const on = document.activeElement; if (!on || on === document.body || !on.checkVisibility()) go() }, 60)
    return () => clearTimeout(timer)
  }, [go]))
  return { main, go }
}
/** The first stop for the Tab key. It shows only while it has the focus. */
function Skip({ go }: { go(): void }) {
  const [on, setOn] = useState(false), c = useTheme()
  return <Pressable role="button" onPress={go} onFocus={() => setOn(true)} onBlur={() => setOn(false)} style={{ position: 'absolute', zIndex: 9, left: 12, top: on ? 6 : -200, backgroundColor: c.saffron, borderRadius: 10, padding: 11 }}><T bold color={c.onSaffron}>Skip to the content</T></Pressable>
}

interface Props { title: string; children: ReactNode; full?: ReactNode; foot?: ReactNode; narrow?: boolean; /** Leaves out the links at the end. */ bare?: boolean; role?: AnyRole | AnyRole[] }
/** Every screen: the bar at the top, the links, and the content. `role` limits who can open it. */
export function Page({ title, children, full, foot, narrow, bare, role }: Props) {
  const c = useTheme(), wide = useWide(), edge = useSafeAreaInsets(), { me, ready } = useSession(), { main, go } = useMainFocus()
  const roles = role ? [role].flat() : null
  if (roles && ready && !me) return <Redirect href="/login" />
  if (roles && me && !roles.includes(me.role)) return <Redirect href="/" />
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {Platform.OS === 'web' ? <Head><title>{`${title} | ${APP_NAME}`}</title></Head> : null}
      {Platform.OS === 'web' ? <Skip go={go} /> : null}
      <View role="banner" style={{ backgroundColor: c.bar, paddingTop: edge.top, borderBottomWidth: 1, borderColor: c.line }}>
        <View style={s.bar}>
          <Link href="/" asChild><Pressable role="link" aria-label={`${APP_NAME}, home`} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 9 }}><Mark /><T bold color={c.onHero} style={{ fontSize: 21, lineHeight: 26, fontFamily: font.head }}>{APP_NAME}</T></Pressable></Link>
          <View style={{ flexDirection: 'row', gap: 4 }}>{wide ? <Nav /> : null}<Bell /></View>
        </View>
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={main} role="main" {...(Platform.OS === 'web' ? { 'aria-label': title, tabIndex: -1, style: { outlineStyle: 'none' } as object } : {})} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 40 }}>
          {full}
          <View style={[s.content, narrow && { maxWidth: 560 }]}>{roles && !me ? <Waiting error="" retry={() => {}} /> : children}{bare ? null : <Footer />}</View>
        </ScrollView>
        {foot}
      </KeyboardAvoidingView>
      {wide ? null : <View style={{ borderTopWidth: 1.5, borderColor: c.line, paddingBottom: edge.bottom }}><Nav bottom /></View>}
    </View>
  )
}
const s = StyleSheet.create({
  bar: { width: '100%', maxWidth: 1120, alignSelf: 'center', paddingHorizontal: 18, minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  links: { flexDirection: 'row', gap: 4 },
  link: { paddingHorizontal: 12, minHeight: 56, justifyContent: 'center', borderBottomWidth: 4, borderTopWidth: 4, borderTopColor: 'transparent' },
  tabs: { flexDirection: 'row' },
  tab: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderTopWidth: 4 },
  content: { width: '100%', maxWidth: 1120, alignSelf: 'center', paddingHorizontal: 18, paddingTop: 26, gap: 18 },
})
