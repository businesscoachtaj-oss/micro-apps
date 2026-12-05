// 30 Day Squat Challenge. Total squats build from about 45 to 185 over 30 days, in 4 sets.
// CHANGED (5 Dec 2026): the harder version was goblet squats (a dumbbell at home, and 250 loaded squats a day by
// the end); it is now bodyweight squats with a two second pause at the bottom.
import React from 'react'
import { ChallengeApp, isRest, scale, splitReps, type ChallengeDef } from '../engine/challenge'

const MOVE = { easier: 'Bodyweight Squat', standard: 'Bodyweight Squat', harder: 'Bodyweight Squat' } as const
const def: ChallengeDef = {
  title: 'Squats', unit: 'squats',
  demo: { easier: 'Bodyweight Squat', standard: 'Bodyweight Squat', harder: 'Bodyweight Squat' },
  day: (d, level) => {
    if (isRest(d)) return { rest: true, sets: [] }
    const total = scale(40 + d * 5, level)
    return { rest: false, sets: splitReps(total).map((n) => ({ move: MOVE[level], amount: n, unit: 'reps' })), note: level === 'easier' ? 'Squat down to a chair and stand back up if you need to.' : level === 'harder' ? 'Pause for two seconds at the bottom of every squat.' : undefined }
  },
  headline: (p) => [String(p.sets.reduce((s, x) => s + x.amount, 0)), 'squats'],
}
export default function App() { return <ChallengeApp def={def} /> }
