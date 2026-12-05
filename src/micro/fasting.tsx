// Fasting Tracker by Totality. ADDED (5 Dec 2026, Taj: build the apps from the Leap Fitness comparison; Leap's
// Fasting app has 50M+ downloads). A fasting timer: pick a window, start, and it counts up to your goal with a
// ring like the Steps ring, then a reminder on the phone when the fast is done. Every fast is kept, with
// Nutrition's streak (a day counts when a fast that reached its goal ends that day).
// Free: the timer, 13:11, 14:10 and 16:8, every past fast, the streak and the reminder.
// Plus: 18:6 and 20:4, your own window, and your trends (average and longest fast, how often you reach the goal).
// It makes no health claims (no "fat burning" stages) and says plainly who should check with a doctor first.
// Kept on the phone, like the other trackers.
import React, { useEffect, useState } from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import { dayKey, niceDay, uuid } from '../day'
import { useStore } from '../store'
import { useStreak } from '../engine/streak'
import { remindAt } from '../engine/reminders'
import { BigLink, C, Header, Icon, MenuRow, ON, Ring, Screen, Settings, Stepper, T, TINT, UpgradeCard, lift, tint, usePro, useNav, useUpgrade } from './shared'

type Fast = { id: string; start: number; end: number; goal: number } // times in ms, goal in hours
type Plan = { fast: number } // hours of fasting a day
const FREE_PLANS = [13, 14, 16]
const PLUS_PLANS = [18, 20]
const label = (h: number) => `${h}:${24 - h}`
const hm = (ms: number) => { const m = Math.max(0, Math.floor(ms / 60000)); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` }
const clockTime = (t: number) => new Date(t).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' })
const hours = (ms: number) => Math.round((ms / 3600000) * 10) / 10
const REMIND_ID = 'fast-done'

export default function Fasting() {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [plan, setPlan] = useStore<Plan>('plan', { fast: 16 })
  const [current, setCurrent] = useStore<number | null>('current', null) // when the fast started
  const [fasts, setFasts] = useStore<Fast[]>('fasts', [])
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(t) }, [])
  const goal = !pro && !FREE_PLANS.includes(plan.fast) ? 16 : plan.fast
  const elapsed = current ? now - current : 0
  const reached = elapsed >= goal * 3600000
  const goalAt = current ? current + goal * 3600000 : null

  const days = [...new Set(fasts.filter((f) => f.end - f.start >= f.goal * 3600000).map((f) => dayKey(new Date(f.end))))]
  const { card: streakCard, modals } = useStreak(days, { title: 'Fasting Streak', nudge: (n) => `Finish a fast today to keep your ${n} day streak`, reminder: false }) // fasts end at any hour, so no 7:30pm nudge

  const start = (at = Date.now()) => {
    setCurrent(at); setNow(Date.now())
    remindAt(REMIND_ID, new Date(at + goal * 3600000), 'Fasting', `Your ${goal} hour fast is done. Nice work.`)
  }
  const end = () => {
    if (!current) return
    setFasts((x) => [{ id: uuid(), start: current, end: Date.now(), goal }, ...x].slice(0, 1000))
    setCurrent(null)
    remindAt(REMIND_ID, null, '', '')
  }
  const pick = (h: number) => {
    if (!FREE_PLANS.includes(h) && !pro) return upgrade(PLUS_PLANS.includes(h) ? '18:6 and 20:4' : 'Your own fasting window')
    setPlan({ fast: h })
    if (current) remindAt(REMIND_ID, new Date(current + h * 3600000), 'Fasting', `Your ${h} hour fast is done. Nice work.`)
  }

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <Screen>
        <Header title="Fasting" sub={`${label(goal)}: ${goal} hours fasting, ${24 - goal} hours eating`} onSettings={() => nav.push(<FastSettings />)} />
        <View style={[card, { alignItems: 'center', paddingVertical: 24 }]}>
          <View style={{ width: 230, height: 230, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ position: 'absolute' }}><Ring size={230} stroke={18} value={current ? elapsed / (goal * 3600000) : 0} /></View>
            <Icon name="Hourglass" size={24} colour={C} />
            <Text style={{ fontSize: 13, color: T.muted, fontWeight: '700', marginTop: 4 }}>{current ? (reached ? 'Goal reached' : 'Fasting') : 'Not fasting'}</Text>
            <Text style={{ fontSize: 44, fontWeight: '800', color: T.ink, letterSpacing: -1.5, fontVariant: ['tabular-nums'] }}>{current ? hm(elapsed) : '0:00'}</Text>
            <Text style={{ fontSize: 13, color: T.muted }}>of {goal} hours</Text>
          </View>
          {current && goalAt ? (
            <Text style={{ fontSize: 14, color: reached ? '#15803D' : T.ink, fontWeight: '700', marginTop: 12, textAlign: 'center' }}>
              {reached ? `You reached ${goal} hours at ${clockTime(goalAt)}.` : `Started ${clockTime(current)}. Your goal is ${clockTime(goalAt)}.`}
            </Text>
          ) : (
            <Text style={{ fontSize: 14, color: T.muted, marginTop: 12, textAlign: 'center' }}>Start when you finish eating. The reminder tells you when you reach {goal} hours.</Text>
          )}
          <TouchableOpacity onPress={current ? end : () => start()} activeOpacity={0.85} accessibilityRole="button"
            style={{ marginTop: 14, alignSelf: 'stretch', backgroundColor: current && !reached ? T.card : C, borderWidth: current && !reached ? 1.5 : 0, borderColor: C, borderRadius: 12, paddingVertical: 15, alignItems: 'center', ...(current && !reached ? {} : lift.button(C)) }}>
            <Text style={{ color: current && !reached ? C : ON, fontSize: 16, fontWeight: '800' }}>{current ? (reached ? 'End fast' : 'End fast early') : 'Start fast'}</Text>
          </TouchableOpacity>
          {!current ? (
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
              {[1, 2, 3].map((h) => (
                <TouchableOpacity key={h} onPress={() => start(Date.now() - h * 3600000)} style={chip(false)} accessibilityRole="button">
                  <Text style={chipText(false)}>Started {h} hour{h > 1 ? 's' : ''} ago</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}
        </View>

        <View style={card}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink, marginBottom: 10 }}>Your fasting window</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {[...FREE_PLANS, ...PLUS_PLANS].map((h) => {
              const lock = !FREE_PLANS.includes(h) && !pro
              return (
                <TouchableOpacity key={h} onPress={() => pick(h)} style={[chip(goal === h), { flexDirection: 'row', alignItems: 'center', gap: 4 }]} accessibilityRole="radio" accessibilityState={{ selected: goal === h }}>
                  {lock ? <Icon name="Lock" size={11} colour={T.muted} /> : null}
                  <Text style={chipText(goal === h)}>{label(h)}</Text>
                </TouchableOpacity>
              )
            })}
          </View>
          {pro ? (
            <View style={{ marginTop: 12, gap: 6 }}>
              <Text style={{ fontSize: 13, color: T.muted }}>Or your own: hours of fasting a day</Text>
              <Stepper value={goal} min={12} onChange={(v) => pick(Math.min(23, Math.max(12, Math.round(v))))} suffix="h" />
            </View>
          ) : (
            <TouchableOpacity onPress={() => upgrade('Your own fasting window')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}>
              <Icon name="Lock" size={12} colour={T.muted} />
              <Text style={{ fontSize: 12.5, color: T.muted }}>Your own window, from 12 to 23 hours, on Plus</Text>
            </TouchableOpacity>
          )}
        </View>

        {streakCard}
        <Trends fasts={fasts} pro={pro} onLocked={() => upgrade('Your fasting trends')} />

        <View style={card}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink, marginBottom: 4 }}>Your fasts</Text>
          {fasts.length ? fasts.slice(0, 10).map((f) => {
            const ok = f.end - f.start >= f.goal * 3600000
            return (
              <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderTopWidth: 1, borderTopColor: '#F2F1EF' }}>
                <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: ok ? C : T.bg, alignItems: 'center', justifyContent: 'center' }}>
                  {ok ? <Icon name="Check" size={14} colour="#fff" /> : <Icon name="Minus" size={14} colour={T.muted} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: T.ink }}>{niceDay(dayKey(new Date(f.end)), { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
                  <Text style={{ fontSize: 12, color: T.muted }}>{clockTime(f.start)} to {clockTime(f.end)}, goal {f.goal} hours</Text>
                </View>
                <Text style={{ fontSize: 14, fontWeight: '800', color: T.ink }}>{hm(f.end - f.start)}</Text>
                <TouchableOpacity onPress={() => setFasts((x) => x.filter((y) => y.id !== f.id))} hitSlop={8} accessibilityLabel="Delete this fast">
                  <Icon name="X" size={16} colour={T.muted} />
                </TouchableOpacity>
              </View>
            )
          }) : <Text style={{ fontSize: 13, color: T.muted, marginTop: 4 }}>Your finished fasts show here.</Text>}
        </View>
        {!pro ? <UpgradeCard onPress={() => upgrade()} /> : null}
        <BigLink />
      </Screen>
      {modals}
    </View>
  )
}

function Trends({ fasts, pro, onLocked }: { fasts: Fast[]; pro: boolean; onLocked: () => void }) {
  if (!pro) {
    return (
      <TouchableOpacity onPress={onLocked} activeOpacity={0.85} style={[card, { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#F7F8FA' }]}>
        <Icon name="Lock" size={18} colour={T.muted} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: T.muted }}>Your fasting trends</Text>
          <Text style={{ fontSize: 13, color: T.muted, marginTop: 2 }}>Your average and longest fast, and how often you reach your goal.</Text>
        </View>
        <Icon name="ChevronRight" size={18} colour={T.muted} />
      </TouchableOpacity>
    )
  }
  const recent = fasts.filter((f) => f.end > Date.now() - 30 * 86400000)
  const lens = recent.map((f) => f.end - f.start)
  const avg = lens.length ? lens.reduce((s, x) => s + x, 0) / lens.length : 0
  const longest = lens.length ? Math.max(...lens) : 0
  const hit = recent.filter((f) => f.end - f.start >= f.goal * 3600000).length
  const last14 = Array.from({ length: 14 }, (_, i) => {
    const d = dayKey(new Date(Date.now() - (13 - i) * 86400000))
    return Math.max(0, ...fasts.filter((f) => dayKey(new Date(f.end)) === d).map((f) => hours(f.end - f.start)))
  })
  const top = Math.max(16, ...last14)
  return (
    <View style={card}>
      <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink }}>Last 30 days</Text>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        {[[hm(avg), 'average fast'], [hm(longest), 'longest fast'], [recent.length ? `${Math.round((hit / recent.length) * 100)}%` : '0%', 'reached the goal']].map(([v, l]) => (
          <View key={l} style={{ flex: 1, backgroundColor: TINT, borderRadius: 10, paddingVertical: 10, alignItems: 'center' }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: T.ink }}>{v}</Text>
            <Text style={{ fontSize: 11, color: T.muted, marginTop: 1 }}>{l}</Text>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 80, marginTop: 14 }}>
        {last14.map((h, i) => <View key={i} style={{ flex: 1, height: Math.max(h ? 4 : 0, (h / top) * 80), borderRadius: 3, backgroundColor: h ? C : 'transparent' }} />)}
      </View>
      <Text style={{ fontSize: 11, color: T.muted, marginTop: 6 }}>Hours fasted each day, last 14 days.</Text>
    </View>
  )
}

function FastSettings() {
  return (
    <Settings>
      <View style={[card, { gap: 6 }]}>
        <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink }}>Is fasting right for you?</Text>
        <Text style={{ fontSize: 13.5, color: T.muted, lineHeight: 20 }}>
          Fasting isn't for everyone. Talk to your doctor first if you are pregnant or breastfeeding, have diabetes or take medicine for it, are under 18, or have had an eating disorder. Stop if you feel unwell.
        </Text>
      </View>
      <MenuRow icon="Bell" title="Fast done reminder" sub="A phone reminder when your fast reaches its goal. It is set each time you start a fast." right={<View />} />
    </Settings>
  )
}

const card = { backgroundColor: T.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card } as const
const chip = (on: boolean) => ({ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, borderColor: on ? C : '#E5E5E5', backgroundColor: on ? C : 'transparent' })
const chipText = (on: boolean) => ({ fontSize: 13, fontWeight: '700' as const, color: on ? '#fff' : T.ink })
