// The app. Which one is set at build time (see metro.config.js: '@current').
import React from 'react'
import { View } from 'react-native'
import Main from '@current'
import { NavRoot, T } from '../src/kit'
import { Onboarding, useNeedsOnboarding } from '../src/onboarding'
import { Tour } from '../src/tour'

// ADDED (5 Dec 2026, Taj): the first open shows the welcome and setup (src/onboarding.tsx).
function First() {
  const [need, done] = useNeedsOnboarding()
  if (need === null) return <View style={{ flex: 1, backgroundColor: T.bg }} />
  // ADDED (12 Dec 2026, Taj): the little tour of the main screen, once, straight after the welcome (src/tour.tsx).
  return need ? <Onboarding onDone={done} /> : <><Main /><Tour /></>
}

export default function Index() {
  return <NavRoot><First /></NavRoot>
}
