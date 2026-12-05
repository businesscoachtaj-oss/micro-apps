import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { usePurchaseListener } from '../src/pro'
import UpdateGate from '../src/UpdateGate' // ADDED (6 Dec 2026): updates install on open, like the main apps

export default function Layout() {
  usePurchaseListener()
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
      <UpdateGate />
    </SafeAreaProvider>
  )
}
