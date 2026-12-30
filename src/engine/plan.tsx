// src/engine/plan.tsx: the four plan apps (Push Pull Legs, Upper Lower, Full Body, Strength).
// The plans are Totality Training's own programmes for that split (lib/trainingProgrammes.json),
// so a person who upgrades to Training carries on with the same plan. Week 1 is free.
import React, { useState } from 'react'
import { Spot } from '../spots'
import { Text, TouchableOpacity, View } from 'react-native'
import ROUTINES from '../data/routines.json'
import SWAPS from '../data/swaps.json'
import INFO from '../data/exercise_info.json'
import { useStore } from '../store'
import { Back, BigLink, Button, C, Card, Chip, H, Header, Icon, Label, MenuRow, ON, P, Row, Screen, T, TINT, Tali, UpgradeCard, lift, tint, useNav } from '../kit'
import { addDays, dayKey, niceDay } from '../day'
import { TaliWorkoutCelebration, type PbRow } from './celebrate'
import { Settings, useUpgrade } from '../common'
import { usePro } from '../pro'
import { lastFor, rirText, saveVolume, WorkoutScreen, type Item, type Session } from './workout'
import { adjusted, applyVolume, musclesFor } from './autoreg'

export type Prog = {
  key: string; name: string; days: number; level: string; weeks: number; minutes: number; blurb: string; goal: string
  progression: string | null; weekly: { rir: Record<string, number> }[]
  sessions: { name: string; focus: string; items: Item[] }[]; blocks: { from: number; sessions: { name: string; focus: string; items: Item[] }[] }[]
  kit?: string | null // Training's kit: gym, none, dumbbells (the home and dumbbell apps)
}
type Progress = { key: string; week: number; done: number[] } // done = session indexes finished this week

const LEVELS = ['Beginner', 'Intermediate', 'Advanced']
// ADDED (5 Dec 2026, Home Workout, Dumbbell Workout and Glutes): Training's kit rules (livewell lib/kitAllows.ts).
// A home or dumbbell plan warms up with Training's quick 5 minute warm-up (no rower, bike or band), and only
// suggests swaps that fit its kit, so a home plan never offers a barbell.
const HOME = ['Bodyweight', 'Wall', 'Chair', 'Step', 'Towel', 'Doorframe']
const KIT_ALLOWS: Record<string, string[] | null> = { gym: null, none: HOME, dumbbells: [...HOME, 'Dumbbell', 'Bench'] }
const homeKit = (kit?: string | null) => !!kit && kit !== 'gym'
/** Whether an exercise can be done with this kit: everything it needs is in the kit, or the kit's own plans use it. */
function fitsFor(kit: string | null | undefined, programmes: Prog[]): ((n: string) => boolean) | undefined {
  const allow = kit ? KIT_ALLOWS[kit] : null
  if (!allow) return undefined
  const own = new Set(programmes.filter((p) => p.kit === kit).flatMap((p) => [...p.sessions, ...p.blocks.flatMap((b) => b.sessions)].flatMap((x) => x.items.map((i) => i.name))))
  return (n: string) => {
    if (own.has(n)) return true
    const eq: string[] = (INFO as any)[n]?.e ?? []
    if (!eq.length) return false
    return eq.every((e) => allow.includes(e)) || (kit === 'dumbbells' && eq.includes('Dumbbell') && eq.every((e) => allow.includes(e) || e === 'Kettlebell'))
  }
}
function swapsFor(fits: ((n: string) => boolean) | undefined): Record<string, string[]> {
  const all = SWAPS as Record<string, string[]>
  if (!fits) return all
  return Object.fromEntries(Object.entries(all).map(([k, v]) => [k, v.filter(fits)]).filter(([, v]) => v.length))
}
const warmupFor = (s: { name: string; focus: string }, kit?: string | null) => {
  if (homeKit(kit)) {
    const q = (ROUTINES as any).warmups.find((r: any) => r.key === 'wu-quick')
    return q ? { ...q, moves: q.moves.filter((m: any) => !/band/i.test(m.name)) } : null
  }
  const t = `${s.name} ${s.focus}`
  const key = /legs|lower|squat|deadlift|glute|hamstring|quad/i.test(t) && !/upper|push|pull|press|chest|back/i.test(t) ? 'wu-lower'
    : /upper|push|pull|chest|back|shoulder|bench|press|row/i.test(t) && !/legs|lower|squat/i.test(t) ? 'wu-upper' : 'wu-full'
  return (ROUTINES as any).warmups.find((r: any) => r.key === key) ?? null
}
// The week strip has room for a short name only: "Push", "Upper A". Anything longer shows "Day n".
const stripLabel = (name: string, i: number) => {
  const short = name.replace(/^(Full Body|Day) /, '')
  return short.length <= 8 ? short : `Day ${i + 1}`
}
const STREAK = '#F59E0B' // the same amber as Nutrition's logging streak
const SUCCESS = '#2ECC71'
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const mini = { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: T.bg, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 12, marginTop: 8 } as const
const miniText = { fontSize: 13, fontWeight: '700', color: T.ink, flexShrink: 1 } as const
const tonnes = (kg: number) => (kg >= 1000 ? `${(kg / 1000).toFixed(1)} t` : `${Math.round(kg)} kg`)
function Pill({ text, colour = C, bg = TINT }: { text: string; colour?: string; bg?: string }) {
  return <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}><Text style={{ fontSize: 11, fontWeight: '800', color: colour, letterSpacing: 0.4 }}>{text}</Text></View>
}
/** The same week numbers as Training's Home (lib/training.ts loadWeekStats), from the workouts on this phone. */
function weekStats(history: Session[]) {
  const today = dayKey()
  const todayNum = new Date().getDay() || 7
  const monday = addDays(today, 1 - todayNum)
  const mondayOf = (key: string) => { const [y, m, d] = key.split('-').map(Number); const n = new Date(y, m - 1, d).getDay() || 7; return addDays(key, 1 - n) }
  const thisWeek = history.filter((x) => x.day >= monday)
  const doneDays = [...new Set(thisWeek.map((x) => { const [y, m, d] = x.day.split('-').map(Number); return new Date(y, m - 1, d).getDay() || 7 }))]
  const weeks = new Set(history.map((x) => mondayOf(x.day)))
  let streakWeeks = 0
  let cursor = weeks.has(monday) ? monday : addDays(monday, -7)
  while (weeks.has(cursor)) { streakWeeks++; cursor = addDays(cursor, -7) }
  const vol = (list: Session[]) => list.reduce((n, x) => n + x.exercises.reduce((m, e) => m + e.sets.reduce((k, z) => k + z.kg * z.reps, 0), 0), 0)
  const volumeKg = Math.round(vol(thisWeek))
  const sameTimeLastWeek = addDays(today, -7)
  const last = Math.round(vol(history.filter((x) => x.day >= addDays(monday, -7) && x.day <= sameTimeLastWeek)))
  const volChange = last > 0 ? Math.round(((volumeKg - last) / last) * 100) : null
  const sets = thisWeek.reduce((n, x) => n + x.exercises.reduce((m, e) => m + e.sets.length, 0), 0)
  return { todayNum, doneDays, streakWeeks, volumeKg, volChange, sets }
}

export function sessionsFor(p: Prog, week: number) {
  const block = [...p.blocks].sort((a, b) => b.from - a.from).find((b) => b.from <= week)
  return block ? block.sessions : p.sessions
}

export function PlanApp({ programmes, title }: { programmes: Prog[]; title: string }) {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [progress, setProgress] = useStore<Progress | null>('progress', null)
  const [history] = useStore<Session[]>('sessions', [])
  // FIX (5 Dec 2026): load last time's sets from the phone, so weights fill in and new bests are worked
  // out against everything before (getValue only sees what a useStore has loaded).
  useStore<Record<string, unknown>>('last', {})
  useStore<Record<string, unknown>>('autoreg', {}) // Training's weight and set changes (engine/autoreg.ts)
  const prog = programmes.find((p) => p.key === progress?.key)
  const fits = React.useMemo(() => fitsFor(prog?.kit, programmes), [prog?.kit, programmes])
  const swaps = React.useMemo(() => swapsFor(fits), [fits])
  if (!prog || !progress) return <Choose programmes={programmes} title={title} onPick={(key) => setProgress({ key, week: 1, done: [] })} />

  const sessions = sessionsFor(prog, progress.week)
  const next = sessions.findIndex((_, i) => !progress.done.includes(i))
  const weekDone = next === -1
  const locked = false // the whole plan, warm-ups and swaps are free, as in Training's workout screen (Taj, 5 Dec 2026). Plus = how hard to push, new weights, set changes
  const s = sessions[weekDone ? 0 : next]
  const rir = pro ? prog.weekly[progress.week - 1]?.rir ?? null : null

  const stats = weekStats(history)
  const doneToday = history[0]?.day === dayKey()
  const left = sessions.length - progress.done.length
  const taliLine = !history.length ? 'Your first workout is ready. Pick weights that feel easy and learn the moves.' : doneToday ? `That is today done. ${left > 0 && !weekDone ? `${left} more to go this week.` : 'That is the week finished. Rest up.'}` : 'Beat last time by one rep somewhere.'

  const start = () => {
    if (locked) return upgrade()
    nav.push(<WorkoutScreen title={s.name} items={pro ? adjusted(s.items) : s.items} rir={rir} warmup={warmupFor(s, prog.kit)} swaps={swaps} fits={fits}
      onFinish={(session, prs) => {
        nav.pop()
        setProgress((p) => {
          if (!p) return p
          const done = [...p.done, next]
          return done.length >= sessions.length && p.week < prog.weeks ? { ...p, week: p.week + 1, done: [] } : { ...p, done }
        })
        nav.push(<Finished session={session} prs={prs} />)
      }} />)
  }

  return (
    <Screen>
      <Header title={title} sub={`${prog.name === title ? '' : `${prog.name}, w`}${prog.name === title ? 'W' : ''}eek ${progress.week} of ${prog.weeks}, ${prog.days} days a week`} onSettings={() => nav.push(
        <Settings>
          <MenuRow icon="Dumbbell" title={prog.name} sub={`${prog.level}, ${prog.days} days a week, week ${progress.week} of ${prog.weeks}. Tap to change plan.`} onPress={() => { setProgress(null); nav.pop() }} />
        </Settings>,
      )} />
      {/* CHANGED (5 Dec 2026, Taj): Training's today card (livewell components/training/TodayTrainingCard.tsx):
          the plan and week, the workout and Start workout, the week's days, the week streak, kg lifted
          this week and Tali's tip. */}
      <Spot name="main"><View style={{ backgroundColor: T.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8 }}>
          <Text style={{ fontSize: 12, fontWeight: '800', color: T.muted, letterSpacing: 0.5, flexShrink: 1 }} numberOfLines={2}>{prog.name.toUpperCase()}</Text>
          {doneToday ? <Pill text="DONE" colour={SUCCESS} bg="#E8F8F0" /> : <Pill text={`Week ${progress.week}`} />}
        </View>
        <Text style={{ fontSize: 22, fontWeight: '800', color: T.ink, marginBottom: 2 }}>{weekDone ? `Next week: ${s.name}` : s.name}</Text>
        <Text style={{ fontSize: 13, color: T.muted, fontWeight: '600', marginBottom: 12, lineHeight: 18 }}>{s.items.length} exercises, about {prog.minutes} minutes</Text>
        {doneToday && history[0] ? (
          <TouchableOpacity onPress={() => nav.push(<Finished session={history[0]} prs={history[0].pbs ?? []} />)} activeOpacity={0.85}
            style={{ backgroundColor: T.card, borderWidth: 1.5, borderColor: C, borderRadius: 12, paddingVertical: 14, alignItems: 'center' }}>
            <Text style={{ color: C, fontSize: 16, fontWeight: '800' }}>See how it went</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity onPress={start} activeOpacity={0.85} style={[{ backgroundColor: C, borderRadius: 12, paddingVertical: 14, alignItems: 'center' }, lift.button(C)]}>
            <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>Start workout</Text>
          </TouchableOpacity>
        )}

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 16 }}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink }}>This week</Text>
          <Text style={{ fontSize: 13, fontWeight: '600', color: T.muted }}><Text style={{ color: C, fontWeight: '800' }}>{progress.done.length}</Text> of {sessions.length} done</Text>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginVertical: 8 }}>
          {WEEKDAYS.map((d, i) => {
            const day = i + 1, done = stats.doneDays.includes(day), isToday = day === stats.todayNum
            return (
              <View key={d} style={{ alignItems: 'center', gap: 4 }} accessibilityLabel={`${d}${done ? ', done' : ''}`}>
                <View style={[{ width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: '#EDEDED', alignItems: 'center', justifyContent: 'center', backgroundColor: T.bg },
                  done && { backgroundColor: C, borderColor: C }, isToday && { borderWidth: 2, borderColor: C, backgroundColor: done ? C : T.card }]}>
                  {done ? <Icon name="CircleCheck" size={14} colour="#fff" /> : null}
                </View>
                <Text style={{ fontSize: 11, fontWeight: '700', color: isToday ? C : T.muted }}>{d[0]}</Text>
              </View>
            )
          })}
        </View>
        {/* CHANGED (6 Dec 2026, Taj): the streak and kg rows wait for the first workout (zeros on day one look bleak). */}
        {history.length ? (<>
        <View style={mini} accessibilityLabel={`${stats.streakWeeks} week streak`}>
          <Icon name="Flame" size={16} colour={STREAK} />
          <Text style={miniText}>{stats.streakWeeks} week streak</Text>
          <View style={{ flexDirection: 'row', gap: 4, marginLeft: 'auto' }}>
            {Array.from({ length: 7 }, (_, i) => <View key={i} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: i < Math.min(7, stats.streakWeeks) ? STREAK : '#EDEDED' }} />)}
          </View>
        </View>
        {/* FIX (5 Dec 2026): bodyweight plans have nothing to weigh, so they count sets instead of "0 kg lifted".
            FIX (6 Dec 2026): so does any week where only bodyweight sets were logged (Side Plank, Dead Bug), in any plan. */}
        {prog.kit === 'none' || (stats.volumeKg === 0 && stats.sets > 0) ? (
          <View style={mini}>
            <Icon name="Check" size={16} colour={C} />
            <Text style={miniText}>{stats.sets} {stats.sets === 1 ? 'set' : 'sets'} done this week</Text>
          </View>
        ) : (
          <View style={mini}>
            <Icon name="Dumbbell" size={16} colour={C} />
            <Text style={miniText}>{tonnes(stats.volumeKg)} lifted this week</Text>
            {stats.volChange != null && stats.volChange !== 0 && stats.volumeKg > 0 ? <Text style={{ marginLeft: 'auto', fontSize: 12, fontWeight: '700', color: stats.volChange < 0 ? T.muted : SUCCESS }}>{stats.volChange >= 0 ? '+' : ''}{stats.volChange}% on last week</Text> : null}
          </View>
        )}
        </>) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: TINT, borderRadius: 12, padding: 10, marginTop: 10 }}>
          <Tali pose="head" h={32} />
          <Text style={{ flex: 1, fontSize: 13, color: T.ink, fontWeight: '600', lineHeight: 18 }}>{taliLine}</Text>
        </View>
      </View></Spot>
      <Label>{weekDone ? 'Next week' : 'Next workout'}</Label>
      <Spot name="next"><Card pad={6}>
        {adjusted(s.items).map((it, i) => {
          const last = lastFor(it.name)
          return (
            <Row key={it.name + i} last={i === s.items.length - 1} style={{ paddingHorizontal: 10 }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: TINT, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: C, fontWeight: '700', fontSize: 13 }}>{i + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink }}>{it.name}</Text>
                <Text style={{ fontSize: 12.5, color: T.muted, marginTop: 1 }}>{it.sets} x {it.reps}{rir && it.effort && rir[it.effort] != null ? `. ${rirText(rir[it.effort])}` : ''}</Text>
              </View>
              {last?.sets[0]?.kg ? <Text style={{ fontSize: 12.5, color: T.muted }}>Last <Text style={{ fontWeight: '700', color: T.ink }}>{last.sets[0].kg} kg</Text></Text> : null}
            </Row>
          )
        })}
      </Card></Spot>
      {prog.progression && pro ? <Card><H>How to progress</H><P>{prog.progression[0].toUpperCase() + prog.progression.slice(1)}</P></Card> : null}
    </Screen>
  )
}

/** Set up the plan: how many days and how long they have trained, then the plan itself, laid out week by week.
 * CHANGED (6 Dec 2026, Taj): was Training's template picker, which always said "1 plan fits" here because each
 * app has one plan for each number of days and level. Now it reads as setting up your plan, with the week shown. */
function Choose({ programmes, title, onPick }: { programmes: Prog[]; title: string; onPick: (key: string) => void }) {
  const days = [...new Set(programmes.map((p) => p.days))].sort()
  const [d, setD] = useState(days.includes(4) ? 4 : days[Math.floor(days.length / 2)])
  const [level, setLevel] = useState('Beginner')
  const p = programmes.find((x) => x.days === d && x.level === level) ?? programmes.find((x) => x.days === d) ?? programmes[0]
  const week = sessionsFor(p, 1)
  const q = { fontSize: 16, fontWeight: '800', color: T.ink, marginTop: 6, marginBottom: -4 } as const
  return (
    <Screen>
      <Header title={title} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: TINT, borderRadius: 14, padding: 12 }}>
        <Tali pose="point" h={58} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 17, fontWeight: '800', color: T.ink }}>Let's set up your plan</Text>
          <Text style={{ fontSize: 13, color: T.muted, lineHeight: 18, marginTop: 2 }}>Two quick questions. You can change them any time and your history is kept.</Text>
        </View>
      </View>
      <Text style={q}><Text style={{ color: C }}>1.  </Text>How many days a week can you train?</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {days.map((n) => <Choice key={n} title={String(n)} on={n === d} onPress={() => setD(n)} />)}
      </View>
      <Text style={q}><Text style={{ color: C }}>2.  </Text>How long have you been training?</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {LEVELS.map((l) => <Choice grow key={l} title={l} sub={l === 'Beginner' ? 'Under a year' : l === 'Intermediate' ? '1 to 3 years' : '3 years or more'} on={l === level} onPress={() => setLevel(l)} />)}
      </View>
      <Label>Your plan</Label>
      <View style={{ backgroundColor: T.card, borderRadius: 18, padding: 16, gap: 12, borderWidth: 2, borderColor: C, ...lift.card }}>
        <View>
          <Text style={{ fontSize: 22, fontWeight: '800', color: T.ink }}>{p.name}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 6 }}>
            <Meta icon="Calendar" text={`${p.days} days a week, ${p.weeks} weeks`} />
            <Meta icon="Zap" text={p.level} />
            <Meta icon="Clock" text={`about ${p.minutes} min`} />
          </View>
          <Text style={{ fontSize: 13.5, color: T.ink, lineHeight: 20, fontWeight: '500', marginTop: 10 }}>{p.blurb}</Text>
        </View>
        <View style={{ gap: 8 }}>
          {week.map((x, i) => (
            <View key={`${x.name}-${i}`} style={{ flexDirection: 'row', gap: 12, backgroundColor: T.soft, borderRadius: 12, padding: 12 }}>
              <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: C, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: ON, fontWeight: '800', fontSize: 13 }}>{i + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink }}>{x.name}</Text>
                <Text style={{ fontSize: 12.5, color: T.muted, marginTop: 1 }} numberOfLines={2}>{x.items.slice(0, 3).map((it) => it.name).join(', ')}{x.items.length > 3 ? ` and ${x.items.length - 3} more` : ''}</Text>
              </View>
            </View>
          ))}
        </View>
        <Text style={{ fontSize: 12.5, color: T.muted, lineHeight: 18 }}>The whole plan is free: every week, the warm-ups, exercise swaps, and how to for every exercise.</Text>
      </View>
      <Button title="Start my plan" icon="Play" onPress={() => onPick(p.key)} />
    </Screen>
  )
}

function Choice({ title, sub, on, onPress, grow }: { title: string; sub?: string; on: boolean; onPress: () => void; grow?: boolean }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} accessibilityRole="radio" accessibilityState={{ checked: on }}
      style={{ minWidth: 56, flex: grow ? 1 : undefined, paddingVertical: 12, paddingHorizontal: grow ? 6 : 16, borderRadius: 14, borderWidth: 1.5, borderColor: on ? C : '#EDEDED', backgroundColor: on ? C : T.card, alignItems: 'center' }}>
      <Text style={{ fontSize: 15, fontWeight: '800', color: on ? '#fff' : T.ink }}>{title}</Text>
      {sub ? <Text style={{ fontSize: 12, fontWeight: '500', color: on ? 'rgba(255,255,255,0.85)' : T.muted, marginTop: 2 }}>{sub}</Text> : null}
    </TouchableOpacity>
  )
}
function Meta({ icon, text }: { icon: 'Calendar' | 'Zap' | 'Clock'; text: string }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icon name={icon} size={13} colour={T.muted} /><Text style={{ fontSize: 12, fontWeight: '700', color: T.muted }}>{text}</Text></View>
}


const fmtNum = (n: number) => (Math.round(n * 10) / 10).toLocaleString('en-AU')
const liftVolume = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}t` : `${Math.round(n)}kg`)
function motivationalLine(rpe: number | null): string {
  if (rpe === null) return 'Great work today!'
  if (rpe < 7) return 'Feeling strong today'
  if (rpe <= 8.5) return 'Solid session'
  return 'You pushed hard today'
}
const statsCard = { backgroundColor: T.card, borderRadius: 16, borderWidth: 1, borderColor: '#EDEDED', ...lift.card } as const

/** CHANGED (5 Dec 2026, Taj): Training's Session Complete screen (livewell app/(client)/session/summary.tsx):
 * Tali's celebration and new bests, the session name and date, completion, Avg RPE, Volume, Sets Done,
 * the exercise breakdown and Done. */
export function Finished({ session: start, prs }: { session: Session; prs: PbRow[] }) {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [all] = useStore<Session[]>('sessions', [])
  const session = all.find((x) => x.id === start.id) ?? start // picks up "How did that feel?" once answered
  const sets = session.exercises.flatMap((e) => e.sets)
  const done = sets.length
  const total = session.planned ?? done
  const pct = total > 0 ? Math.round((done / total) * 100) : 100
  const volume = sets.reduce((m, x) => m + x.kg * x.reps, 0)
  const rpes = sets.map((x) => x.rpe).filter((x): x is number => typeof x === 'number' && x > 0)
  const avgRpe = rpes.length ? Math.round((rpes.reduce((a, b) => a + b, 0) / rpes.length) * 10) / 10 : null
  const date = niceDay(session.day)
  return (
    <Screen>
      <Back title="Session Complete" />
      <TaliWorkoutCelebration volume={volume} seed={session.id} pbs={prs} />
      <View>
        <Text style={{ fontSize: 20, fontWeight: '800', color: T.ink, marginBottom: 4 }}>{session.title}</Text>
        <Text style={{ fontSize: 13, color: T.muted, fontWeight: '500' }}>{date}</Text>
      </View>
      <View style={[statsCard, { borderRadius: 20, paddingVertical: 36, paddingHorizontal: 24, alignItems: 'center' }]}>
        <Text style={{ fontSize: 80, fontWeight: '900', color: C, lineHeight: 88 }}>{pct}%</Text>
        <Text style={{ fontSize: 12, fontWeight: '700', color: T.muted, letterSpacing: 1, marginTop: 4, marginBottom: 20 }}>COMPLETION</Text>
        <View style={{ backgroundColor: T.bg, borderRadius: 20, paddingHorizontal: 20, paddingVertical: 8, borderWidth: 1, borderColor: '#EDEDED' }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: T.ink }}>{motivationalLine(avgRpe)}</Text>
        </View>
      </View>
      <View style={[statsCard, { padding: 20, flexDirection: 'row' }]}>
        {[[avgRpe !== null ? avgRpe.toFixed(1) : '-', 'AVG RPE'], [volume > 0 ? liftVolume(volume) : '-', 'VOLUME'], [`${done}/${total}`, 'SETS DONE']].map(([v, l], i) => (
          <React.Fragment key={l}>
            {i > 0 ? <View style={{ width: 1, backgroundColor: '#EDEDED', marginVertical: 4 }} /> : null}
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={{ fontSize: 22, fontWeight: '800', color: C, marginBottom: 4 }}>{v}</Text>
              <Text style={{ fontSize: 10, color: T.muted, fontWeight: '700', letterSpacing: 0.5 }}>{l}</Text>
            </View>
          </React.Fragment>
        ))}
      </View>
      {/* Training's "What happens next" and "How did that feel?" (the upgrade, as in Training's paid plan). */}
      {pro ? (
        <>
          {session.review?.length ? (
            <View style={[statsCard, { borderRadius: 18, padding: 16 }]}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: T.muted, letterSpacing: 1, marginBottom: 8 }}>WHAT HAPPENS NEXT</Text>
              {session.review.map((pt, i) => (
                <View key={i} style={{ flexDirection: 'row', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#F0EFEC' }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 6, backgroundColor: pt.kind === 'up' || pt.kind === 'near' ? SUCCESS : pt.kind === 'down' ? '#E74C3C' : pt.kind === 'hold' ? '#E0A100' : pt.kind === 'cardio' ? '#2980B9' : C }} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: T.ink }}>{pt.exercise}</Text>
                    <Text style={{ fontSize: 13, color: '#5C5C5C', lineHeight: 19, marginTop: 1 }}>{pt.note}</Text>
                  </View>
                </View>
              ))}
              <Text style={{ fontSize: 11.5, color: T.muted, marginTop: 8 }}>New weights are filled in for you next time. Change them if they feel wrong.</Text>
            </View>
          ) : null}
          <VolumeCheck session={session} />
        </>
      ) : (
        <TouchableOpacity onPress={() => upgrade('What happens next')} activeOpacity={0.85} style={[statsCard, { borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
          <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#F7F8FA', alignItems: 'center', justifyContent: 'center' }}><Icon name="Lock" size={16} colour={T.muted} /></View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink }}>What happens next</Text>
            <Text style={{ fontSize: 13, color: T.muted, lineHeight: 18, marginTop: 2 }}>New weights worked out after every workout, and sets that change with how you recover.</Text>
          </View>
          <Icon name="ChevronRight" size={18} colour={T.muted} />
        </TouchableOpacity>
      )}
      {session.exercises.some((e) => e.sets.length) ? (
        <View style={[statsCard, { padding: 16 }]}>
          <Text style={{ fontSize: 11, fontWeight: '800', color: T.muted, letterSpacing: 1, marginBottom: 4 }}>EXERCISE BREAKDOWN</Text>
          {session.exercises.filter((e) => e.sets.length).map((e, i) => {
            const r = e.sets.map((x) => x.rpe).filter((x): x is number => typeof x === 'number' && x > 0)
            const avg = r.length ? Math.round((r.reduce((a, b) => a + b, 0) / r.length) * 10) / 10 : null
            return (
              <View key={e.name + i} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#EDEDED', marginTop: i === 0 ? 8 : 4 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink, marginBottom: 2 }}>{e.name}</Text>
                  <Text style={{ fontSize: 12, color: T.muted, fontWeight: '500' }}>{e.sets.length} {e.sets.length === 1 ? 'set' : 'sets'}</Text>
                  <Text style={{ fontSize: 12.5, color: T.ink, fontWeight: '600', marginTop: 3 }}>{e.sets.map((x) => (x.kg ? `${fmtNum(x.kg)} kg × ${x.reps}` : `${x.reps} reps`)).join(',  ')}</Text>
                </View>
                {avg !== null ? (
                  <View style={{ backgroundColor: TINT, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: tint(C, 0.3) }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: C }}>RPE {avg.toFixed(1)}</Text>
                  </View>
                ) : null}
              </View>
            )
          })}
        </View>
      ) : null}
      <TouchableOpacity onPress={nav.pop} activeOpacity={0.85} style={[{ backgroundColor: C, borderRadius: 14, paddingVertical: 18, alignItems: 'center' }, lift.button(C)]}>
        <Text style={{ fontSize: 17, fontWeight: '800', color: '#fff', letterSpacing: 0.3 }}>Done</Text>
      </TouchableOpacity>
    </Screen>
  )
}

const SORENESS = ['Never sore', 'Healed early', 'Just in time', 'Still sore']
const PUMP = ['Low', 'Moderate', 'Great']
const WORKLOAD = ['Easy', 'Pretty good', 'Pushed my limits', 'Too much']
type Rating = { soreness: number; pump: number; workload: number }
const NEUTRAL: Rating = { soreness: 2, pump: 1, workload: 1 } // the answers that change nothing

/** Training's "How did that feel?" (livewell components/training/VolumeCheck.tsx): three taps per muscle
 * group, then next week's sets for it go up one, stay or come down one (volumeRules.ts). */
function VolumeCheck({ session }: { session: Session }) {
  const muscles = musclesFor(session)
  const [ratings, setRatings] = useState<Record<string, Rating>>(() => Object.fromEntries(muscles.map((m) => [m.muscle, { ...NEUTRAL }])))
  const card = { backgroundColor: T.card, borderRadius: 16, padding: 16, ...lift.card } as const
  if (session.volume) {
    if (!session.volume.length) return null
    return (
      <View style={card}>
        <Text style={{ fontSize: 12, fontWeight: '800', letterSpacing: 1, color: C }}>NEXT WEEK'S SETS</Text>
        {session.volume.map((r) => (
          <View key={r.muscle} style={{ flexDirection: 'row', gap: 12, marginTop: 12, alignItems: 'flex-start' }}>
            <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: r.change > 0 ? '#E8F8F0' : r.change < 0 ? TINT : T.bg }}>
              <Icon name={r.change > 0 ? 'ArrowUp' : r.change < 0 ? 'ArrowDown' : 'Minus'} size={16} colour={r.change > 0 ? SUCCESS : r.change < 0 ? C : T.muted} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink }}>{r.muscle}: {r.change > 0 ? 'one more set' : r.change < 0 ? 'one set less' : 'no change'}</Text>
              {r.change !== 0 && r.exercise ? <Text style={{ fontSize: 13, lineHeight: 18, color: T.muted, marginTop: 1 }}>{r.exercise} goes from {r.from} to {r.to} sets.</Text> : null}
              <Text style={{ fontSize: 13, lineHeight: 18, color: T.muted, marginTop: 1 }}>{r.reason}</Text>
            </View>
          </View>
        ))}
        <Text style={{ fontSize: 12.5, lineHeight: 17, color: T.muted, marginTop: 14 }}>Already in your plan for the workouts to come.</Text>
      </View>
    )
  }
  if (!muscles.length) return null
  const save = () => {
    const results = applyVolume(session, muscles.map((m) => ({ muscle: m.muscle, ...(ratings[m.muscle] ?? NEUTRAL) }) as any))
    saveVolume(session.id, results)
  }
  return (
    <View style={card}>
      <Text style={{ fontSize: 12, fontWeight: '800', letterSpacing: 1, color: C }}>HOW DID THAT FEEL?</Text>
      <Text style={{ fontSize: 13.5, lineHeight: 19, color: T.muted, marginTop: 4, marginBottom: 4 }}>Three taps for each muscle group. Next week it gets a set added, kept the same or taken off.</Text>
      {muscles.map((m, i) => {
        const r = ratings[m.muscle] ?? NEUTRAL
        const set = (patch: Partial<Rating>) => setRatings((prev) => ({ ...prev, [m.muscle]: { ...(prev[m.muscle] ?? NEUTRAL), ...patch } }))
        return (
          <View key={m.muscle} style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: '#EDEDED', paddingTop: i === 0 ? 4 : 14, marginTop: 12 }}>
            <Text style={{ fontSize: 17, fontWeight: '800', color: T.ink }}>{m.muscle}</Text>
            <Text style={{ fontSize: 12.5, color: T.muted, marginTop: 1 }} numberOfLines={1}>{m.sets} sets · {m.exercises.join(', ')}</Text>
            <Options label="Sore since last time?" options={SORENESS} value={r.soreness} onPick={(v) => set({ soreness: v })} />
            <Options label="The pump" options={PUMP} value={r.pump} onPick={(v) => set({ pump: v })} />
            <Options label="How hard was it?" options={WORKLOAD} value={r.workload} onPick={(v) => set({ workload: v })} />
          </View>
        )
      })}
      <TouchableOpacity onPress={save} activeOpacity={0.85} accessibilityRole="button" style={{ backgroundColor: C, borderRadius: 12, paddingVertical: 14, alignItems: 'center', justifyContent: 'center', marginTop: 16, minHeight: 50 }}>
        <Text style={{ fontSize: 15, fontWeight: '800', color: '#fff' }}>Set next week's sets</Text>
      </TouchableOpacity>
    </View>
  )
}

function Options({ label, options, value, onPick }: { label: string; options: string[]; value: number; onPick: (i: number) => void }) {
  return (
    <View style={{ marginTop: 10 }}>
      <Text style={{ fontSize: 12, fontWeight: '700', color: T.muted, marginBottom: 6 }}>{label}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {options.map((o, i) => (
          <TouchableOpacity key={o} onPress={() => onPick(i)} activeOpacity={0.8} accessibilityRole="radio" accessibilityState={{ checked: value === i }} accessibilityLabel={`${label}: ${o}`}
            style={{ paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1.5, borderColor: value === i ? C : '#EDEDED', backgroundColor: value === i ? C : '#fff', minHeight: 36, justifyContent: 'center' }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: value === i ? '#fff' : T.ink }}>{o}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  )
}
