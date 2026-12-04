// 30 Day Push-up Challenge. Total reps build from about 20 to 90 over 30 days, split into 4 sets.
import React from 'react'
import { ChallengeApp, isRest, scale, splitReps, type ChallengeDef } from '../engine/challenge'

const MOVE = { easier: 'Kneeling Push-Up', standard: 'Push-Up', harder: 'Push-Up' } as const
const def: ChallengeDef = {
  title: 'Push-ups', unit: 'push-ups',
  demo: { easier: 'Kneeling Push-Up', standard: 'Push-Up', harder: 'Push-Up' },
  day: (d, level) => {
    if (isRest(d)) return { rest: true, sets: [] }
    if (d === 30) return { rest: false, sets: [{ move: MOVE[level], amount: scale(40, level), unit: 'reps' }], note: 'Test day: as many good push-ups as you can in one set, up to your target.' }
    const total = scale(20 + Math.round(d * 2.4), level)
    return { rest: false, sets: splitReps(total).map((n) => ({ move: MOVE[level], amount: n, unit: 'reps' })) }
  },
  headline: (p) => [String(p.sets.reduce((s, x) => s + x.amount, 0)), 'push-ups'],
}
export default function App() { return <ChallengeApp def={def} /> }
