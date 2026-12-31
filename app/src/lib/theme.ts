import { useColorScheme, useWindowDimensions } from 'react-native'

const light = {
  bg: '#ffffff', ink: '#2a0f28', soft: '#6b5169', line: '#dccfda', field: '#f6eef5', card: '#ffffff',
  act: '#451741', onAct: '#ffffff', saffron: '#ffc531', onSaffron: '#2a0f28', bad: '#b52a17', star: '#c97a00', mine: '#451741',
}
const dark: typeof light = {
  bg: '#1c0b1b', ink: '#f8eef6', soft: '#c9afc6', line: '#533050', field: '#2d142b', card: '#261024',
  act: '#ffc531', onAct: '#2a0f28', saffron: '#ffc531', onSaffron: '#2a0f28', bad: '#ff8a75', star: '#ffc531', mine: '#6b2f65',
}
export const AUBERGINE = '#451741'
export const useTheme = () => (useColorScheme() === 'dark' ? dark : light)
export const useWide = (at = 820) => useWindowDimensions().width >= at
export const font = { body: 'Figtree_400Regular', medium: 'Figtree_600SemiBold', head: 'Gabarito_700Bold' }
