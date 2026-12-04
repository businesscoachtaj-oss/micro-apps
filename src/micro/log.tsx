// Workout Log. Free. Log any workout fast, see PRs, one rep max and plates. Keeps the last 4 weeks
// here; older history is in Totality Training (sets save to session_logs once signed in).
import React, { useMemo, useState } from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import NAMES from '../data/programme_exercises.json'
import { addDays, dayKey, niceDay } from '../day'
import { estimate, KG_PLATES, platesPerSide, weightFor } from '../lib/repMax'
import { useStore } from '../store'
import { Finished } from '../engine/plan'
import { WorkoutScreen, type Session } from '../engine/workout'
import { Back, BigLink, Button, C, Card, Chip, Field, H, Header, Hero, Icon, Locked, ON, P, Row, Screen, Settings, T, fmt, tint, useNav } from './shared'

type Best = Record<string, { day: string; sets: { kg: number; reps: number }[]; best: number }>

export default function Log() {
  const nav = useNav()
  const [sessions] = useStore<Session[]>('sessions', [])
  const [last] = useStore<Best>('last', {})
  const cutoff = addDays(dayKey(), -28)
  const recent = sessions.filter((s) => s.day >= cutoff)
  const bests = Object.entries(last).sort((a, b) => b[1].best - a[1].best).slice(0, 5)
  const thisWeek = recent.filter((s) => s.day >= addDays(dayKey(), -6)).length

  const start = () => nav.push(<WorkoutScreen title="Workout" items={[]} onAdd={() => pickExercise(nav)}
    onFinish={(s, prs) => { nav.pop(); nav.push(<Finished session={s} prs={prs} />) }} />)

  return (
    <Screen>
      <Header title="Workout Log" sub={`${thisWeek} workout${thisWeek === 1 ? '' : 's'} this week`} onSettings={() => nav.push(<Settings />)} />
      <Hero>
        <Text style={{ color: ON, fontSize: 28, fontWeight: '800' }}>Log a workout</Text>
        <Text style={{ color: ON, opacity: 0.9, marginTop: 2, marginBottom: 14 }}>Add exercises as you go. Last time's weights fill in for you.</Text>
        <TouchableOpacity onPress={start} style={{ backgroundColor: '#fff', borderRadius: 14, paddingVertical: 14, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
          <Icon name="Play" size={18} colour={C} fill={C} />
          <Text style={{ color: C, fontWeight: '800', fontSize: 16 }}>Start</Text>
        </TouchableOpacity>
      </Hero>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Card style={{ flex: 1 }} onPress={() => nav.push(<MaxCalc />)}>
          <Icon name="Target" size={22} colour={C} />
          <Text style={{ fontWeight: '800', color: T.ink, marginTop: 6 }}>One rep max</Text>
          <Text style={{ color: T.muted, fontSize: 12.5 }}>From any set</Text>
        </Card>
        <Card style={{ flex: 1 }} onPress={() => nav.push(<Plates />)}>
          <Icon name="Dumbbell" size={22} colour={C} />
          <Text style={{ fontWeight: '800', color: T.ink, marginTop: 6 }}>Plates</Text>
          <Text style={{ color: T.muted, fontSize: 12.5 }}>What goes on the bar</Text>
        </Card>
      </View>
      {bests.length ? (
        <Card>
          <H>Your best lifts</H>
          {bests.map(([n, b], i) => (
            <Row key={n} last={i === bests.length - 1}>
              <Text style={{ flex: 1, color: T.ink, fontWeight: '600' }}>{n}</Text>
              <Text style={{ color: T.muted, fontSize: 12.5 }}>est. max</Text>
              <Text style={{ fontWeight: '800', color: C, width: 64, textAlign: 'right' }}>{fmt(b.best, 1)} kg</Text>
            </Row>
          ))}
        </Card>
      ) : null}
      <Card>
        <H>Last 4 weeks</H>
        {recent.length === 0 ? <P muted>Your workouts show up here.</P> : recent.slice(0, 12).map((s, i) => (
          <Row key={s.id} last={i === Math.min(12, recent.length) - 1}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: T.ink, fontWeight: '700' }}>{s.title}</Text>
              <Text style={{ color: T.muted, fontSize: 12.5 }}>{s.exercises.filter((e) => e.sets.length).map((e) => e.name).slice(0, 3).join(', ')}</Text>
            </View>
            <Text style={{ color: T.muted, fontSize: 12.5 }}>{niceDay(s.day, { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
          </Row>
        ))}
      </Card>
      <Locked text="Older workouts and progress graphs are in Totality Training." />
      <BigLink />
    </Screen>
  )
}

function pickExercise(nav: ReturnType<typeof useNav>): Promise<{ name: string; sets: number; reps: string; rest: number } | null> {
  return new Promise((resolve) => nav.push(<Pick onPick={(name) => { nav.pop(); resolve(name ? { name, sets: 3, reps: '8-12', rest: 90 } : null) }} />))
}

function Pick({ onPick }: { onPick: (name: string | null) => void }) {
  const [q, setQ] = useState('')
  const list = useMemo(() => (NAMES as string[]).filter((n) => n.toLowerCase().includes(q.toLowerCase())).slice(0, 60), [q])
  return (
    <Screen>
      <Back title="Add exercise" />
      <Field value={q} onChange={setQ} placeholder="Search, or type your own" autoFocus />
      {q.trim() && !list.some((n) => n.toLowerCase() === q.trim().toLowerCase()) ? <Button title={`Add "${q.trim()}"`} ghost small onPress={() => onPick(q.trim())} /> : null}
      <Card pad={6}>
        {list.map((n, i) => (
          <Row key={n} last={i === list.length - 1} onPress={() => onPick(n)} style={{ paddingHorizontal: 10 }}>
            <Text style={{ flex: 1, color: T.ink, fontSize: 15 }}>{n}</Text>
            <Icon name="Plus" size={18} colour={C} />
          </Row>
        ))}
      </Card>
    </Screen>
  )
}

function MaxCalc() {
  const [kg, setKg] = useState('100')
  const [reps, setReps] = useState('5')
  const e = estimate(Number(kg), Number(reps))
  return (
    <Screen>
      <Back title="One rep max" sub="From a set you have done" />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Field label="Weight" value={kg} onChange={setKg} numeric suffix="kg" style={{ flex: 1 }} />
        <Field label="Reps" value={reps} onChange={setReps} numeric style={{ flex: 1 }} />
      </View>
      {e ? (
        <>
          <Card style={{ alignItems: 'center' }}>
            <Text style={{ color: T.muted }}>Your estimated max</Text>
            <Text style={{ fontSize: 56, fontWeight: '800', color: C }}>{fmt(e.oneRepMax, 1)} kg</Text>
            <Text style={{ color: T.muted, fontSize: 13 }}>Somewhere between {fmt(e.low, 1)} and {fmt(e.high, 1)} kg</Text>
          </Card>
          <Card>
            <H>What that means</H>
            {[1, 3, 5, 8, 10, 12].map((r, i) => (
              <Row key={r} last={i === 5}>
                <Text style={{ flex: 1, color: T.ink }}>{r} rep{r > 1 ? 's' : ''}</Text>
                <Text style={{ fontWeight: '800', color: T.ink }}>{fmt(Math.round(weightFor(e.oneRepMax, r) / 2.5) * 2.5, 1)} kg</Text>
              </Row>
            ))}
          </Card>
        </>
      ) : <P muted>Up to 30 reps.</P>}
    </Screen>
  )
}

function Plates() {
  const [kg, setKg] = useState('100')
  const [bar, setBar] = useState(20)
  const res = platesPerSide(Number(kg), bar, KG_PLATES)
  return (
    <Screen>
      <Back title="Plates" sub="Per side of the bar" />
      <Field label="Total weight" value={kg} onChange={setKg} numeric suffix="kg" />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {[20, 15, 10].map((b) => <Chip key={b} text={`${b} kg bar`} on={bar === b} onPress={() => setBar(b)} />)}
      </View>
      {res ? (
        <Card style={{ alignItems: 'center', gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', height: 130 }}>
            <View style={{ width: 40, height: 14, backgroundColor: '#B8B5B0', borderRadius: 3 }} />
            {res.plates.map((p, i) => (
              <View key={i} style={{ width: 16, height: 40 + p * 3.4, marginHorizontal: 1.5, borderRadius: 4, backgroundColor: C, opacity: 0.5 + Math.min(0.5, p / 50), alignItems: 'center', justifyContent: 'center' }} />
            ))}
          </View>
          <Text style={{ fontSize: 18, fontWeight: '800', color: T.ink, textAlign: 'center' }}>{res.plates.length ? res.plates.join(' + ') : 'Just the bar'}</Text>
          {Math.abs(res.loaded - Number(kg)) > 0.01 ? <P muted>Closest you can load is {fmt(res.loaded, 2)} kg.</P> : null}
        </Card>
      ) : <P muted>That is less than the bar.</P>}
    </Screen>
  )
}
