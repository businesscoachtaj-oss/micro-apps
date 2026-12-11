// src/engine/reminders.tsx: daily reminders on the phone (local notifications, no push server, no account).
// ADDED (5 Dec 2026, Taj said yes to the Leap Fitness comparison: every Leap workout app has a reminder and
// both Leap water apps are built around drink reminders). Free in every app, the same as Nutrition's streak
// reminder. The apps with a reminder carry the notification permission from builds made after 5 Dec 2026
// (app.config.js NOTIFY); builds before that blocked it outside Habits, so reminders need each app's next build.
//   Workout reminder: one a day at the time picked in Settings (the plan apps, challenges, 7 Minute, Stretch,
//   Learn to Lift and the new plan apps).
//   Drink reminders (Water): every 1 to 3 hours between a start and an end time.
import React from 'react'
import { Platform, Switch, Text, TouchableOpacity, View } from 'react-native'
import { useStore } from '../store'
import { C, Icon, T, lift } from '../kit'
import { APP } from '../variant'

const native = Platform.OS !== 'web'

// The first builds of these apps (5 Dec 2026, Android build number up to the one shown) were made before the
// notification permission was allowed outside Habits, so on Android 13 and later they can't show a reminder.
// Those builds hide the reminder settings rather than show a switch that does nothing; their next build has it.
const BLOCKED_UP_TO: Record<string, number> = { water: 4, ppl: 2, upperlower: 2, fullbody: 2, strength: 2, pushups: 2, squats: 2, abs: 2 }
export function canNotify(): boolean {
  if (!native) return false
  if (Platform.OS !== 'android' || Number(Platform.Version) < 33) return true
  const upTo = BLOCKED_UP_TO[APP.id]
  if (!upTo) return true
  try {
    const A = require('expo-application') as typeof import('expo-application')
    return Number(A.nativeBuildVersion) > upTo
  } catch { return true }
}
let channelReady = false
const N = () => require('expo-notifications') as typeof import('expo-notifications')

async function ready(): Promise<boolean> {
  if (!native) return false
  try {
    const n = N()
    if (Platform.OS === 'android' && !channelReady) { await n.setNotificationChannelAsync('reminders', { name: 'Reminders', importance: n.AndroidImportance.DEFAULT }); channelReady = true }
    let perm = await n.getPermissionsAsync()
    if (perm.status !== 'granted') { if (!perm.canAskAgain) return false; perm = await n.requestPermissionsAsync() }
    return perm.status === 'granted'
  } catch { return false }
}
const cancel = async (ids: string[]) => { if (!native) return; const n = N(); for (const id of ids) await n.cancelScheduledNotificationAsync(id).catch(() => {}) }
const daily = (id: string, hour: number, minute: number, title: string, body: string) =>
  N().scheduleNotificationAsync({ identifier: id, content: { title, body }, trigger: { type: N().SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: 'reminders' } as any })

/** "7:30 pm" -> [19, 30] */
const parse = (t: string): [number, number] => { const m = t.match(/(\d+):(\d+) (am|pm)/)!; return [(Number(m[1]) % 12) + (m[3] === 'pm' ? 12 : 0), Number(m[2])] }
const label = (h: number) => `${h % 12 || 12}:00 ${h < 12 ? 'am' : 'pm'}`

// ---------------------------------------------------------------------------------------------------------
// Workout reminder

export const WORKOUT_REMINDER_APPS = new Set(['ppl', 'upperlower', 'fullbody', 'strength', 'homeworkout', 'dumbbell', 'glutes', 'pushups', 'plank', 'squats', 'abs', 'arms', 'splits', 'seven', 'stretch', 'learn', 'walking'])
const TIMES = ['6:00 am', '7:00 am', '8:00 am', '12:00 pm', '5:00 pm', '6:00 pm', '7:00 pm']
const WORKOUT_BODY: Record<string, string> = {
  pushups: "Today's challenge day is ready.", plank: "Today's challenge day is ready.", squats: "Today's challenge day is ready.", abs: "Today's challenge day is ready.",
  arms: "Today's challenge day is ready.", splits: "Today's stretches are ready.",
  seven: 'Time for your 7 minutes.', stretch: 'Time to stretch.', learn: 'Time for your next lesson or session.', walking: "Time for today's walk.",
}

export async function setWorkoutReminder(at: string | null): Promise<boolean> {
  if (!native) return true
  await cancel(['workout-reminder'])
  if (!at) return true
  if (!(await ready())) return false
  const [h, m] = parse(at)
  await daily('workout-reminder', h, m, APP.short, WORKOUT_BODY[APP.id] ?? 'Time to train. Your next workout is ready.').catch(() => {})
  return true
}

const chip = (on: boolean) => ({ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, borderColor: on ? C : '#E5E5E5', backgroundColor: on ? C : 'transparent' })
const chipText = (on: boolean) => ({ fontSize: 13, fontWeight: '700' as const, color: on ? '#fff' : T.ink })
const card = { backgroundColor: T.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', gap: 10, ...lift.card } as const

function Chips<V>({ options, value, onPick, text }: { options: V[]; value: V; onPick: (v: V) => void; text: (v: V) => string }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => (
        <TouchableOpacity key={String(o)} style={chip(o === value)} onPress={() => onPick(o)} accessibilityRole="radio" accessibilityState={{ selected: o === value }}>
          <Text style={chipText(o === value)}>{text(o)}</Text>
        </TouchableOpacity>
      ))}
    </View>
  )
}

/** Settings card: Workout reminder, Off or a time each day. */
export function WorkoutReminderCard() {
  const [at, setAt] = useStore<string | null>('workoutReminder', null)
  const [denied, setDenied] = React.useState(false)
  const pick = async (t: string | null) => { setAt(t); setDenied(!(await setWorkoutReminder(t))) }
  return (
    <View style={card}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name="Bell" size={20} colour={C} />
        <Text style={{ fontSize: 16, fontWeight: '800', color: T.ink, flex: 1 }}>Workout reminder</Text>
        <Text style={{ fontSize: 13, color: T.muted, fontWeight: '600' }}>{at ? `Every day, ${at}` : 'Off'}</Text>
      </View>
      <Chips options={[null, ...TIMES]} value={at} onPick={pick} text={(t) => t ?? 'Off'} />
      {denied ? <Text style={{ fontSize: 12.5, color: '#B91C1C' }}>Notifications are off for this app. Turn them on in your phone's settings.</Text> : null}
    </View>
  )
}

// ---------------------------------------------------------------------------------------------------------
// Drink reminders (Water)

type Drink = { on: boolean; every: number; start: number; end: number } // every: hours; start and end: hour of the day
const DRINK_IDS = Array.from({ length: 24 }, (_, i) => `drink-${i}`)
export const drinkTimes = (d: Drink): number[] => { const out: number[] = []; for (let t = d.start * 60; t <= d.end * 60; t += d.every * 60) out.push(t); return out }

async function setDrinkReminders(d: Drink): Promise<boolean> {
  if (!native) return true
  await cancel(DRINK_IDS)
  if (!d.on) return true
  if (!(await ready())) return false
  const times = drinkTimes(d).slice(0, DRINK_IDS.length)
  for (let i = 0; i < times.length; i++) await daily(DRINK_IDS[i], Math.floor(times[i] / 60), times[i] % 60, 'Water', 'Time for a glass of water.').catch(() => {})
  return true
}

const fmtMins = (t: number) => { const h = Math.floor(t / 60), m = t % 60; return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}` }

/** Water's Settings card: drink reminders every few hours between a start and an end time. */
export function DrinkRemindersCard() {
  const [d, setD] = useStore<Drink>('drinkReminders', { on: false, every: 2, start: 8, end: 20 })
  const [denied, setDenied] = React.useState(false)
  const save = async (next: Drink) => { setD(next); setDenied(!(await setDrinkReminders(next))) }
  const times = drinkTimes(d)
  return (
    <View style={card}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name="Bell" size={20} colour={C} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: T.ink }}>Drink reminders</Text>
          <Text style={{ fontSize: 13, color: T.muted, marginTop: 1 }}>{d.on ? `${times.length} a day, ${fmtMins(times[0])} to ${fmtMins(times[times.length - 1])}` : 'Off'}</Text>
        </View>
        <Switch value={d.on} onValueChange={(on) => save({ ...d, on })} trackColor={{ true: C, false: '#D6D3D1' }} thumbColor="#fff" {...({ activeThumbColor: '#fff' } as object)} />
      </View>
      {d.on ? (
        <>
          <Text style={{ fontSize: 11, fontWeight: '800', color: T.muted, letterSpacing: 1 }}>EVERY</Text>
          <Chips options={[1, 1.5, 2, 3]} value={d.every} onPick={(every) => save({ ...d, every })} text={(h) => (h === 1 ? '1 hour' : `${h} hours`)} />
          <Text style={{ fontSize: 11, fontWeight: '800', color: T.muted, letterSpacing: 1 }}>FROM</Text>
          <Chips options={[6, 7, 8, 9, 10]} value={d.start} onPick={(start) => save({ ...d, start })} text={label} />
          <Text style={{ fontSize: 11, fontWeight: '800', color: T.muted, letterSpacing: 1 }}>UNTIL</Text>
          <Chips options={[18, 19, 20, 21, 22]} value={d.end} onPick={(end) => save({ ...d, end })} text={label} />
        </>
      ) : null}
      {denied ? <Text style={{ fontSize: 12.5, color: '#B91C1C' }}>Notifications are off for this app. Turn them on in your phone's settings.</Text> : null}
    </View>
  )
}

// ---------------------------------------------------------------------------------------------------------
// One reminder at a set moment (Fasting: when the fast reaches its goal).
export async function remindAt(id: string, at: Date | null, title: string, body: string): Promise<void> {
  if (!native) return
  await cancel([id])
  if (!at || at.getTime() <= Date.now() + 5000 || !canNotify()) return
  if (!(await ready())) return
  await N().scheduleNotificationAsync({ identifier: id, content: { title, body }, trigger: { type: N().SchedulableTriggerInputTypes.DATE, date: at, channelId: 'reminders' } as any }).catch(() => {})
}
