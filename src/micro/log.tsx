// Workout Log. CHANGED (5 Dec 2026, Taj: the micro apps keep the main apps' standards): a copy of Totality
// Training's Workout History (livewell app/(client)/history.tsx): "Log a workout", Sessions / Personal bests,
// Filter by exercise, the month labels, and a card for each session with the date badge, New PB, the sets,
// volume, time and RPE chips, opening to every set. Logging is Training's workout screen
// (src/engine/workout.tsx) and Session Complete (src/engine/plan.tsx). The rep max calculator is Training's
// (src/engine/repmax.tsx), and Strength is Training's strength charts (components/client/StrengthProgressGraphs).
// Free, as in Training: unlimited logging, every past workout, How to, History and the rest timer for every
// exercise, the rep max calculator and Tali's celebration. Plus (paid in Training too): personal bests and
// strength charts, and the new weights worked out after every workout (src/engine/workout.tsx).
// Sets save to session_logs once signed in.
import React, { useMemo, useState } from 'react'
import { Spot } from '../spots'
import { Text, TextInput, TouchableOpacity, View } from 'react-native'
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg'
import NAMES from '../data/programme_exercises.json'
import { blendFactor } from '../lib/repMax'
import { useStore } from '../store'
import { WeekStreak } from '../engine/streak'
import { Finished } from '../engine/plan'
import { RepMaxScreen } from '../engine/repmax'
import { WorkoutScreen, type Session } from '../engine/workout'
import { Back, C, DARK, Header, Icon, Screen, Settings, T, TINT, Tali, fmt, lift, usePro, useNav, useUpgrade } from './shared'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const BORDER = '#EDEDED'
const parse = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12) }
const e1rm = (kg: number, reps: number) => kg * blendFactor(reps)
const fmtVol = (kg: number) => (kg >= 1000 ? `${fmt(kg / 1000, 1)}t` : `${Math.round(kg)}kg`)
const fmtKg = (kg: number) => `${Math.round(kg * 10) / 10}kg`

export default function Log() {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [sessions] = useStore<Session[]>('sessions', [])
  useStore('last', {})
  const [view, setView] = useState<'sessions' | 'pbs' | 'strength'>('sessions')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<Set<string>>(new Set())
  const q = query.trim().toLowerCase()

  const start = () => nav.push(<WorkoutScreen title="Workout" items={[]} onAdd={() => pickExercise(nav)}
    onFinish={(s, prs) => { nav.pop(); nav.push(<Finished session={s} prs={prs} />) }} />)

  const groups = useMemo(() => {
    const list = q ? sessions.filter((s) => s.exercises.some((e) => e.name.toLowerCase().includes(q))) : sessions
    const out: { key: string; label: string; sessions: Session[] }[] = []
    for (const s of list) {
      const d = parse(s.day), key = `${d.getFullYear()}-${d.getMonth()}`
      let g = out.find((x) => x.key === key)
      if (!g) out.push((g = { key, label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`, sessions: [] }))
      g.sessions.push(s)
    }
    return out
  }, [sessions, q])
  const pick = (v: typeof view) => (v !== 'sessions' && !pro ? upgrade(v === 'pbs' ? 'Your best lifts' : 'Strength charts') : setView(v))
  const hasAny = sessions.length > 0

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <Screen>
        <Header title="Workout Log" onSettings={() => nav.push(<Settings />)} />
        <Spot name="main"><TouchableOpacity onPress={start} activeOpacity={0.85} accessibilityRole="button"
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C, borderRadius: 14, paddingVertical: 14, ...lift.button(C) }}>
          <Icon name="Plus" size={18} colour="#fff" />
          <Text style={{ color: '#fff', fontSize: 15, fontWeight: '800' }}>Log a workout</Text>
        </TouchableOpacity></Spot>
        {hasAny ? <WeekStreak days={sessions.map((x) => x.day)} /> : null}
        {/* Training's rep max calculator row */}
        <Spot name="repmax"><TouchableOpacity onPress={() => nav.push(<RepMaxScreen />)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Open the rep max calculator"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: T.card, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, minHeight: 60, ...lift.card }}>
          <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: TINT, alignItems: 'center', justifyContent: 'center' }}><Icon name="Target" size={20} colour={DARK} /></View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink }}>Rep max calculator</Text>
            <Text style={{ fontSize: 12.5, color: T.muted, marginTop: 1 }}>Your one rep max and the weight for any rep target</Text>
          </View>
          <Icon name="ChevronRight" size={20} colour={T.muted} />
        </TouchableOpacity></Spot>

        {hasAny ? (
          <>
            <View style={{ flexDirection: 'row', backgroundColor: T.card, borderRadius: 12, padding: 4, borderWidth: 1, borderColor: BORDER }}>
              {([['sessions', 'Sessions'], ['pbs', 'Personal bests'], ['strength', 'Strength']] as const).map(([v, l]) => {
                const on = view === v, lock = v !== 'sessions' && !pro
                return (
                  <TouchableOpacity key={v} onPress={() => pick(v)} activeOpacity={0.8} accessibilityRole="tab" accessibilityState={{ selected: on }}
                    style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4, paddingVertical: 9, borderRadius: 9, backgroundColor: on ? C : 'transparent' }}>
                    {lock ? <Icon name="Lock" size={11} colour={T.muted} /> : null}
                    <Text style={{ fontSize: 13, fontWeight: '700', color: on ? '#fff' : T.muted }} numberOfLines={1}>{l}</Text>
                  </TouchableOpacity>
                )
              })}
            </View>
            {view !== 'strength' ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, backgroundColor: T.card, borderRadius: 12, borderWidth: 1, borderColor: BORDER }}>
                <Icon name="Search" size={16} colour={T.muted} />
                <TextInput value={query} onChangeText={setQuery} placeholder="Filter by exercise" placeholderTextColor={T.muted} autoCorrect={false} style={{ flex: 1, paddingVertical: 10, fontSize: 14, color: T.ink }} />
                {query ? <TouchableOpacity onPress={() => setQuery('')} hitSlop={8}><Icon name="X" size={16} colour={T.muted} /></TouchableOpacity> : null}
              </View>
            ) : null}
          </>
        ) : null}

        {!hasAny ? (
          // CHANGED (6 Dec 2026, Taj): was a grey dumbbell and one line. Tali and how logging works.
          <View style={{ backgroundColor: T.card, borderRadius: 16, padding: 16, gap: 14, ...lift.card }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Tali pose="point" h={60} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 17, fontWeight: '800', color: T.ink }}>Your first workout</Text>
                <Text style={{ fontSize: 13, color: T.muted, lineHeight: 18, marginTop: 2 }}>Tap Log a workout when you get to the gym. It takes seconds a set.</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: TINT, alignItems: 'center', justifyContent: 'center' }}><Icon name="Plus" size={18} colour={C} /></View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14.5, fontWeight: '800', color: T.ink }}>Add your exercises</Text>
                <Text style={{ fontSize: 12.5, color: T.muted, lineHeight: 17 }}>Pick from hundreds, each with how to do it.</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: TINT, alignItems: 'center', justifyContent: 'center' }}><Icon name="Check" size={18} colour={C} /></View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14.5, fontWeight: '800', color: T.ink }}>Tick off each set</Text>
                <Text style={{ fontSize: 12.5, color: T.muted, lineHeight: 17 }}>Weight and reps, with a rest timer after each one.</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: TINT, alignItems: 'center', justifyContent: 'center' }}><Icon name="Trophy" size={18} colour={C} /></View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14.5, fontWeight: '800', color: T.ink }}>See every PR</Text>
                <Text style={{ fontSize: 12.5, color: T.muted, lineHeight: 17 }}>Last time shows up, so you know what to beat.</Text>
              </View>
            </View>
          </View>
        ) : view === 'sessions' ? (
          groups.length === 0 ? <Text style={{ fontSize: 14, color: T.muted, textAlign: 'center', marginTop: 24 }}>No sessions include "{query}"</Text> : groups.map((g) => (
            <View key={g.key} style={{ gap: 10 }}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: T.muted, textTransform: 'uppercase', letterSpacing: 1, marginTop: 8, marginLeft: 4 }}>{g.label}</Text>
              {g.sessions.map((s) => <SessionCard key={s.id} s={s} q={q} open={open.has(s.id)} onToggle={() => setOpen((o) => { const n = new Set(o); n.has(s.id) ? n.delete(s.id) : n.add(s.id); return n })} />)}
            </View>
          ))
        ) : view === 'pbs' ? <Bests sessions={sessions} q={q} /> : <Strength sessions={sessions} />}

      </Screen>
      
    </View>
  )
}

function SessionCard({ s, q, open, onToggle }: { s: Session; q: string; open: boolean; onToggle: () => void }) {
  const d = parse(s.day)
  const exs = s.exercises.filter((e) => e.sets.length)
  const sets = exs.flatMap((e) => e.sets)
  const volume = sets.reduce((m, x) => m + x.kg * x.reps, 0)
  const rpes = sets.map((x) => x.rpe).filter((x): x is number => typeof x === 'number' && x > 0)
  const avgRpe = rpes.length ? rpes.reduce((a, b) => a + b, 0) / rpes.length : null
  const pbNames = new Set((s.pbs ?? []).map((p) => p.name))
  const chip = { flexDirection: 'row', alignItems: 'center', backgroundColor: T.bg, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: BORDER, gap: 4 } as const
  return (
    <TouchableOpacity onPress={onToggle} activeOpacity={0.85} style={{ backgroundColor: T.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: BORDER, ...lift.card }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: T.bg, borderWidth: 1, borderColor: BORDER, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: C, lineHeight: 18 }}>{d.getDate()}</Text>
          <Text style={{ fontSize: 9, fontWeight: '700', color: T.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>{MONTHS[d.getMonth()].slice(0, 3)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 3 }}>
            <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink, flexShrink: 1 }} numberOfLines={1}>{s.title}</Text>
            {pbNames.size ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: C, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
                <Icon name="Trophy" size={11} colour="#fff" /><Text style={{ fontSize: 10, fontWeight: '800', color: '#fff' }}>New PB</Text>
              </View>
            ) : null}
          </View>
          <Text style={{ fontSize: 12, color: T.muted, fontWeight: '500' }}>{DAYS_SHORT[d.getDay()]} · {exs.length} {exs.length === 1 ? 'exercise' : 'exercises'}</Text>
        </View>
        <Text style={{ fontSize: 22, color: T.muted, fontWeight: '300', transform: [{ rotate: open ? '90deg' : '0deg' }] }}>›</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <View style={chip}><Text style={{ fontSize: 14, fontWeight: '800', color: T.ink }}>{sets.length}</Text><Text style={{ fontSize: 11, color: T.muted, fontWeight: '600' }}>sets</Text></View>
        {volume > 0 ? <View style={chip}><Text style={{ fontSize: 14, fontWeight: '800', color: T.ink }}>{fmtVol(volume)}</Text><Text style={{ fontSize: 11, color: T.muted, fontWeight: '600' }}>volume</Text></View> : null}
        {s.minutes ? <View style={chip}><Icon name="Clock" size={12} colour={T.muted} /><Text style={{ fontSize: 14, fontWeight: '800', color: T.ink }}>{s.minutes >= 60 ? `${Math.floor(s.minutes / 60)}h ${s.minutes % 60}m` : `${s.minutes}m`}</Text></View> : null}
        {avgRpe != null ? <View style={[chip, { backgroundColor: '#FFF0DC', borderColor: '#FFD9A0' }]}><Text style={{ fontSize: 14, fontWeight: '800', color: C }}>RPE {avgRpe.toFixed(1)}</Text><Text style={{ fontSize: 11, color: C, opacity: 0.7, fontWeight: '600' }}>avg</Text></View> : null}
      </View>
      {open ? (
        <View style={{ marginTop: 4 }}>
          <View style={{ height: 1, backgroundColor: BORDER, marginVertical: 12 }} />
          {exs.map((ex, i) => {
            const vol = ex.sets.reduce((m, x) => m + x.kg * x.reps, 0)
            const best = Math.max(0, ...ex.sets.filter((x) => x.kg > 0 && x.reps > 0).map((x) => e1rm(x.kg, x.reps)))
            return (
              <View key={i} style={[{ paddingVertical: 6 }, i > 0 && { borderTopWidth: 1, borderTopColor: BORDER, marginTop: 4, paddingTop: 10 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: q && ex.name.toLowerCase().includes(q) ? C : T.ink, marginBottom: 2, flexShrink: 1 }} numberOfLines={2}>{ex.name}</Text>
                  {pbNames.has(ex.name) ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#FFF0DC', borderColor: '#FFD9A0', borderWidth: 1, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 }}>
                      <Icon name="Trophy" size={10} colour={C} /><Text style={{ fontSize: 10, fontWeight: '800', color: C }}>PB</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={{ fontSize: 12, color: T.muted, fontWeight: '500', marginBottom: 4 }}>
                  {ex.sets.length} {ex.sets.length === 1 ? 'set' : 'sets'}{vol > 0 ? ` · ${fmtVol(vol)} volume` : ''}{best > 0 ? ` · est. 1RM ${fmtKg(best)}` : ''}
                </Text>
                {ex.sets.map((st, si) => (
                  <View key={si} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 3 }}>
                    <Text style={{ width: 22, fontSize: 12, fontWeight: '700', color: T.muted }}>{si + 1}</Text>
                    <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: T.ink }}>{st.kg > 0 ? fmtKg(st.kg) : 'BW'} x {st.reps}</Text>
                    {st.rpe ? <View style={{ backgroundColor: '#FFF0DC', borderRadius: 7, paddingHorizontal: 8, paddingVertical: 2, borderWidth: 1, borderColor: '#FFD9A0' }}><Text style={{ fontSize: 11, fontWeight: '700', color: C }}>RPE {st.rpe}</Text></View> : null}
                  </View>
                ))}
              </View>
            )
          })}
        </View>
      ) : null}
    </TouchableOpacity>
  )
}

/** Plus: Training's Personal bests list. */
function Bests({ sessions, q }: { sessions: Session[]; q: string }) {
  const rows = useMemo(() => {
    const m = new Map<string, { name: string; sets: number; last: string; best: number; bestSet: { kg: number; reps: number } | null; heaviest: number }>()
    for (const s of sessions) for (const ex of s.exercises) for (const x of ex.sets) {
      let r = m.get(ex.name)
      if (!r) m.set(ex.name, (r = { name: ex.name, sets: 0, last: s.day, best: 0, bestSet: null, heaviest: 0 }))
      r.sets++; if (s.day > r.last) r.last = s.day
      if (x.kg > 0 && x.reps > 0) { const e = e1rm(x.kg, x.reps); if (e > r.best) { r.best = e; r.bestSet = x } }
      r.heaviest = Math.max(r.heaviest, x.kg)
    }
    return [...m.values()].filter((r) => !q || r.name.toLowerCase().includes(q)).sort((a, b) => b.sets - a.sets)
  }, [sessions, q])
  if (!rows.length) return <Text style={{ fontSize: 14, color: T.muted, textAlign: 'center', marginTop: 24 }}>{q ? `No exercises match "${q}"` : 'No personal bests yet'}</Text>
  return (
    <View style={{ backgroundColor: T.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: BORDER, ...lift.card }}>
      {rows.map((p, i) => (
        <View key={p.name} style={[{ flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: 10 }, i > 0 && { borderTopWidth: 1, borderTopColor: BORDER, marginTop: 4, paddingTop: 10 }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: T.ink, marginBottom: 2 }} numberOfLines={2}>{p.name}</Text>
            <Text style={{ fontSize: 12, color: T.muted, fontWeight: '500' }}>{p.sets} {p.sets === 1 ? 'set' : 'sets'} logged · last {parse(p.last).getDate()} {MONTHS[parse(p.last).getMonth()].slice(0, 3)}</Text>
          </View>
          <View style={{ alignItems: 'flex-end', maxWidth: '50%' }}>
            {p.bestSet ? (<>
              <Text style={{ fontSize: 16, fontWeight: '800', color: C }}>{fmtKg(p.best)}</Text>
              <Text style={{ fontSize: 11, color: T.muted, fontWeight: '600', textAlign: 'right' }}>est. 1RM ({fmtKg(p.bestSet.kg)} x {p.bestSet.reps})</Text>
            </>) : <Text style={{ fontSize: 11, color: T.muted, fontWeight: '600' }}>No weighted sets</Text>}
            {p.heaviest > 0 ? <Text style={{ fontSize: 11, color: T.muted, fontWeight: '600', textAlign: 'right' }}>Heaviest {fmtKg(p.heaviest)}</Text> : null}
          </View>
        </View>
      ))}
    </View>
  )
}

// ── Plus: Training's strength charts (livewell components/client/StrengthProgressGraphs.tsx) ────────
const CHART_H = 160, PAD_LEFT = 44, PAD_RIGHT = 12, PAD_TOP = 12, PAD_BOT = 28
type Ex = { name: string; totalSets: number; points: { date: Date; oneRM: number }[] }

function Strength({ sessions }: { sessions: Session[] }) {
  const [showAll, setShowAll] = useState(false)
  const exercises = useMemo(() => {
    const map = new Map<string, { byDate: Map<string, number>; totalSets: number }>()
    for (const s of sessions) for (const ex of s.exercises) for (const x of ex.sets) {
      if (!(x.kg > 0 && x.reps > 0)) continue
      if (!map.has(ex.name)) map.set(ex.name, { byDate: new Map(), totalSets: 0 })
      const e = map.get(ex.name)!
      e.totalSets++
      const v = e1rm(x.kg, x.reps)
      if (v > (e.byDate.get(s.day) ?? 0)) e.byDate.set(s.day, v)
    }
    const out: Ex[] = []
    for (const [name, { byDate, totalSets }] of map) {
      const points = [...byDate.entries()].map(([d, r]) => ({ date: parse(d), oneRM: r })).sort((a, b) => a.date.getTime() - b.date.getTime())
      if (points.length >= 2) out.push({ name, totalSets, points })
    }
    return out.sort((a, b) => b.totalSets - a.totalSets)
  }, [sessions])
  if (!exercises.length) {
    return (
      <View style={{ backgroundColor: T.card, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card }}>
        <Text style={{ fontSize: 11, fontWeight: '700', color: T.muted, letterSpacing: 1, marginBottom: 8 }}>STRENGTH PROGRESS</Text>
        <View style={{ height: 80, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8 }}>
          <Text style={{ fontSize: 13, color: T.muted, textAlign: 'center', fontWeight: '500', lineHeight: 20 }}>Log the same lift on two days to see your strength progress</Text>
        </View>
      </View>
    )
  }
  const visible = showAll ? exercises : exercises.slice(0, 5)
  const extra = exercises.length - 5
  return (
    <View style={{ gap: 12 }}>
      <Text style={{ fontSize: 11, fontWeight: '700', color: T.muted, letterSpacing: 1, marginTop: 4 }}>STRENGTH PROGRESS</Text>
      {visible.map((ex) => <ExerciseChart key={ex.name} data={ex} />)}
      {extra > 0 ? (
        <TouchableOpacity onPress={() => setShowAll((v) => !v)} activeOpacity={0.7} style={{ paddingVertical: 13, borderRadius: 8, backgroundColor: T.card, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', alignItems: 'center', ...lift.card }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: C }}>{showAll ? 'Show less' : `Show ${extra} more exercise${extra === 1 ? '' : 's'}`}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  )
}

function ExerciseChart({ data }: { data: Ex }) {
  const [w, setW] = useState(0)
  const { points, name } = data
  const values = points.map((p) => p.oneRM)
  const rawMin = Math.min(...values), rawMax = Math.max(...values)
  const yPad = Math.max((rawMax - rawMin) * 0.15, 1)
  const minVal = rawMin - yPad, maxVal = rawMax + yPad
  const plotH = CHART_H - PAD_TOP - PAD_BOT, plotW = w - PAD_LEFT - PAD_RIGHT, n = points.length
  const xy = (i: number, v: number) => ({ x: PAD_LEFT + (n === 1 ? plotW / 2 : (i / (n - 1)) * plotW), y: PAD_TOP + (1 - (v - minVal) / (maxVal - minVal || 1)) * plotH })
  const labels: { i: number; label: string }[] = []
  let lastT = -Infinity
  points.forEach((p, i) => { const t = p.date.getTime(); if (i === 0 || t - lastT >= 7 * 864e5) { labels.push({ i, label: `${p.date.getDate()} ${MONTHS[p.date.getMonth()].slice(0, 3)}` }); lastT = t } })
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width - 32)} style={{ backgroundColor: T.card, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card }}>
      <Text style={{ fontSize: 13, fontWeight: '700', color: T.ink, marginBottom: 12 }} numberOfLines={1}>
        {name}<Text style={{ fontSize: 13, fontWeight: '600', color: C }}>{`  ·  est. 1RM ${Math.round(points[n - 1].oneRM)}kg`}</Text>
      </Text>
      {w ? (
        <Svg width={w} height={CHART_H}>
          {[0, 1, 2, 3].map((i) => {
            const y = PAD_TOP + plotH - (i / 3) * plotH
            return (
              <G key={i}>
                <Line x1={PAD_LEFT} y1={y} x2={w - PAD_RIGHT} y2={y} stroke="#F0F0F0" strokeWidth="1" />
                <SvgText x={PAD_LEFT - 4} y={y + 4} fontSize="9" fill={T.muted} textAnchor="end">{Math.round(minVal + ((maxVal - minVal) * i) / 3)}</SvgText>
              </G>
            )
          })}
          <Line x1={PAD_LEFT} y1={PAD_TOP + plotH} x2={w - PAD_RIGHT} y2={PAD_TOP + plotH} stroke="#E5E5E5" strokeWidth="1" />
          <Polyline points={points.map((p, i) => { const c = xy(i, p.oneRM); return `${c.x},${c.y}` }).join(' ')} fill="none" stroke={C} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
          {points.map((p, i) => { const c = xy(i, p.oneRM); return <Circle key={i} cx={c.x} cy={c.y} r="3.5" fill={C} /> })}
          {labels.map(({ i, label }) => <SvgText key={i} x={xy(i, minVal).x} y={CHART_H - 6} fontSize="9" fill={T.muted} textAnchor="middle">{label}</SvgText>)}
        </Svg>
      ) : <View style={{ height: CHART_H }} />}
    </View>
  )
}

function pickExercise(nav: ReturnType<typeof useNav>): Promise<{ name: string; sets: number; reps: string; rest: number } | null> {
  return new Promise((resolve) => nav.push(<Pick onPick={(name) => { nav.pop(); resolve(name ? { name, sets: 3, reps: '8-12', rest: 90 } : null) }} />))
}

/** Training's exercise search (Add exercise in a free workout). */
function Pick({ onPick }: { onPick: (name: string | null) => void }) {
  const [q, setQ] = useState('')
  const list = useMemo(() => (NAMES as string[]).filter((n) => n.toLowerCase().includes(q.toLowerCase())).slice(0, 60), [q])
  return (
    <Screen>
      <Back title="Add exercise" />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, backgroundColor: T.card, borderRadius: 12, borderWidth: 1, borderColor: BORDER }}>
        <Icon name="Search" size={16} colour={T.muted} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search, or type your own" placeholderTextColor={T.muted} autoFocus style={{ flex: 1, paddingVertical: 11, fontSize: 15, color: T.ink }} />
      </View>
      {q.trim() && !list.some((n) => n.toLowerCase() === q.trim().toLowerCase()) ? (
        <TouchableOpacity onPress={() => onPick(q.trim())} activeOpacity={0.8} style={{ borderWidth: 1.5, borderColor: C, borderRadius: 12, paddingVertical: 12, alignItems: 'center', backgroundColor: T.card }}>
          <Text style={{ color: C, fontWeight: '800' }}>Add "{q.trim()}"</Text>
        </TouchableOpacity>
      ) : null}
      <View style={{ backgroundColor: T.card, borderRadius: 14, overflow: 'hidden', ...lift.card }}>
        {list.map((n, i) => (
          <TouchableOpacity key={n} onPress={() => onPick(n)} activeOpacity={0.7} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 14, borderBottomWidth: i === list.length - 1 ? 0 : 1, borderBottomColor: '#F2F1EF' }}>
            <Text style={{ flex: 1, color: T.ink, fontSize: 15, fontWeight: '600' }}>{n}</Text>
            <Icon name="Plus" size={18} colour={C} />
          </TouchableOpacity>
        ))}
      </View>
    </Screen>
  )
}
