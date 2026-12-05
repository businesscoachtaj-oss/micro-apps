// Habit Tracker. CHANGED (5 Dec 2026, Taj: the micro apps keep the main apps' standards): a copy of
// Totality's Daily habits screen (livewell app/(client)/habits.tsx): the TODAY card (x of y done, the streak
// pill and the bar), Habits and Supplements with the round green ticks and each one's streak, and Last 7
// days (% of the plan done and a bar for each day). Adding and changing one is Totality's habits editor
// sheet (components/habits/HabitsEditor.tsx): QUICK PICKS, the name, DOSE and WHEN for supplements, and a
// NOTE, with Totality's presets (lib/habits.ts). Plus Nutrition's streak card, badges and celebration: a day
// counts when every habit and supplement is ticked.
// Free: up to 5 habits and supplements, ticks, streaks and your full history. Plus: unlimited, and a
// reminder for each (Taj, 5 Dec 2026). Kept on the phone (Totality's habits table is for coach-set habits).
import React, { useState } from 'react'
import { KeyboardAvoidingView, Modal, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { addDays, dayKey, lastDays, uuid } from '../day'
import { useStore } from '../store'
import { useStreak } from '../engine/streak'
import { C, Header, Icon, Screen, Settings, T, TINT, Tali, lift, tint, usePro, useNav, useUpgrade } from './shared'

type Time = 'morning' | 'midday' | 'evening' | 'any'
type Habit = { id: string; name: string; kind?: 'habit' | 'supplement'; detail?: string; dose?: string; time?: Time; remind: string | null; notifId?: string | null }
type Ticks = Record<string, string[]> // day -> habit ids
const FREE = 5
const SUCCESS = '#15803D'
const BORDER = '#EDEDED'
const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
// Totality lib/habits.ts
const TIMES: { key: Time; label: string }[] = [{ key: 'morning', label: 'Morning' }, { key: 'midday', label: 'Midday' }, { key: 'evening', label: 'Evening' }, { key: 'any', label: 'Any time' }]
const HABIT_PRESETS: { title: string; detail?: string }[] = [
  { title: '2 litres of water' }, { title: '10,000 steps' }, { title: 'Protein at breakfast', detail: 'At least 30 g' },
  { title: 'Veggies with 2 meals', detail: 'Half the plate' }, { title: '7 hours of sleep' }, { title: '10 minutes of stretching' }, { title: 'No snacking after dinner' },
]
const SUPPLEMENT_PRESETS: { title: string; dose: string; time: Time; detail?: string }[] = [
  { title: 'Creatine', dose: '5 g', time: 'any', detail: 'Any time, every day' }, { title: 'Vitamin D', dose: '1,000 IU', time: 'morning', detail: 'With breakfast' },
  { title: 'Magnesium', dose: '300 mg', time: 'evening', detail: 'An hour before bed' }, { title: 'Fish oil', dose: '1,000 mg', time: 'morning', detail: 'With food' },
  { title: 'Protein powder', dose: '30 g', time: 'any', detail: 'After training' },
]
const REMINDERS = [null, '7:00 am', '12:00 pm', '6:00 pm', '9:00 pm']
const parse = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12) }

function streakOf(ticks: Ticks, id: string): number {
  let n = 0, d = dayKey()
  if (!ticks[d]?.includes(id)) d = addDays(d, -1)
  while (ticks[d]?.includes(id)) { n++; d = addDays(d, -1) }
  return n
}

const card = { backgroundColor: T.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: BORDER, ...lift.card } as const
const section = { fontSize: 11, fontWeight: '800', color: T.muted, textTransform: 'uppercase', letterSpacing: 1, marginTop: 8, marginBottom: -4, marginLeft: 4 } as const
const rowStyle = { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 } as const
const rowBorder = { borderTopWidth: 1, borderTopColor: BORDER } as const

function Starter({ text, onPress }: { text: string; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={`Add ${text}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 999, backgroundColor: TINT, borderWidth: 1, borderColor: tint(C, 0.2) }}>
      <Icon name="Plus" size={14} colour={C} />
      <Text style={{ fontSize: 14, fontWeight: '700', color: C }}>{text}</Text>
    </TouchableOpacity>
  )
}

function Tick({ done, onPress, label }: { done: boolean; onPress: () => void; label: string }) {
  return (
    <TouchableOpacity onPress={onPress} hitSlop={8} activeOpacity={0.8} accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={label}
      style={{ width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: done ? SUCCESS : '#E5E5E5', backgroundColor: done ? SUCCESS : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
      {done ? <Icon name="Check" size={18} colour="#fff" /> : null}
    </TouchableOpacity>
  )
}

export default function Habits() {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [habits, setHabits] = useStore<Habit[]>('habits', [])
  const [ticks, setTicks] = useStore<Ticks>('ticks', {})
  const [edit, setEdit] = useState<{ habit?: Habit; kind: 'habit' | 'supplement' } | null>(null)
  const today = dayKey()
  const done = ticks[today] ?? []
  const toggle = (id: string) => setTicks((t) => {
    const cur = t[today] ?? []
    return { ...t, [today]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] }
  })
  const rows = habits.filter((h) => (h.kind ?? 'habit') === 'habit')
  const supps = habits.filter((h) => h.kind === 'supplement')
  const doneToday = habits.filter((h) => done.includes(h.id)).length
  const best = Math.max(0, ...habits.map((h) => streakOf(ticks, h.id)))
  const fullDays = Object.keys(ticks).filter((d) => habits.length > 0 && habits.every((h) => ticks[d]?.includes(h.id)))
  const { card: streakCard, modals } = useStreak(fullDays, { title: 'Habit Streak', nudge: (n) => `Tick them all today to keep your ${n} day streak` })
  const week = lastDays(7).map((d) => ({ d, pct: habits.length ? habits.filter((h) => ticks[d]?.includes(h.id)).length / habits.length : null }))
  const weekPct = habits.length ? Math.round((week.reduce((s, x) => s + (x.pct ?? 0), 0) / 7) * 100) : 0
  const canAdd = habits.length < FREE || pro
  const add = (kind: 'habit' | 'supplement') => (canAdd ? setEdit({ kind }) : upgrade('Unlimited habits'))

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <Screen>
        <Header title="Daily habits" onSettings={() => nav.push(<Settings />)} />
        {habits.length === 0 ? (
          // CHANGED (6 Dec 2026, Taj): was an empty "Nothing set yet". Now a few good ones to start with, one tap each.
          <View style={[card, { gap: 14 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Tali pose="point" h={60} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: T.ink }}>Pick a few to start</Text>
                <Text style={{ fontSize: 13, color: T.muted, lineHeight: 18, marginTop: 2 }}>Tap to add. Two or three small ones beat ten you won't keep.</Text>
              </View>
            </View>
            <Text style={{ fontSize: 11, fontWeight: '800', color: T.muted, letterSpacing: 1 }}>HABITS</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {HABIT_PRESETS.map((p) => <Starter key={p.title} text={p.title} onPress={() => setHabits((h) => h.length >= FREE && !pro ? h : [...h, { id: uuid(), name: p.title, kind: 'habit', detail: p.detail, remind: null }])} />)}
            </View>
            <Text style={{ fontSize: 11, fontWeight: '800', color: T.muted, letterSpacing: 1 }}>SUPPLEMENTS</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {SUPPLEMENT_PRESETS.map((p) => <Starter key={p.title} text={p.title} onPress={() => setHabits((h) => h.length >= FREE && !pro ? h : [...h, { id: uuid(), name: p.title, kind: 'supplement', dose: p.dose, time: p.time, detail: p.detail, remind: null }])} />)}
            </View>
            <AddBtn label="Or write your own" locked={false} onPress={() => add('habit')} />
          </View>
        ) : (
          <View style={card}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: T.muted, letterSpacing: 1 }}>TODAY</Text>
                <Text style={{ fontSize: 26, fontWeight: '800', color: T.ink }}>{doneToday} of {habits.length} <Text style={{ fontSize: 15, fontWeight: '600', color: T.muted }}>done</Text></Text>
              </View>
              {best > 1 ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: TINT }}>
                  <Icon name="Flame" size={16} colour={C} /><Text style={{ fontSize: 13, fontWeight: '800', color: C }}>{best} day streak</Text>
                </View>
              ) : null}
            </View>
            <View style={{ height: 10, borderRadius: 5, marginTop: 14, overflow: 'hidden', backgroundColor: TINT }}>
              <View style={{ height: '100%', borderRadius: 5, backgroundColor: C, width: `${(doneToday / habits.length) * 100}%` }} />
            </View>
            <Text style={{ fontSize: 13, color: T.muted, marginTop: 8 }}>Tick each one off today. Streaks build from tomorrow.</Text>
          </View>
        )}
        {habits.length ? streakCard : null}

        {habits.length ? (<>
        <Text style={section}>Habits</Text>
        <View style={card}>
          {rows.map((h, i) => {
            const on = done.includes(h.id), s = streakOf(ticks, h.id)
            return (
              <View key={h.id} style={[rowStyle, i > 0 && rowBorder]}>
                <TouchableOpacity style={{ flex: 1 }} onPress={() => setEdit({ habit: h, kind: 'habit' })} activeOpacity={0.7} accessibilityLabel={`Change ${h.name}`}>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: on ? T.muted : T.ink }}>{h.name}</Text>
                  {h.detail ? <Text style={{ fontSize: 13, color: T.muted, marginTop: 2 }}>{h.detail}</Text> : null}
                  {h.remind ? <Text style={{ fontSize: 11, color: T.muted, fontWeight: '600', marginTop: 4 }}>Reminder at {h.remind}</Text> : null}
                </TouchableOpacity>
                {s > 1 ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}><Icon name="Flame" size={12} colour={C} /><Text style={{ fontSize: 12, fontWeight: '800', color: C }}>{s}</Text></View> : null}
                <Tick done={on} onPress={() => toggle(h.id)} label={h.name} />
              </View>
            )
          })}
          {rows.length === 0 ? <Text style={{ fontSize: 13, color: T.muted, paddingVertical: 6 }}>No habits yet. Start with one or two small ones.</Text> : null}
          <AddBtn label="Add a habit" locked={!canAdd} onPress={() => add('habit')} />
        </View>

        <Text style={section}>Supplements</Text>
        <View style={card}>
          {TIMES.map((t) => ({ ...t, items: supps.filter((s) => (s.time ?? 'any') === t.key) })).filter((g) => g.items.length).map((g, gi) => (
            <View key={g.key} style={gi > 0 ? { marginTop: 14 } : undefined}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: T.muted, letterSpacing: 1, marginBottom: 2 }}>{g.label.toUpperCase()}</Text>
              {g.items.map((s, i) => {
                const on = done.includes(s.id)
                return (
                  <View key={s.id} style={[rowStyle, i > 0 && rowBorder]}>
                    <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: TINT }}><Icon name="Circle" size={16} colour={C} /></View>
                    <TouchableOpacity style={{ flex: 1 }} onPress={() => setEdit({ habit: s, kind: 'supplement' })} activeOpacity={0.7} accessibilityLabel={`Change ${s.name}`}>
                      <Text style={{ fontSize: 16, fontWeight: '700', color: on ? T.muted : T.ink }}>{s.name}{s.dose ? <Text style={{ fontSize: 14, fontWeight: '600', color: T.muted }}>{`  ${s.dose}`}</Text> : null}</Text>
                      {s.detail ? <Text style={{ fontSize: 13, color: T.muted, marginTop: 2 }}>{s.detail}</Text> : null}
                    </TouchableOpacity>
                    <Tick done={on} onPress={() => toggle(s.id)} label={`${s.name}, ${g.label}`} />
                  </View>
                )
              })}
            </View>
          ))}
          {supps.length === 0 ? <Text style={{ fontSize: 13, color: T.muted, paddingVertical: 6 }}>No supplements yet.</Text> : null}
          <AddBtn label="Add a supplement" locked={!canAdd} onPress={() => add('supplement')} />
        </View>
        </>) : null}

        {habits.length ? (<>
          <Text style={section}>Last 7 days</Text>
          <View style={card}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', marginBottom: 12 }}>
              <Text style={{ fontSize: 26, fontWeight: '800', color: T.ink }}>{weekPct}%</Text>
              <Text style={{ fontSize: 13, color: T.muted, marginLeft: 8 }}>of your habits done</Text>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', height: 110 }}>
              {week.map((x, i) => (
                <View key={x.d} style={{ flex: 1, alignItems: 'center' }}>
                  <View style={{ flex: 1, width: 18, borderRadius: 9, justifyContent: 'flex-end', overflow: 'hidden', backgroundColor: TINT }}>
                    {x.pct ? <View style={{ width: '100%', borderRadius: 9, height: `${Math.max(x.pct, 0.06) * 100}%`, backgroundColor: C, opacity: x.pct >= 0.99 ? 1 : 0.55 }} /> : null}
                  </View>
                  <Text style={{ fontSize: 11, color: i === 6 ? T.ink : T.muted, marginTop: 6, fontWeight: i === 6 ? '800' : '600' }}>{DAYS_SHORT[parse(x.d).getDay()]}</Text>
                </View>
              ))}
            </View>
          </View>
        </>) : null}
        {habits.length ? <History ticks={ticks} habits={habits} /> : null}
      </Screen>
      {edit ? <EditSheet habit={edit.habit} kind={edit.kind} onClose={() => setEdit(null)} /> : null}
      {modals}
    </View>
  )
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/** Every month you have used it, one at a time: each day shaded by how much of the plan was done. */
function History({ ticks, habits }: { ticks: Ticks; habits: Habit[] }) {
  const now = new Date()
  const [m, setM] = useState({ y: now.getFullYear(), m: now.getMonth() })
  const first = new Date(m.y, m.m, 1), days = new Date(m.y, m.m + 1, 0).getDate()
  const lead = (first.getDay() + 6) % 7 // Monday first
  const key = (d: number) => `${m.y}-${String(m.m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  const earliest = Object.keys(ticks).sort()[0] ?? dayKey()
  const canBack = key(1) > earliest
  const canFwd = m.y < now.getFullYear() || (m.y === now.getFullYear() && m.m < now.getMonth())
  const shift = (n: number) => setM((x) => { const d = new Date(x.y, x.m + n, 1); return { y: d.getFullYear(), m: d.getMonth() } })
  return (
    <>
      <Text style={section}>History</Text>
      <View style={card}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <TouchableOpacity onPress={() => canBack && shift(-1)} style={{ padding: 6, opacity: canBack ? 1 : 0.3 }} accessibilityLabel="Month before"><Icon name="ChevronLeft" size={20} colour={C} /></TouchableOpacity>
          <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink }}>{MONTHS[m.m]} {m.y}</Text>
          <TouchableOpacity onPress={() => canFwd && shift(1)} style={{ padding: 6, opacity: canFwd ? 1 : 0.3 }} accessibilityLabel="Month after"><Icon name="ChevronRight" size={20} colour={C} /></TouchableOpacity>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, i) => <Text key={i} style={{ width: `${100 / 7}%`, textAlign: 'center', fontSize: 11, fontWeight: '700', color: T.muted, marginBottom: 6 }}>{l}</Text>)}
          {Array.from({ length: lead }, (_, i) => <View key={`b${i}`} style={{ width: `${100 / 7}%` }} />)}
          {Array.from({ length: days }, (_, i) => {
            const k = key(i + 1), n = habits.filter((h) => ticks[k]?.includes(h.id)).length, share = habits.length ? n / habits.length : 0
            return (
              <View key={k} style={{ width: `${100 / 7}%`, alignItems: 'center', marginBottom: 6 }}>
                <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: share >= 0.99 ? C : share ? C + Math.round((0.2 + share * 0.5) * 255).toString(16).padStart(2, '0') : 'transparent', borderWidth: k === dayKey() ? 2 : 0, borderColor: C }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: share >= 0.5 ? '#fff' : T.ink }}>{i + 1}</Text>
                </View>
              </View>
            )
          })}
        </View>
        <Text style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>Full colour is every habit done that day.</Text>
      </View>
    </>
  )
}

function AddBtn({ label, locked, onPress }: { label: string; locked: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8} accessibilityRole="button"
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1.5, borderColor: locked ? '#E5E5E5' : C, borderRadius: 12, paddingVertical: 11, marginTop: 10, backgroundColor: locked ? '#F7F8FA' : 'transparent' }}>
      <Icon name={locked ? 'Lock' : 'Plus'} size={locked ? 14 : 16} colour={locked ? T.muted : C} />
      <Text style={{ fontSize: 15, fontWeight: '800', color: locked ? T.muted : C }}>{label}</Text>
    </TouchableOpacity>
  )
}

/** Totality's habits editor sheet. */
function EditSheet({ habit, kind, onClose }: { habit?: Habit; kind: 'habit' | 'supplement'; onClose: () => void }) {
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [, setHabits] = useStore<Habit[]>('habits', [])
  const [, setTicks] = useStore<Ticks>('ticks', {})
  const [name, setName] = useState(habit?.name ?? '')
  const [detail, setDetail] = useState(habit?.detail ?? '')
  const [dose, setDose] = useState(habit?.dose ?? '')
  const [time, setTime] = useState<Time>(habit?.time ?? 'any')
  const [remind, setRemind] = useState<string | null>(habit?.remind ?? null)
  const word = kind === 'habit' ? 'habit' : 'supplement'
  const chip = (on: boolean) => ({ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, borderColor: on ? C : '#E5E5E5', backgroundColor: on ? C : 'transparent', flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4 })
  const chipText = (on: boolean) => ({ fontSize: 13, fontWeight: '700' as const, color: on ? '#fff' : T.ink })
  const field = { fontSize: 11, fontWeight: '800', color: T.muted, letterSpacing: 1, marginTop: 14, marginBottom: 6 } as const
  const input = { backgroundColor: '#F2F1EF', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12, fontSize: 16, color: T.ink } as const
  const save = async () => {
    if (!name.trim()) return
    const notifId = await scheduleReminder(habit?.notifId ?? null, name.trim(), remind)
    const next: Habit = { id: habit?.id ?? uuid(), name: name.trim(), kind, detail: detail.trim() || undefined, dose: kind === 'supplement' ? dose.trim() || undefined : undefined, time: kind === 'supplement' ? time : undefined, remind, notifId }
    setHabits((all) => (habit ? all.map((h) => (h.id === habit.id ? next : h)) : [...all, next]))
    onClose()
  }
  const remove = async () => {
    if (!habit) return
    await scheduleReminder(habit.notifId ?? null, '', null)
    setHabits((all) => all.filter((h) => h.id !== habit.id))
    setTicks((t) => Object.fromEntries(Object.entries(t).map(([d, ids]) => [d, ids.filter((x) => x !== habit.id)])))
    onClose()
  }
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 18, paddingBottom: 26, maxHeight: '92%' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <Text style={{ flex: 1, fontSize: 20, fontWeight: '800', color: T.ink }}>{habit ? `Edit ${word}` : `Add a ${word}`}</Text>
            <TouchableOpacity onPress={onClose} accessibilityLabel="Close" hitSlop={8}><Icon name="X" size={22} colour={T.ink} /></TouchableOpacity>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
            {!habit ? (<>
              <Text style={field}>QUICK PICKS</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {kind === 'habit' ? HABIT_PRESETS.map((p) => (
                  <TouchableOpacity key={p.title} style={[chip(false), name === p.title && { borderColor: C, backgroundColor: TINT }]} onPress={() => { setName(p.title); setDetail(p.detail ?? '') }}>
                    <Text style={chipText(false)}>{p.title}</Text>
                  </TouchableOpacity>
                )) : SUPPLEMENT_PRESETS.map((p) => (
                  <TouchableOpacity key={p.title} style={[chip(false), name === p.title && { borderColor: C, backgroundColor: TINT }]} onPress={() => { setName(p.title); setDose(p.dose); setTime(p.time); setDetail(p.detail ?? '') }}>
                    <Text style={chipText(false)}>{p.title}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>) : null}
            <Text style={field}>{kind === 'habit' ? 'HABIT' : 'SUPPLEMENT'}</Text>
            <TextInput style={input} value={name} onChangeText={setName} maxLength={80} placeholder={kind === 'habit' ? 'e.g. Protein at breakfast' : 'e.g. Creatine'} placeholderTextColor={T.muted} />
            {kind === 'supplement' ? (<>
              <Text style={field}>DOSE</Text>
              <TextInput style={input} value={dose} onChangeText={setDose} maxLength={40} placeholder="e.g. 5 g" placeholderTextColor={T.muted} />
              <Text style={field}>WHEN</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {TIMES.map((t) => (
                  <TouchableOpacity key={t.key} style={chip(time === t.key)} onPress={() => setTime(t.key)} accessibilityRole="radio" accessibilityState={{ selected: time === t.key }}>
                    <Text style={chipText(time === t.key)}>{t.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>) : null}
            <Text style={field}>NOTE (OPTIONAL)</Text>
            <TextInput style={input} value={detail} onChangeText={setDetail} maxLength={160} placeholder={kind === 'habit' ? 'e.g. At least 30 g' : 'e.g. With breakfast'} placeholderTextColor={T.muted} />
            <Text style={field}>REMINDER</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {REMINDERS.map((t) => {
                const lock = !!t && !pro
                return (
                  <TouchableOpacity key={String(t)} style={chip(remind === t)} onPress={() => (lock ? (onClose(), upgrade('Reminders')) : setRemind(t))} accessibilityRole="radio" accessibilityState={{ selected: remind === t }}>
                    {lock ? <Icon name="Lock" size={11} colour={T.muted} /> : null}
                    <Text style={chipText(remind === t)}>{t ?? 'None'}</Text>
                  </TouchableOpacity>
                )
              })}
            </View>
          </ScrollView>
          <TouchableOpacity onPress={save} disabled={!name.trim()} accessibilityRole="button"
            style={{ borderRadius: 14, minHeight: 50, alignItems: 'center', justifyContent: 'center', marginTop: 14, backgroundColor: C, opacity: name.trim() ? 1 : 0.5, ...lift.button(C) }}>
            <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>{habit ? 'Save' : `Add ${word}`}</Text>
          </TouchableOpacity>
          {habit ? <TouchableOpacity onPress={remove} style={{ alignItems: 'center', paddingTop: 14 }} accessibilityRole="button"><Text style={{ fontSize: 14, fontWeight: '700', color: '#E74C3C' }}>Remove this {word}</Text></TouchableOpacity> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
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
