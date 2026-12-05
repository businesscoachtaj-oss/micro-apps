// src/engine/autoreg.ts: what happens next after a workout, worked out on the phone with Totality
// Training's own rules (src/lib/autoRegRules.ts and src/lib/volumeRules.ts are copies of livewell
// supabase/functions/_shared/autoRegRules.ts and volumeRules.ts, unchanged). In Training these run on
// the server for a member with no trainer; here they run on the phone against the workouts saved on it.
//   Weights: up, eased back or reset, and filled in for you next time.
//   Sets: after "How did that feel?", a muscle group gets one set more or less from the next workout.
// (Taj, 5 Dec 2026: Session Complete should have the same breakdowns as Training.)
import INFO from '../data/exercise_info.json'
import { analyseExercise, clientPoint, type ClientPoint, type ExerciseInput, type WorkoutDay } from '../lib/autoRegRules'
import { clampSets, decide, muscleGroup, pickExercise, type MuscleRating, type PlanRow } from '../lib/volumeRules'
import { getValue, setValue } from '../store'

/** The exercise library's details (the same rows Training reads), bundled so they work offline. */
export type ExInfo = { m?: string[]; e?: string[]; c?: string[]; f?: string; w?: string; r?: string }
export const exInfo = (name: string): ExInfo | undefined => (INFO as Record<string, ExInfo>)[name]

type DoneSet = { kg: number; reps: number; rpe?: number | null }
type Ex = { name: string; sets: DoneSet[]; planned?: number; target?: string | null }
type Sess = { id: string; day: string; title: string; exercises: Ex[] }

/** What the rules have changed for the workouts to come. */
export type Adjust = {
  nextKg: Record<string, number>      // filled in next time
  reps: Record<string, string>        // a new rep target after a stall
  sets: Record<string, number>        // + or - sets from "How did that feel?"
  done: string[]                      // changes already made, so the same one is not made twice
}
const EMPTY: Adjust = { nextKg: {}, reps: {}, sets: {}, done: [] }
export const getAdjust = () => ({ ...EMPTY, ...getValue<Adjust>('autoreg', EMPTY) })

function loadType(i?: ExInfo) {
  const e = (i?.e ?? []).map((x) => x.toLowerCase())
  if (e.length && e.every((x) => x.includes('bodyweight') || x === 'none')) return 'bodyweight'
  if (e.length && e.every((x) => x.includes('band'))) return 'banded'
  return 'external_weight'
}

/** Training's "What happens next" for this workout. Also saves the new weights and rep targets. */
export function reviewSession(s: Sess, history: Sess[]): ClientPoint[] {
  const adjust = getAdjust()
  const all = [s, ...history.filter((h) => h.id !== s.id)]
  const now = new Date().toISOString()
  let points: ClientPoint[] = []
  for (const e of s.exercises) {
    if (!e.sets.length) continue
    const i = exInfo(e.name)
    const days: WorkoutDay[] = all.flatMap((x) => x.exercises.filter((y) => y.name === e.name && y.sets.length).map((y) => ({
      date: `${x.day}T12:00:00`, target: y.target ?? null, sessionId: x.id,
      sets: y.sets.map((z) => ({ weight: z.kg || null, reps: z.reps, rpe: z.rpe ?? null })),
    }))).sort((a, b) => b.date.localeCompare(a.date))
    const ex: ExerciseInput = {
      exerciseId: e.name, name: e.name, loadType: loadType(i), equipment: i?.e ?? [], cardio: (i?.m ?? []).includes('Cardiovascular'),
      trackingType: 'reps', targetReps: e.target ?? null, targetSets: e.planned ?? null, days,
    }
    let sug = analyseExercise(ex, now)
    if (sug) {
      const key = `${e.name}|${sug.flagType}|${sug.details.from_kg ?? ''}|${sug.details.from ?? ''}`
      if (adjust.done.includes(key)) sug = null
      else {
        adjust.done = [...adjust.done.slice(-300), key]
        if (sug.details.to_kg != null) adjust.nextKg[e.name] = sug.details.to_kg
        if (sug.details.apply?.reps) adjust.reps[e.name] = sug.details.apply.reps
      }
    }
    const p = clientPoint(ex, sug, true)
    if (p) points.push(p)
  }
  setValue('autoreg', adjust, EMPTY)
  const rank = { up: 0, down: 0, cardio: 0, near: 1, hold: 1 } as const
  points = points.sort((a, b) => rank[a.kind] - rank[b.kind]).slice(0, 5)
  return points
}

/** The weight to fill in, once. Called when a workout starts. */
export function takeNextKg(name: string): number | null {
  const a = getAdjust()
  return a.nextKg[name] ?? null
}
export function clearNextKg(names: string[]) {
  const a = getAdjust()
  const nextKg = { ...a.nextKg }
  names.forEach((n) => delete nextKg[n])
  setValue('autoreg', { ...a, nextKg }, EMPTY)
}

/** The plan's sets and reps with the changes above. */
export function adjusted<T extends { name: string; sets: number; reps: string }>(items: T[]): T[] {
  const a = getAdjust()
  return items.map((it) => ({ ...it, sets: a.sets[it.name] ? clampSets(it.sets + a.sets[it.name]) : it.sets, reps: a.reps[it.name] ?? it.reps }))
}

// ── How did that feel? ───────────────────────────────────────────────────────────────────────────
export type Muscle = { muscle: string; sets: number; exercises: string[] }
export type VolumeResult = { muscle: string; change: number; exercise: string | null; from: number | null; to: number | null; reason: string }

/** The muscle groups to ask about: the same as Training (2 sets or more of a group in the workout). */
export function musclesFor(s: Sess): Muscle[] {
  const out: Muscle[] = []
  for (const e of s.exercises) {
    if (!e.sets.length) continue
    const m = muscleGroup(exInfo(e.name)?.m)
    if (!m) continue
    const sets = e.planned ?? e.sets.length
    const x = out.find((y) => y.muscle === m)
    if (x) { x.sets += sets; x.exercises.push(e.name) } else out.push({ muscle: m, sets, exercises: [e.name] })
  }
  return out.filter((m) => m.sets >= 2)
}

export function applyVolume(s: Sess, ratings: MuscleRating[]): VolumeResult[] {
  const a = getAdjust()
  const plan: PlanRow[] = s.exercises.filter((e) => e.sets.length).map((e, i) => ({ exerciseId: e.name, name: e.name, muscle: muscleGroup(exInfo(e.name)?.m), sets: e.planned ?? e.sets.length, order: i }))
  const results: VolumeResult[] = []
  for (const r of ratings) {
    const d = decide(r)
    let change: number = d.change, reason = d.reason, from: number | null = null, to: number | null = null
    let pick: PlanRow | null = null
    if (change !== 0) {
      pick = pickExercise(plan, r.muscle, change as 1 | -1)
      if (!pick) {
        reason = change === 1 ? 'It did not push you, but this muscle is already at the most sets we go to in one workout.' : 'A set would come off, but every exercise here is already at the fewest sets.'
        change = 0
      } else {
        from = pick.sets; to = clampSets(pick.sets + change)
        a.sets[pick.name] = (a.sets[pick.name] ?? 0) + (to - from)
      }
    }
    results.push({ muscle: r.muscle, change, exercise: pick?.name ?? null, from, to, reason })
  }
  setValue('autoreg', a, EMPTY)
  return results
}
