// src/engine/swapOptions.tsx: the short question after you pick a swap.
// ADDED (30 Dec 2026, Taj): the same as Totality and Training (livewell components/sessions/SwapOptions.tsx):
// change the reps, count time instead, or do one side at a time. It is filled in already, so one tap swaps.
import React, { useState } from 'react'
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { C, Icon, T, lift } from '../kit'
import { exInfo } from './autoreg'

const SIDE = / each (side|way|leg|arm)$/
/** Reps written as a time: '30s', '45s each side', '3 min easy'. */
export const isTimed = (reps: string) => /^\d+(-\d+)?\s*(s|sec|min)\b/.test(reps)

/** How an exercise is loaded, from its kit. */
export function loadOf(name: string): 'weight' | 'body' | 'band' {
  const eq: string[] = (exInfo(name) as { e?: string[] } | null | undefined)?.e ?? []
  if (eq.some((e) => /barbell|dumbbell|kettlebell|machine|cable|plate|trap bar|ez bar|medicine|sandbag|landmine/i.test(e))) return 'weight'
  if (eq.some((e) => /band/i.test(e))) return 'band'
  return eq.length ? 'body' : 'weight'
}

const HOLD = /plank|hold|hang$|wall sit|stretch|carry|pose|l-sit|isometric/i
const CARDIO = /walk(ing)?$|\brun|jog|bike|cycling|row(ing)? machine|treadmill|jump rope|sprint|elliptical|stair/i
const timedMove = (n: string) => (HOLD.test(n) && !/dip|raise|tap|jack/i.test(n)) || CARDIO.test(n)
const ONE_SIDE = /single|one[- ](arm|leg)|lunge|split squat|step-up|pistol|skater|cossack|side plank|archer|lawnmower|kroc|meadows|copenhagen|suitcase|bulgarian|windmill|get-up|b-stance|curtsy|step-down/i

/** What the new exercise starts with. A circuit done for time stays timed; a hold swapped for a lift goes to reps. */
export function startFor(reps: string, from: string, to: string): { base: string; timed: boolean; side: boolean } {
  const base = reps.replace(SIDE, '')
  const was = isTimed(base)
  const timed = timedMove(to) || (was && !timedMove(from))
  return { base: was === timed ? base.replace(/\s*(s|sec)$/, '') : timed ? '30' : '8-12', timed, side: ONE_SIDE.test(to) }
}
/** Tidied reps or seconds, or null when it isn't something we can use. */
export function clean(raw: string, timed: boolean): string | null {
  const t = raw.trim().replace(/\s*(?:to|[\u2010-\u2015-])\s*/i, '-')
  if (timed) { const m = t.match(/^(\d{1,4})\s*s?$/); return m && Number(m[1]) > 0 ? String(Number(m[1])) : null }
  const m = t.match(/^(\d{1,3})(?:-(\d{1,3}))?$/)
  if (!m || Number(m[1]) < 1 || (m[2] !== undefined && Number(m[2]) < 1)) return null
  const a = Number(m[1]), b = m[2] === undefined ? a : Number(m[2])
  return a === b ? String(a) : `${Math.min(a, b)}-${Math.max(a, b)}`
}

export function SwapOptions({ from, to, reps, onBack, onDone }: { from: string; to: string; reps: string; onBack: () => void; onDone: (reps: string) => void }) {
  const start = startFor(reps, from, to)
  const [timed, setTimed] = useState(start.timed)
  const [val, setVal] = useState(start.base)
  const [side, setSide] = useState(start.side)
  const [bad, setBad] = useState(false)
  const chips = [...new Set([...(timed === start.timed ? [start.base] : []), ...(timed ? ['20', '30', '45', '60'] : ['5-8', '8-12', '12-15', '15-20'])])]
  const count = () => { const t = !timed; setTimed(t); setBad(false); setVal(t === start.timed ? start.base : t ? '30' : '8-12') }
  const go = () => {
    const same = timed === start.timed && val === start.base
    const c = same ? val : clean(val, timed)
    if (!c) return setBad(true)
    onDone(`${c}${timed && /^\d+$/.test(c) ? 's' : ''}${side ? ' each side' : ''}`)
  }
  const load = loadOf(to)
  const label = { fontSize: 15, fontWeight: '800', color: T.ink } as const
  const chip = { minHeight: 42, paddingHorizontal: 15, justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: '#E5E5E5', backgroundColor: T.card } as const
  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <TouchableOpacity onPress={onBack} accessibilityRole="button" accessibilityLabel="Back to the list" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 4, marginBottom: 12 }}>
        <Icon name="ArrowLeft" size={16} colour={T.muted} /><Text style={{ fontSize: 13, fontWeight: '700', color: T.muted }}>Pick another</Text>
      </TouchableOpacity>
      <Text style={{ fontSize: 22, fontWeight: '800', color: T.ink }} accessibilityRole="header">{to}</Text>
      <Text style={{ fontSize: 14, fontWeight: '600', color: T.muted, marginTop: 4, lineHeight: 20 }}>Instead of {from}. {load === 'band' ? 'Uses a band.' : load === 'body' ? 'Uses your body weight.' : 'Uses weight.'}</Text>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 22, marginBottom: 10 }}>
        <Text style={label}>{timed ? 'Seconds' : 'Reps'}</Text>
        <TouchableOpacity onPress={count} accessibilityRole="button" hitSlop={8}><Text style={{ fontSize: 13, fontWeight: '800', color: C }}>{timed ? 'Count reps' : 'Use time'}</Text></TouchableOpacity>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {chips.map((c) => {
          const on = c === val
          return (
            <TouchableOpacity key={c} onPress={() => { setVal(c); setBad(false) }} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${c} ${timed ? 'seconds' : 'reps'}`} style={[chip, on ? { backgroundColor: C, borderColor: C } : null]}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: on ? '#fff' : T.ink }}>{timed && /^\d+$/.test(c) ? `${c}s` : c}</Text>
            </TouchableOpacity>
          )
        })}
        <TextInput value={chips.includes(val) ? '' : val} onChangeText={(v) => { setVal(v); setBad(false) }} placeholder="Other" placeholderTextColor={T.muted} keyboardType={timed ? 'number-pad' : 'numbers-and-punctuation'} accessibilityLabel={timed ? 'Other time in seconds' : 'Other reps'}
          style={[chip, { width: 86, fontSize: 15, fontWeight: '700', color: T.ink, textAlign: 'center', paddingVertical: 0, paddingHorizontal: 8 }, bad ? { borderColor: '#D92B2B' } : null]} />
      </View>
      {bad ? <Text style={{ fontSize: 13, fontWeight: '700', color: '#D92B2B', marginTop: 8 }}>{timed ? 'Type the seconds, like 40.' : 'Type the reps, like 10 or 8-12.'}</Text> : null}

      <Text style={[label, { marginTop: 20, marginBottom: 10 }]}>Sides</Text>
      <View style={{ flexDirection: 'row', gap: 4, backgroundColor: T.card, borderWidth: 1, borderColor: '#E5E5E5', borderRadius: 12, padding: 4 }}>
        {([[false, 'Both together'], [true, 'One side at a time']] as const).map(([v, t]) => (
          <TouchableOpacity key={t} onPress={() => setSide(v)} accessibilityRole="button" accessibilityState={{ selected: side === v }} style={{ flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: side === v ? C : 'transparent' }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: side === v ? '#fff' : T.ink }}>{t}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={{ fontSize: 13, fontWeight: '600', color: T.muted, lineHeight: 18, marginTop: 20 }}>This is for today only. Your plan stays the same.</Text>
      <TouchableOpacity onPress={go} activeOpacity={0.85} accessibilityRole="button" style={[{ backgroundColor: C, borderRadius: 12, paddingVertical: 15, alignItems: 'center', marginTop: 14 }, lift.button(C)]}>
        <Text style={{ fontSize: 16, fontWeight: '800', color: '#fff' }}>Swap for today</Text>
      </TouchableOpacity>
    </ScrollView>
  )
}
