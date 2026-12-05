// src/engine/voice.ts: the voice coach. ADDED (5 Dec 2026, Taj said yes to the Leap Fitness comparison:
// Leap's plans talk you through each move). Says the move and its time when it starts, counts down the last
// three seconds, calls rest and what is next, and says when you are done. Free, on by default, switched off
// in Settings. Australian English voice where the phone has one.
// expo-speech is a native module that only builds made after 5 Dec 2026 carry. Older builds that get this
// as a phone update can't load it, so every call checks first and stays quiet (the beeps still play).
import { Platform } from 'react-native'
import { getValue } from '../store'

let mod: typeof import('expo-speech') | null | undefined
function speech() {
  if (mod !== undefined) return mod
  if (Platform.OS === 'web') return (mod = null)
  try { mod = require('expo-speech') as typeof import('expo-speech') } catch { mod = null }
  return mod
}

/** True when this build has the voice (Settings only shows the switch then). */
export const hasVoice = () => !!speech()
export const voiceOn = () => getValue<boolean>('voice', true)

export function say(text: string) {
  const s = speech()
  if (!s || !voiceOn()) return
  try { s.stop().catch(() => {}); s.speak(text, { language: 'en-AU', rate: 1.0 }) } catch {}
}
export function quiet() { try { speech()?.stop().catch(() => {}) } catch {} }

/** "30s" or a number of seconds -> "30 seconds"; "2 each side" stays as it is. */
export function spoken(amount: string, secs?: number) {
  if (secs) return secs >= 60 && secs % 60 === 0 ? `${secs / 60} minute${secs === 60 ? '' : 's'}` : `${secs} seconds`
  return amount.replace(/(\d+)\s*s\b/, '$1 seconds')
}

/** Count down out loud: call with the seconds left on each tick. */
let lastCount = -1
export function countdown(left: number, running: boolean) {
  if (!running) { lastCount = -1; return }
  if (left <= 3 && left >= 1 && left !== lastCount) { lastCount = left; say(String(left)) }
  if (left > 3) lastCount = -1
}
