// Body Progress. CHANGED (5 Dec 2026, Taj: the micro apps keep the main apps' standards): a copy of
// Totality Nutrition's My Progress (totalitynutrition-1 app/(tabs)/progress.tsx with
// components/ProgressPhotos.tsx, BodyMeasurements.tsx, WeightTrendGraph.tsx and WeightGraph.tsx).
// Photos, Measures and Weight are free, as in Nutrition. Plus adds photos side by side and weight
// trend insights (Nutrition's Insights are paid).
// Weight saves to weight_logs and measurements to body_measurements once signed in (the same tables as
// Totality Nutrition). Photos stay on the phone.
import React, { useState } from 'react'
import { Spot } from '../spots'
import { Image, Platform, Text, TextInput, TouchableOpacity, View } from 'react-native'
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg'
import { onFirstSignIn, remoteDelete, remotePut } from '../account'
import { addDays, dayKey, uuid } from '../day'
import { getValue, useStore } from '../store'
import { C, Header, Icon, Screen, Settings, T, TINT, Tali, lift, tint, usePro, useNav, useUpgrade } from './shared'

type Weigh = { id: string; day: string; kg: number }
type Measure = { id: string; day: string; weight?: number; chest?: number; waist?: number; hips?: number; leftArm?: number; rightArm?: number; leftThigh?: number; rightThigh?: number; notes?: string; arm?: number; thigh?: number }
type Photo = { id: string; day: string; uri: string; kind?: 'front' | 'side' | 'back' }

const SUCCESS = '#15803D'
const ERROR = '#E74C3C'
const BORDER = '#E5E5E5'
const card = { backgroundColor: T.card, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card } as const
const sectionTitle = { fontSize: 16, fontWeight: '700', color: T.ink, marginBottom: 16 } as const
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const longDate = (k: string) => { const [y, m, d] = k.split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}` }
const shortDate = (k: string) => { const [, m, d] = k.split('-').map(Number); return `${d} ${MONTHS[m - 1].slice(0, 3)}` }

const mRow = (m: Measure) => ({
  id: m.id, weight: m.weight ?? null, chest: m.chest ?? null, waist: m.waist ?? null, hips: m.hips ?? null,
  left_arm: m.leftArm ?? m.arm ?? null, right_arm: m.rightArm ?? null, left_thigh: m.leftThigh ?? m.thigh ?? null, right_thigh: m.rightThigh ?? null,
  notes: m.notes ?? null, measured_at: `${m.day}T08:00:00`,
})
onFirstSignIn(async () => {
  for (const w of getValue<Weigh[]>('weights', [])) remotePut('weight_logs', { id: w.id, weight_kg: w.kg, logged_date: w.day })
  for (const m of getValue<Measure[]>('measures', [])) remotePut('body_measurements', mRow(m))
})

type Tab = 'photos' | 'measurements' | 'weight'
const TABS: { key: Tab; label: string }[] = [{ key: 'photos', label: 'Photos' }, { key: 'measurements', label: 'Measures' }, { key: 'weight', label: 'Weight' }]

export default function Body() {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [tab, setTab] = useState<Tab>('photos')
  return (
    <Screen>
      <Header title="My Progress" onSettings={() => nav.push(<Settings />)} />
      {/* Nutrition's tab strip, fixed under the header */}
      <Spot name="tabs"><View style={{ flexDirection: 'row', backgroundColor: T.card, paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: BORDER, marginHorizontal: -18, marginTop: -14 }}>
        {TABS.map((t) => (
          <TouchableOpacity key={t.key} onPress={() => setTab(t.key)} activeOpacity={0.7} accessibilityRole="tab" accessibilityState={{ selected: tab === t.key }}
            style={{ flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center', marginHorizontal: 4, backgroundColor: tab === t.key ? C : 'transparent' }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: tab === t.key ? '#fff' : T.muted }} numberOfLines={1}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View></Spot>
      {tab === 'photos' ? <Photos pro={pro} onLocked={() => upgrade('Photos side by side')} />
        : tab === 'measurements' ? <Measurements />
        : <WeightTab pro={pro} onLocked={() => upgrade('Weight trend insights')} />}
    </Screen>
  )
}

// ── Photos (Nutrition components/ProgressPhotos.tsx) ─────────────────────────────────────────────
function Photos({ pro, onLocked }: { pro: boolean; onLocked: () => void }) {
  const [photos, setPhotos] = useStore<Photo[]>('photos', [])
  const sorted = [...photos].sort((a, b) => b.day.localeCompare(a.day))
  const pick = async (kind: 'front' | 'side' | 'back') => {
    if (Platform.OS === 'web') return
    const IP = require('expo-image-picker') as typeof import('expo-image-picker')
    const perm = await IP.requestMediaLibraryPermissionsAsync()
    if (!perm.granted) return
    const res = await IP.launchImageLibraryAsync({ quality: 0.7, mediaTypes: ['images'] })
    if (res.canceled || !res.assets?.[0]) return
    // Copied into the app's own folder so it stays if the original is deleted.
    const FS = require('expo-file-system') as typeof import('expo-file-system')
    const dest = new FS.File(FS.Paths.document, `progress-${Date.now()}.jpg`)
    new FS.File(res.assets[0].uri).copy(dest)
    setPhotos((all) => [...all, { id: uuid(), day: dayKey(), uri: dest.uri, kind }])
  }
  return (
    <View>
      <View style={{ marginBottom: 30 }}>
        <Text style={sectionTitle}>Add Progress Photo</Text>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {(['front', 'side', 'back'] as const).map((k) => (
            <TouchableOpacity key={k} onPress={() => pick(k)} activeOpacity={0.7}
              style={{ flex: 1, backgroundColor: T.card, borderRadius: 12, paddingVertical: 20, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card }}>
              <Icon name="Camera" size={32} colour={C} />
              <Text style={{ fontSize: 13, fontWeight: '600', color: T.ink, marginTop: 8 }}>{k[0].toUpperCase() + k.slice(1)}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
      {sorted.length > 1 ? <SideBySide photos={sorted} pro={pro} onLocked={onLocked} /> : null}
      {sorted.length > 0 ? (
        <View>
          <Text style={sectionTitle}>Photo History</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {sorted.map((p) => (
              <View key={p.id} style={{ width: '47%', backgroundColor: T.card, borderRadius: 12, overflow: 'hidden', ...lift.card }}>
                <Image source={{ uri: p.uri }} style={{ width: '100%', aspectRatio: 3 / 4, backgroundColor: T.soft }} />
                <View style={{ padding: 10 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: T.ink, textTransform: 'capitalize' }}>{p.kind ?? 'front'}</Text>
                  <Text style={{ fontSize: 11, color: T.muted }}>{shortDate(p.day)}</Text>
                </View>
                <TouchableOpacity onPress={() => setPhotos((all) => all.filter((x) => x.id !== p.id))} activeOpacity={0.7} accessibilityLabel="Delete photo"
                  style={{ position: 'absolute', top: 8, right: 8, width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="X" size={14} colour="#fff" />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        </View>
      ) : (
        // CHANGED (6 Dec 2026, Taj): was a grey camera and one line. Tali and how to take photos you can compare.
        <View style={{ backgroundColor: T.card, borderRadius: 16, padding: 16, gap: 14, marginTop: 14, ...lift.card }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Tali pose="point" h={60} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 17, fontWeight: '800', color: T.ink }}>Your first photos</Text>
              <Text style={{ fontSize: 13, color: T.muted, lineHeight: 18, marginTop: 2 }}>The scales miss a lot. Photos show it. Tap Front, Side or Back above.</Text>
            </View>
          </View>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: TINT, alignItems: 'center', justifyContent: 'center' }}><Icon name="Sun" size={18} colour={C} /></View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14.5, fontWeight: '800', color: T.ink }}>Same light, same spot</Text>
                <Text style={{ fontSize: 12.5, color: T.muted, lineHeight: 17 }}>So the only thing that changes is you.</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: TINT, alignItems: 'center', justifyContent: 'center' }}><Icon name="Camera" size={18} colour={C} /></View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14.5, fontWeight: '800', color: T.ink }}>Front, side and back</Text>
                <Text style={{ fontSize: 12.5, color: T.muted, lineHeight: 17 }}>Three angles show what one can hide.</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: TINT, alignItems: 'center', justifyContent: 'center' }}><Icon name="Calendar" size={18} colour={C} /></View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14.5, fontWeight: '800', color: T.ink }}>Every 2 to 4 weeks</Text>
                <Text style={{ fontSize: 12.5, color: T.muted, lineHeight: 17 }}>Often enough to see it, far enough apart to notice.</Text>
              </View>
            </View>
        </View>
      )}
    </View>
  )
}

/** Plus: the first and latest photo of the same pose side by side. */
function SideBySide({ photos, pro, onLocked }: { photos: Photo[]; pro: boolean; onLocked: () => void }) {
  const kind = photos[0].kind ?? 'front'
  const same = photos.filter((p) => (p.kind ?? 'front') === kind)
  const now = same[0], then = same[same.length - 1]
  if (!pro) {
    return (
      <TouchableOpacity onPress={onLocked} activeOpacity={0.85} style={[card, { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 24, backgroundColor: '#F7F8FA' }]}>
        <Icon name="Lock" size={18} colour={T.muted} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: T.muted }}>Photos side by side</Text>
          <Text style={{ fontSize: 13, color: T.muted, marginTop: 2 }}>Your first and latest photo next to each other.</Text>
        </View>
        <Icon name="ChevronRight" size={18} colour={T.muted} />
      </TouchableOpacity>
    )
  }
  if (!now || !then || now.id === then.id) return null
  return (
    <View style={[card, { marginBottom: 24 }]}>
      <Text style={{ fontSize: 14, fontWeight: '700', color: T.ink, marginBottom: 12 }}>Side by side</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[then, now].map((p, i) => (
          <View key={p.id} style={{ flex: 1 }}>
            <Image source={{ uri: p.uri }} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 10, backgroundColor: T.soft }} />
            <Text style={{ fontSize: 12, color: T.muted, marginTop: 6, textAlign: 'center' }}>{i ? 'Latest' : 'First'}, {shortDate(p.day)}</Text>
          </View>
        ))}
      </View>
    </View>
  )
}

// ── Measures (Nutrition components/BodyMeasurements.tsx) ─────────────────────────────────────────
const FIELDS: [keyof Measure, string, string, string][] = [
  ['weight', 'Weight (kg)', 'e.g. 75.5', 'Weight'], ['chest', 'Chest (cm)', 'e.g. 95', 'Chest'],
  ['waist', 'Waist (cm)', 'e.g. 80', 'Waist'], ['hips', 'Hips (cm)', 'e.g. 95', 'Hips'],
  ['leftArm', 'Left Arm (cm)', 'e.g. 32', 'L Arm'], ['rightArm', 'Right Arm (cm)', 'e.g. 32', 'R Arm'],
  ['leftThigh', 'Left Thigh (cm)', 'e.g. 55', 'L Thigh'], ['rightThigh', 'Right Thigh (cm)', 'e.g. 55', 'R Thigh'],
]
const input = { backgroundColor: T.bg, borderRadius: 8, paddingVertical: 10, paddingHorizontal: 12, fontSize: 14, color: T.ink, borderWidth: 1, borderColor: BORDER } as const

function Measurements() {
  const [measures, setMeasures] = useStore<Measure[]>('measures', [])
  const [showForm, setShowForm] = useState(false)
  const [v, setV] = useState<Record<string, string>>({})
  const [confirm, setConfirm] = useState<string | null>(null)
  const list = [...measures].sort((a, b) => b.day.localeCompare(a.day))
  const save = () => {
    const m: Measure = { id: uuid(), day: dayKey() }
    for (const [k] of FIELDS) { const n = Number(v[k as string]); if (n > 0) (m as any)[k] = n }
    if (v.notes?.trim()) m.notes = v.notes.trim()
    setMeasures((all) => [...all, m])
    remotePut('body_measurements', mRow(m))
    setV({}); setShowForm(false)
  }
  const show = (m: Measure, k: keyof Measure) => (k === 'leftArm' ? m.leftArm ?? m.arm : k === 'leftThigh' ? m.leftThigh ?? m.thigh : (m[k] as number | undefined))
  return (
    <View>
      {!showForm ? (
        <TouchableOpacity onPress={() => setShowForm(true)} activeOpacity={0.7} style={[{ backgroundColor: C, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginBottom: 24 }, lift.button(C)]}>
          <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>+ Add Measurement</Text>
        </TouchableOpacity>
      ) : (
        <View style={{ backgroundColor: T.card, borderRadius: 16, padding: 20, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', marginBottom: 24, ...lift.card }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink, marginBottom: 20 }}>New Measurement</Text>
          {[0, 2, 4, 6].map((i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 12, marginBottom: 16 }}>
              {FIELDS.slice(i, i + 2).map(([k, label, ph]) => (
                <View key={k} style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: T.ink, marginBottom: 6 }}>{label}</Text>
                  <TextInput value={v[k as string] ?? ''} onChangeText={(t) => setV({ ...v, [k]: t })} keyboardType="decimal-pad" placeholder={ph} placeholderTextColor={T.muted} style={input} />
                </View>
              ))}
            </View>
          ))}
          <Text style={{ fontSize: 13, fontWeight: '600', color: T.ink, marginBottom: 6 }}>Notes (optional)</Text>
          <TextInput value={v.notes ?? ''} onChangeText={(t) => setV({ ...v, notes: t })} placeholder="Any notes about this measurement..." placeholderTextColor={T.muted} multiline numberOfLines={3} style={[input, { height: 80, textAlignVertical: 'top' }]} />
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
            <TouchableOpacity onPress={() => { setV({}); setShowForm(false) }} activeOpacity={0.7} style={{ flex: 1, borderRadius: 12, paddingVertical: 12, borderWidth: 1, borderColor: BORDER, alignItems: 'center' }}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: T.ink }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={save} activeOpacity={0.7} style={[{ flex: 1, backgroundColor: C, borderRadius: 12, paddingVertical: 12, alignItems: 'center' }, lift.button(C)]}>
              <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>Save</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
      {list.length > 0 && !showForm ? (
        <View>
          <Text style={sectionTitle}>Measurement History</Text>
          {list.map((m) => (
            <View key={m.id} style={[card, { marginBottom: 12 }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: T.ink }}>{longDate(m.day)}</Text>
                <DeleteX confirming={confirm === m.id} onAsk={() => setConfirm(m.id)} onCancel={() => setConfirm(null)}
                  onYes={() => { setMeasures((all) => all.filter((x) => x.id !== m.id)); remoteDelete('body_measurements', m.id); setConfirm(null) }} />
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                {FIELDS.map(([k, , , short]) => {
                  const n = show(m, k)
                  return n ? (
                    <View key={k} style={{ width: '30%' }}>
                      <Text style={{ fontSize: 11, color: T.muted, fontWeight: '600', marginBottom: 2 }}>{short}</Text>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: C }}>{n}{k === 'weight' ? ' kg' : ' cm'}</Text>
                    </View>
                  ) : null
                })}
              </View>
              {m.notes ? <Text style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: BORDER, fontSize: 13, color: T.muted, fontStyle: 'italic' }}>{m.notes}</Text> : null}
            </View>
          ))}
        </View>
      ) : null}
      {list.length === 0 && !showForm ? (
        <View style={{ alignItems: 'center', paddingVertical: 40 }}>
          <Icon name="Maximize2" size={48} colour={T.muted} />
          <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink, marginTop: 16, marginBottom: 8 }}>No measurements yet</Text>
          <Text style={{ fontSize: 13, color: T.muted, textAlign: 'center', maxWidth: 250 }}>Track your body measurements to see changes over time!</Text>
        </View>
      ) : null}
    </View>
  )
}

function DeleteX({ confirming, onAsk, onYes, onCancel }: { confirming: boolean; onAsk: () => void; onYes: () => void; onCancel: () => void }) {
  if (!confirming) return <TouchableOpacity onPress={onAsk} activeOpacity={0.7} accessibilityLabel="Delete"><Icon name="X" size={18} colour={ERROR} /></TouchableOpacity>
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Text style={{ fontSize: 12, color: ERROR, fontWeight: '600' }}>Delete?</Text>
      <TouchableOpacity onPress={onYes} activeOpacity={0.7} style={{ backgroundColor: ERROR, borderRadius: 6, padding: 6 }} accessibilityLabel="Yes, delete"><Icon name="Check" size={14} colour="#fff" /></TouchableOpacity>
      <TouchableOpacity onPress={onCancel} activeOpacity={0.7} style={{ backgroundColor: T.bg, borderRadius: 6, padding: 6, borderWidth: 1, borderColor: BORDER }} accessibilityLabel="No"><Icon name="X" size={14} colour={T.muted} /></TouchableOpacity>
    </View>
  )
}

// ── Weight (Nutrition components/WeightTrendGraph.tsx and WeightGraph.tsx) ──────────────────────
const CHART_H = 180, PAD_LEFT = 40, PAD_RIGHT = 12, PAD_TOP = 12, PAD_BOT = 28

function WeightTab({ pro, onLocked }: { pro: boolean; onLocked: () => void }) {
  const [weights, setWeights] = useStore<Weigh[]>('weights', [])
  const logs = [...weights].sort((a, b) => a.day.localeCompare(b.day))
  const [showForm, setShowForm] = useState(false)
  const [mode, setMode] = useState<'absolute' | 'increment'>('absolute')
  const [value, setValue] = useState('')
  const [confirm, setConfirm] = useState<string | null>(null)
  const last = logs[logs.length - 1]?.kg ?? null
  const start = logs[0]?.kg ?? null
  const change = last != null && start != null ? Math.round((last - start) * 10) / 10 : null
  const save = () => {
    const n = parseFloat(value)
    if (!Number.isFinite(n)) return
    const kg = Math.round((mode === 'increment' && last != null ? last + n : n) * 10) / 10
    if (kg < 25 || kg > 350) return
    const day = dayKey()
    const w: Weigh = { id: uuid(), day, kg }
    setWeights((all) => {
      const old = all.find((x) => x.day === day)
      if (old) remoteDelete('weight_logs', old.id)
      return [...all.filter((x) => x.day !== day), w]
    })
    remotePut('weight_logs', { id: w.id, weight_kg: kg, logged_date: day })
    setValue(''); setShowForm(false)
  }
  const label = mode === 'increment' ? 'Log Change' : 'Log Weight'
  return (
    <View>
      <TrendGraph logs={logs} />
      <BmiCard kg={last} />
      <Insights logs={logs} pro={pro} onLocked={onLocked} />
      {!showForm ? (
        <TouchableOpacity onPress={() => setShowForm(true)} activeOpacity={0.7} style={[{ backgroundColor: C, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginBottom: 24 }, lift.button(C)]}>
          <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>+ {label}</Text>
        </TouchableOpacity>
      ) : (
        <View style={{ backgroundColor: T.card, borderRadius: 16, padding: 20, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', marginBottom: 24, ...lift.card }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink, marginBottom: 16 }}>{label}</Text>
          {logs.length > 0 ? (
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
              {(['absolute', 'increment'] as const).map((m) => (
                <TouchableOpacity key={m} onPress={() => { setMode(m); setValue('') }} activeOpacity={0.7}
                  style={{ flex: 1, borderRadius: 8, paddingVertical: 10, borderWidth: 1, borderColor: mode === m ? C : BORDER, backgroundColor: mode === m ? C : 'transparent', alignItems: 'center' }}>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: mode === m ? '#fff' : T.muted }}>{m === 'absolute' ? 'Absolute' : 'Change'}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}
          {mode === 'increment' && last != null ? (
            <View style={{ backgroundColor: T.bg, borderRadius: 8, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 16, ...lift.tile }}>
              <Text style={{ fontSize: 11, color: T.muted, fontWeight: '600' }}>Current weight</Text>
              <Text style={{ fontSize: 16, fontWeight: '700', color: C }}>{last.toFixed(1)} kg</Text>
            </View>
          ) : null}
          <TextInput value={value} onChangeText={setValue} keyboardType="decimal-pad" placeholder={mode === 'increment' ? 'e.g., +0.7 or -0.5' : 'e.g. 82.5'} placeholderTextColor={T.muted}
            style={{ backgroundColor: T.bg, borderRadius: 8, paddingVertical: 12, paddingHorizontal: 14, fontSize: 15, color: T.ink, borderWidth: 1, borderColor: BORDER, marginBottom: 12 }} />
          {mode === 'increment' ? (
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              {[-1, -0.5, 0.5, 1].map((d) => (
                <TouchableOpacity key={d} onPress={() => setValue(String(Math.round(((parseFloat(value) || 0) + d) * 10) / 10))} activeOpacity={0.7}
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 8, paddingVertical: 10, borderWidth: 1, borderColor: BORDER }}>
                  <Icon name={d < 0 ? 'Minus' : 'Plus'} size={14} colour={d < 0 ? ERROR : SUCCESS} />
                  <Text style={{ fontSize: 12, fontWeight: '600', color: T.ink }}>{Math.abs(d).toFixed(1)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <TouchableOpacity onPress={() => { setValue(''); setShowForm(false) }} activeOpacity={0.7} style={{ flex: 1, borderRadius: 12, paddingVertical: 12, borderWidth: 1, borderColor: BORDER, alignItems: 'center' }}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: T.ink }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={save} activeOpacity={0.7} style={[{ flex: 1, backgroundColor: C, borderRadius: 12, paddingVertical: 12, alignItems: 'center' }, lift.button(C)]}>
              <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>Save</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
      {logs.length > 0 ? (
        <View style={[card, { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 24 }]}>
          {[['Current', `${last!.toFixed(1)} kg`, C], ['Start', `${start!.toFixed(1)} kg`, C], ['Change', `${change! > 0 ? '+' : ''}${change!.toFixed(1)} kg`, change! < 0 ? SUCCESS : ERROR]].map(([l, v, c], i) => (
            <React.Fragment key={l}>
              {i ? <View style={{ width: 1, backgroundColor: BORDER }} /> : null}
              <View style={{ alignItems: 'center' }}>
                <Text style={{ fontSize: 11, color: T.muted, fontWeight: '600', marginBottom: 4 }}>{l}</Text>
                <Text style={{ fontSize: 18, fontWeight: '700', color: c }}>{v}</Text>
              </View>
            </React.Fragment>
          ))}
        </View>
      ) : null}
      {logs.length > 0 && !showForm ? (
        <View style={{ marginBottom: 20 }}>
          <Text style={sectionTitle}>Weight Log</Text>
          {[...logs].reverse().map((w) => (
            <View key={w.id} style={[card, { marginBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
              <View>
                <Text style={{ fontSize: 16, fontWeight: '700', color: C, marginBottom: 2 }}>{w.kg.toFixed(1)} kg</Text>
                <Text style={{ fontSize: 12, color: T.muted, fontWeight: '500' }}>{longDate(w.day)}</Text>
              </View>
              <DeleteX confirming={confirm === w.id} onAsk={() => setConfirm(w.id)} onCancel={() => setConfirm(null)}
                onYes={() => { setWeights((all) => all.filter((x) => x.id !== w.id)); remoteDelete('weight_logs', w.id); setConfirm(null) }} />
            </View>
          ))}
        </View>
      ) : null}
      {logs.length === 0 && !showForm ? (
        <View style={{ alignItems: 'center', paddingVertical: 40 }}>
          <Icon name="Scale" size={48} colour={T.muted} />
          <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink, marginTop: 16, marginBottom: 8 }}>No weight logs yet</Text>
          <Text style={{ fontSize: 13, color: T.muted, textAlign: 'center', maxWidth: 250 }}>Log your starting weight to begin tracking your progress.</Text>
        </View>
      ) : null}
    </View>
  )
}

/** Nutrition's WEIGHT TREND card: each day as a grey dot and the 7 day average as the line. */
function TrendGraph({ logs }: { logs: Weigh[] }) {
  const [w, setW] = useState(0)
  const pts = logs.map((l) => ({ date: new Date(`${l.day}T12:00:00`), weight: l.kg }))
  const avg = pts.map((p) => { const cut = p.date.getTime() - 6 * 864e5; const win = pts.filter((q) => q.date.getTime() >= cut && q.date.getTime() <= p.date.getTime()); return win.reduce((s, q) => s + q.weight, 0) / win.length })
  const all = pts.map((p) => p.weight)
  const rawMin = all.length ? Math.min(...all) : 0, rawMax = all.length ? Math.max(...all) : 1
  const yPad = Math.max((rawMax - rawMin) * 0.15, 0.5)
  const minVal = rawMin - yPad, maxVal = rawMax + yPad
  const plotH = CHART_H - PAD_TOP - PAD_BOT, plotW = w - PAD_LEFT - PAD_RIGHT
  const xy = (i: number, v: number) => ({ x: PAD_LEFT + (pts.length === 1 ? plotW / 2 : (i / (pts.length - 1)) * plotW), y: PAD_TOP + (1 - (v - minVal) / (maxVal - minVal)) * plotH })
  const labels = pts.map((p, i) => ({ i, label: shortDate(dayKey(p.date)) })).filter((l, i, a) => i === 0 || i === a.length - 1 || i % 7 === 0)
  return (
    <View style={[card, { marginBottom: 12 }]} onLayout={(e) => setW(e.nativeEvent.layout.width - 32)}>
      <Text style={{ fontSize: 11, fontWeight: '700', color: T.muted, letterSpacing: 1, marginBottom: 12 }}>WEIGHT TREND</Text>
      {pts.length < 3 || !w ? (
        <View style={{ height: 80, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8 }}>
          <Text style={{ fontSize: 13, color: T.muted, textAlign: 'center', fontWeight: '500', lineHeight: 20 }}>Log your weight daily to see your trend</Text>
        </View>
      ) : (
        <>
          <Svg width={w} height={CHART_H}>
            {[0, 1, 2, 3].map((i) => {
              const y = PAD_TOP + plotH - (i / 3) * plotH
              return (
                <G key={i}>
                  <Line x1={PAD_LEFT} y1={y} x2={w - PAD_RIGHT} y2={y} stroke="#F0F0F0" strokeWidth="1" />
                  <SvgText x={PAD_LEFT - 4} y={y + 4} fontSize="9" fill={T.muted} textAnchor="end">{(minVal + ((maxVal - minVal) * i) / 3).toFixed(1)}</SvgText>
                </G>
              )
            })}
            <Line x1={PAD_LEFT} y1={PAD_TOP + plotH} x2={w - PAD_RIGHT} y2={PAD_TOP + plotH} stroke={BORDER} strokeWidth="1" />
            {pts.map((p, i) => { const c = xy(i, p.weight); return <Circle key={i} cx={c.x} cy={c.y} r="2.5" fill="#C8C8C8" /> })}
            <Polyline points={avg.map((v, i) => { const c = xy(i, v); return `${c.x},${c.y}` }).join(' ')} fill="none" stroke={C} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
            {labels.map(({ i, label }) => <SvgText key={i} x={xy(i, minVal).x} y={CHART_H - 6} fontSize="9" fill={T.muted} textAnchor="middle">{label}</SvgText>)}
          </Svg>
          <View style={{ flexDirection: 'row', gap: 16, marginTop: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#C8C8C8' }} /><Text style={{ fontSize: 11, color: T.muted, fontWeight: '500' }}>Daily</Text></View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 18, height: 2.5, borderRadius: 2, backgroundColor: C }} /><Text style={{ fontSize: 11, color: T.muted, fontWeight: '500' }}>7-day trend</Text></View>
          </View>
        </>
      )}
    </View>
  )
}

/** Plus: weekly average, how fast it is moving and the last 30 days. */
function Insights({ logs, pro, onLocked }: { logs: Weigh[]; pro: boolean; onLocked: () => void }) {
  if (logs.length < 2) return null
  if (!pro) {
    return (
      <TouchableOpacity onPress={onLocked} activeOpacity={0.85} style={[card, { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 24, backgroundColor: '#F7F8FA' }]}>
        <Icon name="Lock" size={18} colour={T.muted} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: T.muted }}>Weight trend insights</Text>
          <Text style={{ fontSize: 13, color: T.muted, marginTop: 2 }}>Your weekly average, how fast it is moving and the last 30 days.</Text>
        </View>
        <Icon name="ChevronRight" size={18} colour={T.muted} />
      </TouchableOpacity>
    )
  }
  const today = dayKey()
  const avgOf = (from: string, to: string) => { const xs = logs.filter((l) => l.day >= from && l.day <= to).map((l) => l.kg); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null }
  const thisWeek = avgOf(addDays(today, -6), today), lastWeek = avgOf(addDays(today, -13), addDays(today, -7))
  const month = avgOf(addDays(today, -29), today), monthBefore = avgOf(addDays(today, -59), addDays(today, -30))
  const perWeek = thisWeek != null && lastWeek != null ? thisWeek - lastWeek : null
  const row = (label: string, value: string, colour = T.ink) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#F0F0F0' }}>
      <Text style={{ fontSize: 14, color: T.muted }}>{label}</Text>
      <Text style={{ fontSize: 14, fontWeight: '800', color: colour }}>{value}</Text>
    </View>
  )
  return (
    <View style={[card, { marginBottom: 24 }]}>
      <Text style={{ fontSize: 11, fontWeight: '700', color: T.muted, letterSpacing: 1, marginBottom: 6 }}>INSIGHTS</Text>
      {row('This week, average', thisWeek != null ? `${thisWeek.toFixed(1)} kg` : '-')}
      {row('Last week, average', lastWeek != null ? `${lastWeek.toFixed(1)} kg` : '-')}
      {row('Change a week', perWeek != null ? `${perWeek > 0 ? '+' : ''}${perWeek.toFixed(1)} kg` : '-', perWeek != null && perWeek < 0 ? SUCCESS : perWeek ? ERROR : T.ink)}
      {row('Last 30 days, average', month != null ? `${month.toFixed(1)} kg` : '-')}
      {row('The 30 days before', monthBefore != null ? `${monthBefore.toFixed(1)} kg` : '-')}
    </View>
  )
}

// ---------------------------------------------------------------------------------------------------------
// ADDED (5 Dec 2026, Taj said yes to the Leap Fitness comparison: Leap sells a BMI calculator as its own app).
// Free. BMI from your latest weight and your height (saved on the phone), the WHO adult bands, and the
// weight range that counts as a healthy BMI for your height. BMI can't tell muscle from fat, so it says so.
const BANDS = [
  { to: 18.5, name: 'Underweight', colour: '#60A5FA' },
  { to: 25, name: 'Healthy weight', colour: '#22C55E' },
  { to: 30, name: 'Overweight', colour: '#F59E0B' },
  { to: 99, name: 'Obese', colour: '#EF4444' },
]
function BmiCard({ kg }: { kg: number | null }) {
  const [heightCm, setHeightCm] = useStore<number | null>('heightCm', null)
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')
  const saveHeight = () => { const n = parseFloat(text); if (n >= 100 && n <= 250) { setHeightCm(Math.round(n)); setEditing(false); setText('') } }
  const box = { backgroundColor: T.card, borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card } as const
  if (!heightCm || editing) {
    return (
      <View style={box}>
        <Text style={{ fontSize: 16, fontWeight: '800', color: T.ink }}>BMI</Text>
        <Text style={{ fontSize: 13, color: T.muted, marginTop: 2, marginBottom: 10 }}>Add your height to see your BMI from your latest weight.</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput value={text} onChangeText={setText} keyboardType="decimal-pad" placeholder="Height in cm" placeholderTextColor={T.muted}
            style={{ flex: 1, borderWidth: 1, borderColor: '#E6E4E1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: T.ink }} />
          <TouchableOpacity onPress={saveHeight} activeOpacity={0.85} style={{ backgroundColor: C, borderRadius: 10, paddingHorizontal: 18, justifyContent: 'center' }} accessibilityRole="button">
            <Text style={{ color: '#fff', fontWeight: '800' }}>Save</Text>
          </TouchableOpacity>
        </View>
      </View>
    )
  }
  const m = heightCm / 100
  const bmi = kg ? kg / (m * m) : null
  const band = bmi ? BANDS.find((b) => bmi < b.to)! : null
  const lo = Math.round(18.5 * m * m * 10) / 10, hi = Math.round(24.9 * m * m * 10) / 10
  const pos = bmi ? Math.min(1, Math.max(0, (bmi - 15) / 25)) : 0
  return (
    <View style={box}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ fontSize: 16, fontWeight: '800', color: T.ink, flex: 1 }}>BMI</Text>
        <TouchableOpacity onPress={() => { setText(String(heightCm)); setEditing(true) }} hitSlop={8} accessibilityLabel="Change your height">
          <Text style={{ fontSize: 13, color: C, fontWeight: '700' }}>{heightCm} cm</Text>
        </TouchableOpacity>
      </View>
      {bmi && band ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 6 }}>
            <Text style={{ fontSize: 30, fontWeight: '800', color: T.ink }}>{bmi.toFixed(1)}</Text>
            <Text style={{ fontSize: 14, fontWeight: '800', color: band.colour }}>{band.name}</Text>
          </View>
          <View style={{ flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', marginTop: 10 }}>
            {[[15, 18.5, BANDS[0].colour], [18.5, 25, BANDS[1].colour], [25, 30, BANDS[2].colour], [30, 40, BANDS[3].colour]].map(([a, b, c]) => (
              <View key={String(a)} style={{ flex: (b as number) - (a as number), backgroundColor: c as string, opacity: 0.85 }} />
            ))}
          </View>
          <View style={{ height: 14 }}>
            <View style={{ position: 'absolute', left: `${pos * 100}%`, marginLeft: -6, top: 2, width: 0, height: 0, borderLeftWidth: 6, borderRightWidth: 6, borderBottomWidth: 8, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: T.ink }} />
          </View>
          <Text style={{ fontSize: 13, color: T.muted, lineHeight: 19 }}>A healthy BMI at your height is {lo} to {hi} kg. BMI is a rough guide for adults and can't tell muscle from fat.</Text>
        </>
      ) : (
        <Text style={{ fontSize: 13, color: T.muted, marginTop: 4 }}>Log your weight to see your BMI.</Text>
      )}
    </View>
  )
}
