// 30 Day Abs Challenge. Four core moves a day that build over 30 days, with a new mix each week.
// CHANGED (5 Dec 2026): flutter and scissor kicks in place of lying leg raises, which have no 3D demo yet.
import React from 'react'
import { ChallengeApp, isRest, scale, type ChallengeDef, type Part } from '../engine/challenge'

const WEEKS: [string, string, string, string][] = [
  ['Crunch', 'Flutter Kicks', 'Plank', 'Bicycle Crunch'],
  ['Reverse Crunch', 'Dead Bug', 'Side Plank', 'Bicycle Crunch'],
  ['Crunch', 'Hollow Hold', 'Plank', 'Mountain Climbers'],
  ['V-Up', 'Scissor Kicks', 'Side Plank', 'Bicycle Crunch'],
  ['V-Up', 'Hollow Hold', 'Plank', 'Mountain Climbers'],
]
const TIMED = ['Plank', 'Side Plank', 'Hollow Hold', 'Mountain Climbers', 'Flutter Kicks', 'Scissor Kicks']
const def: ChallengeDef = {
  title: 'Abs', unit: 'moves',
  demo: { easier: 'Crunch', standard: 'Crunch', harder: 'V-Up' },
  day: (d, level) => {
    if (isRest(d)) return { rest: true, sets: [] }
    const moves = WEEKS[Math.floor((d - 1) / 7)]
    const sets: Part[] = moves.map((m) => TIMED.includes(m)
      ? { move: m, amount: scale(20 + d * 1.5, level), unit: 'secs', each: m === 'Side Plank' }
      : { move: m, amount: scale(10 + Math.round(d * 0.8), level), unit: 'reps', each: m === 'Bicycle Crunch' || m === 'Dead Bug' })
    return { rest: false, sets }
  },
  headline: (p) => [String(p.sets.length), 'moves'],
}
export default function App() { return <ChallengeApp def={def} /> }
