// Gym Timer. Free: every preset interval workout, the rest timer, every sound, history and the week streak.
// Upgrade: build, edit and save your own interval workouts, and the cold plunge and sauna timer (Taj, 5 Dec 2026).
// REBUILT (6 Dec 2026, Taj): "our timer is boring", held to the standard of the best interval timers. A workout
// is get ready, then rounds of work and rest, in sets with a longer rest between, then a cool down. It runs
// full screen in a big colour for each phase (light screens everywhere else; Taj: no black), with 3, 2, 1
// beeps, a different beep as each phase starts, a buzz, and the end sound they picked. No voice (Taj).
// With the phone locked it keeps counting and beeping (builds with background audio, app.config.js), and the lock
// screen shows the workout. Plus can pick the colour of each phase.
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Spot } from '../spots'
import { AccessibilityInfo, Animated, AppState, Easing, Platform, Switch, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle } from 'react-native-svg'
import { getValue, setValue, useStore } from '../store'
import { addDays, dayKey, niceDay, uuid } from '../day'
import { clock, useCountdown } from '../engine/countdown'
import { beep, setAwake } from '../engine/beep'
import { TIMER_SOUNDS, loadTimerSound, setTimerBackground, type TimerSound } from '../lib/timerSound'
import { TIMER_PRESETS, formatPreset } from '../engine/rest'
import { WeekStreak } from '../engine/streak'
import { Back, Button, C, Card, Chip, Field, H, Header, Icon, Label, MenuRow, ON, P, Ring, Row, Screen, Settings, Stepper, T, TINT, Tabs, Tali, lift, onColour, tint, usePro, useNav, useUpgrade } from './shared'

// ── Workouts ──────────────────────────────────────────────────────────────────
type Plan = { id: string; name: string; ready: number; work: number; rest: number; rounds: number; sets: number; setRest: number; cool: number }
type Kind = 'ready' | 'work' | 'rest' | 'setrest' | 'cool'
type Seg = { kind: Kind; secs: number; round: number; set: number }
type Done = { id: string; day: string; name: string; secs: number; rounds: number }
type Plunge = { id: string; day: string; kind: 'Cold plunge' | 'Sauna'; secs: number }

const PRESETS: Plan[] = [
  { id: 'tabata', name: 'Tabata', ready: 10, work: 20, rest: 10, rounds: 8, sets: 1, setRest: 60, cool: 0 },
  { id: 'emom', name: 'Every minute', ready: 10, work: 60, rest: 0, rounds: 10, sets: 1, setRest: 60, cool: 0 },
  { id: 'hiit', name: '40 on, 20 off', ready: 10, work: 40, rest: 20, rounds: 10, sets: 1, setRest: 60, cool: 0 },
  { id: '3030', name: '30 on, 30 off', ready: 10, work: 30, rest: 30, rounds: 10, sets: 1, setRest: 60, cool: 0 },
  { id: 'circuit', name: 'Circuit, 3 sets', ready: 10, work: 45, rest: 15, rounds: 5, sets: 3, setRest: 90, cool: 0 },
  { id: 'boxing', name: 'Boxing rounds', ready: 10, work: 180, rest: 60, rounds: 5, sets: 1, setRest: 60, cool: 0 },
  { id: 'tabata4', name: 'Tabata, 4 blocks', ready: 10, work: 20, rest: 10, rounds: 8, sets: 4, setRest: 60, cool: 0 },
]

/** A colour for each phase, the same on the run screen and on every timeline. Plus can change them. */
const PHASE: Record<Kind, { name: string; colour: string }> = {
  ready: { name: 'Get ready', colour: '#DB6400' },
  work: { name: 'Work', colour: C },
  rest: { name: 'Rest', colour: '#24A35A' },
  setrest: { name: 'Set rest', colour: '#1C7ED6' },
  cool: { name: 'Cool down', colour: '#0E9F9F' },
}
const KINDS: Kind[] = ['ready', 'work', 'rest', 'setrest', 'cool']
// Bright colours that stay readable across the room, light or dark text worked out for each (no black, Taj).
const SWATCHES = ['#6C3483', '#7048E8', '#D6336C', '#D92B2B', '#DB6400', '#F5A623', '#FCC419', '#24A35A', '#12B886', '#0E9F9F', '#1C7ED6', '#1565A0']
function useColours(): Record<Kind, string> {
  const { pro } = usePro()
  const [mine] = useStore<Partial<Record<Kind, string>>>('timerColours', {})
  return Object.fromEntries(KINDS.map((k) => [k, (pro && mine[k]) || PHASE[k].colour])) as Record<Kind, string>
}

function segments(p: Plan): Seg[] {
  const out: Seg[] = []
  if (p.ready > 0) out.push({ kind: 'ready', secs: p.ready, round: 1, set: 1 })
  for (let s = 1; s <= p.sets; s++) {
    for (let r = 1; r <= p.rounds; r++) {
      out.push({ kind: 'work', secs: p.work, round: r, set: s })
      if (p.rest > 0 && r < p.rounds) out.push({ kind: 'rest', secs: p.rest, round: r, set: s })
    }
    if (s < p.sets && p.setRest > 0) out.push({ kind: 'setrest', secs: p.setRest, round: p.rounds, set: s })
  }
  if (p.cool > 0) out.push({ kind: 'cool', secs: p.cool, round: p.rounds, set: p.sets })
  return out
}
const totalOf = (p: Plan) => segments(p).reduce((n, s) => n + s.secs, 0)
const short = (s: number) => (s < 60 ? `${s}s` : s % 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s / 60} min`)
const summary = (p: Plan) => [
  `${p.rounds} round${p.rounds === 1 ? '' : 's'}`,
  p.rest ? `${short(p.work)} on, ${short(p.rest)} off` : `${short(p.work)} each`,
  p.sets > 1 ? `${p.sets} sets` : null,
].filter(Boolean).join(', ')

/** ADDED (31 Dec 2026): each ready made workout has its own icon. Their own timers get the stopwatch. */
const PLAN_ICON: Record<string, React.ComponentProps<typeof Icon>['name']> = {
  tabata: 'Flame', emom: 'Clock', hiit: 'Zap', '3030': 'Repeat', circuit: 'Dumbbell', boxing: 'HandFist', tabata4: 'Layers',
}
const iconFor = (id: string) => PLAN_ICON[id] ?? 'Timer'

/** The whole workout as a ring, each phase in its colour (the bar below, bent round). */
function PlanRing({ plan, size, stroke, on }: { plan: Plan; size: number; stroke: number; on: Partial<Record<Kind, string>> }) {
  const col = useColours()
  const segs = segments(plan), total = segs.reduce((n, x) => n + x.secs, 0) || 1
  const rad = (size - stroke) / 2, c = 2 * Math.PI * rad, gap = segs.length < 40 ? 3 : segs.length < 80 ? 1.5 : 0
  let at = 0
  return (
    <Svg width={size} height={size}>
      {segs.map((x, i) => {
        const len = (x.secs / total) * c, from = at
        at += len
        return <Circle key={i} cx={size / 2} cy={size / 2} r={rad} fill="none" stroke={on[x.kind] ?? col[x.kind]} strokeWidth={stroke}
          strokeDasharray={`${Math.max(1, len - gap)} ${c}`} strokeDashoffset={-from} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      })}
    </Svg>
  )
}

/** The whole workout as one bar, each phase in its colour. */
function Timeline({ plan, h = 8, done = 0, light }: { plan: Plan; h?: number; done?: number; light?: boolean }) {
  const col = useColours()
  const segs = segments(plan), total = segs.reduce((n, s) => n + s.secs, 0) || 1
  return (
    <View style={{ height: h, borderRadius: h / 2, overflow: 'hidden', flexDirection: 'row', backgroundColor: light ? 'rgba(255,255,255,0.25)' : T.track }}>
      {segs.map((s, i) => (
        <View key={i} style={{ flex: s.secs / total, backgroundColor: light ? 'rgba(255,255,255,0.55)' : col[s.kind], marginRight: i < segs.length - 1 && segs.length < 60 ? 1 : 0 }} />
      ))}
      {done > 0 ? <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.min(100, done * 100)}%`, backgroundColor: light ? '#fff' : 'rgba(255,255,255,0.6)' }} /> : null}
    </View>
  )
}

// ── Home ──────────────────────────────────────────────────────────────────────
type Mode = 'intervals' | 'rest' | 'heat'

export default function Timer() {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [mode, setMode] = useState<Mode>('intervals')
  const go = (m: Mode) => (m !== 'heat' || pro ? setMode(m) : upgrade('The cold plunge and sauna timer'))
  return (
    <Screen>
      <Header title="Gym Timer" onSettings={() => nav.push(<Settings><TimerSettings /></Settings>)} />
      <Tabs items={[['intervals', 'Intervals'], ['rest', 'Rest'], ['heat', 'Plunge and sauna']] as [Mode, string][]} value={mode} onChange={go} />
      {mode === 'intervals' ? <Intervals /> : mode === 'rest' ? <Rest /> : <Heat />}
      <Spot name="sound"><SoundRow /></Spot>
    </Screen>
  )
}

function Intervals() {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [saved, setSaved] = useStore<Plan[]>('intervals', [])
  const [pickId, setPickId] = useStore<string>('timerPick', 'tabata')
  const [history] = useStore<Done[]>('timerHistory', [])
  const col = useColours()
  const all = [...saved, ...PRESETS]
  const plan = all.find((p) => p.id === pickId) ?? PRESETS[0]
  const mine = saved.some((p) => p.id === plan.id)
  const edit = (p?: Plan) => (pro ? nav.push(<Editor plan={p} onSave={(np) => { setSaved((s) => [np, ...s.filter((x) => x.id !== np.id)]); setPickId(np.id) }} onDelete={p && saved.some((x) => x.id === p.id) ? () => { setSaved((s) => s.filter((x) => x.id !== p.id)); setPickId('tabata') } : undefined} />) : upgrade('Your own timers'))
  const days = history.map((h) => h.day)
  const weekStart = (() => { const d = new Date(); const dow = d.getDay(); return addDays(dayKey(), -(dow === 0 ? 6 : dow - 1)) })()
  const week = history.filter((h) => h.day >= weekStart)
  return (
    <>
      {/* CHANGED (31 Dec 2026, Taj: "a new home screen maybe"): the picked workout is a ring of its rounds on the
          app's colour, with one big play button, and the workouts are tiles underneath. It was a card and a list. */}
      <Spot name="main"><View style={{ backgroundColor: C, borderRadius: 26, paddingTop: 18, paddingBottom: 20, paddingHorizontal: 18, ...lift.button(C) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 23, fontWeight: '800', color: ON }} numberOfLines={1}>{plan.name}</Text>
            <Text style={{ fontSize: 14, fontWeight: '600', color: ON, opacity: 0.8, marginTop: 2 }} numberOfLines={1}>{summary(plan)}</Text>
          </View>
          <TouchableOpacity onPress={() => edit(mine ? plan : { ...plan, id: uuid(), name: `My ${plan.name}` })} hitSlop={6} accessibilityRole="button" accessibilityLabel={mine ? 'Edit this timer' : 'Make your own from this one'}
            style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="Pencil" size={18} colour={ON} />
          </TouchableOpacity>
        </View>
        <TouchableOpacity activeOpacity={0.9} onPress={() => nav.push(<Run plan={plan} />)} accessibilityRole="button" accessibilityLabel={`Start ${plan.name}`}
          style={{ alignSelf: 'center', width: 224, height: 224, marginTop: 16, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ position: 'absolute' }}><PlanRing plan={plan} size={224} stroke={16} on={{ work: '#FFFFFF' }} /></View>
          <Text style={{ fontSize: 50, lineHeight: 58, fontWeight: '900', color: ON, letterSpacing: -1.5, fontVariant: ['tabular-nums'] }}>{clock(totalOf(plan))}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 8, backgroundColor: '#fff', borderRadius: 999, paddingVertical: 11, paddingLeft: 18, paddingRight: 22 }}>
            <Icon name="Play" size={17} colour={C} fill={C} />
            <Text style={{ fontSize: 16, fontWeight: '800', color: C }}>Start</Text>
          </View>
        </TouchableOpacity>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 14, marginTop: 16 }}>
          {KINDS.filter((k) => segments(plan).some((x) => x.kind === k)).map((k) => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: k === 'work' ? '#fff' : col[k] }} />
              <Text style={{ fontSize: 12.5, color: ON, opacity: 0.9, fontWeight: '700' }}>{PHASE[k].name}</Text>
            </View>
          ))}
        </View>
      </View></Spot>

      <Label>Pick a workout</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
        {all.map((p) => <PlanTile key={p.id} plan={p} on={p.id === plan.id} onPress={() => setPickId(p.id)} />)}
        <TouchableOpacity onPress={() => edit()} activeOpacity={0.85} accessibilityRole="button"
          style={{ width: all.length % 2 ? '48.6%' : '100%', minHeight: all.length % 2 ? 124 : 64, alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 18, borderWidth: 1.5, borderStyle: 'dashed', borderColor: tint(C, 0.5), backgroundColor: TINT }}>
          <Icon name="Plus" size={22} colour={C} />
          <Text style={{ fontSize: 14.5, fontWeight: '800', color: C }}>Build your own</Text>
        </TouchableOpacity>
      </View>

      {/* The week streak and totals once there's a workout to count (zeros on a first open look bleak). */}
      {history.length ? (<>
        <Label>Your training</Label>
        <WeekStreak days={days} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Stat value={String(week.length)} label={`workout${week.length === 1 ? '' : 's'} this week`} />
          <Stat value={clock(week.reduce((n, h) => n + h.secs, 0))} label="on the clock this week" />
        </View>
      </>) : null}
      {history.length ? (
        <Card pad={6}>
          {history.slice(0, 5).map((h, i, a) => (
            <Row key={h.id} last={i === a.length - 1} style={{ paddingHorizontal: 12 }}>
              <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: TINT, alignItems: 'center', justifyContent: 'center' }}><Icon name="Timer" size={17} colour={C} /></View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14.5, fontWeight: '700', color: T.ink }} numberOfLines={1}>{h.name}</Text>
                <Text style={{ fontSize: 12, color: T.muted }}>{niceDay(h.day, { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
              </View>
              <Text style={{ fontSize: 14, fontWeight: '700', color: T.ink, fontVariant: ['tabular-nums'] }}>{clock(h.secs)}</Text>
            </Row>
          ))}
        </Card>
      ) : null}
    </>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: T.card, borderRadius: 16, padding: 14, ...lift.card }}>
      <Text style={{ fontSize: 24, fontWeight: '800', color: T.ink, fontVariant: ['tabular-nums'] }}>{value}</Text>
      <Text style={{ fontSize: 12.5, color: T.muted, fontWeight: '600', marginTop: 2 }}>{label}</Text>
    </View>
  )
}

function PlanTile({ plan, on, onPress }: { plan: Plan; on: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`${plan.name}, ${summary(plan)}`}
      style={{ width: '48.6%', minHeight: 124, backgroundColor: T.card, borderRadius: 18, padding: 14, borderWidth: 2, borderColor: on ? C : 'transparent', ...lift.card }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: on ? C : TINT, alignItems: 'center', justifyContent: 'center' }}><Icon name={iconFor(plan.id)} size={20} colour={on ? ON : C} /></View>
        <Text style={{ fontSize: 16, fontWeight: '800', color: on ? C : T.ink, fontVariant: ['tabular-nums'] }}>{clock(totalOf(plan))}</Text>
      </View>
      <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink, marginTop: 10 }} numberOfLines={2}>{plan.name}</Text>
      <Text style={{ fontSize: 12, fontWeight: '500', color: T.muted, marginTop: 2 }} numberOfLines={2}>{summary(plan)}</Text>
    </TouchableOpacity>
  )
}

// ── Build your own (Plus) ─────────────────────────────────────────────────────
function TimeStep({ label, sub, value, onChange, step, min, max = 3600 }: { label: string; sub?: string; value: number; onChange: (v: number) => void; step: number; min: number; max?: number }) {
  const b = (n: number, icon: 'Minus' | 'Plus') => (
    <TouchableOpacity onPress={() => onChange(Math.min(max, Math.max(min, value + n)))} accessibilityRole="button" accessibilityLabel={`${icon === 'Plus' ? 'More' : 'Less'} ${label}`}
      style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: TINT, borderWidth: 1, borderColor: tint(C, 0.18), alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={18} colour={C} />
    </TouchableOpacity>
  )
  return (
    <Row>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink }}>{label}</Text>
        {sub ? <Text style={{ fontSize: 12, color: T.muted }}>{sub}</Text> : null}
      </View>
      {b(-step, 'Minus')}
      <Text style={{ minWidth: 62, textAlign: 'center', fontSize: 17, fontWeight: '800', color: T.ink, fontVariant: ['tabular-nums'] }}>{clock(value)}</Text>
      {b(step, 'Plus')}
    </Row>
  )
}

function Editor({ plan, onSave, onDelete }: { plan?: Plan; onSave: (p: Plan) => void; onDelete?: () => void }) {
  const nav = useNav()
  const [p, setP] = useState<Plan>(plan ?? { id: uuid(), name: '', ready: 10, work: 30, rest: 15, rounds: 8, sets: 1, setRest: 60, cool: 0 })
  const set = (k: keyof Plan) => (v: number) => setP((x) => ({ ...x, [k]: v }))
  const save = () => { onSave({ ...p, name: p.name.trim() || summary(p) }); nav.pop() }
  return (
    <Screen>
      <Back title={plan && onDelete ? 'Edit timer' : 'Your own timer'} />
      <Field label="Name" value={p.name} onChange={(v) => setP({ ...p, name: v })} placeholder="Leg day finisher" />
      <Card pad={14}>
        <TimeStep label="Get ready" sub="Before the first round" value={p.ready} onChange={set('ready')} step={5} min={0} max={60} />
        <TimeStep label="Work" value={p.work} onChange={set('work')} step={5} min={5} />
        <TimeStep label="Rest" sub="Between rounds" value={p.rest} onChange={set('rest')} step={5} min={0} />
        <Row>
          <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: T.ink }}>Rounds</Text>
          <Stepper value={p.rounds} step={1} min={1} onChange={set('rounds')} />
        </Row>
        <Row last={p.sets <= 1}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink }}>Sets</Text>
            <Text style={{ fontSize: 12, color: T.muted }}>Do all the rounds this many times</Text>
          </View>
          <Stepper value={p.sets} step={1} min={1} onChange={set('sets')} />
        </Row>
        {p.sets > 1 ? <TimeStep label="Rest between sets" value={p.setRest} onChange={set('setRest')} step={15} min={0} /> : null}
      </Card>
      <Card pad={14}>
        <TimeStep label="Cool down" sub="At the end, if you want one" value={p.cool} onChange={set('cool')} step={30} min={0} />
      </Card>
      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink }}>Total</Text>
          <Text style={{ fontSize: 24, fontWeight: '800', color: T.ink, fontVariant: ['tabular-nums'] }}>{clock(totalOf(p))}</Text>
        </View>
        <Timeline plan={p} h={10} />
      </Card>
      <Button title="Save timer" icon="Check" onPress={save} />
      {onDelete ? <Button title="Delete this timer" ghost colour="#D92B2B" onPress={() => { onDelete(); nav.pop() }} /> : null}
    </Screen>
  )
}

// ── Sounds ────────────────────────────────────────────────────────────────────
const players = new Map<string, Promise<TimerSound>>()
function play(id: string) {
  if (Platform.OS === 'web' || id === 'none') return
  if (!players.has(id)) players.set(id, loadTimerSound(id))
  players.get(id)!.then(async (s) => { await s.setPositionAsync(0); await s.playAsync() }).catch(() => {})
}
function buzz(kind: 'light' | 'heavy') {
  if (Platform.OS === 'web' || !getValue<boolean>('timerBuzz', true)) return
  try {
    const H = require('expo-haptics') as typeof import('expo-haptics')
    H.impactAsync(kind === 'heavy' ? H.ImpactFeedbackStyle.Heavy : H.ImpactFeedbackStyle.Light).catch(() => {})
  } catch {}
}

/** Keeps the app running with the phone locked: a silent loop with background audio on, and the workout on the
 * lock screen. Does nothing in builds without background audio. */
let keep: Promise<TimerSound> | null = null
function holdOn(title: string) {
  if (Platform.OS === 'web') return
  setTimerBackground(true)
  keep = loadTimerSound('silence')
  keep.then((s) => { try { s.player!.loop = true; s.player!.play(); s.player!.setActiveForLockScreen?.(true, { title, artist: 'Gym Timer', albumTitle: 'Totality' }) } catch {} }).catch(() => {})
}
function letGo() {
  if (Platform.OS === 'web') return
  keep?.then((s) => { try { s.player!.setActiveForLockScreen?.(false); s.player!.pause(); s.player!.remove() } catch {} }).catch(() => {})
  keep = null
  setTimerBackground(false)
}

// ── The run screen ────────────────────────────────────────────────────────────
function Run({ plan }: { plan: Plan }) {
  const nav = useNav()
  const insets = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const segs = useMemo(() => segments(plan), [plan])
  const starts = useMemo(() => { let t = 0; return segs.map((s) => { const a = t; t += s.secs; return a }) }, [segs])
  const total = starts.length ? starts[starts.length - 1] + segs[segs.length - 1].secs : 0
  // Time is worked out from the clock, so it stays right if the phone is slow or locked.
  const [base, setBase] = useState(0) // ms done before the last resume
  const [since, setSince] = useState<number | null>(Date.now())
  const [now, setNow] = useState(Date.now())
  const [finished, setFinished] = useState(false)
  const [confirmStop, setConfirmStop] = useState(false)
  const elapsed = Math.min(total * 1000, base + (since != null ? now - since : 0))
  let idx = 0
  for (let i = 0; i < starts.length; i++) if (starts[i] * 1000 <= elapsed) idx = i
  const seg = segs[idx]
  const segEnd = (starts[idx] + seg.secs) * 1000
  const left = Math.max(0, Math.ceil((segEnd - elapsed) / 1000))
  const next = segs[idx + 1]
  const paused = since == null
  const col = useColours()
  const ph = { name: PHASE[seg.kind].name, colour: col[seg.kind] }
  const fg = onColour(ph.colour)

  useEffect(() => { setAwake(true); holdOn(plan.name); play('beep'); buzz('heavy'); return () => { setAwake(false); letGo() } }, [])
  useEffect(() => {
    if (paused || finished) return
    const t = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(t)
  }, [paused, finished])

  // Beeps: 3, 2, 1 before each phase ends, a new beep as the next starts, and their end sound at the finish.
  const lastIdx = useRef(idx)
  const lastLeft = useRef(left)
  const countdown = getValue<boolean>('timerCount', true)
  useEffect(() => {
    if (finished) return
    if (elapsed >= total * 1000 && total > 0) {
      setFinished(true); setSince(null); beep()
      setValue<Done[]>('timerHistory', (h) => [{ id: uuid(), day: dayKey(), name: plan.name, secs: total, rounds: plan.rounds * plan.sets }, ...h].slice(0, 300), [])
      return
    }
    if (idx !== lastIdx.current) { lastIdx.current = idx; lastLeft.current = left; play('beep'); buzz('heavy'); return }
    if (left !== lastLeft.current) {
      lastLeft.current = left
      if (countdown && left >= 1 && left <= 3 && !paused) { play('ping'); buzz('light') }
    }
  }, [idx, left, elapsed, finished])

  // Back from another app or a locked phone: catch the screen up straight away.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') setNow(Date.now()) })
    return () => sub.remove()
  }, [])

  const jump = (to: number) => {
    const ms = Math.max(0, Math.min(total * 1000 - 1, to * 1000))
    setBase(ms); setSince(paused ? null : Date.now()); setNow(Date.now())
  }
  const back = () => (elapsed - starts[idx] * 1000 > 2000 || idx === 0 ? jump(starts[idx]) : jump(starts[idx - 1]))
  const fwd = () => (idx + 1 < segs.length ? jump(starts[idx + 1]) : jump(total - 0.001))
  const toggle = () => { if (paused) { setSince(Date.now()); setNow(Date.now()) } else { setBase(elapsed); setSince(null) } }

  // The number bumps on 3, 2, 1.
  const bump = useRef(new Animated.Value(1)).current
  useEffect(() => {
    if (paused || finished || left < 1 || left > 3) return
    bump.setValue(1.14)
    Animated.timing(bump, { toValue: 1, duration: 420, useNativeDriver: Platform.OS !== 'web' }).start()
  }, [left, paused, finished])

  // ADDED (31 Dec 2026): the next phase's colour rises up the screen. (A straight fade went grey halfway.)
  const fade = useRef(new Animated.Value(1)).current
  const tones = useRef({ from: ph.colour, to: ph.colour })
  if (tones.current.to !== ph.colour) { tones.current = { from: tones.current.to, to: ph.colour }; fade.setValue(0) }
  useEffect(() => { Animated.timing(fade, { toValue: 1, duration: 480, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start() }, [ph.colour])
  const [burst, setBurst] = useState(true)

  if (finished && burst) return <Burst onDone={() => setBurst(false)} />
  if (finished) return <Finished plan={plan} total={total} onAgain={() => { nav.pop(); nav.push(<Run plan={plan} />) }} />

  const digits = left < 60 ? String(left) : clock(left)
  const tight = height < 720
  const dial = Math.max(150, Math.min(width - 56, height - insets.top - insets.bottom - (tight ? 420 : 470), 380))
  const big = dial * (digits.length <= 2 ? 0.52 : digits.length <= 4 ? 0.31 : 0.26)
  const glass = fg === '#FFFFFF' ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.08)'
  return (
    <View style={{ flex: 1, overflow: 'hidden', backgroundColor: tones.current.from, paddingTop: Math.max(insets.top, 20) + 8, paddingBottom: insets.bottom + 20, paddingHorizontal: 20 }}>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: ph.colour, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [height + 60, 0] }) }] }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <TouchableOpacity onPress={() => (confirmStop ? nav.pop() : (setConfirmStop(true), paused || toggle()))} hitSlop={10} accessibilityRole="button" accessibilityLabel="End workout"
          style={{ height: 40, paddingHorizontal: confirmStop ? 14 : 0, width: confirmStop ? undefined : 40, borderRadius: 20, backgroundColor: glass, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}>
          <Icon name="X" size={20} colour={fg} />
          {confirmStop ? <Text style={{ color: fg, fontWeight: '800', fontSize: 14 }}>Tap again to end</Text> : null}
        </TouchableOpacity>
        <Text style={{ flex: 1, color: fg, opacity: 0.85, fontWeight: '700', fontSize: 15, textAlign: 'right' }} numberOfLines={1}>{plan.name}</Text>
      </View>

      {/* CHANGED (31 Dec 2026, Taj: "maybe the timer can look a bit nicer"): the count sits in a big ring that
          empties as the phase runs, and the number bumps on 3, 2, 1. It was a thin bar under the number. */}
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: fg, fontSize: 26, fontWeight: '900', letterSpacing: 5, marginBottom: tight ? 10 : 20 }}>{paused ? 'PAUSED' : ph.name.toUpperCase()}</Text>
        <View style={{ width: dial, height: dial, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ position: 'absolute', opacity: paused ? 0.55 : 1 }}>
            <Ring size={dial} stroke={tight ? 11 : 15} value={1 - (elapsed - starts[idx] * 1000) / (seg.secs * 1000)} colour={fg} track={glass} />
          </View>
          <Animated.Text style={{ color: fg, fontSize: big, lineHeight: big * 1.1, fontWeight: '900', letterSpacing: -2, fontVariant: ['tabular-nums'], transform: [{ scale: bump }] }} accessibilityLiveRegion="polite">{digits}</Animated.Text>
        </View>
        <Text style={{ color: fg, fontSize: 19, fontWeight: '800', marginTop: tight ? 10 : 20, textAlign: 'center', maxWidth: seg.kind === 'work' ? undefined : width - 150 }}>
          {seg.kind === 'work' || seg.kind === 'rest' ? `Round ${seg.round} of ${plan.rounds}${plan.sets > 1 ? `, set ${seg.set} of ${plan.sets}` : ''}`
            : seg.kind === 'setrest' ? `Set ${seg.set} of ${plan.sets} done` : seg.kind === 'ready' ? `${plan.rounds} round${plan.rounds === 1 ? '' : 's'}${plan.sets > 1 ? `, ${plan.sets} sets` : ''}` : 'Nearly there'}
        </Text>
        {/* ADDED (31 Dec 2026): a dot for each round of this set, filled as they're done. */}
        {plan.rounds > 1 && plan.rounds <= 12 && (seg.kind === 'work' || seg.kind === 'rest') ? (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: tight ? 8 : 12 }} accessible={false}>
            {Array.from({ length: plan.rounds }, (_, i) => {
              const done = i + 1 < seg.round || (i + 1 === seg.round && seg.kind === 'rest'), now = i + 1 === seg.round && !done
              return <View key={i} style={{ width: now ? 24 : 11, height: 11, borderRadius: 6, backgroundColor: done || now ? fg : glass }} />
            })}
          </View>
        ) : null}
      </View>

      {/* ADDED (31 Dec 2026): Tali gets set with you, and has a breather when you do. Never on a work phase. */}
      {next && seg.kind !== 'work' && !confirmStop ? (
        <View pointerEvents="none" style={{ height: 0, alignItems: 'flex-end', paddingRight: 8, zIndex: 2 }}>
          <View style={{ position: 'absolute', bottom: -4, right: 6 }}><Tali pose={seg.kind === 'ready' ? 'thumbs' : 'sleep'} h={tight ? 62 : 92} /></View>
        </View>
      ) : null}
      {next ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: glass, borderRadius: 16, padding: 14, marginBottom: 14 }}>
          <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: col[next.kind], borderWidth: 2, borderColor: fg }} />
          <Text style={{ color: fg, fontSize: 15, fontWeight: '700', flex: 1 }}>Next: {PHASE[next.kind].name}</Text>
          <Text style={{ color: fg, fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{clock(next.secs)}</Text>
        </View>
      ) : (
        <View style={{ backgroundColor: glass, borderRadius: 16, padding: 14, marginBottom: 14 }}>
          <Text style={{ color: fg, fontSize: 15, fontWeight: '800', textAlign: 'center' }}>Last one. Finish strong.</Text>
        </View>
      )}

      <Timeline plan={plan} h={8} done={elapsed / (total * 1000)} light={fg === '#FFFFFF'} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, marginBottom: 18 }}>
        <Text style={{ color: fg, opacity: 0.85, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{clock(Math.floor(elapsed / 1000))}</Text>
        <Text style={{ color: fg, opacity: 0.85, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{clock(Math.max(0, total - Math.floor(elapsed / 1000)))} left</Text>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 28 }}>
        <TouchableOpacity onPress={back} accessibilityRole="button" accessibilityLabel="Back a phase" style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: glass, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="SkipBack" size={24} colour={fg} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => { setConfirmStop(false); toggle() }} accessibilityRole="button" accessibilityLabel={paused ? 'Resume' : 'Pause'}
          style={{ width: 92, height: 92, borderRadius: 46, backgroundColor: fg, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}>
          <Icon name={paused ? 'Play' : 'Pause'} size={38} colour={ph.colour} fill={ph.colour} />
        </TouchableOpacity>
        <TouchableOpacity onPress={fwd} accessibilityRole="button" accessibilityLabel="Skip to the next phase" style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: glass, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="SkipForward" size={24} colour={fg} />
        </TouchableOpacity>
      </View>
    </View>
  )
}

/** ADDED (31 Dec 2026): the ring closes and bursts into confetti, then the finish screen. Tap to skip it. */
const BITS = Array.from({ length: 46 }, (_, i) => ({
  angle: (i / 46) * Math.PI * 2 + (i % 3) * 0.12, far: 150 + ((i * 53) % 170), spin: (i % 2 ? 1 : -1) * (180 + ((i * 71) % 360)),
  colour: ['#FFFFFF', '#F5A623', '#24A35A', '#1C7ED6', '#FCC419', '#D6336C'][i % 6], w: 8 + (i % 3) * 3, h: 12 + (i % 4) * 3,
}))
function Burst({ onDone }: { onDone: () => void }) {
  const { width } = useWindowDimensions()
  const size = Math.min(width - 90, 300)
  const go = useRef(new Animated.Value(0)).current
  const end = useRef(onDone)
  end.current = onDone
  useEffect(() => {
    let live = true
    const native = Platform.OS !== 'web'
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((still) => {
      if (!live) return
      if (still) return end.current()
      Animated.timing(go, { toValue: 1, duration: 1900, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start(({ finished }) => { if (finished && live) end.current() })
    })
    return () => { live = false; go.stopAnimation() }
  }, [])
  return (
    <TouchableOpacity activeOpacity={1} onPress={() => end.current()} accessibilityRole="button" accessibilityLabel="Workout done. Continue" style={{ flex: 1, backgroundColor: C, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {BITS.map((b, i) => (
        <Animated.View key={i} pointerEvents="none" style={{ position: 'absolute', width: b.w, height: b.h, borderRadius: 3, backgroundColor: b.colour,
          opacity: go.interpolate({ inputRange: [0, 0.08, 0.75, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateX: go.interpolate({ inputRange: [0, 1], outputRange: [Math.cos(b.angle) * size * 0.45, Math.cos(b.angle) * (size * 0.45 + b.far * 0.6)] }) },
            { translateY: go.interpolate({ inputRange: [0, 0.6, 1], outputRange: [Math.sin(b.angle) * size * 0.45, Math.sin(b.angle) * (size * 0.45 + b.far), Math.sin(b.angle) * (size * 0.45 + b.far) + 90] }) },
            { rotate: go.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${b.spin}deg`] }) },
          ] }} />
      ))}
      <Animated.View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 15, borderColor: '#fff', alignItems: 'center', justifyContent: 'center',
        transform: [{ scale: go.interpolate({ inputRange: [0, 0.18, 0.4, 1], outputRange: [0.92, 1.08, 1, 1] }) }] }}>
        <Tali pose="celebrate" h={size * 0.62} />
      </Animated.View>
      <Text style={{ color: ON, fontSize: 30, fontWeight: '900', letterSpacing: 5, marginTop: 24 }}>DONE</Text>
    </TouchableOpacity>
  )
}

function Finished({ plan, total, onAgain }: { plan: Plan; total: number; onAgain: () => void }) {
  const nav = useNav()
  const [history] = useStore<Done[]>('timerHistory', [])
  const count = history.length
  return (
    <Screen>
      <Back title="Workout done" />
      <View style={{ backgroundColor: T.card, borderRadius: 24, paddingVertical: 26, paddingHorizontal: 22, alignItems: 'center', gap: 10, ...lift.card }}>
        <Tali pose="celebrate" h={130} />
        <Text style={{ fontSize: 26, fontWeight: '800', color: T.ink, textAlign: 'center' }}>Done. Nice work.</Text>
        <Text style={{ fontSize: 15, color: T.muted, textAlign: 'center' }}>{plan.name}</Text>
        <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch', marginTop: 8 }}>
          {[[clock(total), 'on the clock'], [String(plan.rounds * plan.sets), 'rounds'], [String(count), count === 1 ? 'workout so far' : 'workouts so far']].map(([v, l]) => (
            <View key={l} style={{ flex: 1, backgroundColor: T.soft, borderRadius: 12, paddingVertical: 12, alignItems: 'center' }}>
              <Text style={{ fontSize: 20, fontWeight: '800', color: C, fontVariant: ['tabular-nums'] }}>{v}</Text>
              <Text style={{ fontSize: 11.5, color: T.muted, fontWeight: '600', marginTop: 2, textAlign: 'center' }}>{l}</Text>
            </View>
          ))}
        </View>
      </View>
      <WeekStreak days={history.map((h) => h.day)} />
      <Button title="Go again" icon="RotateCcw" ghost onPress={onAgain} />
      <Button title="Done" onPress={nav.pop} />
    </Screen>
  )
}

// ── Settings for the timer ───────────────────────────────────────────────────
function TimerSettings() {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const col = useColours()
  const [count, setCount] = useStore<boolean>('timerCount', true)
  const [buzzOn, setBuzz] = useStore<boolean>('timerBuzz', true)
  const sw = (v: boolean, set: (v: boolean) => void) => <Switch value={v} onValueChange={set} trackColor={{ true: C, false: '#D6D3D1' }} thumbColor="#fff" {...({ activeThumbColor: '#fff' } as object)} />
  return (
    <>
      <MenuRow icon="Bell" title="3, 2, 1 beeps" sub="Before each work and rest ends" right={sw(count, setCount)} />
      <MenuRow icon="Vibrate" title="Buzz" sub="A buzz as each phase starts" right={sw(buzzOn, setBuzz)} />
      <MenuRow icon="Sparkles" title="Phase colours" sub="Pick the colour for work, rest and the rest"
        right={<View style={{ flexDirection: 'row', gap: 3 }}>{KINDS.map((k) => <View key={k} style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: col[k] }} />)}</View>}
        onPress={() => (pro ? nav.push(<Colours />) : upgrade('Your own phase colours'))} />
    </>
  )
}

/** Plus: a colour for each phase. */
function Colours() {
  const [mine, setMine] = useStore<Partial<Record<Kind, string>>>('timerColours', {})
  const col = useColours()
  return (
    <Screen>
      <Back title="Phase colours" sub="The run screen fills with these" />
      {KINDS.map((k) => {
        const fg = onColour(col[k])
        return (
          <Card key={k} style={{ gap: 12 }}>
            <View style={{ height: 64, borderRadius: 12, backgroundColor: col[k], alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: fg, fontSize: 18, fontWeight: '900', letterSpacing: 4 }}>{PHASE[k].name.toUpperCase()}</Text>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {SWATCHES.map((c) => (
                <TouchableOpacity key={c} onPress={() => setMine((m) => ({ ...m, [k]: c }))} accessibilityRole="radio" accessibilityState={{ selected: col[k] === c }} accessibilityLabel={`${PHASE[k].name} colour ${c}`}
                  style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c, alignItems: 'center', justifyContent: 'center', borderWidth: col[k] === c ? 3 : 0, borderColor: '#fff', ...(col[k] === c ? lift.button(c) : {}) }}>
                  {col[k] === c ? <Icon name="Check" size={16} colour={onColour(c)} /> : null}
                </TouchableOpacity>
              ))}
            </View>
          </Card>
        )
      })}
      <Button title="Back to the Totality colours" ghost onPress={() => setMine({})} />
    </Screen>
  )
}

/** Free: the sound that plays when a timer ends. */
function SoundRow() {
  const nav = useNav()
  const [id] = useStore<string>('sound', 'chime')
  return (
    <Card pad={14} onPress={() => nav.push(<SoundPicker />)}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: TINT, alignItems: 'center', justifyContent: 'center' }}><Icon name="Volume2" size={18} colour={C} /></View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink }}>Finish sound</Text>
          <Text style={{ fontSize: 12.5, color: T.muted }}>{TIMER_SOUNDS.find((x) => x.id === id)?.name ?? 'Chime'}</Text>
        </View>
        <Icon name="ChevronRight" size={18} colour={T.muted} />
      </View>
    </Card>
  )
}

function SoundPicker() {
  const [id, setId] = useStore<string>('sound', 'chime')
  return (
    <Screen>
      <Back title="Finish sound" sub="Plays when a timer ends. Tap one to hear it." />
      <Card pad={6}>
        {TIMER_SOUNDS.map((x, i) => (
          <Row key={x.id} last={i === TIMER_SOUNDS.length - 1} onPress={() => { setId(x.id); beep(x.id) }} style={{ paddingHorizontal: 12 }}>
            <Icon name={x.file ? 'Volume2' : 'Bell'} size={17} colour={x.id === id ? C : T.muted} />
            <Text style={{ flex: 1, fontSize: 15, fontWeight: x.id === id ? '700' : '500', color: T.ink }}>{x.name}</Text>
            {x.id === id ? <Icon name="Check" size={18} colour={C} /> : null}
          </Row>
        ))}
      </Card>
      <P muted style={{ textAlign: 'center', fontSize: 13 }}>Plays with the silent switch on. Your music keeps playing underneath.</P>
    </Screen>
  )
}

// ── Rest: the same presets as Training's rest timer (src/engine/rest.tsx RestSheet) ──
function Rest() {
  const [secs, setSecs] = useStore<number>('restSecs', 120)
  const t = useCountdown()
  const shown = t.active ? t.left : secs
  const pct = t.active && t.total ? (t.left / t.total) * 100 : 100
  return (
    <>
      {/* CHANGED (31 Dec 2026): the count sits in the same ring as the plunge timer. */}
      <View style={{ backgroundColor: T.card, borderRadius: 24, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 24, alignItems: 'center', ...lift.card }}>
        <View style={{ width: 236, height: 236, alignItems: 'center', justifyContent: 'center', marginBottom: 22 }}>
          <View style={{ position: 'absolute' }}><Ring size={236} stroke={13} value={pct / 100} colour={C} track={tint(C, 0.13)} /></View>
          <Text style={{ fontSize: 12, fontWeight: '700', color: T.muted, letterSpacing: 3 }}>{t.paused ? 'PAUSED' : 'REST'}</Text>
          <Text style={{ fontSize: 66, lineHeight: 76, fontWeight: '800', color: C, letterSpacing: -2, fontVariant: ['tabular-nums'] }}>{clock(shown)}</Text>
          <Text style={{ fontSize: 13, fontWeight: '600', color: T.muted }}>{t.active ? `of ${clock(t.total)}` : 'between sets'}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 20, flexWrap: 'wrap', justifyContent: 'center' }}>
          {TIMER_PRESETS.map((p) => {
            const on = (t.active ? t.total : secs) === p
            return (
              <TouchableOpacity key={p} onPress={() => { setSecs(p); if (t.active) t.start(p) }} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={`Rest ${formatPreset(p)}`}
                style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, borderColor: on ? C : '#E5E5E5', backgroundColor: on ? TINT : 'transparent' }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: on ? C : T.muted }}>{formatPreset(p)}</Text>
              </TouchableOpacity>
            )
          })}
        </View>
        {t.active ? (
          <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
            <TouchableOpacity onPress={() => t.add(-15)} style={{ flex: 1, paddingVertical: 14, borderRadius: 12, borderWidth: 1.5, borderColor: C, alignItems: 'center' }}><Text style={{ color: C, fontWeight: '700', fontSize: 15 }}>-15 s</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => (t.paused ? t.resume() : t.pause())} accessibilityLabel={t.paused ? 'Resume' : 'Pause'} style={{ flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: C, alignItems: 'center', ...lift.button(C) }}>
              <Icon name={t.paused ? 'Play' : 'Pause'} size={20} colour={ON} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => t.add(15)} style={{ flex: 1, paddingVertical: 14, borderRadius: 12, borderWidth: 1.5, borderColor: C, alignItems: 'center' }}><Text style={{ color: C, fontWeight: '700', fontSize: 15 }}>+15 s</Text></TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity onPress={() => t.start(secs)} activeOpacity={0.85} accessibilityRole="button" style={{ alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, paddingVertical: 15, borderRadius: 12, backgroundColor: C, ...lift.button(C) }}>
            <Icon name="Play" size={18} colour={ON} /><Text style={{ color: ON, fontSize: 16, fontWeight: '800' }}>Start rest</Text>
          </TouchableOpacity>
        )}
        {t.active ? (
          <TouchableOpacity onPress={t.stop} activeOpacity={0.7} style={{ paddingVertical: 8, paddingHorizontal: 24, marginTop: 8 }} accessibilityRole="button" accessibilityLabel="Skip rest">
            <Text style={{ fontSize: 14, fontWeight: '600', color: T.muted }}>Skip</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <P muted style={{ textAlign: 'center', fontSize: 13 }}>About 1 to 2 minutes for smaller exercises, 2 to 3 for big lifts.</P>
    </>
  )
}

// ── Plunge and sauna (Plus) ───────────────────────────────────────────────────
function Dial({ left, total, sub, colour = C }: { left: number; total: number; sub: string; colour?: string }) {
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', height: 310 }}>
      <View style={{ position: 'absolute' }}><Ring size={290} stroke={14} value={total ? left / total : 0} colour={colour} track={tint(colour, 0.15)} /></View>
      <Text style={{ fontSize: 84, fontWeight: '800', color: T.ink, letterSpacing: -3, fontVariant: ['tabular-nums'] }}>{clock(left)}</Text>
      <Text style={{ fontSize: 15, color: T.muted }}>{sub}</Text>
    </View>
  )
}

function Heat() {
  const [log, setLog] = useStore<Plunge[]>('plunges', [])
  const [kind, setKind] = useState<Plunge['kind']>('Cold plunge')
  const [mins, setMins] = useState(3)
  const t = useCountdown(() => setLog((l) => [{ id: uuid(), day: dayKey(), kind, secs: mins * 60 }, ...l].slice(0, 200)))
  const colour = kind === 'Sauna' ? '#D9480F' : '#1497D4'
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['Cold plunge', 'Sauna'] as const).map((k) => <Chip key={k} text={k} on={kind === k} onPress={() => { setKind(k); setMins(k === 'Sauna' ? 15 : 3) }} />)}
      </View>
      <Dial left={t.active ? t.left : mins * 60} total={t.active ? t.total : mins * 60} sub={kind} colour={colour} />
      {t.active ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><Button title={t.paused ? 'Resume' : 'Pause'} icon={t.paused ? 'Play' : 'Pause'} onPress={() => (t.paused ? t.resume() : t.pause())} /></View>
          <View style={{ flex: 1 }}><Button title="Stop" ghost onPress={t.stop} /></View>
        </View>
      ) : (
        <>
          <Card style={{ alignItems: 'center' }}><Stepper value={mins} step={1} min={1} suffix="min" onChange={setMins} /></Card>
          <Button title="Start" icon="Play" onPress={() => t.start(mins * 60)} />
        </>
      )}
      <P muted>Start short and build up. Get out if you feel dizzy or unwell, and skip it if a doctor has told you to.</P>
      {log.length ? (
        <Card>
          <H>Recent</H>
          {log.slice(0, 6).map((p, i, a) => (
            <Row key={p.id} last={i === a.length - 1}>
              <Icon name={p.kind === 'Sauna' ? 'Sun' : 'Snowflake'} size={18} colour={p.kind === 'Sauna' ? '#D9480F' : '#1497D4'} />
              <Text style={{ flex: 1, color: T.ink }}>{p.kind}, {Math.round(p.secs / 60)} min</Text>
              <Text style={{ color: T.muted, fontSize: 12.5 }}>{niceDay(p.day, { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
            </Row>
          ))}
        </Card>
      ) : null}
    </>
  )
}
