// lib/repMax.ts
// ADDED (22 Nov 2026, Taj: a rep max calculator, "as accurate and extensive as possible").
// Pure maths, no React, shared by Totality, Totality Training and (as a copy) the website tool.
//
// How it stays honest:
//  - Seven published formulas are run (Epley, Brzycki, Lombardi, Mayhew, O'Conner, Wathan, Lander).
//    The answer shown is the middle (median) of them and the spread is shown as a range, because
//    no single formula is right for every lifter or lift.
//  - "Reps left in the tank" (reps in reserve) are added to the reps done before estimating, so a
//    set that was not taken to failure is not treated as a max effort.
//  - Confidence drops as reps go up: the formulas agree closely up to about 5 reps and drift
//    apart past 10.
//  - A single is the weight itself.
// The app's PB flags (components/client/history/historyData.ts epley1rm) are left as they are.

export type FormulaKey = 'epley' | 'brzycki' | 'lombardi' | 'mayhew' | 'oconner' | 'wathan' | 'lander'

/** How many times heavier a one rep max is than a weight lifted for `r` reps to failure. */
export const FORMULAS: { key: FormulaKey; name: string; factor: (r: number) => number }[] = [
  { key: 'epley', name: 'Epley', factor: (r) => 1 + r / 30 },
  { key: 'brzycki', name: 'Brzycki', factor: (r) => 36 / (37 - Math.min(r, 36)) },
  { key: 'lombardi', name: 'Lombardi', factor: (r) => Math.pow(r, 0.1) },
  { key: 'mayhew', name: 'Mayhew', factor: (r) => 100 / (52.2 + 41.9 * Math.exp(-0.055 * r)) },
  { key: 'oconner', name: "O'Conner", factor: (r) => 1 + r / 40 },
  { key: 'wathan', name: 'Wathan', factor: (r) => 100 / (48.8 + 53.8 * Math.exp(-0.075 * r)) },
  { key: 'lander', name: 'Lander', factor: (r) => 100 / (101.3 - 2.67123 * Math.min(r, 36)) },
]

export const MAX_REPS = 30
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }

/** The blended factor for `r` reps to failure: 1 for a single, otherwise the median of the seven. */
export function blendFactor(r: number): number {
  if (r <= 1) return 1
  return median(FORMULAS.map((f) => f.factor(r)))
}

export type Confidence = 'high' | 'good' | 'rough' | 'low'
export function confidenceFor(effectiveReps: number): Confidence {
  if (effectiveReps <= 5) return 'high'
  if (effectiveReps <= 10) return 'good'
  if (effectiveReps <= 15) return 'rough'
  return 'low'
}
export const CONFIDENCE_TEXT: Record<Confidence, { label: string; note: string }> = {
  high: { label: 'High confidence', note: 'Sets of 5 or fewer give the closest estimate.' },
  good: { label: 'Good estimate', note: 'Close for most lifters. A heavier set of 3 to 5 would tighten it.' },
  rough: { label: 'Rough estimate', note: 'Above 10 reps the formulas drift apart. Treat this as a guide.' },
  low: { label: 'Low confidence', note: 'Past 15 reps this is endurance more than strength. Test with a heavier set.' },
}

export type Estimate = {
  oneRepMax: number; low: number; high: number
  effectiveReps: number; confidence: Confidence
  byFormula: { key: FormulaKey; name: string; value: number }[]
}

/** Estimated one rep max from a set. `repsInReserve` is how many more reps were left (0 = to failure). */
export function estimate(weight: number, reps: number, repsInReserve = 0): Estimate | null {
  if (!(weight > 0) || !(reps >= 1) || reps + repsInReserve > MAX_REPS) return null
  const r = Math.round(reps) + Math.max(0, Math.round(repsInReserve))
  const byFormula = FORMULAS.map((f) => ({ key: f.key, name: f.name, value: r <= 1 ? weight : weight * f.factor(r) }))
  const vals = byFormula.map((x) => x.value)
  return { oneRepMax: weight * blendFactor(r), low: Math.min(...vals), high: Math.max(...vals), effectiveReps: r, confidence: confidenceFor(r), byFormula }
}

/** The weight to load for `reps` with `repsInReserve` left, from a one rep max. */
export function weightFor(oneRepMax: number, reps: number, repsInReserve = 0): number {
  return oneRepMax / blendFactor(Math.max(1, reps + repsInReserve))
}
/** Share of a one rep max (0 to 1) that `reps` to failure works out to. */
export const shareFor = (reps: number) => 1 / blendFactor(reps)
/** Roughly how many reps to failure a share of the max allows (for the percentage table). */
export function repsAtShare(share: number): number {
  for (let r = 1; r <= MAX_REPS; r++) if (shareFor(r + 1) < share) return r
  return MAX_REPS
}

/** Plates for one side of the bar, heaviest first. Returns null when the weight is under the bar. */
export function platesPerSide(total: number, bar: number, plates: number[]): { plates: number[]; loaded: number } | null {
  if (total < bar) return null
  let left = (total - bar) / 2
  const out: number[] = []
  for (const p of [...plates].sort((a, b) => b - a)) while (left >= p - 1e-9) { out.push(p); left -= p }
  return { plates: out, loaded: bar + out.reduce((a, b) => a + b, 0) * 2 }
}
export const KG_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]
export const LB_PLATES = [45, 35, 25, 10, 5, 2.5]
export const roundTo = (v: number, step: number) => Math.round(v / step) * step
/** ADDED (22 Nov 2026, Taj: "each hand"): the usual dumbbell rack. kg: 1 to 10 in ones, then 2.5 steps
 *  to 60. lb: 5 to 120 in fives. Returns the closest one to a target weight for one hand. */
export const KG_DUMBBELLS = [...Array.from({ length: 10 }, (_, i) => i + 1), ...Array.from({ length: 20 }, (_, i) => 12.5 + i * 2.5)]
export const LB_DUMBBELLS = Array.from({ length: 24 }, (_, i) => 5 + i * 5)
export const nearestDumbbell = (target: number, rack: number[]) => rack.reduce((best, d) => (Math.abs(d - target) < Math.abs(best - target) ? d : best), rack[0])

// ── Where you stand (ADDED 22 Nov 2026, Taj) ────────────────────────────────────────────────────
// One rep max as a multiple of body weight, against five levels for the four main barbell lifts.
// These are the widely used rule of thumb multiples (a 1 times body weight bench is "novice to
// intermediate" and so on). They are a general guide, NOT a ranking against other lifters: the
// percentile tables on sites like Strength Level are their own licensed data and are not copied
// here (checked 22 Nov 2026). The screen says so. If we license data or build our own from
// Totality logs later, only STANDARDS below changes.
export type StandLift = 'squat' | 'bench' | 'deadlift' | 'press'
export type Sex = 'male' | 'female'
export const STAND_LIFTS: { key: StandLift; name: string; match: RegExp }[] = [
  { key: 'squat', name: 'Squat', match: /squat/i },
  { key: 'bench', name: 'Bench press', match: /bench/i },
  { key: 'deadlift', name: 'Deadlift', match: /deadlift/i },
  { key: 'press', name: 'Overhead press', match: /overhead press|shoulder press|military press/i },
]
export const LEVELS = ['Beginner', 'Novice', 'Intermediate', 'Advanced', 'Elite'] as const
const STANDARDS: Record<Sex, Record<StandLift, number[]>> = {
  male: { squat: [0.75, 1.25, 1.5, 2.25, 2.75], bench: [0.5, 0.75, 1.25, 1.75, 2.0], deadlift: [1.0, 1.5, 2.0, 2.5, 3.0], press: [0.35, 0.55, 0.8, 1.1, 1.4] },
  female: { squat: [0.5, 0.75, 1.25, 1.5, 2.0], bench: [0.25, 0.5, 0.75, 1.0, 1.5], deadlift: [0.5, 1.0, 1.25, 1.75, 2.5], press: [0.2, 0.35, 0.5, 0.75, 1.0] },
}
export type Standing = { ratio: number; level: number; levelName: string; marks: { name: string; weight: number }[]; next: { name: string; weight: number; gap: number } | null; position: number }
/** Where a one rep max sits. `level` is -1 when under Beginner. `position` is 0 to 1 along the bar. */
export function standing(oneRepMax: number, bodyWeight: number, sex: Sex, lift: StandLift): Standing | null {
  if (!(oneRepMax > 0) || !(bodyWeight > 0)) return null
  const t = STANDARDS[sex][lift], ratio = oneRepMax / bodyWeight
  let level = -1
  for (let i = 0; i < t.length; i++) if (ratio >= t[i]) level = i
  const marks = t.map((m, i) => ({ name: LEVELS[i], weight: m * bodyWeight }))
  const next = level < t.length - 1 ? { name: LEVELS[level + 1], weight: marks[level + 1].weight, gap: marks[level + 1].weight - oneRepMax } : null
  // Even spacing between levels so the bar reads the same for every lift.
  const lo = level < 0 ? 0 : t[level], hi = level < t.length - 1 ? t[level + 1] : t[level] * 1.15
  const within = Math.min(1, Math.max(0, (ratio - lo) / (hi - lo)))
  return { ratio, level, levelName: level < 0 ? 'Getting started' : LEVELS[level], marks, next, position: Math.min(1, (level + 1 + within) / (t.length + 0)) }
}
