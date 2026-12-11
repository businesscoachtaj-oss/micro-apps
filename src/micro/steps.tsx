// Step Counter. Today's steps from Apple Health or Health Connect (the same readers as Totality's wearables).
// CHANGED (5 Dec 2026, Taj: the micro apps keep the main apps' standards): the today ring, then Nutrition's
// streak card, badges and celebration (a day counts when you reach your goal), the Last 7 days bars from
// Nutrition's Hydration screen (darker when the goal was hit, the number over each bar, the dashed goal
// line), and Totality's Wearables card (Apple Health or Health Connect, with Connect) when steps can't be read.
// Free: today, this week and your own goal. Plus: the last 30 days and the averages (Taj, 5 Dec 2026).
import React, { useEffect, useState } from 'react'
import { Spot } from '../spots'
import { Platform, Text, TouchableOpacity, View } from 'react-native'
import { dayKey, lastDays } from '../day'
import { useStore } from '../store'
import { useStreak } from '../engine/streak'
import { BigLink, C, Header, Icon, LIGHT, MenuRow, Ring, Screen, Settings, Stepper, T, TINT, UpgradeCard, fmt, lift, usePro, useNav, useUpgrade } from './shared'

type Days = Record<string, number>
/** Average of the days that have steps saved (days the app was not opened don't count as zero). */
const average = (v: number[]) => { const k = v.filter((n) => n > 0); return k.length ? Math.round(k.reduce((s, n) => s + n, 0) / k.length) : 0 }
const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const parse = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12) }
const BAR_AREA_H = 110
const card = { backgroundColor: T.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card } as const
const section = { fontSize: 11, fontWeight: '800', color: T.muted, textTransform: 'uppercase', letterSpacing: 1, marginTop: 6, marginBottom: -4, marginLeft: 2 } as const

async function readToday(): Promise<number | null> {
  try {
    if (Platform.OS === 'ios') {
      const hk = require('../lib/appleHealth') as typeof import('../lib/appleHealth')
      if (!(await hk.isHealthKitAvailable())) return null
      await hk.requestHealthKitPermissions()
      return (await hk.readTodaySummary()).steps ?? null
    }
    if (Platform.OS === 'android') {
      const hc = require('../lib/healthConnect') as typeof import('../lib/healthConnect')
      if ((await hc.getHealthConnectStatus()) !== 'available') return null
      await hc.requestHealthConnectPermissions()
      return (await hc.readTodaySummary()).steps ?? null
    }
  } catch { /* no permission yet */ }
  return null
}

export default function Steps() {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [days, setDays] = useStore<Days>('days', {})
  const [goal] = useStore<number>('goal', 10000)
  const [noAccess, setNoAccess] = useState(false)
  const today = dayKey()
  const load = () => readToday().then((n) => {
    if (n == null) { if (Platform.OS !== 'web') setNoAccess(true); return }
    setNoAccess(false)
    setDays((d) => ({ ...d, [today]: n }))
  })
  useEffect(() => { load() }, [])
  const steps = days[today] ?? 0
  const left = Math.max(0, goal - steps)
  const week = lastDays(7).map((d) => ({ d, n: days[d] ?? 0 }))
  const month = lastDays(30).map((d) => days[d] ?? 0)
  const maxBar = Math.max(goal, ...week.map((x) => x.n))
  const { card: streakCard, modals } = useStreak(Object.keys(days).filter((d) => days[d] >= goal), { title: 'Steps Streak', nudge: (n) => `Reach ${fmt(goal)} today to keep your ${n} day streak` })

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <Screen>
        <Header title="Steps" sub={Platform.OS === 'ios' ? 'From Apple Health' : 'From Health Connect'} onSettings={() => nav.push(<StepSettings />)} />
        <Spot name="main"><View style={[card, { alignItems: 'center', paddingVertical: 26 }]}>
          <View style={{ width: 220, height: 220, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ position: 'absolute' }}><Ring size={220} stroke={18} value={steps / goal} /></View>
            <Icon name="Footprints" size={26} colour={C} />
            <Text style={{ fontSize: 46, fontWeight: '800', color: T.ink, letterSpacing: -1.5, marginTop: 4 }}>{fmt(steps)}</Text>
            <Text style={{ fontSize: 14, color: T.muted }}>of {fmt(goal)} steps</Text>
          </View>
          {steps >= goal
            ? <Text style={{ fontSize: 14, color: '#15803D', fontWeight: '800', marginTop: 14 }}>Goal reached. Nice work.</Text>
            : <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink, marginTop: 14 }}>{fmt(left)} to go. About a {Math.max(5, Math.round(left / 110 / 5) * 5)} minute walk.</Text>}
        </View></Spot>

        {noAccess ? (
          // Totality's Wearables card
          <View style={card}>
            <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
              <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: T.bg, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={Platform.OS === 'ios' ? 'Heart' : 'Activity'} size={22} colour={C} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 17, fontWeight: '800', color: T.ink }}>{Platform.OS === 'ios' ? 'Apple Health' : 'Health Connect'}</Text>
                <Text style={{ fontSize: 13, color: T.muted, marginTop: 2, lineHeight: 18 }}>
                  {Platform.OS === 'ios' ? 'Steps from your iPhone or Apple Watch. If it says no, open Settings, then Health, then Data Access, and turn on Steps.' : 'Steps from your Android phone or watch (Samsung, Fitbit, Garmin, Pixel Watch and more) via Health Connect.'}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={load} activeOpacity={0.85} accessibilityRole="button" style={{ marginTop: 14, backgroundColor: C, borderRadius: 12, paddingVertical: 13, alignItems: 'center', ...lift.button(C) }}>
              <Text style={{ color: '#fff', fontSize: 15, fontWeight: '800' }}>Connect</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {streakCard}

        <Text style={section}>Last 7 days</Text>
        <View style={card}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 150 }}>
            {week.map(({ d, n }) => {
              const h = maxBar > 0 ? Math.max(n > 0 ? 4 : 0, (n / maxBar) * BAR_AREA_H) : 0
              return (
                <View key={d} style={{ flex: 1, alignItems: 'center' }} accessibilityLabel={`${DAYS_SHORT[parse(d).getDay()]}, ${fmt(n)} steps`}>
                  <Text style={{ fontSize: 10, color: T.muted, fontWeight: '700', marginBottom: 2, height: 14 }}>{n > 0 ? `${(n / 1000).toFixed(1)}k` : ''}</Text>
                  <View style={{ height: BAR_AREA_H, justifyContent: 'flex-end' }}>
                    <View style={{ width: 18, borderRadius: 5, height: h, backgroundColor: n >= goal ? C : LIGHT }} />
                  </View>
                  <Text style={{ fontSize: 11, color: d === today ? C : T.muted, fontWeight: d === today ? '800' : '600', marginTop: 6, height: 16 }}>{DAYS_SHORT[parse(d).getDay()]}</Text>
                </View>
              )
            })}
            {week.every((x) => !x.n) ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 44, alignItems: 'center' }}><Text style={{ fontSize: 13, color: T.muted, fontWeight: '600' }}>Your steps show here, day by day.</Text></View> : null}
            <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 22 + (goal / maxBar) * BAR_AREA_H, borderTopWidth: 1, borderStyle: 'dashed', borderColor: C, opacity: 0.6 }} />
          </View>
          <Text style={{ fontSize: 11, color: T.muted, marginTop: 8 }}>Thousands of steps a day. The dashed line is your {fmt(goal)} goal.</Text>
        </View>

        <Text style={section}>Last 30 days</Text>
        {pro ? (
          <View style={card}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 100 }}>
              {month.map((n, i) => <View key={i} style={{ flex: 1, borderRadius: 3, height: Math.max(n > 0 ? 3 : 0, (n / Math.max(goal, ...month)) * 100), backgroundColor: n >= goal ? C : LIGHT }} />)}
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
              {[[fmt(average(week.map((x) => x.n))), 'a day this week'], [fmt(average(month)), 'a day this month'], [`${month.filter((n) => n >= goal).length}`, 'days at your goal']].map(([v, l]) => (
                <View key={l} style={{ flex: 1, backgroundColor: TINT, borderRadius: 10, paddingVertical: 10, alignItems: 'center' }}>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: T.ink }}>{v}</Text>
                  <Text style={{ fontSize: 11, color: T.muted, marginTop: 1 }}>{l}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : (
          <TouchableOpacity onPress={() => upgrade('Your last 30 days')} activeOpacity={0.85} style={[card, { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#F7F8FA' }]}>
            <Icon name="Lock" size={18} colour={T.muted} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: T.muted }}>Your last 30 days</Text>
              <Text style={{ fontSize: 13, color: T.muted, marginTop: 2 }}>Every day for a month, and your weekly and monthly averages.</Text>
            </View>
            <Icon name="ChevronRight" size={18} colour={T.muted} />
          </TouchableOpacity>
        )}
      </Screen>
      {modals}
    </View>
  )
}

function StepSettings() {
  const [goal, setGoal] = useStore<number>('goal', 10000)
  return (
    <Settings>
      <View style={{ ...card, gap: 10 }}>
        <Text style={{ fontSize: 16, fontWeight: '800', color: T.ink }}>Daily goal</Text>
        <Stepper value={goal} step={500} min={1000} onChange={setGoal} />
      </View>
      <MenuRow icon="Footprints" title="Where steps come from" sub={Platform.OS === 'ios' ? 'Apple Health on this iPhone' : 'Health Connect on this phone'} right={<View />} />
    </Settings>
  )
}
