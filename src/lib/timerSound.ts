// lib/timerSound.ts
// ADDED (22 Nov 2026): the rest timer chime, on expo-audio. expo-av (which played it before) is gone
// from Expo SDK 55 on, so the three session screens now load the chime through this file. It hands
// back the same four calls those screens already used, so the screens themselves barely change.
// Phone only: callers skip it on web, the same as before.
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio'
import { sleepIsActive } from './sleep'

export type TimerSound = {
  setPositionAsync: (seconds: number) => Promise<unknown>
  playAsync: () => Promise<unknown>
  stopAsync: () => Promise<unknown>
  unloadAsync: () => Promise<unknown>
}

// ADDED (5 Dec 2026, Taj): micro apps. A list of end sounds to pick from (free in Gym Timer). Chime is the
// same file as the main apps; the rest are plain tones made for these apps. 'none' buzzes only.
export const TIMER_SOUNDS: { id: string; name: string; file: number | null }[] = [
  { id: 'chime', name: 'Chime', file: require('../../assets/sounds/timer-complete.mp3') },
  { id: 'beep', name: 'Beep beep', file: require('../../assets/sounds/timer-beep.mp3') },
  { id: 'three', name: 'Three beeps', file: require('../../assets/sounds/timer-three.mp3') },
  { id: 'bell', name: 'Bell', file: require('../../assets/sounds/timer-bell.mp3') },
  { id: 'boxing', name: 'Boxing bell', file: require('../../assets/sounds/timer-boxing.mp3') },
  { id: 'gong', name: 'Gong', file: require('../../assets/sounds/timer-gong.mp3') },
  { id: 'whistle', name: 'Whistle', file: require('../../assets/sounds/timer-whistle.mp3') },
  { id: 'buzzer', name: 'Buzzer', file: require('../../assets/sounds/timer-buzzer.mp3') },
  { id: 'ping', name: 'Soft ping', file: require('../../assets/sounds/timer-ping.mp3') },
  { id: 'none', name: 'Buzz only', file: null },
]

export async function loadTimerSound(id = 'chime'): Promise<TimerSound> {
  // Play with the silent switch on, and let the member's own music keep playing under the chime.
  // expo-audio resets every setting it is not given, so leave the mode alone while sleep sounds
  // are running (they need their lock screen setting kept).
  if (!sleepIsActive()) {
    await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' }).catch(() => {})
  }
  const file = (TIMER_SOUNDS.find((x) => x.id === id) ?? TIMER_SOUNDS[0]).file ?? TIMER_SOUNDS[0].file!
  const player: AudioPlayer = createAudioPlayer(file)
  return {
    setPositionAsync: (seconds: number) => player.seekTo(seconds),
    playAsync: async () => { player.play() },
    stopAsync: async () => { player.pause() },
    unloadAsync: async () => { player.remove() },
  }
}
