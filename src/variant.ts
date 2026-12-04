// src/variant.ts: which app this build is. Set by APP_VARIANT at build time (app.config.js).
// The review build (no APP_VARIANT) shows any of the 20 with ?app=<id> in the address.
import Constants from 'expo-constants'
import { Platform } from 'react-native'
import { appById, APPS, type MicroApp } from './apps'

const built = String((Constants.expoConfig?.extra as any)?.app ?? 'review')
export const IS_REVIEW = built === 'review'

function pick(): string {
  if (!IS_REVIEW) return built
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const q = new URLSearchParams(window.location.search).get('app')
    if (q && appById(q)) return q
  }
  return APPS[0].id
}

export const APP_ID = pick()
export const APP: MicroApp = appById(APP_ID)!

/** Review build only: ?pro=1 shows the paid version. */
export const REVIEW_PRO = IS_REVIEW && Platform.OS === 'web' && typeof window !== 'undefined'
  && new URLSearchParams(window.location.search).get('pro') === '1'
