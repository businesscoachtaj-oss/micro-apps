// 7 Minute Workout. The classic 12 moves, 30 seconds each with 10 seconds rest, using a chair and a wall.
// CHANGED (5 Dec 2026, Taj: the micro apps keep the main apps' standards): Training's look. The today
// card (Pill, the version, Start), Training's numbered choice tiles for the versions, the workout played
// with Training's RoutinePlayer (src/engine/player.tsx) with a 10 second rest in green between moves, a
// finish card like Training's Session Complete, your history, and Nutrition's streak card and badges.
// Free: full body and no jumping, and your history. Plus: the abs, legs and upper body versions.
import React, { useState } from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import { dayKey, niceDay } from '../day'
import { useStore } from '../store'
import { computeStreak, useStreak, tierColour } from '../engine/streak'
import { RoutinePlayer } from '../engine/player'
import { Back, BigLink, C, Header, Icon, Label, Screen, Settings, T, TINT, Tali, UpgradeCard, lift, usePro, useNav, useUpgrade } from './shared'

type Routine = { key: string; name: string; blurb: string; free: boolean; moves: string[] }
const ROUTINES: Routine[] = [
  { key: 'classic', name: 'Full body', blurb: 'The original 12 moves', free: true, moves: ['Jumping jacks', 'Wall sit', 'Push-ups', 'Crunches', 'Step-ups on a chair', 'Squats', 'Triceps dips on a chair', 'Plank', 'High knees', 'Lunges', 'Push-up and rotate', 'Side plank'] },
  { key: 'nojump', name: 'No jumping', blurb: 'Quiet, and easier on the knees', free: true, moves: ['Marching on the spot', 'Wall sit', 'Incline push-ups', 'Crunches', 'Step-ups on a chair', 'Squats', 'Triceps dips on a chair', 'Plank', 'Standing knee drives', 'Reverse lunges', 'Bird dog', 'Side plank'] },
  { key: 'abs', name: 'Abs', blurb: 'Twelve moves for your middle', free: false, moves: ['Crunches', 'Plank', 'Bicycle crunches', 'Leg raises', 'Side plank, left', 'Side plank, right', 'Dead bug', 'Reverse crunches', 'Mountain climbers', 'Hollow hold', 'Russian twists', 'Plank'] },
  { key: 'legs', name: 'Legs', blurb: 'Squats, lunges and bridges', free: false, moves: ['Squats', 'Reverse lunges', 'Wall sit', 'Glute bridges', 'Step-ups on a chair', 'Calf raises', 'Sumo squats', 'Side lunges', 'Single-leg glute bridges', 'Squat hold', 'Forward lunges', 'Wall sit'] },
  { key: 'upper', name: 'Upper body', blurb: 'Push-ups, dips and planks', free: false, moves: ['Push-ups', 'Triceps dips on a chair', 'Plank shoulder taps', 'Incline push-ups', 'Superman holds', 'Pike push-ups', 'Plank', 'Wide push-ups', 'Triceps dips on a chair', 'Plank up-downs', 'Push-up hold', 'Superman holds'] },
]
type Done = { day: string; routine: string; moves?: number }
const card = { backgroundColor: T.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card } as const

export default function Seven() {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [pickKey, setPick] = useStore<string>('pick', 'classic')
  const pick = ROUTINES.find((r) => r.key === pickKey && (r.free || pro)) ?? ROUTINES[0]
  const [done] = useStore<Done[]>('done', [])
  const today = done.filter((d) => d.day === dayKey()).length
  const { card: streakCard, modals } = useStreak([...new Set(done.map((d) => d.day))], { title: 'Workout Streak', nudge: (n) => `Do 7 minutes today to keep your ${n} day streak` })
  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <Screen>
        <Header title="7 Minute Workout" onSettings={() => nav.push(<Settings />)} />
        {/* Training's today card */}
        <View style={card}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ backgroundColor: TINT, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: C, letterSpacing: 0.4 }}>{today ? `DONE ${today === 1 ? 'ONCE' : `${today} TIMES`} TODAY` : 'TODAY'}</Text>
            </View>
            <Text style={{ fontSize: 12.5, color: T.muted, fontWeight: '600' }}>12 moves · about 7 min</Text>
          </View>
          <Text style={{ fontSize: 24, fontWeight: '800', color: T.ink, marginTop: 10 }}>{pick.name}</Text>
          <Text style={{ fontSize: 14, color: T.muted, marginTop: 2 }}>30 seconds each, 10 seconds rest. A chair and a wall.</Text>
          <TouchableOpacity onPress={() => nav.push(<Run routine={pick} />)} activeOpacity={0.85} accessibilityRole="button"
            style={{ marginTop: 14, backgroundColor: C, borderRadius: 12, paddingVertical: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, ...lift.button(C) }}>
            <Icon name="Play" size={18} colour="#fff" />
            <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>Start workout</Text>
          </TouchableOpacity>
        </View>
        {streakCard}

        <Label>Pick a version</Label>
        {ROUTINES.map((r, i) => {
          const lock = !r.free && !pro
          const on = r.key === pick.key
          return (
            <TouchableOpacity key={r.key} onPress={() => (lock ? upgrade(`The ${r.name.toLowerCase()} version`) : setPick(r.key))} activeOpacity={0.85} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={{ ...card, flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: on ? 2 : 1, borderColor: on ? C : 'rgba(39,38,38,0.04)', backgroundColor: lock ? '#F7F8FA' : T.card }}>
              <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: on ? C : T.bg, alignItems: 'center', justifyContent: 'center' }}>
                {lock ? <Icon name="Lock" size={14} colour={T.muted} /> : <Text style={{ fontSize: 13, fontWeight: '800', color: on ? '#fff' : T.ink }}>{i + 1}</Text>}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: '800', color: lock ? T.muted : T.ink }}>{r.name}</Text>
                <Text style={{ fontSize: 13, color: T.muted, marginTop: 2 }}>{r.blurb}</Text>
              </View>
              {r.free ? <View style={{ backgroundColor: '#E8F8F0', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}><Text style={{ fontSize: 10.5, fontWeight: '800', color: '#2ECC71' }}>FREE</Text></View> : null}
            </TouchableOpacity>
          )
        })}

        <Label>The moves</Label>
        <View style={{ backgroundColor: T.card, borderRadius: 14, overflow: 'hidden', ...lift.card }}>
          {pick.moves.map((m, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: i === pick.moves.length - 1 ? 0 : 1, borderBottomColor: '#F2F1EF' }}>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: T.bg, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 13, fontWeight: '800', color: T.ink }}>{i + 1}</Text></View>
              <Text style={{ flex: 1, fontSize: 15, fontWeight: '800', color: T.ink }}>{m}</Text>
              <Text style={{ fontSize: 13, fontWeight: '800', color: T.ink }}>30 s</Text>
            </View>
          ))}
        </View>

        {done.length ? (
          <>
            <Label>Your history</Label>
            <View style={{ backgroundColor: T.card, borderRadius: 14, overflow: 'hidden', ...lift.card }}>
              {done.slice(0, 10).map((d, i, a) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: i === a.length - 1 ? 0 : 1, borderBottomColor: '#F2F1EF' }}>
                  <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: T.ink }}>{ROUTINES.find((r) => r.key === d.routine)?.name}</Text>
                  {d.moves != null && d.moves < 12 ? <Text style={{ fontSize: 12, color: T.muted }}>{d.moves} of 12</Text> : null}
                  <Text style={{ fontSize: 12.5, color: T.muted }}>{niceDay(d.day, { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}
        {!pro ? <UpgradeCard onPress={() => upgrade()} /> : null}
        <Text style={{ fontSize: 13, color: T.muted, textAlign: 'center' }}>Go at your own pace. Stop if anything hurts.</Text>
        <BigLink />
      </Screen>
      {modals}
    </View>
  )
}

function Run({ routine }: { routine: Routine }) {
  const nav = useNav()
  const [done, setDone] = useStore<Done[]>('done', [])
  return (
    <RoutinePlayer title={routine.name} moves={routine.moves.map((m) => ({ name: m, amount: '30 s', secs: 30 }))} restSecs={10}
      footerNote="Tap Start once. It runs through all 12 with a 10 second rest between."
      onFinish={(count) => {
        nav.pop()
        if (!count) return
        setDone((d) => [{ day: dayKey(), routine: routine.key, moves: count }, ...d].slice(0, 400))
        const days = new Set([...done.map((d) => d.day), dayKey()])
        nav.push(<Finished routine={routine} count={count} days={days.size} />)
      }} />
  )
}

/** Laid out like Training's Session Complete: Tali's card, then the numbers, then Done. */
function Finished({ routine, count, days }: { routine: Routine; count: number; days: number }) {
  const nav = useNav()
  const [done] = useStore<Done[]>('done', [])
  const streak = computeStreak(new Set(done.map((d) => d.day)))
  const mins = Math.round((count * 30 + Math.max(0, count - 1) * 10) / 60)
  return (
    <Screen>
      <Back title="Workout done" />
      <View style={{ backgroundColor: T.card, borderRadius: 20, paddingTop: 20, paddingBottom: 24, paddingHorizontal: 22, alignItems: 'center', borderWidth: 1, borderColor: '#EDEDED', ...lift.card }}>
        <Tali pose="celebrate" h={110} />
        <Text style={{ fontSize: 11, fontWeight: '800', color: C, letterSpacing: 1.4, marginTop: 12, marginBottom: 6 }}>TALI SAYS</Text>
        <Text style={{ fontSize: 24, fontWeight: '900', color: T.ink, textAlign: 'center', lineHeight: 30 }}>{count === 12 ? '7 minutes, done!' : `${count} of 12, done`}</Text>
        <Text style={{ fontSize: 14.5, color: T.muted, textAlign: 'center', marginTop: 8, lineHeight: 21 }}>{routine.name}. {count === 12 ? 'Every move, start to finish.' : 'Every bit counts. Go for all 12 next time.'}</Text>
      </View>
      <View style={{ backgroundColor: T.card, borderRadius: 16, padding: 20, flexDirection: 'row', borderWidth: 1, borderColor: '#EDEDED', ...lift.card }}>
        {[[`${count}/12`, 'MOVES'], [`${Math.max(1, mins)} min`, 'TIME'], [`${streak.current}`, 'DAY STREAK']].map(([v, l], i) => (
          <React.Fragment key={l}>
            {i > 0 ? <View style={{ width: 1, backgroundColor: '#EDEDED', marginVertical: 4 }} /> : null}
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={{ fontSize: 22, fontWeight: '800', color: i === 2 ? tierColour(streak.current) : C, marginBottom: 4 }}>{v}</Text>
              <Text style={{ fontSize: 10, color: T.muted, fontWeight: '700', letterSpacing: 0.5 }}>{l}</Text>
            </View>
          </React.Fragment>
        ))}
      </View>
      <Text style={{ fontSize: 13, color: T.muted, textAlign: 'center' }}>{days} {days === 1 ? 'day' : 'days'} with a 7 minute workout so far.</Text>
      <TouchableOpacity onPress={nav.pop} activeOpacity={0.85} style={[{ backgroundColor: C, borderRadius: 14, paddingVertical: 18, alignItems: 'center' }, lift.button(C)]}>
        <Text style={{ fontSize: 17, fontWeight: '800', color: '#fff', letterSpacing: 0.3 }}>Done</Text>
      </TouchableOpacity>
    </Screen>
  )
}
