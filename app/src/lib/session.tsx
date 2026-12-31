import type { Me } from '@cook/shared'
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { ApiError, api, setToken, whenSignedOut } from './api'
import { readToken, saveToken } from './store'

interface Session {
  me: Me | null
  /** False until we know whether someone is signed in. */
  ready: boolean
  setMe(me: Me): void
  enter(r: { token: string; me: Me }): Promise<void>
  replaceToken(token: string): Promise<void>
  leave(): Promise<void>
}
const Context = createContext<Session | null>(null)
export const useSession = () => useContext(Context)!

export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null)
  const [ready, setReady] = useState(false)
  const forget = useCallback(async () => { setToken(null); setMe(null); await saveToken(null) }, [])
  useEffect(() => {
    whenSignedOut(() => void forget())
    let live = true, timer: ReturnType<typeof setTimeout>
    const open = async () => {
      const t = await readToken().catch(() => null)
      setToken(t)
      if (t) {
        try { const m = await api<Me>('GET', '/me'); if (live) setMe(m) }
        // Offline is not signed out: keep the sign-in and try again.
        catch (e) { if (live && e instanceof ApiError && e.status !== 401) timer = setTimeout(open, 3000) }
      }
      if (live) setReady(true)
    }
    void open()
    return () => { live = false; clearTimeout(timer) }
  }, [forget])
  const value = useMemo<Session>(() => ({
    me, ready, setMe,
    async enter(r) { setToken(r.token); setMe(r.me); await saveToken(r.token) },
    async replaceToken(t) { setToken(t); await saveToken(t) },
    async leave() { await api('POST', '/logout').catch(() => {}); await forget() },
  }), [me, ready, forget])
  return <Context.Provider value={value}>{children}</Context.Provider>
}
