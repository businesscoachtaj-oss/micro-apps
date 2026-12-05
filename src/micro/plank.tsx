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
  // CHANGED (5 Dec 2026): when the holds differ (a side plank day, or a hold stopped early), the seconds held in all.
  headline: (p) => (p.sets.every((x) => x.amount === p.sets[0]?.amount && !x.each)
    ? [String(p.sets[0]?.amount ?? 0), `second holds, ${p.sets.length} of them`]
    : [String(p.sets.reduce((s, x) => s + x.amount * (x.each ? 2 : 1), 0)), `seconds held over ${p.sets.length} holds`]),
}
export default function App() { return <ChallengeApp def={def} /> }
