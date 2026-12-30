// Walking Plan by Totality. ADDED (5 Dec 2026, Taj: build the apps from the Leap Fitness comparison; Leap's
// Walking for Weight Loss and Running to Lose Weight). 12 weeks of interval walks, three a week, run on
// Training's routine player with the voice coach calling each change of pace (src/engine/player.tsx, voice.ts).
// The screen stays on while a walk runs (the timer keeps it awake), so the voice keeps going.
// Free: the 12 week walking plan, the voice, history and Training's week streak, a daily reminder.
// Plus: the power walking plan and the walk to jog plan.
// No GPS: it times the walk, it doesn't measure distance or pace, and it never says it does.
import React from 'react'
import { Spot } from '../spots'
import { Text, TouchableOpacity, View } from 'react-native'
import { dayKey, niceDay, uuid } from '../day'
import { useStore } from '../store'
import { RoutinePlayer, type PlayMove } from '../engine/player'
import { WeekStreak } from '../engine/streak'
import { BigLink, C, Header, Icon, ON, Screen, Settings, T, Tabs, Tali, UpgradeCard, lift, tint, usePro, useNav, useUpgrade } from './shared'

type PlanKey = 'walk' | 'power' | 'jog'
type Walk = { id: string; day: string; plan: PlanKey; week: number; minutes: number; done: number; of: number }
type Progress = { week: number; done: number } // walks done this week (0 to 3)

// [fast part in minutes, easy part in minutes, rounds] for each of the 12 weeks
const PLANS: Record<PlanKey, { name: string; fast: string; how: string; weeks: [number, number, number][] }> = {
  walk: {
    name: 'Walking', fast: 'Brisk walk', how: 'Walk fast enough that talking takes some effort.',
    weeks: [[2, 2, 4], [3, 2, 4], [3, 1, 5], [4, 1, 5], [5, 1, 4], [6, 1, 4], [8, 1, 3], [10, 1, 3], [12, 1, 2], [15, 1, 2], [20, 2, 1], [30, 0, 1]],
  },
  power: {
    name: 'Power walking', fast: 'Power walk', how: 'As fast as you can walk, arms bent and swinging. You should be breathing hard.',
    weeks: [[1, 2, 5], [2, 2, 5], [2, 1, 6], [3, 1, 6], [4, 1, 5], [5, 1, 5], [6, 1, 4], [8, 1, 4], [10, 1, 3], [12, 1, 3], [15, 1, 2], [20, 1, 2]],
  },
  jog: {
    name: 'Walk to jog', fast: 'Easy jog', how: 'A slow jog, slow enough to talk in short sentences.',
    weeks: [[1, 2, 6], [1, 1.5, 7], [2, 2, 5], [3, 2, 4], [4, 2, 4], [5, 2, 3], [7, 2, 3], [8, 1, 3], [10, 1, 2], [12, 1, 2], [15, 1, 2], [25, 0, 1]],
  },
}
const WALKS_A_WEEK = 3
const TABS: [PlanKey, string][] = [['walk', 'Walking'], ['power', 'Power walking'], ['jog', 'Walk to jog']]

const mins = (m: number) => (m === 1 ? '1 min' : `${m} min`)
function movesFor(plan: PlanKey, week: number): PlayMove[] {
  const p = PLANS[plan]
  const [fast, easy, rounds] = p.weeks[week - 1]
  const out: PlayMove[] = [{ name: 'Easy walk', amount: '5 min', secs: 300, how: 'Warm up at an easy, relaxed pace.' }]
  for (let r = 0; r < rounds; r++) {
    out.push({ name: p.fast, amount: mins(fast), secs: Math.round(fast * 60), how: p.how })
    if (easy && r < rounds - 1) out.push({ name: 'Easy walk', amount: mins(easy), secs: Math.round(easy * 60), how: 'Slow down and get your breath back.' })
  }
  out.push({ name: 'Easy walk', amount: '5 min', secs: 300, how: 'Cool down at an easy pace.' })
  return out
}
const totalMinutes = (moves: PlayMove[]) => Math.round(moves.reduce((s, m) => s + (m.secs ?? 0), 0) / 60)

export default function Walking() {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [chosen, setChosen] = useStore<PlanKey>('plan', 'walk')
  const plan: PlanKey = pro ? chosen : 'walk'
  const [all, setAll] = useStore<Record<PlanKey, Progress>>('progress', { walk: { week: 1, done: 0 }, power: { week: 1, done: 0 }, jog: { week: 1, done: 0 } })
  const [walks, setWalks] = useStore<Walk[]>('walks', [])
  const pr = all[plan] ?? { week: 1, done: 0 }
  const finished = pr.week > 12
  const week = Math.min(12, pr.week)
  const moves = movesFor(plan, week)
  const p = PLANS[plan]
  const [fast, , rounds] = p.weeks[week - 1]

  const start = () => nav.push(
    <RoutinePlayer title={`Week ${week}, walk ${pr.done + 1}`} sub={`${p.name}, about ${totalMinutes(moves)} minutes`} moves={moves}
      footerNote="Keep the app open: the screen stays on and the voice calls each change of pace."
      onFinish={(n) => {
        nav.pop()
        if (!n) return
        const w: Walk = { id: uuid(), day: dayKey(), plan, week, minutes: Math.round(moves.slice(0, n).reduce((s, m) => s + (m.secs ?? 0), 0) / 60), done: n, of: moves.length }
        setWalks((x) => [w, ...x].slice(0, 500))
        if (n === moves.length) setAll((a) => { const c = a[plan] ?? { week: 1, done: 0 }; const done = c.done + 1; return { ...a, [plan]: done >= WALKS_A_WEEK ? { week: c.week + 1, done: 0 } : { week: c.week, done } } })
        nav.push(<WalkDone walk={w} full={n === moves.length} />)
      }} />,
  )

  return (
    <Screen>
      <Header title="Walking Plan" sub={finished ? `${p.name}: all 12 weeks done` : `${p.name}, week ${week} of 12`} onSettings={() => nav.push(<Settings />)} />
      <Spot name="main"><View style={card}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ backgroundColor: tint(C, 0.12), borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
            <Text style={{ fontSize: 11, fontWeight: '800', color: C, letterSpacing: 0.4 }}>{finished ? 'ALL 12 WEEKS DONE' : `WEEK ${week} · WALK ${pr.done + 1} OF ${WALKS_A_WEEK}`}</Text>
          </View>
          <Text style={{ fontSize: 12.5, color: T.muted, fontWeight: '600' }}>About {totalMinutes(moves)} min</Text>
        </View>
        <Text style={{ fontSize: 22, fontWeight: '800', color: T.ink, marginTop: 10 }}>
          {rounds === 1 ? `${fast} minutes ${p.fast.toLowerCase()}` : `${rounds} × ${mins(fast)} ${p.fast.toLowerCase()}`}
        </Text>
        <Text style={{ fontSize: 13, color: T.muted, marginTop: 3, lineHeight: 18 }}>5 minutes easy to warm up and to cool down{rounds > 1 ? ', with easy walking in between' : ''}.</Text>
        {/* the walk at a glance: one bar per part, darker for the fast parts */}
        <View style={{ flexDirection: 'row', gap: 2, height: 30, alignItems: 'flex-end', marginTop: 12 }}>
          {moves.map((m, i) => <View key={i} style={{ flex: m.secs ?? 60, height: m.name === 'Easy walk' ? 12 : 30, borderRadius: 3, backgroundColor: m.name === 'Easy walk' ? tint(C, 0.25) : C }} />)}
        </View>
        <TouchableOpacity onPress={start} activeOpacity={0.85} accessibilityRole="button"
          style={{ marginTop: 14, backgroundColor: C, borderRadius: 12, paddingVertical: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, ...lift.button(C) }}>
          <Icon name="Play" size={18} colour={ON} />
          <Text style={{ color: ON, fontSize: 16, fontWeight: '800' }}>{finished ? 'Walk week 12 again' : 'Start walk'}</Text>
        </TouchableOpacity>
      </View></Spot>

      <Tabs items={TABS} value={plan} locked={(k) => k !== 'walk' && !pro} onChange={(k) => (k !== 'walk' && !pro ? upgrade(`The ${PLANS[k].name.toLowerCase()} plan`) : setChosen(k))} />

      {walks.length ? <WeekStreak days={walks.map((w) => w.day)} unit="walk" /> : null}

      <Spot name="weeks"><View style={card}>
        <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink, marginBottom: 6 }}>Your 12 weeks</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 }}>
          {p.weeks.map((_, i) => {
            const n = i + 1, done = n < pr.week, now = n === pr.week
            return (
              <View key={n} style={{ width: '16.66%', alignItems: 'center' }}><View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? C : now ? tint(C, 0.12) : T.bg, borderWidth: now ? 2 : 0, borderColor: C }}>
                {done ? <Icon name="Check" size={16} colour={ON} /> : <Text style={{ fontWeight: '800', color: now ? C : T.ink }}>{n}</Text>}
              </View></View>
            )
          })}
        </View>
      </View></Spot>

      {walks.length ? (
        <View style={card}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink, marginBottom: 4 }}>Your walks</Text>
          {walks.slice(0, 8).map((w) => (
            <View key={w.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderTopWidth: 1, borderTopColor: '#F2F1EF', gap: 10 }}>
              <Icon name="Route" size={16} colour={C} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: T.ink }}>{niceDay(w.day, { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
                <Text style={{ fontSize: 12, color: T.muted }}>{PLANS[w.plan].name}, week {w.week}{w.done < w.of ? `, ${w.done} of ${w.of} parts` : ''}</Text>
              </View>
              <Text style={{ fontSize: 14, fontWeight: '800', color: T.ink }}>{w.minutes} min</Text>
            </View>
          ))}
        </View>
      ) : null}
    </Screen>
  )
}

function WalkDone({ walk, full }: { walk: Walk; full: boolean }) {
  const nav = useNav()
  return (
    <Screen>
      <View style={[card, { alignItems: 'center', paddingVertical: 24 }]}>
        <Tali pose="celebrate" h={110} />
        <Text style={{ fontSize: 11, fontWeight: '800', color: C, letterSpacing: 1.4, marginTop: 8 }}>TALI SAYS</Text>
        <Text style={{ fontSize: 24, fontWeight: '900', color: T.ink, marginTop: 4 }}>{full ? 'Walk done!' : 'Walk saved'}</Text>
        <Text style={{ fontSize: 14.5, color: T.muted, textAlign: 'center', marginTop: 6, lineHeight: 21 }}>
          {walk.minutes} minutes of {PLANS[walk.plan].name.toLowerCase()}. {full ? 'That counts towards this week.' : 'Finish every part for it to count towards the week.'}
        </Text>
      </View>
      <TouchableOpacity onPress={nav.pop} activeOpacity={0.85} style={[{ backgroundColor: C, borderRadius: 14, paddingVertical: 18, alignItems: 'center' }, lift.button(C)]}>
        <Text style={{ fontSize: 17, fontWeight: '800', color: '#fff' }}>Done</Text>
      </TouchableOpacity>
    </Screen>
  )
}

const card = { backgroundColor: T.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card } as const
