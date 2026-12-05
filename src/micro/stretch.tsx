// Stretching. Totality Training's warm-ups, mobility routines and corrective days (src/data/routines.json,
// from livewell lib/offDay.ts). CHANGED (5 Dec 2026, Taj: the micro apps keep the main apps' standards,
// and Stretch is all free): a copy of Training's Off day screen (the Warm-ups / Mobility / Correctives
// switch, the group labels, and a card for each routine with its minutes), played with Training's
// RoutinePlayer (src/engine/player.tsx). Plus Nutrition's streak card, badges and celebration.
import React, { useState } from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import R from '../data/routines.json'
import { dayKey, niceDay } from '../day'
import { useStore } from '../store'
import { useStreak } from '../engine/streak'
import { RoutinePlayer, type PlayMove } from '../engine/player'
import { BigLink, C, Header, Icon, Label, Screen, Settings, T, TINT, Tabs, lift, useNav } from './shared'

type Routine = { key: string; kind: string; group?: string; name: string; minutes: number; blurb: string; moves: PlayMove[] }
type Done = { day: string; key: string; name: string; moves: number; of: number }
const TABS: [string, string, Routine[]][] = [
  // CHANGED (6 Dec 2026, Taj): the quick warm-up is the one for home, so it leaves out the band move.
  ['before', 'Warm-ups', (R as any).warmups.map((r: Routine) => (r.key === 'wu-quick' ? { ...r, moves: r.moves.filter((m) => !/band/i.test(m.name)) } : r))],
  ['mobility', 'Mobility', (R as any).mobility],
  ['fixes', 'Correctives', (R as any).correctives],
]

export default function Stretch() {
  const nav = useNav()
  const [tab, setTab] = useState('before')
  const [history] = useStore<Done[]>('history', [])
  const [days] = useStore<string[]>('daysDone', [])
  const list = TABS.find((t) => t[0] === tab)![2]
  const groups = [...new Set(list.map((r) => r.group ?? ''))]
  const { card: streakCard, modals } = useStreak(days, { title: 'Stretch Streak', nudge: (n) => `Stretch today to keep your ${n} day streak` })
  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <Screen>
        <Header title="Stretch" sub={days.includes(dayKey()) ? 'Done today. Nice work.' : 'Warm-ups before training, mobility after'} onSettings={() => nav.push(<Settings />)} />
        {streakCard}
        <Tabs items={TABS.map(([k, label]) => [k, label] as [string, string])} value={tab} onChange={setTab} />
        {/* ADDED (6 Dec 2026, Taj): the full body, lower and upper warm-ups start on a rowing machine or bike. */}
        {tab === 'before' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: TINT, borderRadius: 12, padding: 12 }}>
            <Icon name="Info" size={16} colour={C} />
            <Text style={{ flex: 1, fontSize: 13, color: T.ink, fontWeight: '600', lineHeight: 18 }}>The full body, lower and upper warm-ups start on a rowing machine or bike, for the gym. At home, the Quick 5 minute needs no equipment.</Text>
          </View>
        ) : null}
        {groups.map((g) => (
          <React.Fragment key={g}>
            {g ? <Label>{g}</Label> : null}
            {list.filter((r) => (r.group ?? '') === g).map((r) => (
              <TouchableOpacity key={r.key} onPress={() => nav.push(<Play routine={r} />)} activeOpacity={0.85} accessibilityRole="button"
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: T.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: T.ink }}>{r.name}</Text>
                  <Text style={{ fontSize: 13, color: T.muted, fontWeight: '500', marginTop: 2, lineHeight: 18 }}>{r.blurb}</Text>
                </View>
                <View style={{ backgroundColor: T.bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 }}>
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: T.ink }}>{r.minutes} min</Text>
                </View>
              </TouchableOpacity>
            ))}
          </React.Fragment>
        ))}
        {history.length ? (
          <>
            <Label>Your history</Label>
            <View style={{ backgroundColor: T.card, borderRadius: 14, overflow: 'hidden', ...lift.card }}>
              {history.slice(0, 10).map((h, i, a) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: i === a.length - 1 ? 0 : 1, borderBottomColor: '#F2F1EF' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink }}>{h.name}</Text>
                    <Text style={{ fontSize: 12, color: T.muted, marginTop: 1 }}>{h.moves} of {h.of} moves</Text>
                  </View>
                  <Text style={{ fontSize: 12.5, color: T.muted }}>{niceDay(h.day, { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}
      </Screen>
      {modals}
    </View>
  )
}

function Play({ routine }: { routine: Routine }) {
  const nav = useNav()
  const [, setDays] = useStore<string[]>('daysDone', [])
  const [, setHistory] = useStore<Done[]>('history', [])
  return (
    <RoutinePlayer title={routine.name} moves={routine.moves} onFinish={(count) => {
      if (count > 0) {
        setDays((d) => [...new Set([...d, dayKey()])].slice(-400))
        setHistory((h) => [{ day: dayKey(), key: routine.key, name: routine.name, moves: count, of: routine.moves.length }, ...h].slice(0, 300))
      }
      nav.pop()
    }} />
  )
}
