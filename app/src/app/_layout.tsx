import { Figtree_400Regular, Figtree_600SemiBold } from '@expo-google-fonts/figtree'
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { NoticesProvider } from '../lib/notices'
import { SessionProvider } from '../lib/session'
import { useTheme } from '../lib/theme'

void SplashScreen.preventAutoHideAsync().catch(() => {})

export default function Layout() {
  const c = useTheme()
  const [loaded, failed] = useFonts({ Figtree_400Regular, Figtree_600SemiBold, Gabarito_700Bold })
  const show = loaded || !!failed
  useEffect(() => { if (show) void SplashScreen.hideAsync().catch(() => {}) }, [show])
  if (!show) return null
  return (
    <SafeAreaProvider>
      <SessionProvider><NoticesProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />
      </NoticesProvider></SessionProvider>
    </SafeAreaProvider>
  )
}
