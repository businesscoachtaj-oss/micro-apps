// src/engine/repmax.tsx: Totality Training's rep max calculator (livewell components/repmax/RepMaxCalculator.tsx),
// for the Workout Log. ADDED (5 Dec 2026, Taj: the micro apps keep the main apps' standards). The same
// screen and maths (src/lib/repMax.ts is an unchanged copy of livewell lib/repMax.ts): pick a lift from your
// logged training or type a set, reps left in the tank, the estimated one rep max with its range and how far
// to trust it, "How this is worked out", then Rep maxes, Percentages, What to lift (with the plates for each
// side, or the dumbbell for each hand) and Where you stand. Kilograms only, as the rest of these apps.
// Left out: "Share where I stand", which needs Training's share card screen.
import React, { useMemo, useState } from 'react'
import { Text, TextInput, TouchableOpacity, View } from 'react-native'
import { estimate, weightFor, shareFor, repsAtShare, platesPerSide, roundTo, standing, nearestDumbbell, STAND_LIFTS, CONFIDENCE_TEXT, KG_PLATES, KG_DUMBBELLS, type Confidence, type StandLift, type Sex } from '../lib/repMax'
import { getValue } from '../store'
import { Back, C, DARK, Icon, Screen, T, lift } from '../kit'

type Last = Record<string, { day: string; sets: { kg: number; reps: number }[] }>
type LoggedLift = { name: string; weightKg: number; reps: number }
const MUTED = '#6E6964'
const INK = '#272626'
const SOFT = '#F0F0F0'
const BORDER = '#E5E5E5'
const REP_ROWS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15, 20]
const PCT_ROWS = [100, 95, 90, 85, 80, 75, 70, 65, 60, 55, 50]
const TANK = [0, 1, 2, 3, 4]
const TONE: Record<Confidence, { fg: string; bg: string }> = {
  high: { fg: '#1B6E46', bg: '#E4F4EC' }, good: { fg: '#1B6E46', bg: '#E4F4EC' },
  rough: { fg: '#8A5A00', bg: '#FFF4DC' }, low: { fg: '#A3341C', bg: '#FDEBE6' },
}
const num = (s: string) => { const v = parseFloat(s.replace(',', '.')); return Number.isFinite(v) ? v : NaN }
const trim = (v: number) => (Math.round(v * 100) / 100).toString()

/** The best set for each lift from the workouts logged in this app (the heaviest for its reps, as Training does). */
function loggedLifts(): LoggedLift[] {
  const last = getValue<Last>('last', {})
  return Object.entries(last).map(([name, l]) => {
    const best = [...l.sets].filter((x) => x.kg > 0 && x.reps > 0 && x.reps <= 15).sort((a, b) => b.kg * (1 + b.reps / 30) - a.kg * (1 + a.reps / 30))[0]
    return best ? { name, weightKg: best.kg, reps: best.reps, day: l.day } : null
  }).filter(Boolean).sort((a, b) => (b as any).day.localeCompare((a as any).day)) as LoggedLift[]
}

const card = { backgroundColor: T.card, borderRadius: 16, padding: 16, ...lift.card } as const
const label = { fontSize: 12, fontWeight: '700', letterSpacing: 0.6, color: MUTED, textTransform: 'uppercase', marginBottom: 8 } as const
const fieldLabel = { fontSize: 13, fontWeight: '700', color: INK, marginTop: 12, marginBottom: 6 } as const
const input = { borderWidth: 1, borderColor: BORDER, borderRadius: 12, paddingHorizontal: 14, minHeight: 52, fontSize: 22, fontWeight: '700', color: INK, backgroundColor: '#fff' } as const
const hint = { fontSize: 12.5, color: MUTED, lineHeight: 18, marginTop: 8 } as const
const muted = { fontSize: 14, color: MUTED, lineHeight: 20 } as const
const big = { fontSize: 44, fontWeight: '800', color: INK, letterSpacing: -0.5 } as const
const range = { fontSize: 14, color: MUTED, marginTop: 2 } as const
const row = { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, borderTopWidth: 1, borderTopColor: SOFT } as const
const th = { flex: 1, fontSize: 12, fontWeight: '700', color: MUTED, textTransform: 'uppercase', letterSpacing: 0.5 } as const
const cell = { flex: 1, fontSize: 16, fontWeight: '700', color: INK } as const
const cellR = { flex: 1, fontSize: 16, fontWeight: '700', color: INK, textAlign: 'right', fontVariant: ['tabular-nums'] } as const
const drop = { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: BORDER, borderRadius: 12, paddingHorizontal: 14, minHeight: 52, backgroundColor: '#fff' } as const
const dropList = { borderWidth: 1, borderColor: BORDER, borderRadius: 12, marginTop: 6, paddingHorizontal: 14, backgroundColor: '#fff' } as const
const dropRow = { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 11, borderTopWidth: 1, borderTopColor: SOFT, minHeight: 52 } as const
const answer = { alignItems: 'center', backgroundColor: T.bg, borderRadius: 14, paddingVertical: 16, marginTop: 16 } as const

function Chips<K extends string | number>({ items, value, onChange, style }: { items: [K, string][]; value: K; onChange: (k: K) => void; style?: object }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {items.map(([k, t]) => {
        const on = value === k
        return (
          <TouchableOpacity key={String(k)} onPress={() => onChange(k)} accessibilityRole="button" accessibilityState={{ selected: on }}
            style={[{ flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: on ? INK : BORDER, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? INK : '#fff' }, style]}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: on ? '#fff' : INK }}>{t}</Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

export function RepMaxScreen() {
  const lifts = useMemo(loggedLifts, [])
  const [listOpen, setListOpen] = useState(false)
  const unit = 'kg', step = 2.5, bars = [20, 15]
  const [weight, setWeight] = useState('')
  const [reps, setReps] = useState('')
  const [tank, setTank] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [view, setView] = useState<'reps' | 'pct' | 'lift' | 'stand'>('reps')
  const [standLift, setStandLift] = useState<StandLift>('bench')
  const [standOpen, setStandOpen] = useState(false)
  const [bodyWeight, setBodyWeight] = useState('')
  const [sex, setSex] = useState<Sex>('male')
  const [showHow, setShowHow] = useState(false)
  const [targetReps, setTargetReps] = useState(5)
  const [targetTank, setTargetTank] = useState(2)
  const [bar, setBar] = useState(bars[0])
  const [gear, setGear] = useState<'bar' | 'dumbbells'>('bar')

  const est = useMemo(() => estimate(num(weight), num(reps), tank), [weight, reps, tank])
  const show = (v: number) => `${trim(roundTo(v, step))} ${unit}`
  const exact = (v: number) => `${(Math.round(v * 10) / 10).toString()} ${unit}`
  const tooMany = num(reps) + tank > 30
  function pick(l: LoggedLift) {
    const sl = STAND_LIFTS.find((x) => x.match.test(l.name)); if (sl) setStandLift(sl.key)
    setGear(/dumbbell|\bdb\b/i.test(l.name) ? 'dumbbells' : 'bar')
    setPicked(l.name); setWeight(trim(l.weightKg)); setReps(String(l.reps)); setTank(0)
  }
  const target = est ? roundTo(weightFor(est.oneRepMax, targetReps, targetTank), step) : 0
  const loading = est ? platesPerSide(target, bar, KG_PLATES) : null
  const dumbbell = est ? nearestDumbbell(weightFor(est.oneRepMax, targetReps, targetTank), KG_DUMBBELLS) : 0
  const stand = est ? standing(est.oneRepMax, num(bodyWeight), sex, standLift) : null

  return (
    <Screen>
      <Back title="Rep max calculator" sub="Your one rep max, and the right weight for any rep target" />
      <View style={card}>
        {lifts.length ? (<>
          <Text style={label}>From logged training</Text>
          <TouchableOpacity style={drop} onPress={() => setListOpen((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: listOpen }}>
            <Text style={{ flex: 1, fontSize: 16, fontWeight: picked ? '700' : '600', color: picked ? INK : MUTED }} numberOfLines={1}>{picked ?? 'Pick a lift'}</Text>
            <Icon name={listOpen ? 'ChevronUp' : 'ChevronDown'} size={20} colour={INK} />
          </TouchableOpacity>
          {listOpen ? (
            <View style={dropList}>
              {lifts.slice(0, 12).map((l, i) => (
                <TouchableOpacity key={l.name} style={[dropRow, i === 0 && { borderTopWidth: 0 }]} onPress={() => { pick(l); setListOpen(false) }} accessibilityRole="button">
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: INK }} numberOfLines={1}>{l.name}</Text>
                    <Text style={{ fontSize: 12.5, color: MUTED, marginTop: 2 }}>Best recent set: {trim(l.weightKg)} {unit} x {l.reps}</Text>
                  </View>
                  {picked === l.name ? <Icon name="Check" size={18} colour={DARK} /> : null}
                </TouchableOpacity>
              ))}
            </View>
          ) : null}
          <Text style={[label, { marginTop: 14 }]}>Or type a set</Text>
        </>) : <Text style={label}>Type your best recent set</Text>}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={fieldLabel}>Weight ({unit})</Text>
            <TextInput style={input} value={weight} onChangeText={(v) => { setWeight(v); setPicked(null) }} keyboardType="decimal-pad" placeholder="100" placeholderTextColor="#B5B0AA" accessibilityLabel={`Weight in ${unit}`} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={fieldLabel}>Reps</Text>
            <TextInput style={input} value={reps} onChangeText={(v) => { setReps(v.replace(/[^0-9]/g, '')); setPicked(null) }} keyboardType="number-pad" placeholder="5" placeholderTextColor="#B5B0AA" accessibilityLabel="Reps" />
          </View>
        </View>
        <Text style={fieldLabel}>Reps left in the tank</Text>
        <Chips items={TANK.map((n) => [n, n === 0 ? 'None' : n === 4 ? '4+' : String(n)] as [number, string])} value={tank} onChange={setTank} />
        <Text style={hint}>How many more reps you could have done. None means you went to failure.</Text>
      </View>

      {!est ? (
        <View style={card}><Text style={muted}>{tooMany ? 'That is more than 30 reps all up, which is too many to estimate a max from. Use a heavier set.' : 'Enter a weight and reps to see your estimated one rep max.'}</Text></View>
      ) : (<>
        <View style={[card, { alignItems: 'center' }]}>
          <Text style={label}>{picked ? `${picked}: estimated one rep max` : 'Estimated one rep max'}</Text>
          <Text style={big}>{exact(est.oneRepMax)}</Text>
          {est.effectiveReps > 1 ? <Text style={range}>Likely between {exact(est.low)} and {exact(est.high)}</Text> : <Text style={range}>A single is your max as lifted</Text>}
          <View style={{ borderRadius: 999, paddingVertical: 5, paddingHorizontal: 12, marginTop: 12, backgroundColor: TONE[est.confidence].bg }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: TONE[est.confidence].fg }}>{CONFIDENCE_TEXT[est.confidence].label}</Text>
          </View>
          <Text style={[hint, { textAlign: 'center' }]}>{CONFIDENCE_TEXT[est.confidence].note}</Text>
          <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 12, minHeight: 36 }} onPress={() => setShowHow((v) => !v)} accessibilityRole="button">
            <Text style={{ fontSize: 14, fontWeight: '700', color: DARK }}>How this is worked out</Text>
            <Icon name={showHow ? 'ChevronUp' : 'ChevronDown'} size={16} colour={DARK} />
          </TouchableOpacity>
          {showHow ? (
            <View style={{ alignSelf: 'stretch', marginTop: 8 }}>
              <Text style={hint}>Seven published formulas are run on your set{tank ? `, counted as ${est.effectiveReps} reps because you had ${tank === 4 ? '4 or more' : tank} left` : ''}. The answer is the middle one and the range is the lowest to the highest.</Text>
              {est.byFormula.map((f, i) => (
                <View key={f.key} style={[row, i === 0 && { borderTopWidth: 0 }]}><Text style={cell}>{f.name}</Text><Text style={cellR}>{exact(f.value)}</Text></View>
              ))}
            </View>
          ) : null}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, backgroundColor: '#fff', borderRadius: 14, padding: 5, ...lift.card }}>
          {([['reps', 'Rep maxes'], ['pct', 'Percentages'], ['lift', 'What to lift'], ['stand', 'Where you stand']] as const).map(([k, t]) => (
            <TouchableOpacity key={k} onPress={() => setView(k)} accessibilityRole="tab" accessibilityState={{ selected: view === k }}
              style={{ flexBasis: '48%', flexGrow: 1, minHeight: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: view === k ? C : 'transparent' }}>
              <Text style={{ fontSize: 13.5, fontWeight: '700', color: view === k ? '#fff' : MUTED }}>{t}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {view === 'reps' ? (
          <View style={card}>
            <Text style={muted}>The most you should manage for each rep count, rounded to {step} {unit}.</Text>
            <View style={[row, { borderTopWidth: 0, marginTop: 8, paddingVertical: 6 }]}><Text style={th}>Reps</Text><Text style={[th, { flex: 1.4, textAlign: 'right' }]}>Weight</Text><Text style={[th, { textAlign: 'right' }]}>Of max</Text></View>
            {REP_ROWS.map((r) => (
              <View key={r} style={row}><Text style={cell}>{r}</Text><Text style={[cellR, { flex: 1.4 }]}>{show(weightFor(est.oneRepMax, r))}</Text><Text style={[cellR, { color: MUTED, fontWeight: '600' }]}>{Math.round(shareFor(r) * 100)}%</Text></View>
            ))}
          </View>
        ) : view === 'pct' ? (
          <View style={card}>
            <Text style={muted}>For programmes written as a percentage of your max.</Text>
            <View style={[row, { borderTopWidth: 0, marginTop: 8, paddingVertical: 6 }]}><Text style={th}>Of max</Text><Text style={[th, { flex: 1.4, textAlign: 'right' }]}>Weight</Text><Text style={[th, { textAlign: 'right' }]}>About</Text></View>
            {PCT_ROWS.map((p) => (
              <View key={p} style={row}><Text style={cell}>{p}%</Text><Text style={[cellR, { flex: 1.4 }]}>{show((est.oneRepMax * p) / 100)}</Text><Text style={[cellR, { color: MUTED, fontWeight: '600' }]}>{p === 100 ? '1 rep' : repsAtShare(p / 100) > 20 ? '20+ reps' : `${repsAtShare(p / 100)} reps`}</Text></View>
            ))}
          </View>
        ) : view === 'stand' ? (
          <View style={card}>
            <Text style={muted}>How your max compares for your body weight, on the four main barbell lifts. A general guide from body weight multiples, not a ranking against other lifters.</Text>
            <Text style={fieldLabel}>Lift</Text>
            <TouchableOpacity style={drop} onPress={() => setStandOpen((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: standOpen }}>
              <Text style={{ flex: 1, fontSize: 16, fontWeight: '700', color: INK }}>{STAND_LIFTS.find((x) => x.key === standLift)?.name}</Text>
              <Icon name={standOpen ? 'ChevronUp' : 'ChevronDown'} size={20} colour={INK} />
            </TouchableOpacity>
            {standOpen ? (
              <View style={dropList}>{STAND_LIFTS.map((l, i) => (
                <TouchableOpacity key={l.key} style={[dropRow, i === 0 && { borderTopWidth: 0 }]} onPress={() => { setStandLift(l.key); setStandOpen(false) }} accessibilityRole="button">
                  <Text style={{ flex: 1, fontSize: 14, fontWeight: '700', color: INK }}>{l.name}</Text>{standLift === l.key ? <Icon name="Check" size={18} colour={DARK} /> : null}
                </TouchableOpacity>))}
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={fieldLabel}>Body weight ({unit})</Text>
                <TextInput style={input} value={bodyWeight} onChangeText={setBodyWeight} keyboardType="decimal-pad" placeholder="80" placeholderTextColor="#B5B0AA" accessibilityLabel={`Body weight in ${unit}`} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={fieldLabel}>Compare with</Text>
                <Chips items={[['male', 'Men'], ['female', 'Women']] as [Sex, string][]} value={sex} onChange={setSex} style={{ minHeight: 52 }} />
              </View>
            </View>
            {!stand ? <Text style={hint}>Enter your body weight to see where you stand.</Text> : (<>
              <View style={answer}>
                <Text style={label}>{STAND_LIFTS.find((x) => x.key === standLift)?.name}</Text>
                <Text style={[big, { fontSize: 34 }]}>{stand.levelName}</Text>
                <Text style={range}>{exact(est.oneRepMax)} is {(Math.round(stand.ratio * 100) / 100).toString()} times your body weight</Text>
              </View>
              <View style={{ height: 10, borderRadius: 5, backgroundColor: SOFT, marginTop: 14, marginBottom: 6, overflow: 'hidden' }}><View style={{ height: 10, borderRadius: 5, backgroundColor: C, width: `${Math.round(stand.position * 100)}%` }} /></View>
              {stand.marks.map((m, i) => (
                <View key={m.name} style={[row, i === 0 && { borderTopWidth: 0 }]}>
                  <View style={[{ width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: BORDER, marginRight: 10 }, i <= stand.level && { backgroundColor: C, borderColor: C }]} />
                  <Text style={[cell, i === stand.level && { color: DARK }]}>{m.name}{i === stand.level ? '  (you)' : ''}</Text>
                  <Text style={cellR}>{show(m.weight)}</Text>
                </View>
              ))}
              {stand.next ? <Text style={hint}>{exact(Math.max(0, stand.next.gap))} more on your max takes you to {stand.next.name}.</Text> : <Text style={hint}>You are at the top level for this lift.</Text>}
            </>)}
          </View>
        ) : (
          <View style={card}>
            <Text style={fieldLabel}>Reps you want to do</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <TouchableOpacity style={{ width: 52, height: 52, borderRadius: 14, borderWidth: 1, borderColor: BORDER, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }} onPress={() => setTargetReps((r) => Math.max(1, r - 1))} accessibilityLabel="Fewer reps"><Icon name="Minus" size={20} colour={INK} /></TouchableOpacity>
              <Text style={{ fontSize: 30, fontWeight: '800', color: INK, minWidth: 44, textAlign: 'center' }}>{targetReps}</Text>
              <TouchableOpacity style={{ width: 52, height: 52, borderRadius: 14, borderWidth: 1, borderColor: BORDER, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }} onPress={() => setTargetReps((r) => Math.min(20, r + 1))} accessibilityLabel="More reps"><Icon name="Plus" size={20} colour={INK} /></TouchableOpacity>
            </View>
            <Text style={fieldLabel}>Reps to leave in the tank</Text>
            <Chips items={TANK.map((n) => [n, n === 0 ? 'None' : String(n)] as [number, string])} value={targetTank} onChange={setTargetTank} />
            <View style={answer}>
              <Text style={label}>{gear === 'bar' ? 'Load on the bar' : 'Load in each hand'}</Text>
              <Text style={big}>{trim(gear === 'bar' ? target : dumbbell)} {unit}</Text>
              <Text style={range}>{targetReps} {targetReps === 1 ? 'rep' : 'reps'}{targetTank ? `, ${targetTank} left in the tank` : ', to failure'}</Text>
            </View>
            <Text style={fieldLabel}>Lifting with</Text>
            <Chips items={[['bar', 'A barbell'], ['dumbbells', 'Dumbbells']] as ['bar' | 'dumbbells', string][]} value={gear} onChange={setGear} />
            {gear === 'bar' ? (<>
              <Text style={fieldLabel}>Bar</Text>
              <Chips items={bars.map((b) => [b, `${b} ${unit}`] as [number, string])} value={bar} onChange={setBar} style={{ flex: 0, minWidth: 92 }} />
              {!loading ? <Text style={hint}>That is lighter than the bar.</Text> : (<>
                <Text style={fieldLabel}>Each side of the bar</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 80 }}>
                  {loading.plates.length === 0 ? <Text style={muted}>Just the bar</Text> : loading.plates.map((p, i) => (
                    <View key={i} style={{ minWidth: 34, paddingHorizontal: 6, borderRadius: 7, backgroundColor: INK, alignItems: 'center', justifyContent: 'center', height: 34 + Math.min(40, p * 1.5) }}><Text style={{ color: '#fff', fontSize: 12.5, fontWeight: '800' }}>{p}</Text></View>
                  ))}
                </View>
                {Math.abs(loading.loaded - target) > 0.01 ? <Text style={hint}>Closest you can load with standard plates: {trim(loading.loaded)} {unit}.</Text> : null}
              </>)}
            </>) : (<>
              <Text style={fieldLabel}>Each hand</Text>
              <View style={{ flexDirection: 'row', gap: 14, marginTop: 4 }}>
                {[0, 1].map((i) => (
                  <View key={i} style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }} accessibilityLabel={`${trim(dumbbell)} ${unit} dumbbell`}>
                    <View style={{ width: 18, height: 58, borderRadius: 6, backgroundColor: INK }} />
                    <View style={{ flex: 1, height: 30, backgroundColor: '#55504B', alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>{trim(dumbbell)} {unit}</Text></View>
                    <View style={{ width: 18, height: 58, borderRadius: 6, backgroundColor: INK }} />
                  </View>
                ))}
              </View>
              {weightFor(est.oneRepMax, targetReps, targetTank) > KG_DUMBBELLS[KG_DUMBBELLS.length - 1] + 2.5
                ? <Text style={[hint, { color: '#A3341C' }]}>That is heavier than a standard dumbbell rack. If the set you entered was with a barbell, switch back to A barbell: a barbell max does not carry over to dumbbells.</Text>
                : <Text style={hint}>The closest dumbbell on a standard rack. Enter a dumbbell set as the weight in one hand.</Text>}
            </>)}
          </View>
        )}
        <Text style={[hint, { textAlign: 'center', marginHorizontal: 12 }]}>An estimate, not a test. Warm up, use a spotter for heavy singles, and stop a set if your form goes.</Text>
      </>)}
    </Screen>
  )
}
