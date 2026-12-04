// Upper Lower by Totality: Totality Training's Upper Lower plans. Week 1 free, the whole plan with the upgrade.
import React from 'react'
import DATA from '../data/programmes_upperlower.json'
import { PlanApp, type Prog } from '../engine/plan'

export default function App() {
  return <PlanApp programmes={DATA as unknown as Prog[]} title="Upper Lower" />
}
