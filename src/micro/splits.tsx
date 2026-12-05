// 30 Day Splits Challenge. ADDED (5 Dec 2026, Taj: build the apps from the Leap Fitness comparison; Leap's
// Splits Training has 50M+ downloads). Daily stretching towards the front and side splits, using stretches
// from Training's mobility routines that have 3D demos: front split days (hip flexors, couch stretch, pigeon,
// hamstrings) and side split days (butterfly, pancake, Cossack squats, lateral lunges), with longer holds as
// the days go on and a rest day each week. It says "towards" the splits: how far anyone gets in 30 days
// varies, so the app promises the work, not the result.
// Free: all 30 days of the easier version (shorter holds). Plus: the standard and harder versions.
import React from 'react'
import { ChallengeApp, isRest, type ChallengeDef, type Level, type Part } from '../engine/challenge'

const HOLD: Record<Level, [number, number]> = { easier: [20, 45], standard: [30, 60], harder: [40, 90] } // day 1 to day 30, seconds
const REPS: Record<Level, [number, number]> = { easier: [4, 8], standard: [6, 10], harder: [8, 12] }
const at = ([a, b]: [number, number], d: number, round = 5) => Math.round((a + ((b - a) * (d - 1)) / 29) / round) * round || round
const def: ChallengeDef = {
  title: 'Splits', unit: 'stretches',
  demo: { easier: 'Hip Flexor Stretch Kneeling', standard: 'Hip Flexor Stretch Kneeling', harder: 'Couch Stretch' },
  day: (d, level) => {
    if (isRest(d)) return { rest: true, sets: [] }
    const hold = at(HOLD[level], d), reps = at(REPS[level], d, 1)
    const front = (d - Math.floor(d / 7)) % 2 === 1 // alternate by stretching day, so a rest day doesn't put two of a kind together
    const sets: Part[] = front
      ? [
          { move: 'Hip Flexor Stretch Kneeling', amount: hold, unit: 'secs', each: true },
          { move: 'Standing Hamstring Stretch', amount: hold, unit: 'secs', each: true },
          { move: 'Pigeon Pose', amount: hold, unit: 'secs', each: true },
          { move: level === 'easier' ? 'Hip Flexor Stretch Kneeling' : 'Couch Stretch', amount: hold, unit: 'secs', each: true },
        ]
      : [
          { move: 'Lateral Lunge', amount: reps, unit: 'reps', each: true },
          { move: 'Butterfly Stretch', amount: hold, unit: 'secs' },
          { move: 'Cossack Squat', amount: reps, unit: 'reps', each: true },
          { move: 'Pancake Stretch', amount: hold, unit: 'secs' },
        ]
    return { rest: false, sets, note: front ? 'Front split day. Ease into each stretch and breathe out as you sink.' : 'Side split day. Ease into each stretch and breathe out as you sink.' }
  },
  headline: (p) => [String(p.sets.length), 'stretches'],
}
export default function App() { return <ChallengeApp def={def} /> }
