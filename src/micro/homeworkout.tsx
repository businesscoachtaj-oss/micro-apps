// Home Workout by Totality: Totality Training's no equipment and bodyweight programmes (no equipment, bodyweight burn, bodyweight upper lower, bodyweight health guidelines).
// ADDED (5 Dec 2026, Taj: build the apps from the Leap Fitness comparison). The same plan engine as Push Pull
// Legs: the whole plan free, with Training's workout screen; Plus adds how hard to push each set, new weights
// after every workout and sets that change with recovery. Warm-ups and swaps follow the plan's kit.
import React from 'react'
import DATA from '../data/programmes_homeworkout.json'
import { PlanApp, type Prog } from '../engine/plan'

export default function App() {
  return <PlanApp programmes={DATA as unknown as Prog[]} title="Home Workout" />
}
