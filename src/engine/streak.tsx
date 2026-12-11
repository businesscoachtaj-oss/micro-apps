// src/engine/streak.tsx: Totality Nutrition's streak, copied so it works and looks the same here
// (Taj, 5 Dec 2026: "do the apps have the streaks and gamification of Nutrition"). From Nutrition:
//   lib/streak.ts                 the rules: a day counts when you log; if today is not logged yet the
//                                 streak still runs from yesterday ("at risk"); one missed day a Monday to
//                                 Sunday week is forgiven (a freeze) when the days either side were logged;
//                                 badges at 7, 14, 30, 60, 100, 200 and 365 days; flame colour by tier.
//   app/(tabs)/index.tsx          the Logging Streak card (flame, count, last 7 days, snowflake on a freeze).
//   components/StreakBadges.tsx   the badges sheet (best and current, progress to the next badge).
//   components/StreakCelebration.tsx  Tali and confetti when a badge is earned.
// Everything stays on the phone (the store), as the rest of each micro app does.
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Animated, Dimensions, Easing, Modal, Platform, ScrollView, Text, TouchableOpacity, View } from 'react-native'
import { addDays, dayKey } from '../day'
import { useStore } from '../store'
import { C, Icon, T, Tali, lift } from '../kit'
import { Spot } from '../spots'

export const MILESTONES = [7, 14, 30, 60, 100, 200, 365] as const
const HISTORY_DAYS = 400
const useNative = Platform.OS !== 'web'

export type StreakResult = { current: number; alive: boolean; atRisk: boolean; best: number; frozenDates: string[]; freezeUsedThisWeek: boolean }

const parse = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12) }
/** The Monday of the week a day falls in. */
const weekKey = (k: string) => { const dow = parse(k).getDay(); return addDays(k, -(dow === 0 ? 6 : dow - 1)) }

export function computeStreak(logged: Set<string>, today = dayKey()): StreakResult {
  const alive = logged.has(today)
  const atRisk = !alive && logged.has(addDays(today, -1))
  let current = 0
  const frozenDates: string[] = []
  const used = new Map<string, number>()
  if (alive || atRisk) {
    let cursor = alive ? today : addDays(today, -1)
    for (let i = 0; i < HISTORY_DAYS + 7; i++) {
      if (logged.has(cursor)) { current++; cursor = addDays(cursor, -1); continue }
      const earlier = addDays(cursor, -1)
      const wk = weekKey(cursor)
      if (cursor !== today && current > 0 && (used.get(wk) ?? 0) < 1 && logged.has(earlier)) {
        frozenDates.push(cursor); used.set(wk, 1); cursor = earlier; continue
      }
      break
    }
  }
  const thisWeek = weekKey(today)
  return {
    current, alive, atRisk, frozenDates,
    best: Math.max(current, bestStreak(new Set([...logged].filter((d) => d <= today)))),
    freezeUsedThisWeek: frozenDates.some((d) => weekKey(d) === thisWeek),
  }
}

export function bestStreak(logged: Set<string>): number {
  const sorted = [...logged].sort()
  let best = 0, run = 0, used = new Map<string, number>(), prev: string | null = null
  for (const d of sorted) {
    if (prev) {
      const gap = Math.round((parse(d).getTime() - parse(prev).getTime()) / 86400000)
      if (gap === 1) run++
      else if (gap === 2) {
        const wk = weekKey(addDays(prev, 1))
        if ((used.get(wk) ?? 0) < 1) { used.set(wk, 1); run++ } else { run = 1; used = new Map() }
      } else { run = 1; used = new Map() }
    } else run = 1
    best = Math.max(best, run)
    prev = d
  }
  return best
}

export const nextMilestone = (n: number) => MILESTONES.find((m) => m > n) ?? null
export const highestMilestone = (n: number) => MILESTONES.filter((m) => m <= n).pop() ?? 0
/** Flame colour by tier: under 30 orange, 30 to 99 gold, 100+ purple. */
export const tierColour = (n: number) => (n >= 100 ? '#8E44AD' : n >= 30 ? '#D4A017' : '#F39C12')

export const MILESTONE_LINES: Record<number, string> = {
  7: 'A full week. This is how habits start.',
  14: 'Two weeks straight. You are building something real.',
  30: 'A whole month. Logging is just part of your day now.',
  60: 'Sixty days. Most people never get here. You did.',
  100: 'Triple figures. That is some serious consistency.',
  200: 'Two hundred days. Your future self is grateful.',
  365: 'A full year of showing up. Absolute legend.',
}

type Saved = { badges: Record<string, string>; celebrated: number }

/** The streak for a set of days, its badges (kept on the phone) and the celebration and badges sheet. */
export function useStreak(days: string[], opts: { title: string; nudge: (n: number) => string; lines?: Partial<Record<number, string>>; reminder?: boolean }) {
  const logged = useMemo(() => new Set(days), [days.join(',')])
  const streak = useMemo(() => computeStreak(logged), [logged])
  const [saved, setSaved] = useStore<Saved>('streak', { badges: {}, celebrated: 0 })
  const [celebrate, setCelebrate] = useState<number | null>(null)
  const [showBadges, setShowBadges] = useState(false)
  useEffect(() => {
    const top = highestMilestone(streak.current)
    const missing = MILESTONES.filter((m) => m <= streak.best && !saved.badges[String(m)])
    if (missing.length) setSaved((s) => ({ ...s, badges: { ...s.badges, ...Object.fromEntries(missing.map((m) => [String(m), dayKey()])) } }))
    if (top > 0 && streak.alive && top > saved.celebrated) { setCelebrate(top); setSaved((s) => ({ ...s, celebrated: top })) }
    if (streak.current === 0 && saved.celebrated) setSaved((s) => ({ ...s, celebrated: 0 })) // a new streak can earn the moments again
  }, [streak.current, streak.best, streak.alive])
  // Nutrition's 7:30pm streak reminder (lib/streakReminder.ts): only when today isn't done yet and the
  // streak is 2 days or more, switched off in Settings. Logging today cancels it.
  const [remind] = useStore<boolean>('streakReminder', true)
  useEffect(() => { syncStreakReminder({ streak: streak.current, loggedToday: streak.alive, enabled: remind && opts.reminder !== false, body: opts.nudge(streak.current) }) }, [streak.current, streak.alive, remind])
  const card = <Spot name="streak"><StreakCard streak={streak} logged={logged} title={opts.title} nudge={opts.nudge} onPress={() => setShowBadges(true)} /></Spot>
  const modals = (
    <>
      <StreakCelebration visible={celebrate !== null} milestone={celebrate} line={celebrate ? opts.lines?.[celebrate] : undefined} onClose={() => setCelebrate(null)} />
      <StreakBadges visible={showBadges} onClose={() => setShowBadges(false)} streak={streak} badges={saved.badges} />
    </>
  )
  return { streak, card, modals }
}

const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

// ---------------------------------------------------------------------------------------------------------
// The streak reminder, copied from Nutrition's lib/streakReminder.ts. A local notification on the phone
// (no push server), asked for softly: only once there is a streak worth keeping, and never again after no.
const REMINDER_ID = 'micro-streak-reminder'
let channelReady = false
if (useNative) {
  try {
    const N = require('expo-notifications') as typeof import('expo-notifications')
    // SDK 58 shows notifications while the app is open unless told not to (as Nutrition does).
    N.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }) })
  } catch {}
}
export async function syncStreakReminder(o: { streak: number; loggedToday: boolean; enabled: boolean; body: string }) {
  if (!useNative) return
  try {
    const N = require('expo-notifications') as typeof import('expo-notifications')
    await N.cancelScheduledNotificationAsync(REMINDER_ID).catch(() => {})
    if (!o.enabled || o.loggedToday || o.streak < 2) return
    const at = new Date(); at.setHours(19, 30, 0, 0)
    if (at.getTime() <= Date.now()) return
    if (Platform.OS === 'android' && !channelReady) { await N.setNotificationChannelAsync('streak-reminders', { name: 'Streak reminders', importance: N.AndroidImportance.DEFAULT }); channelReady = true }
    let perm = await N.getPermissionsAsync()
    if (perm.status !== 'granted') { if (!perm.canAskAgain) return; perm = await N.requestPermissionsAsync(); if (perm.status !== 'granted') return }
    await N.scheduleNotificationAsync({ identifier: REMINDER_ID, content: { title: 'Keep your streak going', body: `${o.body}. It ends at 11:59pm.` }, trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: at, channelId: 'streak-reminders' } as any })
  } catch {}
}

// ---------------------------------------------------------------------------------------------------------
// Training's week streak (livewell lib/training.ts loadWeekStats, components/training/TodayTrainingCard.tsx):
// weeks in a row with at least one workout, counting from this week, or last week if nothing yet this week.
// Workouts aren't daily, so the workout apps use this rather than a daily streak.
export function weekStreak(days: string[], today = dayKey()): number {
  const weeks = new Set(days.map(weekKey))
  let cursor = weeks.has(weekKey(today)) ? weekKey(today) : addDays(weekKey(today), -7)
  let n = 0
  while (weeks.has(cursor)) { n++; cursor = addDays(cursor, -7) }
  return n
}
const AMBER = '#F59E0B'
/** Training's This week row (Monday to Sunday, ticked when trained) and its week streak row. */
export function WeekStreak({ days, flat, unit = 'workout' }: { days: string[]; flat?: boolean; unit?: string }) {
  const today = dayKey()
  const mon = weekKey(today)
  const set = new Set(days)
  const n = weekStreak(days, today)
  const done = Array.from({ length: 7 }, (_, i) => addDays(mon, i)).filter((d) => set.has(d)).length
  return (
    <View style={flat ? null : { backgroundColor: T.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink }}>This week</Text>
        <Text style={{ fontSize: 12.5, color: T.muted, fontWeight: '600' }}>{done} {unit}{done === 1 ? '' : 's'}</Text>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, i) => {
          const d = addDays(mon, i), isDone = set.has(d), isToday = d === today
          return (
            <View key={i} style={{ alignItems: 'center', gap: 4 }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: isToday ? 2 : 1.5, borderColor: isDone || isToday ? C : '#E6E4E1', backgroundColor: isDone ? C : '#fff', alignItems: 'center', justifyContent: 'center' }}>
                {isDone ? <Icon name="Check" size={14} colour="#fff" /> : null}
              </View>
              <Text style={{ fontSize: 11, fontWeight: '700', color: isToday ? C : T.muted }}>{l}</Text>
            </View>
          )
        })}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: T.bg, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 12, marginTop: 12 }} accessibilityLabel={`${n} week streak`}>
        <Icon name="Flame" size={16} colour={AMBER} />
        <Text style={{ fontSize: 13, fontWeight: '700', color: T.ink, flexShrink: 1 }}>{n} week streak</Text>
        <View style={{ flexDirection: 'row', gap: 4, marginLeft: 'auto' }}>
          {Array.from({ length: 7 }, (_, i) => <View key={i} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: i < Math.min(7, n) ? AMBER : '#E6E4E1' }} />)}
        </View>
      </View>
    </View>
  )
}

/** Nutrition's Logging Streak card. Tap it for the badges. */
function StreakCard({ streak, logged, title, nudge, onPress }: { streak: StreakResult; logged: Set<string>; title: string; nudge: (n: number) => string; onPress: () => void }) {
  const n = streak.current
  const flame = tierColour(n)
  const week = Array.from({ length: 7 }, (_, i) => addDays(dayKey(), i - 6))
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={`${title}, ${n} ${n === 1 ? 'day' : 'days'}. Tap to see your badges`}
      style={{ backgroundColor: T.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name="Flame" size={20} colour={flame} />
          <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink }}>{title}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
          <Text style={{ fontSize: 24, fontWeight: '800', color: flame }}>{n}</Text>
          <Text style={{ fontSize: 13, color: T.muted, fontWeight: '600' }}>{n === 1 ? 'day' : 'days'}</Text>
        </View>
      </View>
      {streak.atRisk ? <Text style={{ fontSize: 13, color: '#F39C12', fontWeight: '700', marginTop: -6, marginBottom: 10 }}>{nudge(n)}</Text> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {week.map((d) => {
          const on = logged.has(d)
          const frozen = !on && streak.frozenDates.includes(d)
          return (
            <View key={d} style={{ alignItems: 'center', gap: 6 }}>
              <View style={[{ width: 36, height: 36, borderRadius: 18, backgroundColor: T.bg, borderWidth: 1.5, borderColor: '#EDEDED', alignItems: 'center', justifyContent: 'center' },
                on && { backgroundColor: flame, borderColor: flame }, frozen && { backgroundColor: '#DBEAFE', borderColor: '#93C5FD' }]}>
                {on ? <Icon name="Flame" size={12} colour="#fff" /> : frozen ? <Icon name="Snowflake" size={14} colour="#3B82F6" /> : null}
              </View>
              <Text style={{ fontSize: 10, color: T.muted, fontWeight: '600' }}>{DAYS_SHORT[parse(d).getDay()]}</Text>
            </View>
          )
        })}
      </View>
    </TouchableOpacity>
  )
}

/** Nutrition's Streak badges sheet. */
function StreakBadges({ visible, onClose, streak, badges }: { visible: boolean; onClose: () => void; streak: StreakResult; badges: Record<string, string> }) {
  const n = streak.current
  const next = nextMilestone(n), prev = highestMilestone(n)
  const toNext = next ? next - n : 0
  const pct = next ? Math.min(100, Math.max(0, ((n - prev) / (next - prev)) * 100)) : 100
  const earned = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
        <TouchableOpacity style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} onPress={onClose} activeOpacity={1} accessibilityLabel="Close badges" />
        <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: Platform.OS === 'ios' ? 36 : 24, maxHeight: '85%', width: '100%', maxWidth: 640, alignSelf: 'center', ...lift.card }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#111827' }}>Streak badges</Text>
            <TouchableOpacity onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close"><Icon name="X" size={22} colour="#6B7280" /></TouchableOpacity>
          </View>
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
            {[[streak.best, 'Best streak', C], [n, 'Current streak', tierColour(n)]].map(([v, l, c]) => (
              <View key={l as string} style={{ flex: 1, backgroundColor: '#F3F4F6', borderRadius: 14, paddingVertical: 12, alignItems: 'center', ...lift.tile }}>
                <Text style={{ fontSize: 26, fontWeight: '800', color: c as string }}>{v}</Text>
                <Text style={{ fontSize: 12, fontWeight: '600', color: '#6B7280', marginTop: 2 }}>{l}</Text>
              </View>
            ))}
          </View>
          <View style={{ marginBottom: 12 }}>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: '#F3F4F6', overflow: 'hidden' }}>
              <View style={{ height: 8, borderRadius: 4, width: `${pct}%` as any, backgroundColor: tierColour(n) }} />
            </View>
            <Text style={{ fontSize: 13, color: '#374151', fontWeight: '600', marginTop: 6 }}>{next ? `${toNext} ${toNext === 1 ? 'day' : 'days'} to your ${next} day badge` : "You've hit every milestone. Legend."}</Text>
          </View>
          {streak.freezeUsedThisWeek ? <Text style={{ fontSize: 12, color: '#3B82F6', fontWeight: '600', marginBottom: 12 }}>1 freeze per week covers a missed day</Text> : null}
          <ScrollView style={{ flexGrow: 0 }} showsVerticalScrollIndicator={false}>
            {MILESTONES.map((m) => {
              const got = badges[String(m)]
              return (
                <View key={m} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: '#E5E5E5', borderRadius: 14, padding: 12, marginBottom: 8, backgroundColor: got ? '#fff' : '#FAFAFA' }}>
                  <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: got ? tierColour(m) : '#E5E5E5' }}>
                    {got ? <Icon name="Flame" size={22} colour="#fff" /> : <Icon name="Lock" size={18} colour="#9CA3AF" />}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: got ? '#111827' : '#9CA3AF' }}>{m} day streak</Text>
                    <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{got ? `Earned ${earned(got)}` : `Reach ${m} days`}</Text>
                  </View>
                </View>
              )
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}

const CONFETTI = ['#1565A0', '#F39C12', '#E74C3C', '#3498DB', '#16A34A', '#D4A017', '#8E44AD']
function Confetti() {
  const { width, height } = Dimensions.get('window')
  const pieces = useMemo(() => Array.from({ length: 40 }, (_, i) => ({
    x: Math.random() * width, drift: (Math.random() - 0.5) * 120, delay: Math.random() * 900, duration: 2200 + Math.random() * 1600,
    size: 6 + Math.random() * 6, spin: Math.random() > 0.5 ? 1 : -1, colour: CONFETTI[i % CONFETTI.length], round: i % 3 === 0,
  })), [width])
  const values = useRef(pieces.map(() => new Animated.Value(0))).current
  useEffect(() => {
    const all = Animated.parallel(values.map((v, i) => Animated.loop(Animated.sequence([
      Animated.delay(pieces[i].delay),
      Animated.timing(v, { toValue: 1, duration: pieces[i].duration, easing: Easing.linear, useNativeDriver: useNative }),
    ]), { iterations: 2 })))
    all.start()
    return () => all.stop()
  }, [values, pieces])
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      {pieces.map((p, i) => (
        <Animated.View key={i} style={{
          position: 'absolute', left: p.x, top: -20, width: p.size, height: p.round ? p.size : p.size * 1.6, borderRadius: p.round ? p.size / 2 : 2, backgroundColor: p.colour,
          transform: [
            { translateY: values[i].interpolate({ inputRange: [0, 1], outputRange: [0, height + 40] }) },
            { translateX: values[i].interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, p.drift, p.drift / 2] }) },
            { rotate: values[i].interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin * 540}deg`] }) },
          ],
        }} />
      ))}
    </View>
  )
}

/** Nutrition's full screen moment when a streak badge is earned: Tali, confetti, Keep going. */
export function StreakCelebration({ visible, milestone, line, onClose }: { visible: boolean; milestone: number | null; line?: string; onClose: () => void }) {
  const pop = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (!visible) return
    if (Platform.OS !== 'web') { try { const H = require('expo-haptics') as typeof import('expo-haptics'); H.notificationAsync(H.NotificationFeedbackType.Success).catch(() => {}) } catch {} }
    pop.setValue(0)
    Animated.spring(pop, { toValue: 1, friction: 6, tension: 80, useNativeDriver: useNative }).start()
  }, [visible, pop])
  if (!milestone) return null
  const colour = tierColour(milestone)
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(17,24,39,0.72)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        {visible ? <Confetti /> : null}
        <Animated.View style={{ width: '100%', maxWidth: 380, backgroundColor: '#fff', borderRadius: 24, paddingVertical: 28, paddingHorizontal: 24, alignItems: 'center', ...lift.card,
          opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }}>
          <Tali pose="celebrate" h={140} />
          <Text style={{ fontSize: 34, fontWeight: '800', letterSpacing: -0.5, marginTop: 12, textAlign: 'center', color: colour }}>{milestone} day streak!</Text>
          <Text style={{ fontSize: 16, color: '#111827', fontWeight: '600', textAlign: 'center', marginTop: 10, lineHeight: 22 }}>{line ?? MILESTONE_LINES[milestone] ?? 'Keep showing up. It is working.'}</Text>
          <Text style={{ fontSize: 13, color: '#6B7280', textAlign: 'center', marginTop: 8 }}>You've earned the {milestone} day badge.</Text>
          <TouchableOpacity onPress={onClose} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Keep going"
            style={[{ marginTop: 22, borderRadius: 999, paddingVertical: 14, paddingHorizontal: 40, alignSelf: 'stretch', alignItems: 'center', backgroundColor: colour }, lift.button(colour)]}>
            <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>Keep going</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  )
}
