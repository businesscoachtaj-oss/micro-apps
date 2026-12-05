// app/+not-found.tsx
// ADDED (6 Dec 2026): any link the app doesn't know goes back to where the person was (or home), never
// Expo's dark "Unmatched Route" page.
import { useEffect } from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { T } from '../src/kit'

export default function NotFound() {
  useEffect(() => {
    if (router.canGoBack()) router.back()
    else router.replace('/')
  }, [])
  return <View style={{ flex: 1, backgroundColor: T.bg }} />
}
