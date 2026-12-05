// supabase/functions/_shared/autoRegRules.ts
// ADDED (17 Nov 2026, Taj): auto-regulation v2. The rules, with no database or
// network code in here so they can be tested on their own
// (scripts/test-auto-reg-rules.ts).
//
// The old rule only looked at average RPE over four weeks. One set rated 1 to 5
// was enough to say "increase load by 5-10%", even on a treadmill walk. These
// rules look at reps against the target, need two workouts of evidence, know
// what kind of exercise it is, and give a real number.
//
// Weights in text are written as [[26kg]] so the app can show them in the
// viewer's unit (lib/autoReg.ts formatLoads).

export type LoggedSet = { weight: number | null; reps: number | null; rpe: number | null }
// One workout day for one exercise, sets in the order they were logged.
// ADDED (2 Dec 2026, Taj): `target` is the rep target that workout was done under (when the caller
// knows it), so a change of programme, block or level starts the count again. `sessionId` is the
// workout the sets were logged in, which is how the caller looks the target up.
export type WorkoutDay = { date: string; sets: LoggedSet[]; target?: string | null; sessionId?: string | null }

export type ExerciseInput = {
  exerciseId: string
  name: string
  loadType: string | null        // external_weight | bodyweight | banded | banded_external
  equipment: string[]
  cardio: boolean                // muscle_groups includes Cardiovascular
  trackingType: string | null    // reps | time | amrap
  targetReps: string | null      // "8-10", "12", "10 total", seconds for time
  targetSets: number | null
  days: WorkoutDay[]             // newest first, last 8 weeks
}

export type FlagType = 'increase_load' | 'reduce_load' | 'stalled' | 'progress_cardio' | 'skipped'

export type FlagDetails = {
  from_kg?: number
  to_kg?: number
  from?: string                  // for things that are not a weight, e.g. "20 min"
  to?: string
  target?: string
  sessions: { date: string; load_kg?: number | null; load?: string; sets: string }[]
  tali?: string
  // The programme change approving this makes (cardio time, a stalled rep
  // target). Only rows still on `from_reps` are changed.
  apply?: { reps: string; sets?: number; from_reps: string }
  // ADDED (2 Dec 2026): a heavy lift that stalled drops back in weight and keeps its reps.
  reset?: boolean
  // Keeps skipping: which workout and which weekday (1 Monday to 7 Sunday).
  title?: string
  day_number?: number
}

export type Suggestion = {
  exerciseId: string
  flagType: FlagType
  reason: string
  recommendedAdjustment: string
  details: FlagDetails
}

// What the client is told about one exercise after a workout.
export type ClientPoint = { exercise: string; kind: 'up' | 'down' | 'hold' | 'near' | 'cardio'; note: string }

const DAY_MS = 86400000
const EVIDENCE_WINDOW_DAYS = 28

export function kg(n: number): string {
  return `[[${Math.round(n * 100) / 100}kg]]`
}

// "8-10" -> {lo 8, hi 10}; "12" -> {12, 12}; "10 total" -> {10, 10}; "8–10" too.
export function parseTarget(reps: string | null | undefined): { lo: number; hi: number } | null {
  if (!reps) return null
  const t = String(reps).replace(/[–—]/g, '-').trim()
  const range = t.match(/^(\d+)\s*-\s*(\d+)/)
  if (range) {
    const lo = parseInt(range[1], 10), hi = parseInt(range[2], 10)
    if (lo > 0 && hi >= lo) return { lo, hi }
    return null
  }
  const single = t.match(/^(\d+)/)
  if (single) {
    const n = parseInt(single[1], 10)
    if (n > 0) return { lo: n, hi: n }
  }
  return null
}

function targetText(t: { lo: number; hi: number }): string {
  return t.lo === t.hi ? `${t.lo} reps` : `${t.lo} to ${t.hi} reps`
}

// ADDED (2 Dec 2026, Taj): the rules know what kind of set they are looking at. Heavy work
// (5 reps or fewer) stays heavy and low: it is never moved to a higher rep range. Everything
// else builds through its range. lib/loadCalls.ts makes the same split on the phone.
export type SetRole = 'strength' | 'build'
export function setRole(t: { lo: number; hi: number }): SetRole {
  return t.hi <= 5 ? 'strength' : 'build'
}

// "Top of the range on every set" for 8 to 10. For a single number like 3 there is no range.
function hitText(t: { lo: number; hi: number }): string {
  return t.lo === t.hi ? `All ${t.hi} reps on every set` : 'Top of the range on every set'
}

// The heaviest weight of the day and the sets done at it. Lighter sets before
// it are treated as ramp-up sets and ignored.
export function topSets(day: WorkoutDay): { weight: number; sets: LoggedSet[] } | null {
  const loaded = day.sets.filter(s => s.weight !== null && s.weight > 0 && s.reps !== null && s.reps > 0)
  if (loaded.length === 0) return null
  const weight = Math.max(...loaded.map(s => s.weight as number))
  return { weight, sets: loaded.filter(s => Math.abs((s.weight as number) - weight) < 0.01) }
}

function avgRpe(sets: LoggedSet[]): number | null {
  const r = sets.map(s => s.rpe).filter((x): x is number => x !== null && x > 0)
  return r.length ? r.reduce((a, b) => a + b, 0) / r.length : null
}

function daysBetween(a: string, b: string): number {
  return Math.abs(new Date(a).getTime() - new Date(b).getTime()) / DAY_MS
}

function shortDate(iso: string): string {
  const d = new Date(iso)
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${days[d.getUTCDay()]} ${d.getUTCDate()} ${months[d.getUTCMonth()]}`
}

function roundTo(n: number, step: number): number {
  return Math.round(n / step) * step
}

// The jump to suggest. First choice is the smallest jump this client has made on
// this exercise before (their stack or their dumbbell rack). Otherwise a
// sensible default for the equipment.
export function loadStep(ex: ExerciseInput, from: number): number {
  const weights = Array.from(new Set(
    ex.days.flatMap(d => d.sets.map(s => s.weight)).filter((w): w is number => w !== null && w > 0),
  )).sort((a, b) => a - b)
  let seen: number | null = null
  for (let i = 1; i < weights.length; i++) {
    const diff = Math.round((weights[i] - weights[i - 1]) * 100) / 100
    if (diff >= 0.5 && diff <= 10 && (seen === null || diff < seen)) seen = diff
  }
  if (seen !== null && seen <= from * 0.15) return seen

  const eq = ex.equipment.map(e => e.toLowerCase())
  const dumbbell = eq.some(e => e.includes('dumbbell') || e.includes('kettlebell'))
  if (from < 5) return 0.5
  if (from < 10) return 1
  if (dumbbell) return from < 20 ? 1 : 2.5
  return 2.5
}

function isTimed(ex: ExerciseInput): boolean {
  return ex.trackingType === 'time'
}

// Can a weight change make sense for this exercise at all?
function isLoadable(ex: ExerciseInput): boolean {
  if (ex.cardio || isTimed(ex) || ex.trackingType === 'amrap') return false
  if (ex.loadType === 'bodyweight' || ex.loadType === 'banded') return false
  return true
}

function fmtTime(seconds: number): string {
  if (seconds >= 120 && seconds % 60 === 0) return `${seconds / 60} min`
  return `${seconds} sec`
}

function nextTime(seconds: number): number {
  if (seconds >= 600) return seconds + 300          // 20 min -> 25 min
  if (seconds >= 120) return seconds + 60
  return roundTo(seconds * 1.25, 5) || seconds + 5  // 60 s -> 75 s
}

function evidenceRow(day: WorkoutDay, top: { weight: number; sets: LoggedSet[] }) {
  return { date: shortDate(day.date), load_kg: top.weight, sets: top.sets.map(s => s.reps).join(', ') }
}

// ── The rules for one exercise ───────────────────────────────────────────────

export function analyseExercise(ex: ExerciseInput, nowIso: string): Suggestion | null {
  const recent = ex.days.filter(d => daysBetween(d.date, nowIso) <= EVIDENCE_WINDOW_DAYS)
  if (recent.length < 2) return null // one workout is never enough

  // Cardio and timed work: never a weight change. Only speak up when it was
  // rated easy twice, and suggest time.
  if (ex.cardio || isTimed(ex)) {
    const [a, b] = recent
    const ra = avgRpe(a.sets), rb = avgRpe(b.sets)
    if (ra === null || rb === null || ra > 4 || rb > 4) return null
    const secs = isTimed(ex) ? parseInt(String(ex.targetReps ?? ''), 10) : NaN
    const rows = [b, a].map(d => ({ date: shortDate(d.date), load: isTimed(ex) && secs > 0 ? fmtTime(secs) : `${d.sets.length} ${d.sets.length === 1 ? 'set' : 'sets'}`, sets: 'Rated easy' }))
    if (isTimed(ex) && secs > 0) {
      const to = nextTime(secs)
      return {
        exerciseId: ex.exerciseId,
        flagType: 'progress_cardio',
        reason: `${ex.cardio ? 'Cardio' : 'Timed work'}, so no weight to add. Rated easy both times.`,
        recommendedAdjustment: `Go from ${fmtTime(secs)} to ${fmtTime(to)}`,
        details: { from: fmtTime(secs), to: fmtTime(to), target: fmtTime(secs), sessions: rows, apply: { reps: String(to), from_reps: String(secs) } },
      }
    }
    return {
      exerciseId: ex.exerciseId,
      flagType: 'progress_cardio',
      reason: 'Cardio, so no weight to add. Rated easy both times.',
      recommendedAdjustment: 'Add 5 minutes, or a little more pace or incline',
      details: { sessions: rows },
    }
  }

  if (!isLoadable(ex)) return null
  const target = parseTarget(ex.targetReps)
  if (!target) return null

  // ADDED (2 Dec 2026, Taj): only workouts done under today's rep target count. Sets of 10 from
  // an old programme say nothing about sets of 3 in a new one, so the count starts again when the
  // target changes. A day with no known target is kept, as before.
  const sameTarget = (d: WorkoutDay) => {
    if (d.target === undefined || d.target === null) return true
    const t = parseTarget(d.target)
    return !t || (t.lo === target.lo && t.hi === target.hi)
  }
  const current: WorkoutDay[] = []
  for (const d of recent) { if (!sameTarget(d)) break; current.push(d) }

  const tops = current.map(d => ({ day: d, top: topSets(d) })).filter((x): x is { day: WorkoutDay; top: { weight: number; sets: LoggedSet[] } } => x.top !== null)
  if (tops.length < 2) return null
  const [latest, previous] = tops
  const sameWeight = Math.abs(latest.top.weight - previous.top.weight) < 0.01
  const enoughSets = latest.top.sets.length >= 2 && previous.top.sets.length >= 2
  const from = latest.top.weight
  // CHANGED (2 Dec 2026): the jump is read from workouts under this rep target only. A lift that was
  // 60 kg for 10 on one programme and 70 kg for 3 on the next does not have a 10 kg jump.
  const step = loadStep({ ...ex, days: ex.days.filter(sameTarget) }, from)
  const rows = [evidenceRow(previous.day, previous.top), evidenceRow(latest.day, latest.top)]

  if (sameWeight && enoughSets) {
    const allTop = (s: LoggedSet[]) => s.every(x => (x.reps as number) >= target.hi)
    const underHalf = (s: LoggedSet[]) => s.filter(x => (x.reps as number) < target.lo).length * 2 >= s.length
    const rpeNow = avgRpe(latest.top.sets)

    // Go up: top of the range on every set, two workouts running, and not
    // rated as a maximum effort.
    if (allTop(latest.top.sets) && allTop(previous.top.sets) && (rpeNow === null || rpeNow < 9.5)) {
      const to = Math.round((from + step) * 100) / 100
      return {
        exerciseId: ex.exerciseId,
        flagType: 'increase_load',
        reason: `${hitText(target)}, two sessions running.`,
        recommendedAdjustment: `Go up to ${kg(to)}`,
        details: { from_kg: from, to_kg: to, target: targetText(target), sessions: rows },
      }
    }

    // Ease off: under the bottom of the range on at least half the sets, two
    // workouts running.
    if (underHalf(latest.top.sets) && underHalf(previous.top.sets)) {
      const drop = Math.max(step, roundTo(from * 0.05, step))
      const to = Math.round((from - drop) * 100) / 100
      if (to > 0) {
        const hard = rpeNow !== null && rpeNow >= 9
        return {
          exerciseId: ex.exerciseId,
          flagType: 'reduce_load',
          reason: `Under the bottom of the range two sessions running${hard ? `, and rated ${Math.round(rpeNow! * 10) / 10} out of 10` : ''}.`,
          recommendedAdjustment: `Ease back to ${kg(to)}`,
          details: { from_kg: from, to_kg: to, target: targetText(target), sessions: rows },
        }
      }
    }
  }

  // Stalled: the same top weight for four workouts and the reps have not moved.
  if (tops.length >= 4) {
    const four = tops.slice(0, 4)
    const same = four.every(x => Math.abs(x.top.weight - from) < 0.01)
    const total = (x: { top: { sets: LoggedSet[] } }) => x.top.sets.reduce((s, y) => s + (y.reps as number), 0)
    if (same && total(four[0]) <= total(four[3]) && four.every(x => x.top.sets.length >= 2)) {
      // CHANGED (2 Dec 2026, Taj): a heavy lift keeps its reps. It used to be given a higher rep
      // target (a stalled set of 3 became 5 to 7), which is no longer strength work. It now drops
      // back about a tenth and builds up again.
      if (setRole(target) === 'strength') {
        const to = Math.round(Math.min(Math.floor((from * 0.9) / step + 1e-6) * step, from - step) * 100) / 100
        if (to > 0) {
          return {
            exerciseId: ex.exerciseId,
            flagType: 'stalled',
            reason: 'Same weight for four sessions and the reps have not moved.',
            recommendedAdjustment: `Drop back to ${kg(to)} and build up again`,
            details: { from_kg: from, to_kg: to, target: targetText(target), reset: true, sessions: four.slice().reverse().map(x => evidenceRow(x.day, x.top)) },
          }
        }
        return null
      }
      const sets = Math.max(2, (ex.targetSets ?? latest.top.sets.length) - 1)
      const newLo = target.lo + 2
      const newHi = target.hi + (target.lo === target.hi ? 4 : 2)
      return {
        exerciseId: ex.exerciseId,
        flagType: 'stalled',
        reason: 'Same weight for four sessions and the reps have not moved.',
        recommendedAdjustment: `Change the rep target: ${sets} sets of ${newLo} to ${newHi}`,
        details: {
          from_kg: from, target: targetText(target), sessions: four.slice().reverse().map(x => evidenceRow(x.day, x.top)),
          ...(ex.targetReps ? { apply: { reps: `${newLo}-${newHi}`, sets, from_reps: ex.targetReps } } : {}),
        },
      }
    }
  }

  return null
}

// ── What to tell the client after today's workout ────────────────────────────
// `suggestion` is this exercise's suggestion (new or already waiting), if any.

// CHANGED (21 Nov 2026): `self` is for Totality Training members, who coach themselves: the new
// weight is filled in for them instead of going to a trainer.
export function clientPoint(ex: ExerciseInput, suggestion: Suggestion | null, self = false): ClientPoint | null {
  if (suggestion && self) {
    const d = suggestion.details
    switch (suggestion.flagType) {
      case 'increase_load':
        return { exercise: ex.name, kind: 'up', note: `${suggestion.reason.replace(/\.$/, '')}. Next time it goes up to ${kg(d.to_kg!)}, filled in for you.` }
      case 'reduce_load':
        return { exercise: ex.name, kind: 'down', note: `Under the range two sessions running. Next time it eases back to ${kg(d.to_kg!)}, filled in for you, so every set lands in the range again.` }
      case 'progress_cardio':
        return { exercise: ex.name, kind: 'cardio', note: d.to ? `Rated easy twice. Next time, go from ${d.from} to ${d.to}.` : 'Rated easy twice. Next time, add a little more time or pace.' }
      case 'stalled':
        // CHANGED (21 Nov 2026, Taj): with no trainer to approve it, the new rep target goes
        // straight onto the member's programme (auto-reg applies it), so say what changed.
        // ADDED (2 Dec 2026): a heavy lift drops back in weight and keeps its reps.
        if (d.reset && d.to_kg != null) {
          return { exercise: ex.name, kind: 'down', note: `Same weight and reps for four sessions. Next time it drops back to ${kg(d.to_kg)}, filled in for you, so you can build past where you got stuck. The reps stay the same.` }
        }
        if (d.apply) {
          return { exercise: ex.name, kind: 'hold', note: `Same weight and reps for four sessions, so the target changes from next time: ${d.apply.sets ? `${d.apply.sets} sets of ` : ''}${d.apply.reps.replace('-', ' to ')} reps. A new range gives you something to beat.` }
        }
        return { exercise: ex.name, kind: 'hold', note: 'Same weight and reps for four sessions. Try a different rep range, or swap in a similar exercise for a few weeks.' }
      case 'skipped':
        return null
    }
  }
  if (suggestion) {
    const d = suggestion.details
    switch (suggestion.flagType) {
      case 'increase_load':
        return { exercise: ex.name, kind: 'up', note: `${suggestion.reason.replace(/\.$/, '')}. Sent to your trainer: go up to ${kg(d.to_kg!)}.` }
      case 'reduce_load':
        return { exercise: ex.name, kind: 'down', note: `Under the range two sessions running. Sent to your trainer: ease back to ${kg(d.to_kg!)}.` }
      case 'progress_cardio':
        return { exercise: ex.name, kind: 'cardio', note: d.to ? `Rated easy twice. Sent to your trainer: go from ${d.from} to ${d.to}.` : 'Rated easy twice. Sent to your trainer: a little more time or pace.' }
      case 'stalled':
        return { exercise: ex.name, kind: 'hold', note: 'Same weight and reps for four sessions. Your trainer has been asked to change it up.' }
      case 'skipped':
        return null
    }
  }
  if (!isLoadable(ex) || ex.days.length === 0) return null
  const target = parseTarget(ex.targetReps)
  const top = topSets(ex.days[0])
  if (!target || !top || top.sets.length < 2) return null
  if (top.sets.every(s => (s.reps as number) >= target.hi)) {
    return { exercise: ex.name, kind: 'near', note: `${hitText(target)} at ${kg(top.weight)}. Do it once more and it is time to go up.` }
  }
  const last = top.sets[top.sets.length - 1]
  if ((last.reps as number) < target.lo) {
    return { exercise: ex.name, kind: 'hold', note: `Last set under ${target.lo} reps. Stay at ${kg(top.weight)} until every set ${target.lo === target.hi ? `gets all ${target.hi}` : 'is in the range'}.` }
  }
  return null
}

// ── Building workout days from raw session_logs rows ─────────────────────────

export type LogRow = { exercise_id: string | null; weight_kg: number | string | null; reps_completed: number | null; rpe: number | string | null; logged_at: string; session_id?: string | null }

// Groups rows into workout days per exercise, newest day first. `dayKey` turns a
// timestamp into the client's local calendar day.
export function groupDays(rows: LogRow[], dayKey: (iso: string) => string): Map<string, WorkoutDay[]> {
  const byExercise = new Map<string, Map<string, WorkoutDay>>()
  const ordered = rows.slice().sort((a, b) => a.logged_at.localeCompare(b.logged_at))
  for (const r of ordered) {
    if (!r.exercise_id) continue
    const key = dayKey(r.logged_at)
    let days = byExercise.get(r.exercise_id)
    if (!days) { days = new Map(); byExercise.set(r.exercise_id, days) }
    let day = days.get(key)
    if (!day) { day = { date: r.logged_at, sets: [] }; days.set(key, day) }
    if (r.session_id) day.sessionId = r.session_id
    const num = (v: number | string | null) => (v === null || v === '' ? null : Number(v))
    day.sets.push({ weight: num(r.weight_kg), reps: r.reps_completed, rpe: num(r.rpe) })
  }
  const out = new Map<string, WorkoutDay[]>()
  for (const [id, days] of byExercise) {
    out.set(id, Array.from(days.values()).sort((a, b) => b.date.localeCompare(a.date)))
  }
  return out
}

// ── Keeps skipping ───────────────────────────────────────────────────────────
// A workout that was on the programme three weeks running and not done, in
// weeks where the client did train. Lenient on purpose: a workout done on a
// different day that week counts as done, and so does any workout with the same
// name. A wrong "keeps skipping" is worse than a missed one.

export type SkipInput = {
  today: string                       // client's local day, YYYY-MM-DD
  assignedDay: string                 // local day the programme was assigned
  durationWeeks: number | null
  sessions: { id: string; name: string | null; week_number: number; day_number: number }[]
  // Monday of a calendar week -> weekday -> the programme day moved there (null = rest)
  overrides: Record<string, Record<number, number | null>>
  doneDays: Record<string, string[]>  // session id -> local days it was logged or completed
  activeDays: string[]                // local days with anything logged
}

export type SkippedSlot = { dayNumber: number; title: string; dates: string[] }

function dayNum(day: string): number {
  return Math.round(new Date(`${day}T00:00:00Z`).getTime() / DAY_MS)
}
function fromDayNum(n: number): string {
  return new Date(n * DAY_MS).toISOString().slice(0, 10)
}
function weekday(n: number): number {
  return new Date(n * DAY_MS).getUTCDay() || 7 // 1 Monday to 7 Sunday
}

export function findSkipped(inp: SkipInput): SkippedSlot | null {
  const today = dayNum(inp.today)
  const assigned = dayNum(inp.assignedDay)
  const weeks = inp.durationWeeks && inp.durationWeeks > 0 ? inp.durationWeeks : null
  if (!weeks || inp.sessions.length === 0) return null
  const active = inp.activeDays.map(dayNum)
  const near = (days: number[], d: number) => days.some(x => Math.abs(x - d) <= 3)
  const slotKey = (s: { name: string | null; day_number: number }) => (s.name ?? '').trim().toLowerCase() || `day ${s.day_number}`

  for (let wd = 1; wd <= 7; wd++) {
    // The last three of this weekday, before today.
    let d = today - 1
    while (weekday(d) !== wd) d--
    const dates = [d, d - 7, d - 14]
    let key: string | null = null
    let title = ''
    let ok = true
    for (const date of dates) {
      if (date < assigned) { ok = false; break }
      const week = Math.min(Math.floor((date - assigned) / 7) + 1, weeks)
      const monday = fromDayNum(date - (wd - 1))
      const moved = inp.overrides[monday]
      const src = moved && wd in moved ? moved[wd] : wd
      if (src === null) { ok = false; break } // a rest day that week
      const session = inp.sessions.find(s => s.week_number === week && s.day_number === src)
      if (!session) { ok = false; break }
      const k = slotKey(session)
      if (key !== null && k !== key) { ok = false; break }
      key = k
      title = (session.name ?? '').trim() || `Day ${src}`
      // Done that week, on any day, under the same name?
      const same = inp.sessions.filter(s => slotKey(s) === k)
      if (same.some(s => near((inp.doneDays[s.id] ?? []).map(dayNum), date))) { ok = false; break }
      // Did they train at all that week? If not, this is not "skipping one workout".
      if (!near(active, date)) { ok = false; break }
    }
    if (ok && key !== null) return { dayNumber: wd, title, dates: dates.slice().reverse().map(fromDayNum) }
  }
  return null
}

export function skippedSuggestion(slot: SkippedSlot, firstName: string): Omit<Suggestion, 'exerciseId'> {
  const label = (day: string) => {
    const d = new Date(`${day}T00:00:00Z`)
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    return `${days[d.getUTCDay()]} ${d.getUTCDate()} ${months[d.getUTCMonth()]}`
  }
  return {
    flagType: 'skipped',
    reason: 'Missed three weeks in a row. Other workouts were done in those weeks.',
    recommendedAdjustment: `Check in with ${firstName} about ${slot.title}`,
    details: { title: slot.title, day_number: slot.dayNumber, sessions: slot.dates.map(d => ({ date: label(d), load: slot.title, sets: 'Missed' })) },
  }
}
