import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { NoticesProvider } from '../lib/notices'
import { SessionProvider } from '../lib/session'
import { fontFiles, useTheme } from '../lib/theme'

void SplashScreen.preventAutoHideAsync().catch(() => {})

export default function Layout() {
  const c = useTheme()
  const [loaded, failed] = useFonts(fontFiles)
  const show = loaded || !!failed
  useEffect(() => { if (show) void SplashScreen.hideAsync().catch(() => {}) }, [show])
  if (!show) return null
  return (
    <SafeAreaProvider>
      <SessionProvider><NoticesProvider>
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />
      </NoticesProvider></SessionProvider>
    </SafeAreaProvider>
  )
}
