import { Platform, useColorScheme, useWindowDimensions } from 'react-native'
import { LOOKS } from './looks'
import type { Look, LookName } from './looks'

/** The look everyone gets. To change it for good, put another name from looks.ts here. */
const LOOK: LookName = 'aubergine'
/** For comparing looks on the website only: localStorage.setItem('look', 'market'), then load the page again. */
const tried = () => { try { return Platform.OS === 'web' && typeof localStorage !== 'undefined' ? localStorage.getItem('look') : null } catch { return null } }
const wanted = tried()
export const look: Look = LOOKS[wanted && wanted in LOOKS ? (wanted as LookName) : LOOK]

export const useTheme = () => (useColorScheme() === 'dark' ? look.dark ?? look.light : look.light)
export const useWide = (at = 820) => useWindowDimensions().width >= at
export const font = look.fonts
/** A corner size, written for the first look and scaled to the one in use. */
export const round = (size: number) => Math.round((size * look.round) / 14)
