// Body Progress. Weight (all of it) and measurements are free. Progress photos with the upgrade (Taj, 5 Dec 2026).
// Weight saves to weight_logs and measurements to body_measurements once signed in (the same
// tables as Totality Nutrition). Photos stay on the phone.
import React, { useState } from 'react'
import { Image, Platform, Text, TouchableOpacity, View } from 'react-native'
import { onFirstSignIn, remoteDelete, remotePut } from '../account'
import { dayKey, niceDay, uuid } from '../day'
import { getValue, useStore } from '../store'
import { Back, BigLink, Button, C, Card, Chip, Field, H, Header, Tabs, Icon, Line, Locked, P, Row, Screen, Settings, Stepper, T, UpgradeCard, fmt, tint, usePro, useNav, useUpgrade } from './shared'

type Weigh = { id: string; day: string; kg: number }
type Measure = { id: string; day: string; waist?: number; chest?: number; hips?: number; arm?: number; thigh?: number }
type Photo = { id: string; day: string; uri: string }
const PARTS: [keyof Measure, string][] = [['waist', 'Waist'], ['chest', 'Chest'], ['hips', 'Hips'], ['arm', 'Arm'], ['thigh', 'Thigh']]

const mRow = (m: Measure) => ({ id: m.id, waist: m.waist ?? null, chest: m.chest ?? null, hips: m.hips ?? null, left_arm: m.arm ?? null, left_thigh: m.thigh ?? null, measured_at: `${m.day}T08:00:00` })
onFirstSignIn(async () => {
  for (const w of getValue<Weigh[]>('weights', [])) remotePut('weight_logs', { id: w.id, weight_kg: w.kg, logged_date: w.day })
  for (const m of getValue<Measure[]>('measures', [])) remotePut('body_measurements', mRow(m))
})

export default function Body() {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [tab, setTab] = useState<'weight' | 'measure' | 'photos'>('weight')
  const [weights] = useStore<Weigh[]>('weights', [])
  const sorted = [...weights].sort((a, b) => a.day.localeCompare(b.day))
  const shown = sorted
  const last = sorted[sorted.length - 1]
  const first = shown[0]
  const change = last && first ? Math.round((last.kg - first.kg) * 10) / 10 : 0

  return (
    <Screen>
      <Header title="My Progress" sub="Weigh in each morning" onSettings={() => nav.push(<Settings />)} />
      <Tabs brand items={[['weight', 'Weight'], ['measure', 'Measures'], ['photos', 'Photos']]} value={tab}
        locked={(k) => k === 'photos' && !pro} onChange={(k) => (k !== 'photos' || pro ? setTab(k) : upgrade('Progress photos'))} />
      {tab === 'weight' ? (
        <>
          <Card>
            <Text style={{ fontSize: 13, color: T.muted }}>{last ? (last.day === dayKey() ? 'This morning' : niceDay(last.day, { day: 'numeric', month: 'short' })) : 'No weigh-ins yet'}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
              <Text style={{ fontSize: 54, fontWeight: '800', color: T.ink, letterSpacing: -1.5 }}>{last ? fmt(last.kg, 1) : '--'}</Text>
              <Text style={{ fontSize: 20, fontWeight: '800', color: T.muted, marginBottom: 8 }}>kg</Text>
              {shown.length > 1 ? (
                <View style={{ marginLeft: 'auto', marginBottom: 10, backgroundColor: tint(C, 0.12), paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 }}>
                  <Text style={{ color: C, fontWeight: '800' }}>{change === 0 ? 'No change' : `${fmt(Math.abs(change), 1)} kg ${change < 0 ? 'down' : 'up'}`}</Text>
                </View>
              ) : null}
            </View>
            <View style={{ marginTop: 8 }}><Line points={shown.map((w) => w.kg)} w={300} h={110} /></View>
          </Card>
          <Button title="Log today's weight" icon="Plus" onPress={() => nav.push(<LogWeight last={last?.kg ?? 75} />)} />
          <WeightList />
        </>
      ) : tab === 'measure' ? <Measurements /> : <Photos />}
      {!pro ? <UpgradeCard onPress={() => upgrade()} /> : null}
      <BigLink />
    </Screen>
  )
}

function WeightList() {
  const [weights, setWeights] = useStore<Weigh[]>('weights', [])
  const recent = [...weights].sort((a, b) => b.day.localeCompare(a.day)).slice(0, 7)
  if (!recent.length) return null
  return (
    <Card>
      <H>Recent</H>
      {recent.map((w, i) => (
        <Row key={w.id} last={i === recent.length - 1}>
          <Text style={{ flex: 1, color: T.muted }}>{niceDay(w.day, { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
          <Text style={{ fontWeight: '800', color: T.ink }}>{fmt(w.kg, 1)} kg</Text>
          <TouchableOpacity hitSlop={10} accessibilityLabel="Remove" onPress={() => { setWeights((all) => all.filter((x) => x.id !== w.id)); remoteDelete('weight_logs', w.id) }}>
            <Icon name="X" size={16} colour={T.muted} />
          </TouchableOpacity>
        </Row>
      ))}
    </Card>
  )
}

function LogWeight({ last }: { last: number }) {
  const nav = useNav()
  const [, setWeights] = useStore<Weigh[]>('weights', [])
  const [kg, setKg] = useState(last)
  return (
    <Screen>
      <Back title="Today's weight" />
      <Card style={{ alignItems: 'center', gap: 12 }}>
        <Text style={{ fontSize: 56, fontWeight: '800', color: C }}>{fmt(kg, 1)} kg</Text>
        <Stepper value={kg} step={0.1} min={30} onChange={setKg} />
      </Card>
      <Button title="Save" onPress={() => {
        const day = dayKey()
        const w: Weigh = { id: uuid(), day, kg: Math.round(kg * 10) / 10 }
        setWeights((all) => {
          const old = all.find((x) => x.day === day)
          if (old) remoteDelete('weight_logs', old.id)
          return [...all.filter((x) => x.day !== day), w]
        })
        remotePut('weight_logs', { id: w.id, weight_kg: w.kg, logged_date: day })
        nav.pop()
      }} />
    </Screen>
  )
}

function Measurements() {
  const nav = useNav()
  const [measures] = useStore<Measure[]>('measures', [])
  const sorted = [...measures].sort((a, b) => a.day.localeCompare(b.day))
  const last = sorted[sorted.length - 1], first = sorted[0]
  return (
    <>
      <Card>
        <H>{last ? `Measured ${niceDay(last.day, { day: 'numeric', month: 'short' })}` : 'No measurements yet'}</H>
        {PARTS.map(([k, label], i) => {
          const now = last?.[k] as number | undefined, then = first?.[k] as number | undefined
          const d = now != null && then != null && sorted.length > 1 ? Math.round((now - then) * 10) / 10 : null
          return (
            <Row key={k} last={i === PARTS.length - 1}>
              <Text style={{ flex: 1, color: T.ink, fontSize: 15 }}>{label}</Text>
              {d ? <Text style={{ color: d < 0 ? C : T.muted, fontSize: 13, fontWeight: '700' }}>{d > 0 ? '+' : ''}{fmt(d, 1)}</Text> : null}
              <Text style={{ fontWeight: '800', color: T.ink, width: 70, textAlign: 'right' }}>{now != null ? `${fmt(now, 1)} cm` : '--'}</Text>
            </Row>
          )
        })}
      </Card>
      <Button title="Add measurements" icon="Plus" onPress={() => nav.push(<AddMeasure last={last} />)} />
    </>
  )
}

function AddMeasure({ last }: { last?: Measure }) {
  const nav = useNav()
  const [, setMeasures] = useStore<Measure[]>('measures', [])
  const [v, setV] = useState<Record<string, string>>(Object.fromEntries(PARTS.map(([k]) => [k, last?.[k] != null ? String(last[k]) : ''])))
  return (
    <Screen>
      <Back title="Measurements" sub="Measure in centimetres, same time of day" />
      {PARTS.map(([k, label]) => <Field key={k} label={label} value={v[k]} onChange={(t) => setV({ ...v, [k]: t })} numeric suffix="cm" />)}
      <Button title="Save" onPress={() => {
        const m: Measure = { id: uuid(), day: dayKey() }
        for (const [k] of PARTS) { const n = Number(v[k]); if (n > 0) (m as any)[k] = n }
        setMeasures((all) => [...all, m])
        remotePut('body_measurements', mRow(m))
        nav.pop()
      }} />
    </Screen>
  )
}

function Photos() {
  const [photos, setPhotos] = useStore<Photo[]>('photos', [])
  const sorted = [...photos].sort((a, b) => a.day.localeCompare(b.day))
  const [pick, setPick] = useState<[string | null, string | null]>([sorted[0]?.id ?? null, sorted[sorted.length - 1]?.id ?? null])
  const add = async (camera: boolean) => {
    if (Platform.OS === 'web') return
    const IP = require('expo-image-picker') as typeof import('expo-image-picker')
    const perm = camera ? await IP.requestCameraPermissionsAsync() : await IP.requestMediaLibraryPermissionsAsync()
    if (!perm.granted) return
    const res = camera ? await IP.launchCameraAsync({ quality: 0.7 }) : await IP.launchImageLibraryAsync({ quality: 0.7, mediaTypes: ['images'] })
    if (res.canceled || !res.assets?.[0]) return
    // Copy it into the app's own folder so it stays if the original is deleted.
    const FS = require('expo-file-system') as typeof import('expo-file-system')
    const file = new FS.File(res.assets[0].uri)
    const dest = new FS.File(FS.Paths.document, `progress-${Date.now()}.jpg`)
    file.copy(dest)
    const p: Photo = { id: uuid(), day: dayKey(), uri: dest.uri }
    setPhotos((all) => [...all, p])
    setPick(([a]) => [a ?? p.id, p.id])
  }
  const byId = (id: string | null) => photos.find((p) => p.id === id)
  return (
    <>
      <Card>
        <H>Side by side</H>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {pick.map((id, i) => {
            const p = byId(id)
            return (
              <View key={i} style={{ flex: 1, height: 220, borderRadius: 14, backgroundColor: tint(C, 0.1), overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
                {p ? <Image source={{ uri: p.uri }} style={{ width: '100%', height: '100%' }} /> : <Icon name="Camera" size={26} colour={tint(C, 0.6)} />}
                <Text style={{ position: 'absolute', bottom: 8, left: 8, color: p ? '#fff' : T.muted, fontWeight: '800', fontSize: 12 }}>{p ? niceDay(p.day, { day: 'numeric', month: 'short' }) : i ? 'Now' : 'Before'}</Text>
              </View>
            )
          })}
        </View>
        <P muted style={{ marginTop: 10 }}>Same spot, same light and the same time of day makes the difference easy to see. Photos stay on this phone.</P>
      </Card>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Button title="Take photo" icon="Camera" onPress={() => add(true)} /></View>
        <View style={{ flex: 1 }}><Button title="From photos" ghost onPress={() => add(false)} /></View>
      </View>
      {sorted.length > 2 ? (
        <Card>
          <H>All photos</H>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {sorted.map((p) => (
              <TouchableOpacity key={p.id} onPress={() => setPick(([a]) => [a, p.id])} onLongPress={() => setPhotos((all) => all.filter((x) => x.id !== p.id))}>
                <Image source={{ uri: p.uri }} style={{ width: 70, height: 90, borderRadius: 8 }} />
              </TouchableOpacity>
            ))}
          </View>
        </Card>
      ) : null}
    </>
  )
}
