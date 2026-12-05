// 30 Day Arms Challenge. ADDED (5 Dec 2026, Taj: build the apps from the Leap Fitness comparison; Leap's Arm
// Workout has 50M+ downloads). Bodyweight arm work at home: dips off a chair or bench, close grip push-ups and
// pike push-ups for the triceps and shoulders, and arm circles. Two rounds a day that build over 30 days, with
// a rest day each week. Free: all 30 days of the easier version. Plus: the standard and harder versions
// (the harder one moves up to diamond and elevated pike push-ups). Every move has a 3D demo in the library.
import React from 'react'
import { ChallengeApp, isRest, scale, type ChallengeDef, type Level, type Part } from '../engine/challenge'

const PUSH: Record<Level, string> = { easier: 'Close Grip Push Up', standard: 'Close Grip Push Up', harder: 'Diamond Push Up' }
const PIKE: Record<Level, string> = { easier: 'Pike Push-Up', standard: 'Pike Push-Up', harder: 'Elevated Pike Push-Up' }
const def: ChallengeDef = {
  title: 'Arms', unit: 'sets',
  demo: { easier: 'Bench Dips', standard: 'Bench Dips', harder: 'Diamond Push Up' },
  day: (d, level) => {
    if (isRest(d)) return { rest: true, sets: [] }
    const round: Part[] = [
      { move: 'Bench Dips', amount: scale(8 + Math.round(d * 0.45), level), unit: 'reps' },
      { move: PUSH[level], amount: scale(5 + Math.round(d * 0.35), level), unit: 'reps' },
      { move: PIKE[level], amount: scale(4 + Math.round(d * 0.3), level), unit: 'reps' },
      { move: 'Arm Circles', amount: 30 + Math.round(d), unit: 'secs' },
    ]
    return { rest: false, sets: [...round, ...round], note: level === 'easier' ? 'Two rounds. Do the push-ups from your knees if you need to.' : 'Two rounds of four moves.' }
  },
  headline: (p) => [String(p.sets.length), 'sets'],
}
export default function App() { return <ChallengeApp def={def} /> }
