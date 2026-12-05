// supabase/functions/_shared/volumeRules.ts
// ADDED (21 Nov 2026, Taj): sets that adjust themselves, for Totality Training.
//
// Auto-regulation already moves the weight (autoRegRules.ts). This moves the number of sets,
// week to week, from how each muscle group felt. After a workout the member rates each muscle
// group they trained (soreness since last time, the pump, how hard it felt). From that, next
// week that muscle gets one set added, held, or one set taken off.
//
// These are plain rules, the same for everyone, with no database or network code in here so
// they can be tested on their own (scripts/test-volume-rules.ts). No AI decides a set count.

export type Soreness = 0 | 1 | 2 | 3   // never sore, healed well before, healed just in time, still sore
export type Pump = 0 | 1 | 2           // low, moderate, great
export type Workload = 0 | 1 | 2 | 3   // easy, pretty good, pushed my limits, too much
export type MuscleRating = { muscle: string; soreness: Soreness; pump: Pump; workload: Workload }

// One exercise as planned in the workout that was just done.
export type PlanRow = { exerciseId: string; name: string; muscle: string | null; sets: number; order: number }

export const MIN_SETS = 2            // never take an exercise below this
export const MAX_SETS = 6            // or above this
export const MAX_MUSCLE_SETS = 12    // most sets for one muscle group in one workout

// The exercise library's first muscle, folded into the groups a member is asked about.
const GROUPS: Record<string, string> = {
  Chest: 'Chest',
  Back: 'Back', Lats: 'Back', 'Upper Back': 'Back', Traps: 'Back', Erectors: 'Back',
  Shoulders: 'Shoulders',
  Quads: 'Quads', Quadriceps: 'Quads', Legs: 'Quads', Adductors: 'Quads',
  Hamstrings: 'Hamstrings',
  Glutes: 'Glutes', Abductors: 'Glutes',
  Calves: 'Calves',
  Biceps: 'Biceps', Forearms: 'Biceps',
  Triceps: 'Triceps',
  Core: 'Core', Obliques: 'Core',
}
// Full Body, Cardiovascular, Hip Flexors and Neck are left out: no set changes from those.
export function muscleGroup(muscleGroups: string[] | null | undefined): string | null {
  const first = (muscleGroups ?? [])[0]
  return first ? GROUPS[first] ?? null : null
}

export type Decision = { change: -1 | 0 | 1; reason: string }

export function decide(r: MuscleRating): Decision {
  if (r.soreness === 3) return { change: -1, reason: 'Still sore when you trained it again, so one set comes off to let it recover.' }
  if (r.workload === 3) return { change: -1, reason: 'That was too much, so one set comes off.' }
  const recovered = r.soreness <= 1
  const underDone = r.workload === 0 || (r.workload === 1 && r.pump === 0)
  if (recovered && underDone) return { change: 1, reason: 'You recovered easily and it did not push you, so one set goes on.' }
  return { change: 0, reason: 'That is about right, so the sets stay as they are.' }
}

/**
 * Which exercise the set goes on or comes off. Adding goes to the exercise for that muscle with
 * the fewest sets (the later one when they are level). Taking off comes from the last exercise
 * for that muscle that can spare one, so the big lift at the start is the last thing to change.
 * Null when the limits say no.
 */
export function pickExercise(rows: PlanRow[], muscle: string, change: -1 | 1): PlanRow | null {
  const mine = rows.filter(r => r.muscle === muscle)
  if (mine.length === 0) return null
  if (change === 1) {
    if (mine.reduce((n, r) => n + r.sets, 0) >= MAX_MUSCLE_SETS) return null
    const ok = mine.filter(r => r.sets < MAX_SETS)
    if (!ok.length) return null
    return ok.slice().sort((a, b) => a.sets - b.sets || b.order - a.order)[0]
  }
  const ok = mine.filter(r => r.sets > MIN_SETS)
  if (!ok.length) return null
  return ok.slice().sort((a, b) => b.order - a.order)[0]
}

export const clampSets = (n: number) => Math.max(MIN_SETS, Math.min(MAX_SETS, n))
