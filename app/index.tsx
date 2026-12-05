// The app. Which one is set at build time (see metro.config.js: '@current').
import React from 'react'
import { View } from 'react-native'
import Main from '@current'
import { NavRoot, T } from '../src/kit'
import { Onboarding, useNeedsOnboarding } from '../src/onboarding'

// ADDED (5 Dec 2026, Taj): the first open shows the welcome and setup (src/onboarding.tsx).
function First() {
  const [need, done] = useNeedsOnboarding()
  if (need === null) return <View style={{ flex: 1, backgroundColor: T.bg }} />
  return need ? <Onboarding onDone={done} /> : <Main />
}

export default function Index() {
  return <NavRoot><First /></NavRoot>
}
