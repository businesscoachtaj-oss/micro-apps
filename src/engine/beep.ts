// A chime and a buzz when a timer ends (phone only).
import { Platform } from 'react-native'
import { loadTimerSound, type TimerSound } from '../lib/timerSound'
import { getValue } from '../store'

let loaded: { id: string; sound: Promise<TimerSound> } | null = null
/** Buzz and play the end sound the person picked in Gym Timer (Chime unless they changed it). */
export async function beep(id = getValue<string>('sound', 'chime')) {
  if (Platform.OS === 'web') return
  try {
    const H = require('expo-haptics') as typeof import('expo-haptics')
    H.notificationAsync(H.NotificationFeedbackType.Success).catch(() => {})
    if (id === 'none') return
    if (!loaded || loaded.id !== id) {
      loaded?.sound.then((s) => s.unloadAsync()).catch(() => {})
      loaded = { id, sound: loadTimerSound(id) }
    }
    const s = await loaded.sound
    await s.setPositionAsync(0)
    await s.playAsync()
  } catch { /* sound is optional */ }
}
export function tap() {
  if (Platform.OS === 'web') return
  try { const H = require('expo-haptics') as typeof import('expo-haptics'); H.impactAsync(H.ImpactFeedbackStyle.Light).catch(() => {}) } catch {}
}
/** Keeps the screen on while a timer or workout is running. */
export function setAwake(on: boolean) {
  if (Platform.OS === 'web') return
  try {
    const K = require('expo-keep-awake') as typeof import('expo-keep-awake')
    if (on) K.activateKeepAwakeAsync('micro').catch(() => {})
    else K.deactivateKeepAwake('micro').catch?.(() => {})
  } catch {}
}
