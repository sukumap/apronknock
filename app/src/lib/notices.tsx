import type { Notices } from '@cook/shared'
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AppState, Platform } from 'react-native'
import { api } from './api'
import { useSession } from './session'

const Context = createContext<{ data: Notices | null; load(): Promise<void> }>({ data: null, load: async () => {} })
export const useNotices = () => useContext(Context)
const EVERY = 30_000

/** Whether this browser can show alerts: yes, no, or not asked yet. Phones need the apps from the stores for that. */
export const popups = (): NotificationPermission | 'none' => (Platform.OS === 'web' && typeof Notification !== 'undefined' ? Notification.permission : 'none')
/** Shows a new alert outside the page. Only works while the website is open in a tab. */
function popUp(text: string, path: string) {
  if (popups() !== 'granted') return
  // Chrome on Android refuses this way of showing one.
  try { const n = new Notification(text, { tag: path }); n.onclick = () => { window.focus(); location.assign(path) } } catch { /* the Alerts page has it */ }
}

/** Looks for new alerts, also while the website is in a hidden tab. */
export function NoticesProvider({ children }: { children: ReactNode }) {
  const { me } = useSession(), id = me?.id, [data, setData] = useState<Notices | null>(null), newest = useRef<number | null>(null)
  const load = useCallback(async () => {
    const d = await api<Notices>('GET', '/me/notices').catch(() => null)
    if (!d?.list) return
    const top = d.list[0]?.id ?? 0
    if (newest.current !== null && typeof document !== 'undefined' && document.hidden) for (const n of d.list.filter(n => n.id > newest.current! && !n.seen && n.phone).slice(0, 3)) popUp(n.text, n.path)
    newest.current = top
    setData(d)
  }, [])
  useEffect(() => {
    newest.current = null; setData(null)
    if (id === undefined) return
    void load()
    const timer = setInterval(() => { if (Platform.OS === 'web' || AppState.currentState === 'active') void load() }, EVERY)
    return () => clearInterval(timer)
  }, [id, load])
  return <Context.Provider value={{ data: id === undefined ? null : data, load }}>{children}</Context.Provider>
}
