// Step Counter. Today's steps from Apple Health or Health Connect (the same readers as Totality's
// wearables). Free: today, this week and your own goal. Upgrade: the last 30 days and averages (Taj, 5 Dec 2026).
import React, { useEffect, useState } from 'react'
import { Platform, Text, View } from 'react-native'
import { dayKey, lastDays, niceDay, weekdayLetter } from '../day'
import { useStore } from '../store'
import { Bars, BigLink, Button, C, Card, H, Header, Icon, Label, Locked, P, Ring, Screen, Settings, Stepper, T, Tile, UpgradeCard, fmt, tint, usePro, useNav, useUpgrade } from './shared'

type Days = Record<string, number>
/** Average of the days that have steps saved (days the app was not opened don't count as zero). */
const average = (v: number[]) => { const k = v.filter((n) => n > 0); return k.length ? Math.round(k.reduce((s, n) => s + n, 0) / k.length) : 0 }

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
  const week = lastDays(7).map((d) => days[d] ?? 0)
  const month = lastDays(30).map((d) => days[d] ?? 0)

  return (
    <Screen>
      <Header title="Steps" sub={Platform.OS === 'android' ? 'From Health Connect' : 'From Apple Health'} onSettings={() => nav.push(<StepSettings />)} />
      <Card style={{ alignItems: 'center', paddingVertical: 26 }}>
        <View style={{ width: 220, height: 220, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ position: 'absolute' }}><Ring size={220} stroke={18} value={steps / goal} /></View>
          <Icon name="Footprints" size={26} colour={C} />
          <Text style={{ fontSize: 46, fontWeight: '800', color: T.ink, letterSpacing: -1.5, marginTop: 4 }}>{fmt(steps)}</Text>
          <Text style={{ fontSize: 14, color: T.muted }}>of {fmt(goal)} steps</Text>
        </View>
        <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink, marginTop: 14 }}>
          {left > 0 ? `${fmt(left)} to go. About a ${Math.max(5, Math.round(left / 110 / 5) * 5)} minute walk.` : 'Goal done for today'}
        </Text>
      </Card>
      {noAccess ? (
        <Card>
          <P>Steps needs permission to read your step count. {Platform.OS === 'ios' ? 'Open Settings, then Health, then Data Access, and turn on Steps.' : 'Open Health Connect and allow Steps.'}</P>
          <View style={{ height: 10 }} />
          <Button title="Try again" small onPress={load} />
        </Card>
      ) : null}
      <Card>
        <H>This week</H>
        <Bars values={week} labels={lastDays(7).map(weekdayLetter)} w={300} h={110} />
      </Card>
      <Label>Last 30 days</Label>
      {pro ? (
        <Card>
          <Bars values={month} labels={lastDays(30).map((d, i) => (i % 5 ? '' : niceDay(d, { day: 'numeric' })))} w={300} h={100} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <Tile value={fmt(average(week))} label="a day this week" />
            <Tile value={fmt(average(month))} label="a day this month" />
          </View>
        </Card>
      ) : <Locked text="Your last 30 days and averages are part of the upgrade" />}
      {!pro ? <UpgradeCard onPress={() => upgrade()} /> : null}
      <BigLink />
    </Screen>
  )
}

function StepSettings() {
  const { pro } = usePro()
  const upgrade = useUpgrade()
  const [goal, setGoal] = useStore<number>('goal', 10000)
  return (
    <Settings>
      <Card>
        <H>Daily goal</H>
        <Stepper value={goal} step={500} min={1000} onChange={setGoal} />
      </Card>
    </Settings>
  )
}
