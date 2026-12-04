// Water Tracker. Free. Each glass saves to water_logs (same as Totality Nutrition) once signed in.
import React, { useState } from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import { onFirstSignIn, remoteDelete, remotePut } from '../account'
import { Settings } from '../common'
import { dayKey, lastDays, niceDay, timeNow, uuid } from '../day'
import Svg, { Line, Rect } from 'react-native-svg'
import { Bar, BigLink, Button, C, Card, Field, H, Header, Icon, LIGHT, Label, Row, Screen, Stepper, T, TINT, fmt, tint, useNav } from './shared'
import { getValue, useStore } from '../store'

type Glass = { id: string; ml: number; day: string; time: string }
const SIZES = [250, 500, 750]

onFirstSignIn(async () => {
  for (const g of getValue<Glass[]>('glasses', [])) remotePut('water_logs', { id: g.id, amount_ml: g.ml, logged_date: g.day })
})

export default function Water() {
  const nav = useNav()
  const [glasses, setGlasses] = useStore<Glass[]>('glasses', [])
  const [goal] = useStore<number>('goal', 2500)
  const [custom, setCustom] = useState('')
  const today = dayKey()
  const todays = glasses.filter((g) => g.day === today)
  const total = todays.reduce((s, g) => s + g.ml, 0)
  const left = Math.max(0, goal - total)
  const pct = Math.min(1, total / goal)
  const week = lastDays(7).map((d) => glasses.filter((g) => g.day === d).reduce((s, g) => s + g.ml, 0))

  const add = (ml: number) => {
    const g: Glass = { id: uuid(), ml, day: today, time: timeNow() }
    setGlasses((all) => [g, ...all].slice(0, 3000))
    remotePut('water_logs', { id: g.id, amount_ml: ml, logged_date: today })
  }
  const remove = (id: string) => { setGlasses((all) => all.filter((g) => g.id !== id)); remoteDelete('water_logs', id) }

  return (
    <Screen>
      <Header title="Water" onSettings={() => nav.push(<WaterSettings />)} />
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: TINT, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="Droplet" size={20} colour={C} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 10.5, fontWeight: '700', letterSpacing: 1.2, color: T.muted }}>TODAY</Text>
            <Text style={{ color: T.ink }}><Text style={{ fontSize: 24, fontWeight: '800' }}>{litres(total)} L</Text><Text style={{ fontSize: 13, color: T.muted }}> of {litres(goal)} L</Text></Text>
          </View>
          <Text style={{ fontSize: 20, fontWeight: '800', color: C }}>{Math.round(pct * 100)}%</Text>
        </View>
        <View style={{ marginTop: 12 }}><Bar value={pct} h={8} /></View>
        <Text style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>{left > 0 ? `${litres(left)} L to go` : 'Goal done for today'}</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          {SIZES.map((ml) => (
            <TouchableOpacity key={ml} onPress={() => add(ml)} accessibilityRole="button" accessibilityLabel={`Add ${ml} millilitres`}
              style={{ flex: 1, backgroundColor: TINT, borderWidth: 1, borderColor: tint(C, 0.2), borderRadius: 10, paddingVertical: 11, alignItems: 'center' }}>
              <Text style={{ color: C, fontWeight: '600', fontSize: 14 }}>+ {ml} ml</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          <Field value={custom} onChange={setCustom} placeholder="Custom amount (ml)" numeric style={{ flex: 1 }} />
          <View style={{ width: 84 }}><Button title="Add" small disabled={!(Number(custom) > 0)} onPress={() => { add(Math.round(Number(custom))); setCustom('') }} /></View>
        </View>
      </Card>
      <Label>Last 7 days</Label>
      <Card>
        <WeekChart values={week} days={lastDays(7)} goal={goal} />
        <Text style={{ fontSize: 11.5, color: T.muted, marginTop: 8 }}>Litres per day. Dashed line is your {litres(goal)} L goal.</Text>
      </Card>
      <Label>Today's entries</Label>
      <Card pad={todays.length ? 6 : 16}>
        {todays.length === 0 ? <Text style={{ color: T.muted }}>Tap + 250 ml when you have a glass.</Text> : todays.map((g, i) => (
          <Row key={g.id} last={i === todays.length - 1} style={{ paddingHorizontal: 10 }}>
            <Icon name="Droplet" size={15} colour={C} />
            <Text style={{ color: T.ink, fontSize: 15, fontWeight: '700', flex: 1 }}>{g.ml} ml</Text>
            <Text style={{ color: T.muted, fontSize: 12.5 }}>{g.time}</Text>
            <TouchableOpacity onPress={() => remove(g.id)} hitSlop={10} accessibilityLabel="Remove"><Icon name="Trash2" size={16} colour={T.muted} /></TouchableOpacity>
          </Row>
        ))}
      </Card>
      <BigLink />
    </Screen>
  )
}

const litres = (ml: number) => (ml / 1000).toLocaleString('en-AU', { maximumFractionDigits: 2 })

/** Bars for the last 7 days with a dashed line at the goal, the same chart as Hydration in Nutrition. */
function WeekChart({ values, days, goal }: { values: number[]; days: string[]; goal: number }) {
  const [w, setW] = useState(300)
  const h = 120, max = Math.max(goal * 1.15, ...values), bw = w / values.length
  const y = (v: number) => h - (v / max) * (h - 8)
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Svg width={w} height={h}>
        <Line x1={0} x2={w} y1={y(goal)} y2={y(goal)} stroke={LIGHT} strokeWidth={1.5} strokeDasharray="4 4" />
        {values.map((v, i) => v > 0 ? <Rect key={i} x={i * bw + bw * 0.32} y={y(v)} width={bw * 0.36} height={h - y(v)} rx={5} fill={i === values.length - 1 ? C : LIGHT} /> : null)}
      </Svg>
      <View style={{ flexDirection: 'row' }}>
        {days.map((d, i) => <Text key={d} style={{ width: bw, textAlign: 'center', fontSize: 11, marginTop: 6, color: i === days.length - 1 ? T.ink : T.muted, fontWeight: i === days.length - 1 ? '700' : '400' }}>{niceDay(d, { weekday: 'short' })}</Text>)}
      </View>
    </View>
  )
}

function WaterSettings() {
  const [goal, setGoal] = useStore<number>('goal', 2500)
  return (
    <Settings>
      <Card>
        <H>Daily goal</H>
        <Stepper value={goal / 1000} step={0.25} min={0.5} suffix="L" onChange={(v) => setGoal(Math.round(v * 1000))} />
      </Card>
    </Settings>
  )
}
