// 7 Minute Workout. The classic 12 moves, 30 seconds each with 10 seconds rest, using a chair and
// a wall. Upgrade: abs, legs, no jumping and upper body versions, and every workout you have done.
import React, { useEffect, useState } from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import { dayKey, niceDay } from '../day'
import { useStore } from '../store'
import { clock, useCountdown } from '../engine/countdown'
import { Back, BigLink, Button, C, Card, Chip, H, Header, Icon, Locked, ON, P, Ring, Row, Screen, Settings, T, Tali, UpgradeCard, tint, usePro, useNav, useUpgrade } from './shared'

type Routine = { key: string; name: string; free: boolean; moves: string[] }
const ROUTINES: Routine[] = [
  { key: 'classic', name: 'Full body', free: true, moves: ['Jumping jacks', 'Wall sit', 'Push-ups', 'Crunches', 'Step-ups on a chair', 'Squats', 'Triceps dips on a chair', 'Plank', 'High knees', 'Lunges', 'Push-up and rotate', 'Side plank'] },
  { key: 'nojump', name: 'No jumping', free: true, moves: ['Marching on the spot', 'Wall sit', 'Incline push-ups', 'Crunches', 'Step-ups on a chair', 'Squats', 'Triceps dips on a chair', 'Plank', 'Standing knee drives', 'Reverse lunges', 'Bird dog', 'Side plank'] },
  { key: 'abs', name: 'Abs', free: false, moves: ['Crunches', 'Plank', 'Bicycle crunches', 'Leg raises', 'Side plank, left', 'Side plank, right', 'Dead bug', 'Reverse crunches', 'Mountain climbers', 'Hollow hold', 'Russian twists', 'Plank'] },
  { key: 'legs', name: 'Legs', free: false, moves: ['Squats', 'Reverse lunges', 'Wall sit', 'Glute bridges', 'Step-ups on a chair', 'Calf raises', 'Sumo squats', 'Side lunges', 'Single-leg glute bridges', 'Squat hold', 'Forward lunges', 'Wall sit'] },
  { key: 'upper', name: 'Upper body', free: false, moves: ['Push-ups', 'Triceps dips on a chair', 'Plank shoulder taps', 'Incline push-ups', 'Superman holds', 'Pike push-ups', 'Plank', 'Wide push-ups', 'Triceps dips on a chair', 'Plank up-downs', 'Push-up hold', 'Superman holds'] },
]
type Done = { day: string; routine: string }

export default function Seven() {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [pick, setPick] = useState(ROUTINES[0])
  const [done] = useStore<Done[]>('done', [])
  const today = done.filter((d) => d.day === dayKey()).length
  return (
    <Screen>
      <Header title="7 Minute Workout" sub="10 seconds rest between moves" onSettings={() => nav.push(<Settings />)} />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {ROUTINES.map((r) => <Chip key={r.key} text={r.name} on={pick.key === r.key} locked={!r.free && !pro} onPress={() => (r.free || pro ? setPick(r) : upgrade())} />)}
      </View>
      <Card>
        <Text style={{ fontSize: 10.5, fontWeight: '700', letterSpacing: 1.2, color: T.muted }}>12 MOVES, 30 SECONDS EACH</Text>
        <Text style={{ fontSize: 21, fontWeight: '700', color: T.ink, marginTop: 4 }}>{pick.name}</Text>
        <Text style={{ fontSize: 13, color: T.muted, marginTop: 1 }}>{today ? `Done ${today === 1 ? 'once' : `${today} times`} today` : 'About 7 minutes. A chair and a wall.'}</Text>
        <View style={{ height: 12 }} />
        <Button title="Start" onPress={() => nav.push(<Run routine={pick} />)} />
      </Card>
      <Card pad={6}>
        {pick.moves.map((m, i) => (
          <Row key={i} last={i === pick.moves.length - 1} style={{ paddingHorizontal: 12 }}>
            <Text style={{ width: 22, color: C, fontWeight: '700' }}>{i + 1}</Text>
            <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: T.ink }}>{m}</Text>
            <Text style={{ color: T.muted, fontSize: 13 }}>30 s</Text>
          </Row>
        ))}
      </Card>
      {done.length ? (
        <Card>
          <H>Your workouts</H>
          {done.slice(0, 8).map((d, i, a) => (
            <Row key={i} last={i === a.length - 1}>
              <Text style={{ flex: 1, color: T.ink }}>{ROUTINES.find((r) => r.key === d.routine)?.name}</Text>
              <Text style={{ color: T.muted, fontSize: 12.5 }}>{niceDay(d.day, { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
            </Row>
          ))}
        </Card>
      ) : null}
      {!pro ? <><Locked text="Full body and no jumping are free" /><UpgradeCard onPress={() => upgrade()} /></> : null}
      <P muted style={{ textAlign: 'center' }}>Go at your own pace. Stop if anything hurts.</P>
      <BigLink />
    </Screen>
  )
}

function Run({ routine }: { routine: Routine }) {
  const nav = useNav()
  const [, setDone] = useStore<Done[]>('done', [])
  const [i, setI] = useState(-1) // -1 = get ready
  const [rest, setRest] = useState(false)
  const t = useCountdown(() => {
    if (i === -1) { setI(0); t.start(30); return }
    if (!rest && i < routine.moves.length - 1) { setRest(true); t.start(10); return }
    if (rest) { setRest(false); setI(i + 1); t.start(30); return }
    setI(routine.moves.length); setDone((d) => [{ day: dayKey(), routine: routine.key }, ...d].slice(0, 300))
  })
  useEffect(() => { t.start(10) }, [])
  if (i >= routine.moves.length) {
    return (
      <Screen>
        <View style={{ alignItems: 'center', gap: 10, paddingTop: 40 }}>
          <Tali pose="celebrate" h={130} />
          <Text style={{ fontSize: 28, fontWeight: '800', color: T.ink }}>7 minutes, done</Text>
          <P muted>{routine.name}, 12 moves</P>
        </View>
        <Button title="Done" onPress={nav.pop} />
      </Screen>
    )
  }
  const label = i === -1 ? 'Get ready' : rest ? 'Rest' : routine.moves[i]
  const nextMove = i === -1 ? routine.moves[0] : rest ? routine.moves[i + 1] : routine.moves[i + 1]
  const colour = rest || i === -1 ? '#2E9E5B' : C
  return (
    <Screen>
      <Back title={routine.name} sub={i >= 0 ? `Move ${i + 1} of 12` : 'Starting'} />
      <View style={{ height: 6, borderRadius: 3, backgroundColor: tint(C, 0.15) }}>
        <View style={{ width: `${(Math.max(0, i) / 12) * 100}%`, height: 6, borderRadius: 3, backgroundColor: C }} />
      </View>
      <View style={{ alignItems: 'center', justifyContent: 'center', height: 360 }}>
        <View style={{ position: 'absolute' }}><Ring size={300} stroke={16} value={t.total ? t.left / t.total : 0} colour={colour} track={tint(colour, 0.15)} /></View>
        <Text style={{ fontSize: 22, color: colour, fontWeight: '800', textAlign: 'center', maxWidth: 230 }}>{label}</Text>
        <Text style={{ fontSize: 90, fontWeight: '800', color: T.ink, fontVariant: ['tabular-nums'] }}>{clock(t.left)}</Text>
      </View>
      {nextMove ? <P muted style={{ textAlign: 'center' }}>Next: {nextMove}</P> : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Button title={t.paused ? 'Resume' : 'Pause'} icon={t.paused ? 'Play' : 'Pause'} onPress={t.paused ? t.resume : t.pause} /></View>
        <View style={{ flex: 1 }}><Button title="Stop" ghost onPress={() => { t.stop(); nav.pop() }} /></View>
      </View>
    </Screen>
  )
}
