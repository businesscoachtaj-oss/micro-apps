// 30 Day Plank Challenge. Three holds a day, building from about 20 seconds to nearly 2 minutes.
import React from 'react'
import { ChallengeApp, isRest, scale, type ChallengeDef } from '../engine/challenge'

const MOVE = { easier: 'Plank on your knees', standard: 'Plank', harder: 'RKC Plank' } as const
const def: ChallengeDef = {
  title: 'Plank', unit: 'seconds',
  demo: { easier: 'Plank', standard: 'Plank', harder: 'RKC Plank' },
  day: (d, level) => {
    if (isRest(d)) return { rest: true, sets: [] }
    const secs = scale(20 + d * 3, level)
    const side = d % 3 === 0 && d > 3
    return { rest: false, sets: side
      ? [{ move: MOVE[level], amount: secs, unit: 'secs' }, { move: 'Side Plank', amount: Math.round(secs / 2), unit: 'secs', each: true }, { move: MOVE[level], amount: secs, unit: 'secs' }]
      : [1, 2, 3].map(() => ({ move: MOVE[level], amount: secs, unit: 'secs' as const })) }
  },
  headline: (p) => [String(p.sets[0]?.amount ?? 0), `second holds, ${p.sets.length} of them`],
}
export default function App() { return <ChallengeApp def={def} /> }
