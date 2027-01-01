import type { Me } from '@cook/shared'
import Constants from 'expo-constants'
import { Platform } from 'react-native'

/** Where the server is. Phone builds for real use set EXPO_PUBLIC_API_URL. */
function findServer() {
  const set = process.env.EXPO_PUBLIC_API_URL
  if (set) return set.replace(/\/$/, '')
  if (Platform.OS === 'web') return __DEV__ ? 'http://localhost:3000' : ''
  // While developing, the server runs on the same computer as Expo.
  const host = Constants.expoConfig?.hostUri?.split(':')[0]
  return `http://${host ?? 'localhost'}:3000`
}
const SERVER = findServer()
/** The address of the website, for links people send to each other. */
export const siteUrl = () => SERVER || (Platform.OS === 'web' ? location.origin : '')
export const photoUrl = (id: string) => `${SERVER}/api/photos/${id}`

/** What the server answers after a sign-in. With only a `ticket` it still wants the second code. */
export interface SignedIn { token: string; me: Me }
export type SignIn = SignedIn | { ticket: string }

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

let token: string | null = null
let onSignedOut = () => {}
export const setToken = (t: string | null) => { token = t }
export const whenSignedOut = (f: () => void) => { onSignedOut = f }

export async function api<T>(method: 'GET' | 'POST' | 'PUT' | 'PATCH', path: string, body?: object): Promise<T> {
  let r: Response
  const sent = token
  try {
    r = await fetch(`${SERVER}/api${path}`, {
      method, headers: { ...(sent ? { Authorization: `Bearer ${sent}` } : {}), ...(method === 'GET' ? {} : { 'Content-Type': 'application/json' }) },
      ...(method === 'GET' ? {} : { body: JSON.stringify(body ?? {}) }),
    })
  } catch { throw new ApiError(0, 'You seem to be offline. Check your connection and try again.') }
  const data = await r.json().catch(() => null)
  if (!r.ok) {
    if (r.status === 401 && sent && sent === token) onSignedOut()
    throw new ApiError(r.status, data?.error ?? 'Something went wrong. Try again.')
  }
  return data as T
}
