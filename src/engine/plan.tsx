// src/engine/plan.tsx: the four plan apps (Push Pull Legs, Upper Lower, Full Body, Strength).
// The plans are Totality Training's own programmes for that split (lib/trainingProgrammes.json),
// so a person who upgrades to Training carries on with the same plan. Week 1 is free.
import React, { useState } from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import ROUTINES from '../data/routines.json'
import SWAPS from '../data/swaps.json'
import { useStore } from '../store'
import { Back, BigLink, Button, C, Card, Chip, H, Header, Icon, Label, ON, P, Row, Screen, T, TINT, Tali, UpgradeCard, lift, tint, useNav } from '../kit'
import { addDays, dayKey, niceDay } from '../day'
import { TaliWorkoutCelebration, type PbRow } from './celebrate'
import { Settings, useUpgrade } from '../common'
import { usePro } from '../pro'
import { lastFor, rirText, WorkoutScreen, type Item, type Session } from './workout'

export type Prog = {
  key: string; name: string; days: number; level: string; weeks: number; minutes: number; blurb: string; goal: string
  progression: string | null; weekly: { rir: Record<string, number> }[]
  sessions: { name: string; focus: string; items: Item[] }[]; blocks: { from: number; sessions: { name: string; focus: string; items: Item[] }[] }[]
}
type Progress = { key: string; week: number; done: number[] } // done = session indexes finished this week

const LEVELS = ['Beginner', 'Intermediate', 'Advanced']
const warmupFor = (s: { name: string; focus: string }) => {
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
  return { todayNum, doneDays, streakWeeks, volumeKg, volChange }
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
  const prog = programmes.find((p) => p.key === progress?.key)
  if (!prog || !progress) return <Choose programmes={programmes} title={title} onPick={(key) => setProgress({ key, week: 1, done: [] })} />

  const sessions = sessionsFor(prog, progress.week)
  const next = sessions.findIndex((_, i) => !progress.done.includes(i))
  const weekDone = next === -1
  const locked = false // the whole plan is free (Taj, 5 Dec 2026); warm-ups, swaps and effort are the upgrade
  const s = sessions[weekDone ? 0 : next]
  const rir = pro ? prog.weekly[progress.week - 1]?.rir ?? null : null

  const stats = weekStats(history)
  const doneToday = history[0]?.day === dayKey()
  const left = sessions.length - progress.done.length
  const taliLine = doneToday ? `That is today done. ${left > 0 && !weekDone ? `${left} more to go this week.` : 'That is the week finished. Rest up.'}` : 'Beat last time by one rep somewhere.'

  const start = () => {
    if (locked) return upgrade()
    nav.push(<WorkoutScreen title={s.name} items={s.items} rir={rir} warmup={pro ? warmupFor(s) : null} swaps={pro ? (SWAPS as Record<string, string[]>) : null} swapLocked={!pro}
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
      <Header title={prog.name} sub={`Week ${progress.week} of ${prog.weeks}, ${prog.days} days a week`} onSettings={() => nav.push(
        <Settings>
          <Card>
            <H>Your plan</H>
            <P muted>{prog.level}, {prog.days} days a week. {prog.blurb}</P>
            <View style={{ height: 10 }} />
            <Button title="Change plan" ghost small onPress={() => { setProgress(null); nav.pop() }} />
          </Card>
        </Settings>,
      )} />
      {/* CHANGED (5 Dec 2026, Taj): Training's today card (livewell components/training/TodayTrainingCard.tsx):
          the plan and week, the workout and Start workout, the week's days, the week streak, kg lifted
          this week and Tali's tip. */}
      <View style={{ backgroundColor: T.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card }}>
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
        <View style={mini} accessibilityLabel={`${stats.streakWeeks} week streak`}>
          <Icon name="Flame" size={16} colour={STREAK} />
          <Text style={miniText}>{stats.streakWeeks} week streak</Text>
          <View style={{ flexDirection: 'row', gap: 4, marginLeft: 'auto' }}>
            {Array.from({ length: 7 }, (_, i) => <View key={i} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: i < Math.min(7, stats.streakWeeks) ? STREAK : '#EDEDED' }} />)}
          </View>
        </View>
        <View style={mini}>
          <Icon name="Dumbbell" size={16} colour={C} />
          <Text style={miniText}>{tonnes(stats.volumeKg)} lifted this week</Text>
          {stats.volChange != null && stats.volumeKg > 0 ? <Text style={{ marginLeft: 'auto', fontSize: 12, fontWeight: '700', color: stats.volChange < 0 ? T.muted : SUCCESS }}>{stats.volChange >= 0 ? '+' : ''}{stats.volChange}% on last week</Text> : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: TINT, borderRadius: 12, padding: 10, marginTop: 10 }}>
          <Tali pose="head" h={32} />
          <Text style={{ flex: 1, fontSize: 13, color: T.ink, fontWeight: '600', lineHeight: 18 }}>{taliLine}</Text>
        </View>
      </View>
      <Label>{weekDone ? 'Next week' : 'Next workout'}</Label>
      <Card pad={6}>
        {s.items.map((it, i) => {
          const last = lastFor(it.name)
          return (
            <Row key={it.name + i} last={i === s.items.length - 1} style={{ paddingHorizontal: 10 }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: TINT, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: C, fontWeight: '700', fontSize: 13 }}>{i + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink }}>{it.name}</Text>
                <Text style={{ fontSize: 12.5, color: T.muted, marginTop: 1 }}>{it.sets} x {it.reps}{rir && it.effort ? `. ${rirText(rir[it.effort])}` : ''}</Text>
              </View>
              {last?.sets[0]?.kg ? <Text style={{ fontSize: 12.5, color: T.muted }}>Last <Text style={{ fontWeight: '700', color: T.ink }}>{last.sets[0].kg} kg</Text></Text> : null}
            </Row>
          )
        })}
      </Card>
      {prog.progression && pro ? <Card><H>How to progress</H><P>{prog.progression}</P></Card> : null}
      {!pro ? <UpgradeCard onPress={upgrade} /> : null}
      <BigLink />
    </Screen>
  )
}

function Choose({ programmes, title, onPick }: { programmes: Prog[]; title: string; onPick: (key: string) => void }) {
  const days = [...new Set(programmes.map((p) => p.days))].sort()
  const [d, setD] = useState(days.includes(4) ? 4 : days[Math.floor(days.length / 2)])
  const [level, setLevel] = useState('Beginner')
  const p = programmes.find((x) => x.days === d && x.level === level)
  return (
    <Screen>
      <Header title={title} sub="Pick your plan" />
      <Card>
        <H>Days a week</H>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {days.map((n) => <Chip key={n} text={`${n} days`} on={n === d} onPress={() => setD(n)} />)}
        </View>
        <View style={{ height: 14 }} />
        <H>How long have you been lifting?</H>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {LEVELS.map((l, i) => <Chip key={l} text={['Under 6 months', '6 months to 2 years', 'Over 2 years'][i]} on={l === level} onPress={() => setLevel(l)} />)}
        </View>
      </Card>
      {p ? (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 20, fontWeight: '700', color: T.ink }}>{p.name}</Text>
              <Text style={{ color: T.muted, marginTop: 2 }}>{p.level}, {p.weeks} weeks, about {p.minutes} minutes a workout</Text>
            </View>
            <Tali pose="thumbs" h={64} />
          </View>
          <P style={{ marginTop: 10 }}>{p.blurb}</P>
          <View style={{ marginTop: 10, gap: 4 }}>
            {p.sessions.map((s) => <Text key={s.name} style={{ color: T.ink }}><Text style={{ fontWeight: '800' }}>{s.name}</Text><Text style={{ color: T.muted }}>  {s.focus}</Text></Text>)}
          </View>
        </Card>
      ) : null}
      <Button title="Start this plan" disabled={!p} onPress={() => p && onPick(p.key)} />
      <BigLink />
    </Screen>
  )
}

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
export function Finished({ session, prs }: { session: Session; prs: PbRow[] }) {
  const nav = useNav()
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
