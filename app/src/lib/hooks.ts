import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { api } from './api'

export const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.')

/** Loads data while a screen is in front, and refreshes it every few seconds when `every` is set. */
export function useLoad<T>(path: string | null, every?: number) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const wanted = useRef(path)
  const count = useRef(0)
  /** Use a newer answer, and ignore any older one still on its way. */
  const put = useCallback((d: T) => { count.current++; setData(d); setError('') }, [])
  const load = useCallback(async () => {
    if (!path) return
    const n = ++count.current
    try { const d = await api<T>('GET', path); if (n === count.current && wanted.current === path) { setData(d); setError('') } }
    catch (e) { if (n === count.current && wanted.current === path) setError(messageOf(e)) }
  }, [path])
  useEffect(() => { if (wanted.current !== path) { wanted.current = path; setData(null); setError('') } }, [path])
  useFocusEffect(useCallback(() => {
    void load()
    const again = AppState.addEventListener('change', s => { if (s === 'active') void load() })
    const timer = every ? setInterval(() => { if (AppState.currentState !== 'background') void load() }, every) : undefined
    return () => { clearInterval(timer); again.remove() }
  }, [load, every]))
  return { data, error, load, put }
}

/** Runs one action at a time and keeps its error message. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const running = useRef(false)
  const run = useCallback(async (work: () => Promise<unknown>) => {
    if (running.current) return false
    running.current = true; setBusy(true); setError('')
    try { await work(); return true } catch (e) { setError(messageOf(e)); return false } finally { running.current = false; setBusy(false) }
  }, [])
  return { busy, error, run, setError }
}
