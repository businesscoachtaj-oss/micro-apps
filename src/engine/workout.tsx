// src/engine/workout.tsx: a workout in progress. Used by the four plan apps and Workout Log.
// CHANGED (5 Dec 2026, Taj: "the workout screens should look like they do in Training"): laid out
// like Training's workout screen (livewell app/(client)/session/[id].tsx). The sets done bar and Workout
// Overview under the title, the green "Warm up first" card, then a card per exercise: number badge and
// name, the How to / History / Rest / Swap buttons, the SETS, TARGET REPS and REST strip, and the
// SET / WEIGHT / REPS / RPE rows with Skip and the big tick. Ticking a set starts Training's rest timer.
// Finish unlocks once every set is done or skipped, as in Training.
// Sets save on the phone and to session_logs (the table Training reads) once signed in.
import React, { useState } from 'react'
import { Keyboard, Modal, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { remotePut, useExerciseMedia, type Media } from '../account'
import { dayKey, niceDay, uuid } from '../day'
import { getValue, setValue, useStore } from '../store'
import { Back, C, DARK, Icon, Screen, T, TINT, Tali, lift, tint, useNav } from '../kit'
import { useUpgrade } from '../common'
import { usePro } from '../pro'
import { tap } from './beep'
import { RestSheet, formatRest, useRestTimer } from './rest'
import { bestsOf, pbRows, type Best, type PbRow } from './celebrate'
import INFO from '../data/exercise_info.json'
import { clearNextKg, exInfo, reviewSession, takeNextKg, type VolumeResult } from './autoreg'
import type { ClientPoint } from '../lib/autoRegRules'
import { SwapOptions, isTimed, loadOf } from './swapOptions' // ADDED (30 Dec 2026)

export type Item = { name: string; sets: number; reps: string; rest: number; effort?: string }
export type DoneSet = { kg: number; reps: number; rpe?: number | null }
export type DoneExercise = { name: string; sets: DoneSet[]; planned?: number; target?: string | null }
export type Session = { id: string; day: string; title: string; exercises: DoneExercise[]; minutes: number; planned?: number; pbs?: PbRow[]; review?: ClientPoint[]; volume?: VolumeResult[] }
type Last = Record<string, { day: string; sets: DoneSet[]; best: number; bests?: Best }>

const SUCCESS = '#2ECC71' // colours.success in the main apps
const TOOL_INK = '#5C5C5C'
const SET_ACTIONS_W = 92

export const lastFor = (name: string) => getValue<Last>('last', {})[name]
export const rirText = (n: number) => (n <= 0 ? 'Go until you cannot do another clean rep' : n === 1 ? 'Stop with 1 rep left in you' : `Stop with ${n} reps left in you`)

/** What gets saved when a workout is finished: the new personal bests and Training's "What happens next"
 * go with it, so Session Complete (and "See how it went" later) can show them. */
export function saveSession(s: Session, media: Record<string, Media>): Session {
  const last = { ...getValue<Last>('last', {}) }
  const pbs: PbRow[] = []
  for (const ex of s.exercises) {
    const done = ex.sets.filter((x) => x.reps > 0)
    if (!done.length) continue
    const now = bestsOf(done)
    const before = last[ex.name]
    // Older saves only kept the best estimated 1RM; the full bests are kept from now on.
    const prev: Best | undefined = before ? (before.bests ?? { ...bestsOf(before.sets), max1rm: Math.max(before.best ?? 0, bestsOf(before.sets).max1rm) }) : undefined
    const row = pbRows(ex.name, now, prev)
    if (row) pbs.push(row)
    const bests: Best = prev ? { maxWeight: Math.max(prev.maxWeight, now.maxWeight), maxSetVolume: Math.max(prev.maxSetVolume, now.maxSetVolume), max1rm: Math.max(prev.max1rm, now.max1rm) } : now
    last[ex.name] = { day: s.day, sets: done, best: bests.max1rm, bests }
    done.forEach((x, i) => remotePut('session_logs', {
      id: uuid(), exercise_id: media[ex.name]?.id ?? null, set_number: i + 1, reps_completed: x.reps, weight_kg: x.kg || null,
      rpe: x.rpe ?? null, notes: ex.name, logged_at: new Date().toISOString(),
    }))
  }
  setValue('last', last, {})
  const review = reviewSession(s, getValue<Session[]>('sessions', []))
  const saved: Session = { ...s, pbs, review }
  setValue<Session[]>('sessions', (all) => [saved, ...all].slice(0, 2000), [])
  return saved
}

/** Saves "How did that feel?" answers onto a finished workout. */
export function saveVolume(id: string, volume: VolumeResult[]) {
  setValue<Session[]>('sessions', (all) => all.map((x) => (x.id === id ? { ...x, volume } : x)), [])
}

type Row = { kg: string; reps: string; rpe: string; done: boolean; skipped: boolean }
const blank = (kg = ''): Row => ({ kg, reps: '', rpe: '', done: false, skipped: false })
const firstNum = (reps: string) => reps.match(/\d+/)?.[0] ?? ''

export function WorkoutScreen({ title, items, rir, warmup, swaps, swapLocked, fits, onFinish, onAdd }: {
  title: string; items: Item[]; rir?: Record<string, number> | null
  warmup?: { name: string; moves: { name: string; amount: string }[] } | null
  swaps?: Record<string, string[]> | null
  /** Show Swap with a lock (it comes with the upgrade). */
  swapLocked?: boolean
  /** Only offer swaps this returns true for (a home or dumbbell plan's kit). */
  fits?: (name: string) => boolean
  onFinish: (s: Session, pbs: PbRow[]) => void
  onAdd?: () => Promise<Item | null>
}) {
  const nav = useNav()
  const upgrade = useUpgrade()
  const insets = useSafeAreaInsets()
  useStore<Record<string, unknown>>('last', {}) // keep last time's sets loaded (see plan.tsx)
  useStore<Record<string, unknown>>('autoreg', {})
  const [sheet, setSheet] = useState<null | { kind: 'how' | 'history' | 'swap'; ex: number }>(null)
  const [list, setList] = useState<Item[]>(items)
  const [swapped, setSwapped] = useState<Record<number, string>>({})
  const [newReps, setNewReps] = useState<Record<number, string>>({}) // ADDED (30 Dec 2026): reps picked with a swap
  const media = useExerciseMedia(list.map((i, n) => swapped[n] ?? i.name))
  const { pro } = usePro()
  const [started] = useState(Date.now())
  const [log, setLog] = useState<Record<number, Row[]>>(() =>
    Object.fromEntries(items.map((it, i) => {
      const prev = lastFor(it.name)?.sets
      const next = pro ? takeNextKg(it.name) : null // Training: the new weight is filled in for you (Plus, as in Training)
      return [i, Array.from({ length: it.sets }, (_, s) => blank(next ? String(next) : prev?.[s]?.kg ? String(prev[s].kg) : prev?.[0]?.kg ? String(prev[0].kg) : ''))]
    })))
  const timer = useRestTimer()
  const nameOf = (ex: number) => swapped[ex] ?? list[ex].name
  const repsOf = (ex: number) => newReps[ex] ?? list[ex].reps
  const set = (ex: number, s: number, patch: Partial<Row>) =>
    setLog((l) => ({ ...l, [ex]: l[ex].map((row, i) => (i === s ? { ...row, ...patch } : row)) }))
  const tick = (ex: number, s: number) => {
    const row = log[ex][s]
    set(ex, s, { done: true, reps: row.reps || firstNum(repsOf(ex)) })
    tap()
    // FIX (6 Dec 2026): no rest timer after the last set of the workout, so nothing sits over Finish.
    const left = Object.entries(log).some(([e, rows]) => rows.some((r, i) => !(Number(e) === ex && i === s) && !r.done && !r.skipped))
    if (left) timer.start(list[ex].rest || 90)
  }
  const all = Object.values(log).flat()
  const totalSets = all.length
  const doneSets = all.filter((r) => r.done || r.skipped).length
  const allDone = totalSets > 0 && doneSets === totalSets

  const finish = () => {
    if (!allDone) return
    timer.skip()
    const s: Session = {
      id: uuid(), day: dayKey(), title, minutes: Math.max(1, Math.round((Date.now() - started) / 60000)), planned: totalSets,
      exercises: list.map((it, i) => ({
        name: nameOf(i), planned: (log[i] ?? []).length, target: repsOf(i),
        sets: (log[i] ?? []).filter((r) => r.done && !r.skipped).map((r) => ({ kg: Number(r.kg) || 0, reps: Number(r.reps) || 0, rpe: r.rpe ? Number(r.rpe) || null : null })),
      })),
    }
    const saved = saveSession(s, media)
    clearNextKg(list.map((_, i) => nameOf(i)))
    onFinish(saved, saved.pbs ?? [])
  }
  // CHANGED (30 Dec 2026, Taj): a swap also takes the reps and sides picked in the sheet, and the weight
  // last used for the new exercise instead of an empty box.
  const swap = (ex: number, name: string, reps: string) => {
    const prev = loadOf(name) === 'band' ? undefined : lastFor(name)?.sets
    setSwapped((m) => { const n = { ...m }; if (name === list[ex].name) delete n[ex]; else n[ex] = name; return n })
    setNewReps((m) => ({ ...m, [ex]: reps }))
    setLog((l) => ({ ...l, [ex]: l[ex].map((r, i) => (r.done ? r : { ...r, reps: '', kg: String(prev?.[i]?.kg || prev?.[0]?.kg || '') })) }))
  }
  const warmups = warmup ? 1 : 0

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: insets.bottom + (timer.visible ? 300 : 40) }} keyboardShouldPersistTaps="handled" stickyHeaderIndices={[0]}>
        <View>
          <View style={{ paddingHorizontal: 18, paddingTop: Math.max(insets.top, 20) + 12 }}>
            <Back title={title} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, backgroundColor: T.card, borderBottomWidth: 1, borderBottomColor: '#E5E5E5', gap: 12 }}>
            <View style={{ flex: 1, height: 6, backgroundColor: '#E5E5E5', borderRadius: 3, overflow: 'hidden' }}>
              <View style={{ height: 6, backgroundColor: C, borderRadius: 3, width: totalSets > 0 ? `${(doneSets / totalSets) * 100}%` as any : '0%' }} />
            </View>
            <Text style={{ fontSize: 12, color: T.muted, fontWeight: '600', minWidth: 70 }}>{doneSets}/{totalSets} sets done</Text>
          </View>
        </View>

        <Overview list={list} nameOf={nameOf} warmups={warmups} />

        <View style={{ padding: 16, gap: 0 }}>
          {warmup ? <WarmupCard warmup={warmup} /> : null}

          {list.map((it, ex) => {
            const name = nameOf(ex)
            const target = rir && it.effort ? rir[it.effort] : null
            const isSwapped = !!swapped[ex]
            const reps = repsOf(ex)
            const load = loadOf(name)
            return (
              <View key={ex + it.name} style={{ backgroundColor: T.card, borderRadius: 18, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 8 }}>
                  <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: TINT, justifyContent: 'center', alignItems: 'center' }}>
                    <Text style={{ color: C, fontWeight: '800', fontSize: 14 }}>{ex + 1}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    {isSwapped ? <Text style={{ textDecorationLine: 'line-through', color: T.muted, fontSize: 13, fontWeight: '600', marginBottom: 2 }}>{it.name}</Text> : null}
                    <Text style={{ fontSize: 17, fontWeight: '800', color: T.ink, letterSpacing: -0.2 }}>{name}</Text>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 3, marginBottom: 12 }}>
                  <Tool icon="Info" text="How to" onPress={() => setSheet({ kind: 'how', ex })} />
                  <Tool icon="ChartColumn" text="History" onPress={() => setSheet({ kind: 'history', ex })} />
                  <Tool icon="Clock" text="Rest" onPress={() => timer.start(timer.duration)} />
                  {swaps || swapLocked ? (
                    <Tool icon={swapLocked ? 'Lock' : 'ArrowLeftRight'} text={isSwapped ? 'Swapped' : 'Swap'} on={isSwapped}
                      onPress={() => (swapLocked ? upgrade('Exercise swaps') : setSheet({ kind: 'swap', ex }))} />
                  ) : null}
                </View>

                {target != null ? (
                  <View style={{ backgroundColor: TINT, borderRadius: 12, padding: 12, marginBottom: 12, borderLeftWidth: 3, borderLeftColor: C }}>
                    <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 0.6, color: C, marginBottom: 2 }}>HOW HARD</Text>
                    <Text style={{ fontSize: 13.5, lineHeight: 19, color: T.ink, fontWeight: '600' }}>{rirText(target)}</Text>
                  </View>
                ) : null}

                <View style={{ flexDirection: 'row', backgroundColor: tint(C, 0.07), borderRadius: 14, overflow: 'hidden', marginBottom: 12 }}>
                  {[[String(it.sets), 'Sets'], [reps, isTimed(reps) ? 'Target time' : 'Target reps'], ...(it.rest ? [[formatRest(it.rest), 'Rest']] : [])].map(([v, l], i) => (
                    <React.Fragment key={l}>
                      {i > 0 ? <View style={{ width: 1, backgroundColor: tint(C, 0.18), marginVertical: 10 }} /> : null}
                      <View style={{ flex: 1, alignItems: 'center', paddingVertical: 11 }}>
                        <Text style={{ fontSize: v.length > 9 ? 15 : 18, fontWeight: '800', color: T.ink, marginBottom: 1, textAlign: 'center' }}>{v}</Text>
                        <Text style={{ fontSize: 10, color: DARK, fontWeight: '700', letterSpacing: 0.6 }}>{l.toUpperCase()}</Text>
                      </View>
                    </React.Fragment>
                  ))}
                </View>

                <View style={{ marginBottom: 4, marginHorizontal: -4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4, gap: 8, paddingHorizontal: 4 }}>
                    {[['SET', 28], [load === 'band' ? 'BAND' : load === 'body' ? 'ADDED KG' : 'WEIGHT', 0.7], [isTimed(reps) ? 'TIME' : 'REPS', 0.7], ['RPE', 0.5]].map(([h, f]) => (
                      <Text key={h as string} style={[{ fontSize: 10, fontWeight: '700', color: T.muted, letterSpacing: 0.8, textAlign: 'center' }, h === 'SET' ? { width: 28 } : { flex: f as number }]}>{h}</Text>
                    ))}
                    <View style={{ width: SET_ACTIONS_W }} />
                  </View>
                  {(log[ex] ?? []).map((r, s) => {
                    const done = r.done && !r.skipped
                    return (
                      <View key={s} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4, borderRadius: 12, paddingVertical: 5, paddingHorizontal: 4, backgroundColor: done ? '#EFFAF3' : 'transparent', opacity: r.skipped ? 0.5 : 1 }}>
                        <Text style={{ width: 28, height: 28, lineHeight: 28, borderRadius: 14, overflow: 'hidden', textAlign: 'center', fontSize: 13, fontWeight: '800', color: done ? '#fff' : '#6B6B6B', backgroundColor: done ? SUCCESS : T.bg }}>{s + 1}</Text>
                        <Cell flex={0.7} value={r.kg} placeholder={load === 'band' ? 'Band' : '-'} done={done} editable={load !== 'band' && !r.done && !r.skipped} onChange={(v) => set(ex, s, { kg: v })} />
                        <Cell flex={0.7} value={r.reps} placeholder={reps.match(/^[\d-]+/)?.[0] ?? reps} done={done} editable={!r.done && !r.skipped} onChange={(v) => set(ex, s, { reps: v })} />
                        <Cell flex={0.5} value={r.rpe} placeholder="-" done={done} editable={!r.done && !r.skipped} onChange={(v) => set(ex, s, { rpe: v })} />
                        <View style={{ width: SET_ACTIONS_W, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 2 }}>
                          {done ? (
                            <View style={{ width: 48, height: 44, borderRadius: 12, backgroundColor: SUCCESS, alignItems: 'center', justifyContent: 'center' }}><Icon name="Check" size={20} colour="#fff" /></View>
                          ) : r.skipped ? (
                            <Text style={{ fontSize: 12, fontWeight: '700', color: T.muted, paddingRight: 6 }}>Skipped</Text>
                          ) : (
                            <>
                              <TouchableOpacity onPress={() => set(ex, s, { skipped: true })} style={{ height: 44, paddingHorizontal: 8, justifyContent: 'center' }} accessibilityRole="button" accessibilityLabel="Skip set">
                                <Text style={{ fontSize: 12, fontWeight: '700', color: '#8A8A8A' }}>Skip</Text>
                              </TouchableOpacity>
                              <TouchableOpacity onPress={() => tick(ex, s)} style={{ width: 48, height: 44, borderRadius: 12, backgroundColor: C, alignItems: 'center', justifyContent: 'center' }} accessibilityRole="button" accessibilityLabel="Mark set done">
                                <Icon name="Check" size={20} colour="#fff" />
                              </TouchableOpacity>
                            </>
                          )}
                        </View>
                      </View>
                    )
                  })}
                </View>
                <TouchableOpacity onPress={() => setLog((l) => ({ ...l, [ex]: [...l[ex], blank(l[ex][l[ex].length - 1]?.kg ?? '')] }))} activeOpacity={0.7}
                  style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 42, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: tint(C, 0.45), marginTop: 4, marginBottom: 4 }}>
                  <Icon name="Plus" size={14} colour={C} />
                  <Text style={{ fontSize: 13, fontWeight: '700', color: C }}>Add set</Text>
                </TouchableOpacity>
              </View>
            )
          })}

          {onAdd ? (
            <TouchableOpacity onPress={async () => {
              const it = await onAdd(); if (!it) return
              const prev = lastFor(it.name)?.sets
              setList((l) => [...l, it]); setLog((l) => ({ ...l, [list.length]: Array.from({ length: it.sets }, (_, s) => blank(prev?.[s]?.kg ? String(prev[s].kg) : '')) }))
            }} activeOpacity={0.7}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 48, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: tint(C, 0.45), marginBottom: 14 }}>
              <Icon name="Plus" size={16} colour={C} />
              <Text style={{ fontSize: 14, fontWeight: '800', color: C }}>Add exercise</Text>
            </TouchableOpacity>
          ) : null}

          <View style={{ paddingTop: 8, paddingBottom: 20 }}>
            <TouchableOpacity onPress={finish} disabled={!allDone} activeOpacity={0.85}
              style={[{ backgroundColor: allDone ? C : T.muted, borderRadius: 14, paddingVertical: 16, alignItems: 'center' }, allDone ? lift.button(C) : null]}>
              <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>{allDone ? 'Finish & Save Session ✓' : `${doneSets}/${totalSets} sets done`}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
      <RestSheet timer={timer} />
      <HowToSheet name={sheet?.kind === 'how' ? nameOf(sheet.ex) : null} media={sheet ? media[nameOf(sheet.ex)] : undefined} onClose={() => setSheet(null)} />
      <HistorySheet name={sheet?.kind === 'history' ? nameOf(sheet.ex) : null} onClose={() => setSheet(null)} />
      <SwapSheet name={sheet?.kind === 'swap' ? nameOf(sheet.ex) : null} original={sheet ? list[sheet.ex].name : ''} swaps={sheet ? swaps?.[list[sheet.ex].name] ?? [] : []} fits={fits} reps={sheet ? repsOf(sheet.ex) : ''}
        onPick={(n, reps) => { if (sheet) swap(sheet.ex, n, reps); setSheet(null) }} onClose={() => setSheet(null)} />
    </View>
  )
}

function Tool({ icon, text, onPress, on }: { icon: React.ComponentProps<typeof Icon>['name']; text: string; onPress: () => void; on?: boolean }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7} hitSlop={{ top: 6, bottom: 6 }} accessibilityRole="button" accessibilityLabel={text}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: 32, paddingHorizontal: 8, borderRadius: 16, backgroundColor: on ? TINT : T.bg }}>
      <Icon name={icon} size={14} colour={on ? C : TOOL_INK} />
      <Text style={{ fontSize: 12, fontWeight: '700', color: on ? C : TOOL_INK }}>{text}</Text>
    </TouchableOpacity>
  )
}

function Cell({ value, onChange, placeholder, flex, done, editable }: { value: string; onChange: (v: string) => void; placeholder: string; flex: number; done: boolean; editable: boolean }) {
  return (
    <View style={{ flex }}>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={T.muted} keyboardType="decimal-pad" editable={editable}
        style={{ width: '100%', height: 44, backgroundColor: done ? 'transparent' : T.bg, borderRadius: 10, paddingHorizontal: 6, paddingVertical: 0, fontSize: 16, fontWeight: '700', color: done ? '#1E8E4E' : T.ink, textAlign: 'center', ...(Platform.OS === 'web' ? { outlineStyle: 'none' } as any : null) }} />
    </View>
  )
}

/** Training's collapsible "Workout Overview" bar under the sets done bar. */
function Overview({ list, nameOf, warmups }: { list: Item[]; nameOf: (i: number) => string; warmups: number }) {
  const [open, setOpen] = useState(false)
  if (!list.length) return null
  const sets = list.reduce((n, x) => n + x.sets, 0)
  return (
    <View style={{ backgroundColor: T.card, borderBottomWidth: 1, borderBottomColor: '#E5E5E5' }}>
      <TouchableOpacity onPress={() => setOpen((v) => !v)} activeOpacity={0.7} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 11 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
          <Icon name="List" size={15} colour={C} />
          <Text style={{ fontSize: 13, fontWeight: '700', color: T.ink }}>Workout Overview</Text>
          <Text style={{ fontSize: 12, color: T.muted, flexShrink: 1 }} numberOfLines={1}>{list.length} exercise{list.length === 1 ? '' : 's'} · {warmups ? 'warm-up + ' : ''}{sets} sets</Text>
        </View>
        <Icon name={open ? 'ChevronUp' : 'ChevronDown'} size={15} colour={T.muted} />
      </TouchableOpacity>
      {open ? (
        <View style={{ paddingHorizontal: 16, paddingBottom: 12, gap: 8 }}>
          {list.map((x, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 28 }}>
              <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: C, justifyContent: 'center', alignItems: 'center' }}>
                <Text style={{ fontSize: 10, fontWeight: '800', color: '#fff' }}>{i + 1}</Text>
              </View>
              <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: T.ink }} numberOfLines={1}>{nameOf(i)}</Text>
              <Text style={{ fontSize: 12, color: T.muted, fontWeight: '500', textAlign: 'right', minWidth: 100 }}>{x.sets} × {x.reps}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  )
}

/** Training's green "Warm up first" card (livewell components/WarmupGuide.tsx). */
function WarmupCard({ warmup }: { warmup: { name: string; moves: { name: string; amount: string }[] } }) {
  const [open, setOpen] = useState(true)
  return (
    <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#BBF7D0', borderRadius: 14, marginBottom: 14, ...lift.card }}>
      <TouchableOpacity onPress={() => setOpen((v) => !v)} activeOpacity={0.7} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, minHeight: 60 }} accessibilityRole="button" accessibilityLabel="Warm up first">
        <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: '#DCFCE7', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="Flame" size={18} colour="#15803D" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15.5, fontWeight: '800', color: T.ink }}>Warm up first</Text>
          <Text style={{ fontSize: 12.5, color: '#4B5563', marginTop: 1 }}>About 5 to 10 minutes. It does not count toward your sets.</Text>
        </View>
        <Icon name={open ? 'ChevronUp' : 'ChevronDown'} size={18} colour="#4B5563" />
      </TouchableOpacity>
      {open ? (
        <View style={{ paddingHorizontal: 14, paddingBottom: 14, gap: 12 }}>
          {warmup.moves.map((m, i) => (
            <View key={m.name} style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#15803D', alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>{i + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14.5, fontWeight: '700', color: T.ink }}>{m.name}</Text>
                <Text style={{ fontSize: 13, color: '#4B5563', lineHeight: 19, marginTop: 1 }}>{m.amount}</Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  )
}

const sheetHeader = { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 20, paddingVertical: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E5E5E5', gap: 12 } as const

/** Training's How to sheet (livewell app/(client)/session/[id].tsx, "Coaching Cues Modal"): Watch Demo
 * Video, Muscles Targeted, Equipment, Coaching Cues, Form Cues, Why It's Effective, Recommended Rep Ranges,
 * from the same exercise library rows. */
export function HowToSheet({ name, media, onClose }: { name: string | null; media?: Media; onClose: () => void }) {
  const insets = useSafeAreaInsets()
  const [video, setVideo] = useState<string | null>(null)
  const i = name ? exInfo(name) : undefined
  const section = { marginBottom: 24 } as const
  const title = { fontSize: 14, fontWeight: '800', color: C, letterSpacing: 0.5, marginBottom: 10 } as const
  const body = { fontSize: 14, color: T.ink, lineHeight: 21 } as const
  const chip = (t: string, bg: string) => <View key={t} style={{ backgroundColor: bg, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 }}><Text style={{ fontSize: 12, fontWeight: '700', color: T.ink }}>{t}</Text></View>
  return (
    <Modal visible={!!name} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: T.bg, paddingTop: Platform.OS === 'ios' ? 0 : insets.top }}>
        <View style={sheetHeader}>
          <View style={{ flex: 1 }}><Text style={{ fontSize: 18, fontWeight: '800', color: T.ink }}>{name}</Text></View>
          <TouchableOpacity onPress={onClose} activeOpacity={0.7} style={{ paddingTop: 2 }} accessibilityLabel="Close"><Icon name="X" size={22} colour={T.ink} /></TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
          {media?.video ? (
            <TouchableOpacity onPress={() => setVideo(media.video!)} activeOpacity={0.8} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#E74C3C', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 14, marginBottom: 24 }}>
              <Icon name="CirclePlay" size={22} colour="#fff" />
              <Text style={{ fontSize: 15, fontWeight: '700', color: '#fff', flex: 1, marginLeft: 10 }}>Watch Demo Video</Text>
              <Icon name="ExternalLink" size={16} colour="#fff" />
            </TouchableOpacity>
          ) : null}
          {i?.m?.length ? <View style={section}><Text style={title}>MUSCLES TARGETED</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>{i.m.map((m) => chip(m, TINT))}</View></View> : null}
          {i?.e?.length ? <View style={section}><Text style={title}>EQUIPMENT</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>{i.e.map((e) => chip(e, '#EBF4FF'))}</View></View> : null}
          {i?.c?.length ? (
            <View style={section}>
              <Text style={title}>COACHING CUES</Text>
              {i.c.map((c, k) => (
                <View key={k} style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10, gap: 8 }}>
                  <Text style={{ fontSize: 16, color: C, fontWeight: '800', marginTop: -2 }}>•</Text>
                  <Text style={[body, { flex: 1 }]}>{c}</Text>
                </View>
              ))}
            </View>
          ) : null}
          {i?.f ? <View style={section}><Text style={title}>FORM CUES</Text><Text style={body}>{i.f}</Text></View> : null}
          {i?.w ? <View style={section}><Text style={title}>WHY IT'S EFFECTIVE</Text><Text style={body}>{i.w}</Text></View> : null}
          {i?.r ? <View style={section}><Text style={title}>RECOMMENDED REP RANGES</Text><Text style={body}>{i.r}</Text></View> : null}
          {!i && !media?.video ? <Demo media={media} /> : null}
        </ScrollView>
      </View>
      <VideoModal url={video} onClose={() => setVideo(null)} />
    </Modal>
  )
}

/** Training's full screen video player (black, the video's own controls). */
function VideoModal({ url, onClose }: { url: string | null; onClose: () => void }) {
  if (!url) return null
  return (
    <Modal visible animationType="fade" presentationStyle="fullScreen" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' }}>
        <TouchableOpacity onPress={onClose} activeOpacity={0.8} hitSlop={12} accessibilityLabel="Close video"
          style={{ position: 'absolute', top: 48, right: 20, zIndex: 10, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center' }}>
          <Icon name="X" size={28} colour="#fff" />
        </TouchableOpacity>
        {Platform.OS === 'web'
          ? React.createElement('video', { src: url, controls: true, autoPlay: true, playsInline: true, style: { width: '100%', height: '100%', objectFit: 'contain', backgroundColor: '#000' } })
          : <FullVideo uri={url} />}
      </View>
    </Modal>
  )
}
function FullVideo({ uri }: { uri: string }) {
  const V = require('expo-video') as typeof import('expo-video')
  const player = V.useVideoPlayer(uri, (p) => { p.loop = false; p.play() })
  return <V.VideoView player={player} style={{ width: '100%', height: '100%' }} nativeControls contentFit="contain" />
}

const historyDate = (day: string) => {
  const diff = Math.round((new Date(dayKey() + 'T12:00:00').getTime() - new Date(day + 'T12:00:00').getTime()) / 86400000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  if (diff < 7) return `${diff} days ago`
  return new Date(day + 'T12:00:00').toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })
}

/** Training's History sheet for one exercise: each earlier workout with its sets. */
function HistorySheet({ name, onClose }: { name: string | null; onClose: () => void }) {
  const [sessions] = useStore<Session[]>('sessions', [])
  const rows = name ? sessions.flatMap((s) => s.exercises.filter((e) => e.name === name && e.sets.length).map((e) => ({ day: s.day, title: s.title, sets: e.sets }))).slice(0, 20) : []
  const cell = { fontSize: 13, color: '#fff' } as const
  const head = { fontWeight: '700', color: 'rgba(255,255,255,0.6)', fontSize: 11 } as const
  return (
    <Modal visible={!!name} animationType="slide" transparent presentationStyle="overFullScreen" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: '#272626', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 40 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: '#fff', flex: 1, marginRight: 12 }} numberOfLines={1}>{name}: History</Text>
            <TouchableOpacity onPress={onClose} hitSlop={12} accessibilityLabel="Close"><Icon name="X" size={22} colour="#fff" /></TouchableOpacity>
          </View>
          {rows.length === 0 ? (
            <View style={{ padding: 40, alignItems: 'center' }}><Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 15 }}>No previous history for this exercise</Text></View>
          ) : (
            <ScrollView style={{ maxHeight: 400 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
              {rows.map((r, i) => (
                <View key={i} style={{ paddingHorizontal: 20, paddingTop: 16 }}>
                  <View style={{ marginBottom: 8 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: C }}>{historyDate(r.day)}</Text>
                    <Text style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', marginTop: 2 }}>{r.title}</Text>
                  </View>
                  <View style={{ borderRadius: 8, overflow: 'hidden' }}>
                    <View style={{ flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.08)', paddingHorizontal: 10, paddingVertical: 6 }}>
                      <Text style={[cell, head, { flex: 0.3 }]}>Set</Text><Text style={[cell, head, { flex: 1 }]}>Reps</Text><Text style={[cell, head, { flex: 1 }]}>Weight</Text><Text style={[cell, head, { flex: 0.5 }]}>RPE</Text>
                    </View>
                    {r.sets.map((x, k) => (
                      <View key={k} style={{ flexDirection: 'row', paddingHorizontal: 10, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' }}>
                        <Text style={[cell, { flex: 0.3 }]}>{k + 1}</Text><Text style={[cell, { flex: 1 }]}>{x.reps ?? '-'}</Text>
                        <Text style={[cell, { flex: 1 }]}>{x.kg ? `${x.kg}kg` : '-'}</Text><Text style={[cell, { flex: 0.5 }]}>{x.rpe ?? '-'}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  )
}

/** Training's Swap Exercise sheet: search, and exercises for the same muscles (the plan's own swaps first). */
function SwapSheet({ name, original, reps, swaps, fits, onPick, onClose }: { name: string | null; original: string; reps: string; swaps: string[]; fits?: (n: string) => boolean; onPick: (n: string, reps: string) => void; onClose: () => void }) {
  const insets = useSafeAreaInsets()
  const [q, setQ] = useState('')
  const [pick, setPick] = useState<string | null>(null) // ADDED (30 Dec 2026): then its reps and sides
  React.useEffect(() => { setPick(null); setQ('') }, [name])
  const muscles = exInfo(original)?.m ?? []
  const pool = [...new Set([...swaps, ...Object.keys(INFO).filter((n) => n !== original && (exInfo(n)?.m ?? [])[0] === muscles[0])])].filter((n) => !fits || fits(n))
  const words = q.toLowerCase().trim().split(/\s+/).filter(Boolean)
  const list = pool.filter((n) => words.every((w) => n.toLowerCase().includes(w)))
  return (
    <Modal visible={!!name} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => (pick ? setPick(null) : onClose())}>
      <View style={{ flex: 1, backgroundColor: T.bg, paddingTop: Platform.OS === 'ios' ? 0 : insets.top }}>
        <View style={sheetHeader}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: T.ink }}>Swap Exercise</Text>
            <Text style={{ fontSize: 12, color: T.muted, marginTop: 3 }} numberOfLines={1}>Replacing: {name}</Text>
          </View>
          <TouchableOpacity onPress={onClose} activeOpacity={0.7} style={{ paddingTop: 2 }} accessibilityLabel="Close"><Icon name="X" size={22} colour={T.ink} /></TouchableOpacity>
        </View>
        {pick && name ? <SwapOptions key={pick} from={name} to={pick} reps={reps} onBack={() => setPick(null)} onDone={(r) => onPick(pick, r)} /> : (<>
        <View style={{ paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E5E5E5' }}>
          <TextInput value={q} onChangeText={setQ} placeholder="Search exercises…" placeholderTextColor={T.muted} returnKeyType="search"
            style={{ backgroundColor: T.bg, borderRadius: 12, borderWidth: 1, borderColor: '#E5E5E5', paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, color: T.ink }} />
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          {list.length === 0 ? <Text style={{ textAlign: 'center', color: T.muted, marginTop: 48, fontSize: 15, lineHeight: 22 }}>{q ? 'No exercises match your search.' : 'No exercises found for these muscle groups.'}</Text> : null}
          {list.map((n) => (
            <TouchableOpacity key={n} onPress={() => { Keyboard.dismiss(); setPick(n) }} activeOpacity={0.7} style={{ backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink, marginBottom: 3 }}>{n}</Text>
              {exInfo(n)?.m?.length ? <Text style={{ fontSize: 12, color: T.muted }}>{exInfo(n)!.m!.join(' · ')}</Text> : null}
            </TouchableOpacity>
          ))}
        </ScrollView>
        </>)}
      </View>
    </Modal>
  )
}

/** How to do it (the 3D demo when there is one) and, with the upgrade, swaps. */
export function ExerciseInfo({ name, media, swaps, onSwap }: { name: string; media?: Media; swaps: string[] | null; onSwap?: (n: string) => void }) {
  const nav = useNav()
  return (
    <Screen>
      <Back title={name} />
      <Demo media={media} />
      {swaps?.length && onSwap ? (
        <View style={{ backgroundColor: T.card, borderRadius: 16, padding: 16, gap: 8, ...lift.card }}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: T.ink }}>Swap it for</Text>
          <Text style={{ fontSize: 13.5, color: T.muted, marginBottom: 4 }}>Machine taken, or it does not feel right? These work the same muscles.</Text>
          {swaps.map((s) => (
            <TouchableOpacity key={s} onPress={() => { onSwap(s); nav.pop() }} activeOpacity={0.7}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#EDEDED' }}>
              <Icon name="ArrowLeftRight" size={16} colour={C} />
              <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: T.ink }}>{s}</Text>
              <Icon name="ChevronRight" size={16} colour={T.muted} />
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
    </Screen>
  )
}

export function Demo({ media, h = 260 }: { media?: Media; h?: number }) {
  if (media?.video && Platform.OS !== 'web') return <Video uri={media.video} h={h} />
  return (
    <View style={{ height: h, borderRadius: 16, backgroundColor: tint(C, 0.1), overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      {media?.thumb ? <ImageThumb uri={media.thumb} /> : <Tali pose="point" h={110} />}
    </View>
  )
}

function ImageThumb({ uri }: { uri: string }) {
  const { Image } = require('react-native') as typeof import('react-native')
  return <Image source={{ uri }} style={{ width: '100%', height: '100%', resizeMode: 'contain', backgroundColor: 'transparent' }} />
}

function Video({ uri, h }: { uri: string; h: number }) {
  const V = require('expo-video') as typeof import('expo-video')
  const player = V.useVideoPlayer(uri, (p) => { p.loop = true; p.muted = true; p.play() })
  return <V.VideoView player={player} style={{ height: h, borderRadius: 16, backgroundColor: '#fff' }} contentFit="contain" nativeControls={false} />
}
