import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { SessionProvider } from '../lib/session'
import { look, useTheme } from '../lib/theme'

void SplashScreen.preventAutoHideAsync().catch(() => {})

export default function Layout() {
  const c = useTheme()
  const [loaded, failed] = useFonts(look.files)
  const show = loaded || !!failed
  useEffect(() => { if (show) void SplashScreen.hideAsync().catch(() => {}) }, [show])
  if (!show) return null
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <StatusBar style={look.bar.ink === '#ffffff' || look.bar.ink === '#f4eee4' ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />
      </SessionProvider>
    </SafeAreaProvider>
  )
}
