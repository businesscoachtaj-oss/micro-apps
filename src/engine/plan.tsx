// src/engine/plan.tsx: the four plan apps (Push Pull Legs, Upper Lower, Full Body, Strength).
// The plans are Totality Training's own programmes for that split (lib/trainingProgrammes.json),
// so a person who upgrades to Training carries on with the same plan. Week 1 is free.
import React, { useState } from 'react'
import { Text, View } from 'react-native'
import ROUTINES from '../data/routines.json'
import SWAPS from '../data/swaps.json'
import { useStore } from '../store'
import { BigLink, Button, C, Card, Chip, H, Header, Icon, Label, Locked, ON, P, Row, Screen, T, TINT, Tali, Tile, UpgradeCard, tint, useNav } from '../kit'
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
  const prog = programmes.find((p) => p.key === progress?.key)
  if (!prog || !progress) return <Choose programmes={programmes} title={title} onPick={(key) => setProgress({ key, week: 1, done: [] })} />

  const sessions = sessionsFor(prog, progress.week)
  const next = sessions.findIndex((_, i) => !progress.done.includes(i))
  const weekDone = next === -1
  const locked = false // the whole plan is free (Taj, 5 Dec 2026); warm-ups, swaps and effort are the upgrade
  const s = sessions[weekDone ? 0 : next]
  const rir = pro ? prog.weekly[progress.week - 1]?.rir ?? null : null

  const start = () => {
    if (locked) return upgrade()
    nav.push(<WorkoutScreen title={s.name} items={s.items} rir={rir} warmup={pro ? warmupFor(s) : null} swaps={pro ? (SWAPS as Record<string, string[]>) : null}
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
      <Label>Today</Label>
      <Card>
        <Text style={{ fontSize: 10.5, fontWeight: '700', letterSpacing: 1.2, color: T.muted }}>{`${title}, ${prog.days} days, ${prog.level}, week ${progress.week}`.toUpperCase()}</Text>
        <Text style={{ fontSize: 21, fontWeight: '700', color: T.ink, marginTop: 4 }}>{weekDone ? `Next week: ${s.name}` : s.name}</Text>
        <Text style={{ fontSize: 13, color: T.muted, marginTop: 1 }}>{s.focus}. {s.items.length} exercises, about {prog.minutes} minutes</Text>
        <View style={{ height: 12 }} />
        <Button title={locked ? 'Unlock the rest of the plan' : 'Start workout'} icon={locked ? 'Lock' : undefined} onPress={start} />
      </Card>
      <Card>
        <H>This week</H>
        <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
          {sessions.map((x, i) => {
            const done = progress.done.includes(i), now = i === next
            return (
              <View key={i} style={{ alignItems: 'center', gap: 5, flex: 1 }}>
                <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? C : now ? T.card : T.soft, borderWidth: now ? 2 : 0, borderColor: C }}>
                  {done ? <Icon name="Check" size={15} colour={ON} /> : null}
                </View>
                <Text style={{ fontSize: 10.5, fontWeight: now ? '700' : '500', color: now ? C : T.muted }} numberOfLines={1}>{stripLabel(x.name, i)}</Text>
              </View>
            )
          })}
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          <Tile value={`${progress.done.length}/${sessions.length}`} label="workouts" />
          <Tile value={`${progress.week} of ${prog.weeks}`} label="week" />
          <Tile value={`${history.length}`} label="all time" />
        </View>
      </Card>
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

export function Finished({ session, prs }: { session: Session; prs: string[] }) {
  const nav = useNav()
  const sets = session.exercises.reduce((n, e) => n + e.sets.length, 0)
  const kg = session.exercises.reduce((n, e) => n + e.sets.reduce((m, x) => m + x.kg * x.reps, 0), 0)
  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: 8, paddingTop: 30 }}>
        <Tali pose="celebrate" h={130} />
        <Text style={{ fontSize: 28, fontWeight: '800', color: T.ink }}>Workout done</Text>
        <Text style={{ color: T.muted, fontSize: 15 }}>{session.title}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[[`${session.minutes}`, session.minutes === 1 ? 'minute' : 'minutes'], [`${sets}`, sets === 1 ? 'set' : 'sets'], [`${Math.round(kg).toLocaleString('en-AU')}`, 'kg lifted']].map(([v, l]) => (
          <Card key={l} style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ fontSize: 26, fontWeight: '800', color: C }}>{v}</Text>
            <Text style={{ color: T.muted, fontSize: 12.5 }}>{l}</Text>
          </Card>
        ))}
      </View>
      {prs.length ? (
        <Card style={{ backgroundColor: tint(C, 0.08) }}>
          <H>New best</H>
          {prs.map((n) => <P key={n}>{n}</P>)}
        </Card>
      ) : null}
      <Button title="Done" onPress={nav.pop} />
    </Screen>
  )
}
