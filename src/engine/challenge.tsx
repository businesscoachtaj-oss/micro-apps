// src/engine/challenge.tsx: the four 30 day challenges (push-ups, plank, squats, abs).
// Each builds a little every day with a rest day each week. All 30 days of the easier version are free
// (Taj, 5 Dec 2026), and so are the streak, its badges and the day 30 badge; the standard and harder
// versions come with the upgrade. A warm-up before and a stretch after each day are free.
import React, { useEffect, useState } from 'react'
import { Spot } from '../spots'
import { Text, TouchableOpacity, View } from 'react-native'
import { useExerciseMedia } from '../account'
import { dayKey, niceDay } from '../day'
import { useStore } from '../store'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Back, BigLink, Button, C, Card, H, Header, Icon, MenuRow, ON, P, Screen, Stepper, T, TINT, Tabs, Tali, UpgradeCard, lift, useNav } from '../kit'
import { Settings, useUpgrade } from '../common'
import { usePro } from '../pro'
import { clock, useCountdown } from './countdown'
import { RestSheet, useRestTimer } from './rest'
import { tierColour, useStreak } from './streak'
import { tap } from './beep'
import { Demo } from './workout'
import { RoutinePlayer } from './player'
import { countdown, quiet, say } from './voice'
import R from '../data/routines.json'
import { APP } from '../variant'

export type Level = 'easier' | 'standard' | 'harder'
export type Part = { move: string; amount: number; unit: 'reps' | 'secs'; each?: boolean }
export type DayPlan = { rest: boolean; sets: Part[]; note?: string }
export type ChallengeDef = { title: string; unit: string; demo: Record<Level, string>; day: (d: number, level: Level) => DayPlan; headline: (p: DayPlan) => [string, string] }

const FREE_LEVEL: Level = 'easier'
// ADDED (5 Dec 2026): moves with no 3D demo in the library yet show the closest one, with a line saying so.
const DEMO_OF: Record<string, [string, string]> = {
  'Kneeling Push-Up': ['Push-Up', 'Shown as a full push-up. Do yours with your knees down.'],
  'Plank on your knees': ['Plank', 'Shown as a full plank. Do yours with your knees down.'],
}
export const demoName = (move: string) => DEMO_OF[move]?.[0] ?? move
export const demoNote = (move: string) => DEMO_OF[move]?.[1]

// ADDED (5 Dec 2026, Taj said yes to the Leap Fitness comparison: Leap's challenge apps have a warm-up and a
// cool-down every day). Both free, from Training's routines (src/data/routines.json): the quick 5 minute
// warm-up, and the mobility routine that suits each challenge for after. The challenges are done at home, so
// moves that need a band or a bar are left out.
const noKit = (moves: any[]) => moves.filter((m) => !/band|dead hang/i.test(m.name))
const routine = (group: 'warmups' | 'mobility', key: string) => (R as any)[group].find((r: any) => r.key === key)
const WARM_UP = routine('warmups', 'wu-quick')
const COOL_DOWN = routine('mobility', ({ pushups: 'mob-upper', arms: 'mob-upper', squats: 'mob-hips', splits: 'mob-hips' } as Record<string, string>)[APP.id] ?? 'mob-low')
function playRoutine(nav: ReturnType<typeof useNav>, r: any, title: string) {
  nav.push(<RoutinePlayer title={title} moves={noKit(r.moves)} onFinish={() => nav.pop()} />)
}
function RoutineLink({ icon, title, sub, onPress }: { icon: 'Flame' | 'Wind'; title: string; sub: string; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} accessibilityRole="button"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: T.bg, borderRadius: 12, paddingVertical: 11, paddingHorizontal: 12 }}>
      <Icon name={icon} size={18} colour={C} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 14, fontWeight: '800', color: T.ink }}>{title}</Text>
        <Text style={{ fontSize: 12, color: T.muted, marginTop: 1 }}>{sub}</Text>
      </View>
      <Icon name="ChevronRight" size={16} colour={T.muted} />
    </TouchableOpacity>
  )
}
export const isRest = (d: number) => d % 7 === 0 && d < 30
export const scale = (n: number, level: Level) => Math.max(1, Math.round(n * (level === 'easier' ? 0.6 : level === 'harder' ? 1.35 : 1)))

type Progress = { level: Level; done: number[]; started: string; dates?: string[] } // dates: the days a challenge day was ticked off (for the streak)
// ADDED (5 Dec 2026, Taj): what you actually did on each set of a day (reps, or seconds held), saved when you
// finish the day. Store key 'log', by day number. Free, like the rest of the easier version.
type DayLog = { date: string; level: Level; got: number[] }

export function ChallengeApp({ def }: { def: ChallengeDef }) {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [p, setP] = useStore<Progress>('progress', { level: FREE_LEVEL, done: [], started: dayKey(), dates: [] })
  const level: Level = pro ? p.level : FREE_LEVEL // without the upgrade it is always the easier version
  const day = Math.min(30, (p.done.length ? Math.max(...p.done) : 0) + 1)
  const finished = p.done.includes(30)
  const plan = def.day(day, level)
  const media = useExerciseMedia([demoName(def.demo[level])])
  // FIX (5 Dec 2026): no headline on a rest day (Plank's read the first set, and a rest day has none, so it crashed).
  const [big, small] = plan.rest ? ['', ''] : def.headline(plan)
  // ADDED (5 Dec 2026, Taj): Nutrition's streak and badges. A day counts when you tick off a challenge day.
  const { streak, card: streakCard, modals } = useStreak(p.dates ?? [], { title: 'Challenge Streak', nudge: (n) => `Do today's to keep your ${n} day streak`, lines: { 30: 'A whole month. This is just part of your day now.' } })
  const [log, setLog] = useStore<Record<string, DayLog>>('log', {})
  const tick = (d: number) => setP((x) => ({ ...x, done: [...new Set([...x.done, d])], dates: [...new Set([...(x.dates ?? []), dayKey()])] }))
  const start = () => nav.push(<DayScreen def={def} day={day} level={level} onDone={(got) => {
    tick(day)
    setLog((l) => ({ ...l, [day]: { date: dayKey(), level, got } }))
    nav.pop()
    nav.push(day === 30 ? <Badge title={def.title} /> : <DayDone def={def} day={day} plan={plan} got={got} streak={streak.alive ? streak.current : streak.current + 1} />)
  }} />)
  const logged = p.done.some((d) => log[d])
  return (
    <Screen>
      <Header title={`30 Day ${def.title}`} sub={finished ? 'All 30 days done' : `Day ${day} of 30`} onSettings={() => nav.push(
        <Settings>
          <MenuRow icon="RotateCcw" title="Start again" sub="Back to day 1 at the same level." onPress={() => { setP({ ...p, done: [], started: dayKey() }); nav.pop() }} />
        </Settings>,
      )} />
      {/* CHANGED (5 Dec 2026, Taj): laid out like Training's today card. */}
      <Spot name="main"><View style={todayCard}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8 }}>
          <Text style={{ fontSize: 12, fontWeight: '800', color: T.muted, letterSpacing: 0.5, flexShrink: 1 }}>{`${def.title}, ${level} version`.toUpperCase()}</Text>
          {finished ? <Pill text="DONE" colour={SUCCESS} bg="#E8F8F0" /> : <Pill text={`Day ${day} of 30`} />}
        </View>
        {plan.rest ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
            <Icon name="Moon" size={30} colour={T.muted} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 17, fontWeight: '800', color: T.ink }}>Rest day</Text>
              <Text style={{ fontSize: 13, color: T.muted, fontWeight: '600', marginTop: 2, lineHeight: 18 }}>Rest is part of the plan. Tick it off and come back tomorrow.</Text>
            </View>
          </View>
        ) : (
          <>
            <Text style={{ fontSize: 22, fontWeight: '800', color: T.ink, marginBottom: 2 }}>{big} {small}</Text>
            <Text style={{ fontSize: 13, color: T.muted, fontWeight: '600', marginBottom: 12, lineHeight: 18 }}>{plan.note ?? describe(plan)}</Text>
          </>
        )}
        <TouchableOpacity onPress={plan.rest ? () => tick(day) : start} activeOpacity={0.85} style={[{ backgroundColor: C, borderRadius: 12, paddingVertical: 14, alignItems: 'center' }, lift.button(C)]}>
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>{plan.rest ? 'Tick off the rest day' : `Start day ${day}`}</Text>
        </TouchableOpacity>
        {!plan.rest && !finished && WARM_UP ? (
          <View style={{ marginTop: 10 }}>
            <RoutineLink icon="Flame" title="Warm up first" sub={`${noKit(WARM_UP.moves).length} moves, about ${WARM_UP.minutes} minutes`} onPress={() => playRoutine(nav, WARM_UP, 'Warm-up')} />
          </View>
        ) : null}
      </View></Spot>
      {streakCard}
      <Tabs items={(['easier', 'standard', 'harder'] as Level[]).map((l) => [l, l[0].toUpperCase() + l.slice(1)] as [Level, string])} value={level}
        locked={(l) => l !== FREE_LEVEL && !pro} onChange={(l) => (l !== FREE_LEVEL && !pro ? upgrade(`The ${l} version`) : setP({ ...p, level: l }))} />
      <Spot name="days"><Card>
        <H>Your 30 days</H>
        {logged ? <Text style={{ fontSize: 12.5, color: T.muted, marginTop: -4, marginBottom: 8 }}>Tap a day you've done to see your sets.</Text> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
          {Array.from({ length: 30 }, (_, i) => i + 1).map((d) => {
            const done = p.done.includes(d), now = d === day && !finished
            const entry = done ? log[d] : undefined
            return (
              <TouchableOpacity key={d} disabled={!entry} onPress={() => entry && nav.push(<DayLogScreen def={def} day={d} entry={entry} />)}
                accessibilityRole={entry ? 'button' : undefined} accessibilityLabel={entry ? `Day ${d}, see your sets` : undefined} activeOpacity={0.8}
                style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
                backgroundColor: done ? C : now ? TINT : T.soft, borderWidth: now ? 2 : 0, borderColor: C }}>
                {done ? <Icon name="Check" size={16} colour={ON} />
                  : <Text style={{ fontWeight: '800', color: now ? C : isRest(d) ? T.muted : T.ink, fontSize: isRest(d) ? 11 : 14 }}>{isRest(d) ? 'Rest' : d}</Text>}
              </TouchableOpacity>
            )
          })}
        </View>
      </Card></Spot>
      <Card>
        <H>How to do it</H>
        <Demo media={media[demoName(def.demo[level])]} h={200} />
        <Text style={{ color: C, fontWeight: '800', marginTop: 6 }}>{def.demo[level]}</Text>
        {demoNote(def.demo[level]) ? <Text style={{ fontSize: 12.5, color: T.muted, marginTop: 2 }}>{demoNote(def.demo[level])}</Text> : null}
      </Card>
      {modals}
    </Screen>
  )
}

const SUCCESS = '#2ECC71'
const todayCard = { backgroundColor: T.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card } as const
function Pill({ text, colour = C, bg = TINT }: { text: string; colour?: string; bg?: string }) {
  return <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}><Text style={{ fontSize: 11, fontWeight: '800', color: colour, letterSpacing: 0.4 }}>{text}</Text></View>
}

const amountText = (x: Part) => (x.unit === 'secs' ? `${x.amount} s` : `${x.amount}`) + (x.each ? ' each side' : '')
const amountLong = (x: Part) => (x.unit === 'secs' ? `${x.amount} seconds` : `${x.amount} reps`) + (x.each ? ' each side' : '')
/** What was done on a set: "5 reps", or "40 of 60 seconds" for a hold stopped early. */
const didText = (x: Part, got: number) => (got === x.amount ? amountLong(x)
  : x.unit === 'secs' ? `${got} of ${x.amount} seconds${x.each ? ' each side' : ''}` : `${got} reps${x.each ? ' each side' : ''}`)
export function describe(p: DayPlan) {
  const same = p.sets.every((x) => x.move === p.sets[0].move)
  return same ? `${p.sets.length} sets: ${p.sets.map(amountText).join(', ')}` : p.sets.map((x) => `${x.move} ${amountText(x)}`).join(', ')
}

/** CHANGED (5 Dec 2026, Taj): a challenge day runs like the main app's routine player (livewell
 * components/offday/RoutinePlayer.tsx): the coloured card with the set you are on and a Done (or Start)
 * button, the sets ticking off below, Finish at the bottom. Between sets, Training's rest timer. */
// CHANGED (5 Dec 2026, Taj): logs what you actually did. Done saves the target; on a rep set you've done you can
// tap the number and change it to the reps you got. Stopping a hold early saves the seconds you held.
function DayScreen({ def, day, level, onDone }: { def: ChallengeDef; day: number; level: Level; onDone: (got: number[]) => void }) {
  const plan = def.day(day, level)
  const media = useExerciseMedia([...new Set(plan.sets.map((x) => demoName(x.move)))])
  const insets = useSafeAreaInsets()
  const [at, setAt] = useState(0)
  const [done, setDone] = useState<boolean[]>(plan.sets.map(() => false))
  const [got, setGot] = useState<number[]>(plan.sets.map((s) => s.amount))
  const [editing, setEditing] = useState<number | null>(null)
  const setGotAt = (i: number, v: number) => setGot((g) => g.map((n, j) => (j === i ? v : n)))
  const timer = useRestTimer()
  const hold = useCountdown(() => next())
  const x = plan.sets[at]
  const all = done.every(Boolean)
  const count = done.filter(Boolean).length
  // The voice coach (src/engine/voice.ts): the set, the last three seconds of a hold, rest and what's next.
  useEffect(() => { countdown(hold.left, hold.running) }, [hold.left, hold.running])
  useEffect(() => { if (x) say(`${x.move}. Set 1. ${amountLong(x)}`); return () => quiet() }, [])
  function next() {
    tap()
    if (x.unit === 'secs') {
      const side = x.each ? 2 : 1
      const held = hold.active && hold.left > 1 ? x.amount * side - hold.left : x.amount * side // the last second counts as done
      setGotAt(at, Math.max(0, Math.min(x.amount, Math.round(held / side))))
    }
    hold.stop()
    const marked = done.map((v, i) => (i === at ? true : v))
    setDone(marked)
    const n = marked.findIndex((v) => !v)
    if (n !== -1) { setAt(n); timer.start(60); say(`Rest. Next, set ${n + 1}. ${plan.sets[n].move}, ${amountLong(plan.sets[n])}`) }
    // FIX (6 Dec 2026): the last set closes the rest timer, which was left covering the Finish button.
    else { timer.skip(); say(`Day ${day} done. Nice work.`) }
  }
  const secs = x?.unit === 'secs'
  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <Screen>
        <Back title={`Day ${day}`} sub={all ? 'All sets done' : `Set ${at + 1} of ${plan.sets.length}`} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, padding: 16, backgroundColor: C }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 12, fontWeight: '800', letterSpacing: 0.6, color: 'rgba(255,255,255,0.9)' }} numberOfLines={2}>
              {/* CHANGED (6 Dec 2026): the move only, like the routine player; the set number is in the header above. */}
              {all ? 'ALL DONE' : x.move.toUpperCase()}
            </Text>
            <Text style={{ fontSize: 40, fontWeight: '800', color: '#fff', letterSpacing: -1, fontVariant: ['tabular-nums'] }}>
              {all ? `${count} of ${plan.sets.length}` : secs ? clock(hold.active ? hold.left : x.amount * (x.each ? 2 : 1)) : `${x.amount} reps`}
            </Text>
          </View>
          {!all ? (
            secs && !hold.active ? <PillButton icon="Play" text="Start" onPress={() => { say('Go'); hold.start(x.amount * (x.each ? 2 : 1)) }} />
              : secs ? <PillButton icon="Check" text="Done" onPress={next} />
              : <PillButton icon="Check" text="Done" onPress={next} />
          ) : null}
        </View>
        <View style={{ borderRadius: 14, overflow: 'hidden', backgroundColor: T.card, ...lift.card }}>
          {plan.sets.map((m, i) => (
            <View key={i} style={{ borderBottomWidth: i === plan.sets.length - 1 ? 0 : 1, borderBottomColor: '#F2F1EF', backgroundColor: (i === at && !all) || editing === i ? '#FBFAF8' : T.card }}>
              <TouchableOpacity onPress={() => { if (!done[i]) { setAt(i); hold.stop(); setEditing(null) } }} activeOpacity={0.8}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 }}
                accessibilityLabel={`${m.move}, ${done[i] ? `${didText(m, got[i])}, done` : amountLong(m)}`}>
                <View style={[{ width: 26, height: 26, borderRadius: 13, backgroundColor: T.bg, alignItems: 'center', justifyContent: 'center' },
                  done[i] ? { backgroundColor: C } : i === at ? { borderWidth: 2, borderColor: C, backgroundColor: '#fff' } : null]}>
                  {done[i] ? <Icon name="Check" size={14} colour="#fff" /> : <Text style={{ fontSize: 13, fontWeight: '800', color: i === at ? C : T.ink }}>{i + 1}</Text>}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink }}>{m.move}</Text>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: T.muted, marginTop: 2 }}>Set {i + 1}{done[i] && got[i] !== m.amount ? `, target ${m.amount}` : ''}</Text>
                </View>
                {done[i] && m.unit === 'reps' ? (
                  <TouchableOpacity onPress={() => setEditing(editing === i ? null : i)} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={`Change the reps for set ${i + 1}`}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 5, paddingHorizontal: 9, borderRadius: 8, backgroundColor: TINT }}>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: C }}>{didText(m, got[i])}</Text>
                    <Icon name="Pencil" size={12} colour={C} />
                  </TouchableOpacity>
                ) : <Text style={{ fontSize: 13, fontWeight: '800', color: T.ink }}>{done[i] ? didText(m, got[i]) : amountLong(m)}</Text>}
              </TouchableOpacity>
              {editing === i ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: 14, paddingBottom: 12 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: T.muted, flexShrink: 1 }}>Reps you did{m.each ? ' each side' : ''}</Text>
                  <Stepper value={got[i]} onChange={(v) => setGotAt(i, v)} />
                </View>
              ) : null}
            </View>
          ))}
        </View>
        {x ? (
          <Card>
            <H>How to do it</H>
            <Demo media={media[demoName(x.move)]} h={200} />
            <Text style={{ color: C, fontWeight: '800', marginTop: 6 }}>{x.move}</Text>
            {demoNote(x.move) ? <Text style={{ fontSize: 12.5, color: T.muted, marginTop: 2 }}>{demoNote(x.move)}</Text> : null}
          </Card>
        ) : null}
        <View style={{ height: 90 }} />
      </Screen>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, paddingBottom: insets.bottom + 16, backgroundColor: T.card, borderTopWidth: 1, borderTopColor: '#EDEDED' }}>
        <TouchableOpacity onPress={() => { if (all) { timer.skip(); onDone(got) } }} disabled={!all} activeOpacity={0.85}
          style={[{ borderRadius: 12, paddingVertical: 15, alignItems: 'center', backgroundColor: all ? C : T.muted }, all ? lift.button(C) : null]}>
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>{all ? 'Finish and save' : `Finish, ${count} of ${plan.sets.length} done`}</Text>
        </TouchableOpacity>
      </View>
      <RestSheet timer={timer} />
    </View>
  )
}

function PillButton({ icon, text, onPress }: { icon: 'Play' | 'Check'; text: string; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={text}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 999, paddingVertical: 10, paddingHorizontal: 14 }}>
      <Icon name={icon} size={18} colour="#fff" />
      <Text style={{ fontSize: 15, fontWeight: '800', color: '#fff' }}>{text}</Text>
    </TouchableOpacity>
  )
}

/** CHANGED (5 Dec 2026, Taj): the end of a day, laid out like Training's Session Complete: Tali's card,
 * then the numbers, then Done. */
function DayDone({ def, day, plan, got, streak }: { def: ChallengeDef; day: number; plan: DayPlan; got: number[]; streak: number }) {
  const nav = useNav()
  // the numbers are what you did, not the plan (5 Dec 2026)
  const [big, small] = def.headline({ ...plan, sets: plan.sets.map((s, i) => ({ ...s, amount: got[i] ?? s.amount })) })
  const left = 30 - day
  return (
    <Screen>
      <Back title={`Day ${day} done`} />
      <View style={{ backgroundColor: T.card, borderRadius: 20, paddingTop: 20, paddingBottom: 24, paddingHorizontal: 22, alignItems: 'center', borderWidth: 1, borderColor: '#EDEDED', ...lift.card }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', marginBottom: 14 }}>
          <Tali pose="celebrate" h={104} />
          <View style={{ width: 84, height: 84, borderRadius: 42, marginLeft: -6, marginBottom: 18, backgroundColor: '#FFF4E5', borderWidth: 2, borderColor: '#FFD9A0', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 46 }}>🔥</Text>
          </View>
        </View>
        <Text style={{ fontSize: 11, fontWeight: '800', color: C, letterSpacing: 1.4, marginBottom: 6 }}>TALI SAYS</Text>
        <Text style={{ fontSize: 24, fontWeight: '900', color: T.ink, textAlign: 'center', lineHeight: 30 }}>Day {day} <Text style={{ color: C }}>done!</Text></Text>
        <Text style={{ fontSize: 14.5, color: T.muted, textAlign: 'center', marginTop: 8, lineHeight: 21 }}>
          {`${big} ${small} today. ${left > 0 ? `${left} ${left === 1 ? 'day' : 'days'} to go.` : 'That is all 30 days.'}`}
        </Text>
      </View>
      <View style={{ backgroundColor: T.card, borderRadius: 16, padding: 20, flexDirection: 'row', borderWidth: 1, borderColor: '#EDEDED', ...lift.card }}>
        {[[`${big}`, small.toUpperCase()], [`${day}/30`, 'DAYS DONE'], [`${streak}`, streak === 1 ? 'DAY STREAK' : 'DAY STREAK']].map(([v, l], i) => (
          <React.Fragment key={i}>
            {i > 0 ? <View style={{ width: 1, backgroundColor: '#EDEDED', marginVertical: 4 }} /> : null}
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={{ fontSize: 22, fontWeight: '800', color: i === 2 ? tierColour(streak) : C, marginBottom: 4 }}>{v}</Text>
              <Text style={{ fontSize: 10, color: T.muted, fontWeight: '700', letterSpacing: 0.5, textAlign: 'center' }}>{l}</Text>
            </View>
          </React.Fragment>
        ))}
      </View>
      {COOL_DOWN ? (
        <View style={{ backgroundColor: T.card, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: '#EDEDED', ...lift.card }}>
          <RoutineLink icon="Wind" title="Stretch it out" sub={`${COOL_DOWN.name}, ${noKit(COOL_DOWN.moves).length} moves, about ${COOL_DOWN.minutes} minutes`} onPress={() => playRoutine(nav, COOL_DOWN, 'Cool-down')} />
        </View>
      ) : null}
      <TouchableOpacity onPress={nav.pop} activeOpacity={0.85} style={[{ backgroundColor: C, borderRadius: 14, paddingVertical: 18, alignItems: 'center' }, lift.button(C)]}>
        <Text style={{ fontSize: 17, fontWeight: '800', color: '#fff', letterSpacing: 0.3 }}>Done</Text>
      </TouchableOpacity>
    </Screen>
  )
}

/** ADDED (5 Dec 2026, Taj): a day you've done, from the 30 days grid. Each set, with what you did against the target. */
function DayLogScreen({ def, day, entry }: { def: ChallengeDef; day: number; entry: DayLog }) {
  const plan = def.day(day, entry.level)
  return (
    <Screen>
      <Back title={`Day ${day}`} sub={`${niceDay(entry.date, { weekday: 'long', day: 'numeric', month: 'short' })}, ${entry.level} version`} />
      <View style={{ borderRadius: 14, overflow: 'hidden', backgroundColor: T.card, ...lift.card }}>
        {plan.sets.map((m, i) => {
          const g = entry.got[i] ?? m.amount
          return (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: i === plan.sets.length - 1 ? 0 : 1, borderBottomColor: '#F2F1EF' }}>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: C, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: '#fff' }}>{i + 1}</Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink }}>{m.move}</Text>
                <Text style={{ fontSize: 12, fontWeight: '600', color: T.muted, marginTop: 2 }}>Set {i + 1}{g !== m.amount ? `, target ${m.amount}` : ''}</Text>
              </View>
              <Text style={{ fontSize: 13, fontWeight: '800', color: T.ink }}>{didText(m, g)}</Text>
            </View>
          )
        })}
      </View>
    </Screen>
  )
}

function Badge({ title }: { title: string }) {
  const nav = useNav()
  return (
    <Screen>
      <Back title="30 days done" />
      <View style={{ backgroundColor: T.card, borderRadius: 24, paddingVertical: 28, paddingHorizontal: 24, alignItems: 'center', gap: 12, ...lift.card }}>
        <View style={{ width: 180, height: 180, borderRadius: 90, backgroundColor: C, alignItems: 'center', justifyContent: 'center', ...lift.button(C) }}>
          <Icon name="Trophy" size={64} colour={ON} />
          <Text style={{ color: ON, fontWeight: '800', fontSize: 20, marginTop: 6 }}>30 days</Text>
        </View>
        <Text style={{ fontSize: 26, fontWeight: '800', color: T.ink, textAlign: 'center', marginTop: 6 }}>30 Day {title}, done</Text>
        <Text style={{ fontSize: 15, color: T.muted, textAlign: 'center', lineHeight: 21 }}>Thirty days in a row is a habit now. Try the harder version, or keep going with a full plan in Totality Training.</Text>
        <Tali pose="celebrate" h={110} />
      </View>
      <TouchableOpacity onPress={nav.pop} activeOpacity={0.85} style={[{ backgroundColor: C, borderRadius: 14, paddingVertical: 18, alignItems: 'center' }, lift.button(C)]}>
        <Text style={{ fontSize: 17, fontWeight: '800', color: '#fff', letterSpacing: 0.3 }}>Done</Text>
      </TouchableOpacity>
      <BigLink />
    </Screen>
  )
}

export function splitReps(total: number, sets = 4): number[] {
  const base = Math.floor(total / sets), extra = total % sets
  return Array.from({ length: sets }, (_, i) => base + (i < extra ? 1 : 0))
}
