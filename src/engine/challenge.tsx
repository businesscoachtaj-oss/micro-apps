// src/engine/challenge.tsx: the four 30 day challenges (push-ups, plank, squats, abs).
// Each builds a little every day with a rest day each week. All 30 days of the easier version are free
// (Taj, 5 Dec 2026), and so is the day 30 badge; the standard and harder versions come with the upgrade.
import React, { useState } from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import { useExerciseMedia } from '../account'
import { dayKey } from '../day'
import { useStore } from '../store'
import { Back, BigLink, Button, C, Card, H, Header, Icon, Label, Locked, ON, P, Ring, Screen, T, TINT, Tabs, Tali, UpgradeCard, tint, useNav } from '../kit'
import { Settings, useUpgrade } from '../common'
import { usePro } from '../pro'
import { clock, useCountdown } from './countdown'
import { tap } from './beep'
import { Demo } from './workout'

export type Level = 'easier' | 'standard' | 'harder'
export type Part = { move: string; amount: number; unit: 'reps' | 'secs'; each?: boolean }
export type DayPlan = { rest: boolean; sets: Part[]; note?: string }
export type ChallengeDef = { title: string; unit: string; demo: Record<Level, string>; day: (d: number, level: Level) => DayPlan; headline: (p: DayPlan) => [string, string] }

const FREE_LEVEL: Level = 'easier'
export const isRest = (d: number) => d % 7 === 0 && d < 30
export const scale = (n: number, level: Level) => Math.max(1, Math.round(n * (level === 'easier' ? 0.6 : level === 'harder' ? 1.35 : 1)))

type Progress = { level: Level; done: number[]; started: string }

export function ChallengeApp({ def }: { def: ChallengeDef }) {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [p, setP] = useStore<Progress>('progress', { level: FREE_LEVEL, done: [], started: dayKey() })
  const level: Level = pro ? p.level : FREE_LEVEL // without the upgrade it is always the easier version
  const day = Math.min(30, (p.done.length ? Math.max(...p.done) : 0) + 1)
  const finished = p.done.includes(30)
  const plan = def.day(day, level)
  const media = useExerciseMedia([def.demo[level]])
  const [big, small] = def.headline(plan)
  const start = () => nav.push(<DayScreen def={def} day={day} level={level} onDone={() => {
    setP((x) => ({ ...x, done: [...new Set([...x.done, day])] }))
    nav.pop()
    if (day === 30) nav.push(<Badge title={def.title} />)
  }} />)
  return (
    <Screen>
      <Header title={`30 Day ${def.title}`} sub={finished ? 'All 30 days done' : `Day ${day} of 30`} onSettings={() => nav.push(
        <Settings>
          <Card>
            <H>Start again</H>
            <P muted>Back to day 1 at the same level.</P>
            <View style={{ height: 10 }} />
            <Button title="Start again" ghost small onPress={() => { setP({ ...p, done: [], started: dayKey() }); nav.pop() }} />
          </Card>
        </Settings>,
      )} />
      <Label>Today</Label>
      <Card>
        <Text style={{ fontSize: 10.5, fontWeight: '700', letterSpacing: 1.2, color: T.muted }}>{`${def.title}, ${level} version`.toUpperCase()}</Text>
        {plan.rest ? (
          <Text style={{ fontSize: 34, fontWeight: '800', color: T.ink, marginTop: 4 }}>Rest day</Text>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 2 }}>
            <Text style={{ fontSize: 56, fontWeight: '800', color: C, letterSpacing: -2, lineHeight: 62 }}>{big}</Text>
            <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink, marginBottom: 10, flexShrink: 1 }}>{small}</Text>
          </View>
        )}
        <Text style={{ fontSize: 13.5, color: T.muted, marginTop: 2 }}>{plan.rest ? 'Rest is part of the plan. Tick it off and come back tomorrow.' : plan.note ?? describe(plan)}</Text>
        <View style={{ height: 12 }} />
        <Button title={plan.rest ? 'Tick off the rest day' : `Start day ${day}`}
          onPress={plan.rest ? () => setP((x) => ({ ...x, done: [...new Set([...x.done, day])] })) : start} />
      </Card>
      <Tabs items={(['easier', 'standard', 'harder'] as Level[]).map((l) => [l, l[0].toUpperCase() + l.slice(1)] as [Level, string])} value={level}
        locked={(l) => l !== FREE_LEVEL && !pro} onChange={(l) => (l !== FREE_LEVEL && !pro ? upgrade() : setP({ ...p, level: l }))} />
      <Card>
        <H>Your 30 days</H>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
          {Array.from({ length: 30 }, (_, i) => i + 1).map((d) => {
            const done = p.done.includes(d), now = d === day && !finished
            return (
              <View key={d} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
                backgroundColor: done ? C : now ? TINT : T.soft, borderWidth: now ? 2 : 0, borderColor: C }}>
                {done ? <Icon name="Check" size={16} colour={ON} /> 
                  : <Text style={{ fontWeight: '800', color: now ? C : isRest(d) ? T.muted : T.ink, fontSize: isRest(d) ? 11 : 14 }}>{isRest(d) ? 'Rest' : d}</Text>}
              </View>
            )
          })}
        </View>
      </Card>
      <Card>
        <H>How to do it</H>
        <Demo media={media[def.demo[level]]} h={200} />
        <Text style={{ color: C, fontWeight: '800', marginTop: 6 }}>{def.demo[level]}</Text>
      </Card>
      {!pro ? <><Locked text="All 30 days of the easier version are free" /><UpgradeCard onPress={upgrade} /></> : null}
      <BigLink />
    </Screen>
  )
}

const amountText = (x: Part) => (x.unit === 'secs' ? `${x.amount} s` : `${x.amount}`) + (x.each ? ' each side' : '')
export function describe(p: DayPlan) {
  const same = p.sets.every((x) => x.move === p.sets[0].move)
  return same ? `${p.sets.length} sets: ${p.sets.map(amountText).join(', ')}` : p.sets.map((x) => `${x.move} ${amountText(x)}`).join(', ')
}

function DayScreen({ def, day, level, onDone }: { def: ChallengeDef; day: number; level: Level; onDone: () => void }) {
  const plan = def.day(day, level)
  const [i, setI] = useState(0)
  const [resting, setResting] = useState(false)
  const hold = useCountdown(() => afterSet())
  const rest = useCountdown(() => { setResting(false) })
  const x = plan.sets[i]
  function afterSet() {
    tap()
    if (i + 1 >= plan.sets.length) { setI(plan.sets.length); return }
    setI(i + 1); setResting(true); rest.start(60)
  }
  if (i >= plan.sets.length) {
    return (
      <Screen>
        <View style={{ alignItems: 'center', gap: 10, paddingTop: 40 }}>
          <Tali pose="celebrate" h={130} />
          <Text style={{ fontSize: 28, fontWeight: '800', color: T.ink }}>Day {day} done</Text>
          <P muted>{30 - day > 0 ? `${30 - day} days to go` : 'That is all 30 days'}</P>
        </View>
        <Button title="Done" onPress={onDone} />
      </Screen>
    )
  }
  return (
    <Screen>
      <Back title={`Day ${day}`} sub={`Set ${i + 1} of ${plan.sets.length}`} />
      {resting ? (
        <View style={{ alignItems: 'center', justifyContent: 'center', height: 330 }}>
          <View style={{ position: 'absolute' }}><Ring size={290} stroke={14} value={rest.total ? rest.left / rest.total : 0} colour="#2E9E5B" track={tint('#2E9E5B', 0.15)} /></View>
          <Text style={{ fontSize: 18, color: T.muted, fontWeight: '700' }}>Rest</Text>
          <Text style={{ fontSize: 80, fontWeight: '800', color: T.ink, fontVariant: ['tabular-nums'] }}>{clock(rest.left)}</Text>
          <Text style={{ color: T.muted }}>Next: {x.move} {amountText(x)}</Text>
        </View>
      ) : (
        <View style={{ alignItems: 'center', justifyContent: 'center', height: 330 }}>
          {x.unit === 'secs' ? <View style={{ position: 'absolute' }}><Ring size={290} stroke={14} value={hold.active ? hold.left / hold.total : 1} /></View> : null}
          <Text style={{ fontSize: 20, color: C, fontWeight: '800' }}>{x.move}</Text>
          <Text style={{ fontSize: 96, fontWeight: '800', color: T.ink, letterSpacing: -3, fontVariant: ['tabular-nums'] }}>
            {x.unit === 'secs' ? clock(hold.active ? hold.left : x.amount) : x.amount}
          </Text>
          <Text style={{ color: T.muted, fontSize: 15 }}>{x.unit === 'secs' ? 'seconds' : 'reps'}{x.each ? ' each side' : ''}</Text>
        </View>
      )}
      {resting ? <Button title="Skip rest" ghost onPress={() => { rest.stop(); setResting(false) }} />
        : x.unit === 'secs' && !hold.active ? <Button title="Start" icon="Play" onPress={() => hold.start(x.amount * (x.each ? 2 : 1))} />
        : x.unit === 'secs' ? <Button title="Done early" ghost onPress={() => { hold.stop(); afterSet() }} />
        : <Button title="Done" icon="Check" onPress={afterSet} />}
    </Screen>
  )
}

function Badge({ title }: { title: string }) {
  const nav = useNav()
  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: 14, paddingTop: 40 }}>
        <View style={{ width: 200, height: 200, borderRadius: 100, backgroundColor: C, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="Trophy" size={70} colour={ON} />
          <Text style={{ color: ON, fontWeight: '800', fontSize: 22, marginTop: 6 }}>30 days</Text>
        </View>
        <Text style={{ fontSize: 26, fontWeight: '800', color: T.ink, textAlign: 'center' }}>30 Day {title}, done</Text>
        <P muted style={{ textAlign: 'center' }}>Thirty days in a row is a habit now. Try the harder version, or keep going with a full plan in Totality Training.</P>
        <Tali pose="celebrate" h={110} />
      </View>
      <Button title="Done" onPress={nav.pop} />
    </Screen>
  )
}

export function splitReps(total: number, sets = 4): number[] {
  const base = Math.floor(total / sets), extra = total % sets
  return Array.from({ length: sets }, (_, i) => base + (i < extra ? 1 : 0))
}
