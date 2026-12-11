// Water Tracker. Free. Each glass saves to water_logs (same as Totality Nutrition) once signed in.
// CHANGED (5 Dec 2026, Taj: "the water tracking ... should have the streaks and gamification of Nutrition",
// "we have standards and they represent us"): a copy of Nutrition's Hydration screen
// (totalitynutrition-1 app/(tabs)/hydration.tsx): the day arrows, the day card with "Target reached. Nice
// work.", the last 7 days bars you can tap (darker when the target was hit, litres over each bar), that
// day's entries, and the pencil to change the daily target with Nutrition's presets. Plus Nutrition's
// streak card, badges and celebration (src/engine/streak.tsx). A day counts when you log any water,
// the same as Nutrition counts a day when you log food.
import React, { useState } from 'react'
import { Spot } from '../spots'
import { Modal, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { onFirstSignIn, remoteDelete, remotePut } from '../account'
import { Settings } from '../common'
import { addDays, dayKey, lastDays, timeNow, uuid } from '../day'
import { BigLink, C, Header, Icon, MenuRow, Screen, T, lift, useNav } from './shared'
import { getValue, useStore } from '../store'
import { useStreak } from '../engine/streak'

type Glass = { id: string; ml: number; day: string; time: string }

// Nutrition's water colours (Nutrition blue).
const W = { tint: '#E3EEF7', border: '#BBD3E8', barLight: '#8FB6D6', success: '#15803D', line: '#E5E5E5' }
const QUICK_ADD = [250, 500, 750]
const TARGET_PRESETS = [2000, 2500, 3000, 3500]
const BAR_AREA_H = 110
const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

onFirstSignIn(async () => {
  for (const g of getValue<Glass[]>('glasses', [])) remotePut('water_logs', { id: g.id, amount_ml: g.ml, logged_date: g.day })
})

/** 750 -> "750 ml", 1500 -> "1.5 L" (as in Nutrition). */
const fmt = (ml: number) => (ml >= 1000 ? `${parseFloat((ml / 1000).toFixed(2))} L` : `${ml} ml`)
const parse = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12) }
function dayLabel(k: string) {
  const today = dayKey()
  if (k === today) return 'Today'
  if (k === addDays(today, -1)) return 'Yesterday'
  const d = parse(k)
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`
}

export default function Water() {
  const nav = useNav()
  const [glasses, setGlasses] = useStore<Glass[]>('glasses', [])
  const [goal] = useStore<number>('goal', 2500)
  const [custom, setCustom] = useState('')
  const [showTarget, setShowTarget] = useState(false)
  const today = dayKey()
  const [selected, setSelected] = useState(today)
  const canGoForward = selected < today
  const dayLogs = glasses.filter((g) => g.day === selected)
  const total = dayLogs.reduce((s, g) => s + g.ml, 0)
  const pct = Math.min(1, total / goal)
  const remaining = Math.max(0, goal - total)
  const label = dayLabel(selected)
  const totals = lastDays(7).map((day) => ({ day, total: glasses.filter((g) => g.day === day).reduce((s, g) => s + g.ml, 0) }))
  const maxBar = Math.max(goal, ...totals.map((d) => d.total))
  const { card: streakCard, modals } = useStreak([...new Set(glasses.map((g) => g.day))], { title: 'Water Streak', nudge: (n) => `Log today to keep your ${n} day streak` })

  const add = (ml: number) => {
    if (!(ml > 0) || ml > 5000) return
    const g: Glass = { id: uuid(), ml, day: selected, time: timeNow() }
    setGlasses((all) => [g, ...all].slice(0, 3000))
    remotePut('water_logs', { id: g.id, amount_ml: ml, logged_date: selected })
    setCustom('')
  }
  const remove = (id: string) => { setGlasses((all) => all.filter((g) => g.id !== id)); remoteDelete('water_logs', id) }

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <Screen>
        <Header title="Water" onSettings={() => nav.push(<WaterSettings onTarget={() => { nav.pop(); setShowTarget(true) }} />)}
          right={<TouchableOpacity onPress={() => setShowTarget(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Change daily target" style={{ padding: 4 }}><Icon name="Pencil" size={18} colour={C} /></TouchableOpacity>} />

        {/* The day arrows (log or look back at earlier days) */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12, marginHorizontal: -18, marginTop: -14, backgroundColor: T.card, borderBottomWidth: 1, borderBottomColor: W.line }}>
          <TouchableOpacity onPress={() => setSelected(addDays(selected, -1))} activeOpacity={0.6} accessibilityLabel="Day before"
            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: T.bg, borderWidth: 1, borderColor: W.line, justifyContent: 'center', alignItems: 'center' }}>
            <Icon name="ChevronLeft" size={20} colour={C} />
          </TouchableOpacity>
          <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink }}>{label}</Text>
          <TouchableOpacity onPress={() => canGoForward && setSelected(addDays(selected, 1))} disabled={!canGoForward} activeOpacity={0.6} accessibilityLabel="Day after"
            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: T.bg, borderWidth: 1, borderColor: W.line, justifyContent: 'center', alignItems: 'center', opacity: canGoForward ? 1 : 0.35 }}>
            <Icon name="ChevronRight" size={20} colour={canGoForward ? C : T.muted} />
          </TouchableOpacity>
        </View>

        <Spot name="main"><View style={card}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: W.tint, alignItems: 'center', justifyContent: 'center' }}><Icon name="Droplet" size={22} colour={C} /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: T.muted, letterSpacing: 1 }}>{label.toUpperCase()}</Text>
              <Text style={{ fontSize: 24, fontWeight: '900', color: T.ink }}>{fmt(total)} <Text style={{ fontSize: 14, fontWeight: '600', color: T.muted }}>of {fmt(goal)}</Text></Text>
            </View>
            <Text style={{ fontSize: 18, fontWeight: '800', color: C }}>{Math.round(pct * 100)}%</Text>
          </View>
          <View style={{ height: 10, borderRadius: 5, backgroundColor: W.tint, marginTop: 14, overflow: 'hidden' }}>
            <View style={{ height: 10, borderRadius: 5, backgroundColor: C, width: `${pct * 100}%` as any }} />
          </View>
          {total >= goal
            ? <Text style={{ fontSize: 12, color: W.success, fontWeight: '700', marginTop: 6 }}>Target reached. Nice work.</Text>
            : <Text style={{ fontSize: 12, color: T.muted, fontWeight: '600', marginTop: 6 }}>{fmt(remaining)} to go</Text>}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
            {QUICK_ADD.map((ml) => (
              <TouchableOpacity key={ml} onPress={() => add(ml)} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={`Add ${ml} millilitres`}
                style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 12, borderRadius: 10, backgroundColor: W.tint, borderWidth: 1, borderColor: W.border, ...lift.tile }}>
                <Icon name="Plus" size={14} colour={C} />
                <Text style={{ fontSize: 14, fontWeight: '800', color: C }}>{ml} ml</Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <TextInput value={custom} onChangeText={setCustom} placeholder="Custom amount (ml)" placeholderTextColor={T.muted} keyboardType="number-pad" returnKeyType="done"
              onSubmitEditing={() => custom.trim() && add(parseInt(custom, 10))}
              style={{ flex: 1, minWidth: 0, backgroundColor: T.bg, borderWidth: 1, borderColor: W.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: T.ink }} />
            <TouchableOpacity onPress={() => add(parseInt(custom, 10))} disabled={!custom.trim()} activeOpacity={0.85}
              style={[{ backgroundColor: C, borderRadius: 10, paddingHorizontal: 20, justifyContent: 'center', alignItems: 'center', opacity: custom.trim() ? 1 : 0.5 }, lift.button(C)]}>
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>Add</Text>
            </TouchableOpacity>
          </View>
        </View></Spot>

        {streakCard}

        <Text style={section}>Last 7 days</Text>
        <View style={card}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 150 }}>
            {totals.map(({ day, total: t }) => {
              const h = maxBar > 0 ? Math.max(t > 0 ? 4 : 0, (t / maxBar) * BAR_AREA_H) : 0
              return (
                <TouchableOpacity key={day} onPress={() => setSelected(day)} activeOpacity={0.7} style={{ flex: 1, alignItems: 'center' }} accessibilityLabel={`${dayLabel(day)}, ${fmt(t)}`}>
                  <Text style={{ fontSize: 10, color: T.muted, fontWeight: '700', marginBottom: 2, height: 14 }}>{t > 0 ? (t / 1000).toFixed(1) : ''}</Text>
                  <View style={{ height: BAR_AREA_H, justifyContent: 'flex-end' }}>
                    <View style={{ width: 18, borderRadius: 5, height: h, backgroundColor: t >= goal ? C : W.barLight }} />
                  </View>
                  <Text style={{ fontSize: 11, color: day === selected ? C : T.muted, fontWeight: day === selected ? '800' : '600', marginTop: 6, height: 16 }}>{DAYS_SHORT[parse(day).getDay()]}</Text>
                </TouchableOpacity>
              )
            })}
            {totals.every((x) => !x.total) ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 44, alignItems: 'center' }}><Text style={{ fontSize: 13, color: T.muted, fontWeight: '600' }}>Your week fills in as you log water.</Text></View> : null}
            <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 22 + (goal / maxBar) * BAR_AREA_H, borderTopWidth: 1, borderStyle: 'dashed', borderColor: C, opacity: 0.6 }} />
          </View>
          <Text style={{ fontSize: 11, color: T.muted, marginTop: 8 }}>Litres per day. Dashed line is your {fmt(goal)} target. Tap a day to see it.</Text>
        </View>

        <Text style={section}>{selected === today ? "Today's entries" : `Entries for ${label}`}</Text>
        <View style={card}>
          {dayLogs.length === 0 ? (
            <Text style={{ fontSize: 14, color: T.muted, textAlign: 'center', paddingVertical: 8 }}>{selected === today ? 'Nothing logged yet today.' : 'Nothing logged on this day.'}</Text>
          ) : dayLogs.map((g, i) => (
            <View key={g.id} style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 }, i > 0 && { borderTopWidth: 1, borderTopColor: W.line }]}>
              <Icon name="Droplet" size={16} colour={C} />
              <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: T.ink }}>{fmt(g.ml)}</Text>
              <Text style={{ fontSize: 12, color: T.muted, fontWeight: '600' }}>{g.time}</Text>
              <TouchableOpacity onPress={() => remove(g.id)} hitSlop={8} accessibilityLabel="Remove"><Icon name="Trash2" size={16} colour={T.muted} /></TouchableOpacity>
            </View>
          ))}
        </View>
      </Screen>
      <TargetModal visible={showTarget} onClose={() => setShowTarget(false)} />
      {modals}
    </View>
  )
}

const card = { backgroundColor: T.card, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card } as const
const section = { fontSize: 11, fontWeight: '700', color: T.muted, letterSpacing: 1, marginTop: 8, marginBottom: -4, marginLeft: 4, textTransform: 'uppercase' } as const

/** Nutrition's "Daily Water Target" box with the 2000 / 2500 / 3000 / 3500 ml presets. */
function TargetModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [goal, setGoal] = useStore<number>('goal', 2500)
  const [input, setInput] = useState(String(goal))
  const [error, setError] = useState<string | null>(null)
  const save = () => {
    const v = parseInt(input, 10)
    if (!v || v < 500 || v > 10000) { setError('Enter a target between 500ml and 10,000ml.'); return }
    setGoal(v); setError(null); onClose()
  }
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} onShow={() => { setInput(String(goal)); setError(null) }}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
        <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 24, width: '100%', maxWidth: 400, ...lift.card }}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: T.ink, marginBottom: 4 }}>Daily Water Target</Text>
          <Text style={{ fontSize: 13, color: T.muted, marginBottom: 20 }}>Set your personal hydration goal in ml</Text>
          <TextInput value={input} onChangeText={setInput} keyboardType="number-pad" selectTextOnFocus autoFocus placeholder="e.g. 2500" placeholderTextColor={T.muted}
            style={{ backgroundColor: T.bg, borderRadius: 12, borderWidth: 1.5, borderColor: C, paddingHorizontal: 16, paddingVertical: 14, fontSize: 24, fontWeight: '800', color: T.ink, textAlign: 'center', marginBottom: 16 }} />
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
            {TARGET_PRESETS.map((p) => {
              const on = parseInt(input, 10) === p
              return (
                <TouchableOpacity key={p} onPress={() => setInput(String(p))} activeOpacity={0.7}
                  style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, borderColor: on ? C : W.line, backgroundColor: on ? C : '#fff' }}>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: on ? '#fff' : T.ink }}>{p}ml</Text>
                </TouchableOpacity>
              )
            })}
          </View>
          {error ? <Text style={{ color: '#D92B2B', fontSize: 13, marginBottom: 10 }}>{error}</Text> : null}
          <TouchableOpacity onPress={save} activeOpacity={0.85} style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C, borderRadius: 12, paddingVertical: 14 }, lift.button(C)]}>
            <Icon name="Check" size={16} colour="#fff" />
            <Text style={{ color: '#fff', fontSize: 15, fontWeight: '800' }}>Save Target</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onClose} style={{ paddingVertical: 12, alignItems: 'center' }}>
            <Text style={{ color: T.muted, fontSize: 14, fontWeight: '600' }}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  )
}

function WaterSettings({ onTarget }: { onTarget: () => void }) {
  const [goal] = useStore<number>('goal', 2500)
  return (
    <Settings>
      <MenuRow icon="Droplet" title="Daily target" sub={`${fmt(goal)} a day. Tap to change it.`} onPress={onTarget} />
    </Settings>
  )
}
