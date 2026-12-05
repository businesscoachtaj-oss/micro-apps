// Habit Tracker. 5 habits and your full history free; unlimited habits and reminders with the upgrade (Taj, 5 Dec 2026).
// Kept on the phone for now (Totality's habits table only takes habits a trainer sets).
import React, { useState } from 'react'
import { Platform, Text, TouchableOpacity, View } from 'react-native'
import { addDays, dayKey, lastDays, niceDay, uuid, weekdayLetter } from '../day'
import { useStore } from '../store'
import { Back, BigLink, Button, C, Card, Chip, Empty, Field, H, Header, Icon, Locked, ON, Row, Screen, Settings, T, UpgradeCard, tint, usePro, useNav, useUpgrade } from './shared'

type Habit = { id: string; name: string; remind: string | null; notifId?: string | null }
type Ticks = Record<string, string[]> // day -> habit ids
const FREE = 5
const IDEAS = ['Drink 2 litres of water', 'Creatine, 5 g', '10 minute walk', '8 hours in bed', 'Read 10 pages', 'Stretch for 5 minutes', 'No phone in bed', 'Eat a vegetable at every meal']

function streak(ticks: Ticks, id?: string): number {
  let n = 0
  let d = dayKey()
  const has = (day: string) => (id ? ticks[day]?.includes(id) : (ticks[day]?.length ?? 0) > 0)
  if (!has(d)) d = addDays(d, -1) // today not ticked yet keeps yesterday's streak
  while (has(d)) { n++; d = addDays(d, -1) }
  return n
}

export default function Habits() {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [habits] = useStore<Habit[]>('habits', [])
  const [ticks, setTicks] = useStore<Ticks>('ticks', {})
  const today = dayKey()
  const done = ticks[today] ?? []
  const toggle = (id: string) => setTicks((t) => {
    const cur = t[today] ?? []
    return { ...t, [today]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] }
  })
  const allDone = (day: string) => habits.length > 0 && habits.every((h) => ticks[day]?.includes(h.id))
  const s = streak(ticks)

  return (
    <Screen>
      <Header title="Habits" sub={niceDay(today)} onSettings={() => nav.push(<Settings />)} />
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 44, fontWeight: '800', color: T.ink, letterSpacing: -1 }}>{done.filter((d) => habits.some((h) => h.id === d)).length} of {habits.length}</Text>
            <Text style={{ fontSize: 14, color: T.muted }}>habits done today</Text>
          </View>
          <View style={{ alignItems: 'center' }}>
            <Icon name="Flame" size={30} colour={C} />
            <Text style={{ fontSize: 20, fontWeight: '800', color: T.ink }}>{s}</Text>
            <Text style={{ fontSize: 11, color: T.muted }}>day streak</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 }}>
          {lastDays(7).map((d) => {
            const full = allDone(d), some = (ticks[d]?.length ?? 0) > 0, now = d === today
            return (
              <View key={d} style={{ alignItems: 'center', gap: 5 }}>
                <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
                  backgroundColor: full ? C : some ? tint(C, 0.25) : T.line, borderWidth: now ? 2 : 0, borderColor: C }}>
                  {full ? <Icon name="Check" size={16} colour={ON} /> : null}
                </View>
                <Text style={{ fontSize: 11, color: T.muted }}>{weekdayLetter(d)}</Text>
              </View>
            )
          })}
        </View>
      </Card>
      {habits.length === 0 ? <Card><Empty text="Add your first habit. Small and daily works best." /></Card> : null}
      {habits.map((h) => {
        const on = done.includes(h.id)
        return (
          <Card key={h.id} pad={14} onPress={() => toggle(h.id)}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 2.5, borderColor: C, backgroundColor: on ? C : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                {on ? <Icon name="Check" size={16} colour={ON} /> : null}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: '600', color: T.ink, textDecorationLine: on ? 'line-through' : 'none', opacity: on ? 0.55 : 1 }}>{h.name}</Text>
                <Text style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>{streak(ticks, h.id)} day streak{h.remind ? `, reminder at ${h.remind}` : ''}</Text>
              </View>
              <TouchableOpacity onPress={() => nav.push(<EditHabit habit={h} />)} hitSlop={12} accessibilityLabel={`Edit ${h.name}`}>
                <Icon name="ChevronRight" size={18} colour={T.muted} />
              </TouchableOpacity>
            </View>
          </Card>
        )
      })}
      {habits.length < FREE || pro
        ? <Button title="Add a habit" icon="Plus" ghost onPress={() => nav.push(<EditHabit />)} />
        : <Locked text={`${FREE} habits are free. Add more with the upgrade.`} />}
      <History ticks={ticks} habits={habits} />
      {!pro ? <UpgradeCard onPress={() => upgrade()} /> : null}
      <BigLink />
    </Screen>
  )
}

function History({ ticks, habits }: { ticks: Ticks; habits: Habit[] }) {
  const days = lastDays(35)
  return (
    <Card>
      <H>Last 5 weeks</H>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {days.map((d) => {
          const n = ticks[d]?.filter((id) => habits.some((h) => h.id === id)).length ?? 0
          const share = habits.length ? n / habits.length : 0
          return <View key={d} style={{ width: 36, height: 36, borderRadius: 9, backgroundColor: share ? tint(C, 0.2 + share * 0.8) : T.line }} />
        })}
      </View>
    </Card>
  )
}

function EditHabit({ habit }: { habit?: Habit }) {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [, setHabits] = useStore<Habit[]>('habits', [])
  const [name, setName] = useState(habit?.name ?? '')
  const [remind, setRemind] = useState<string | null>(habit?.remind ?? null)
  const save = async () => {
    const notifId = await scheduleReminder(habit?.notifId ?? null, name.trim(), remind)
    setHabits((all) => habit
      ? all.map((h) => (h.id === habit.id ? { ...h, name: name.trim(), remind, notifId } : h))
      : [...all, { id: uuid(), name: name.trim(), remind, notifId }])
    nav.pop()
  }
  return (
    <Screen>
      <Back title={habit ? 'Edit habit' : 'New habit'} />
      <Field label="Habit" value={name} onChange={setName} placeholder="Drink 2 litres of water" autoFocus={!habit} />
      {!habit ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {IDEAS.map((i) => <Chip key={i} text={i} onPress={() => setName(i)} />)}
        </View>
      ) : null}
      <Card>
        <H>Reminder</H>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {[null, '7:00 am', '12:00 pm', '6:00 pm', '9:00 pm'].map((t) => (
            <Chip key={String(t)} text={t ?? 'None'} on={remind === t} locked={!!t && !pro} onPress={() => (t && !pro ? upgrade() : setRemind(t))} />
          ))}
        </View>
      </Card>
      <Button title="Save" disabled={!name.trim()} onPress={save} />
      {habit ? <Button title="Delete habit" ghost colour="#C0392B" onPress={async () => {
        await scheduleReminder(habit.notifId ?? null, '', null)
        setHabits((all) => all.filter((h) => h.id !== habit.id)); nav.pop()
      }} /> : null}
    </Screen>
  )
}

/** A daily reminder on the phone (no account needed). Returns the notification id. */
async function scheduleReminder(oldId: string | null, name: string, at: string | null): Promise<string | null> {
  if (Platform.OS === 'web') return null
  try {
    const N = require('expo-notifications') as typeof import('expo-notifications')
    if (oldId) await N.cancelScheduledNotificationAsync(oldId)
    if (!at) return null
    const perm = await N.requestPermissionsAsync()
    if (!perm.granted) return null
    const m = at.match(/(\d+):(\d+) (am|pm)/)!
    const hour = (Number(m[1]) % 12) + (m[3] === 'pm' ? 12 : 0)
    return await N.scheduleNotificationAsync({
      content: { title: 'Habits', body: name },
      trigger: { type: N.SchedulableTriggerInputTypes.DAILY, hour, minute: Number(m[2]) },
    })
  } catch { return null }
}
