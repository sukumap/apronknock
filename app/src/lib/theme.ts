import { RethinkSans_400Regular, RethinkSans_600SemiBold, RethinkSans_800ExtraBold } from '@expo-google-fonts/rethink-sans'
import { useColorScheme, useWindowDimensions } from 'react-native'

/** The look of the whole app: leaf green, tomato red and round corners. `saffron` is the color that calls for attention. Today it is the tomato red. */
const light = {
  bg: '#ffffff', ink: '#14281b', soft: '#4c6153', line: '#cfddd1', field: '#eaf5e3', card: '#ffffff',
  act: '#1d6a39', onAct: '#ffffff', saffron: '#cf3a1d', onSaffron: '#ffffff', bad: '#b3261e', star: '#b86a00', mine: '#1d6a39', onMine: '#ffffff',
  bar: '#ffffff', hero: '#dcf0cf', onHero: '#124a27',
}
const dark: typeof light = {
  bg: '#0f1a13', ink: '#eaf5e6', soft: '#a9bfae', line: '#2f4636', field: '#1a2b20', card: '#15231a',
  act: '#8fd694', onAct: '#0c2413', saffron: '#ff8a6b', onSaffron: '#2b0d05', bad: '#ff9a8c', star: '#ffc04d', mine: '#2a6b42', onMine: '#ffffff',
  bar: '#0f1a13', hero: '#173522', onHero: '#dcf0cf',
}
export const useTheme = () => (useColorScheme() === 'dark' ? dark : light)
export const useWide = (at = 820) => useWindowDimensions().width >= at
export const fontFiles = { RethinkSans_400Regular, RethinkSans_600SemiBold, RethinkSans_800ExtraBold }
export const font = { body: 'RethinkSans_400Regular', medium: 'RethinkSans_600SemiBold', head: 'RethinkSans_800ExtraBold' }
/** Corner sizes, for pictures and cards and for the smaller things. */
export const corner = { card: 20, small: 17, button: 24, field: 14 }
