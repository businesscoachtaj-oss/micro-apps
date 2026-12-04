// src/engine/workout.tsx: a workout in progress. Used by the four plan apps and Workout Log.
// Sets save on the phone and to session_logs (the table Training reads) once signed in.
import React, { useState } from 'react'
import { Platform, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { remotePut, useExerciseMedia, type Media } from '../account'
import { dayKey, uuid } from '../day'
import { estimate } from '../lib/repMax'
import { getValue, setValue } from '../store'
import { Back, Button, C, Card, H, Icon, ON, P, Screen, T, Tali, fmt, tint, useNav } from '../kit'
import { clock, useCountdown } from './countdown'
import { tap } from './beep'

export type Item = { name: string; sets: number; reps: string; rest: number; effort?: string }
export type DoneSet = { kg: number; reps: number }
export type DoneExercise = { name: string; sets: DoneSet[] }
export type Session = { id: string; day: string; title: string; exercises: DoneExercise[]; minutes: number }
type Last = Record<string, { day: string; sets: DoneSet[]; best: number }>

export const lastFor = (name: string) => getValue<Last>('last', {})[name]
export const rirText = (n: number) => (n <= 0 ? 'Go until you cannot do another clean rep' : n === 1 ? 'Stop with 1 rep left in you' : `Stop with ${n} reps left in you`)

/** What gets saved when a workout is finished. Returns the names of any new best sets. */
export function saveSession(s: Session, media: Record<string, Media>): string[] {
  const last = { ...getValue<Last>('last', {}) }
  const prs: string[] = []
  for (const ex of s.exercises) {
    const done = ex.sets.filter((x) => x.reps > 0)
    if (!done.length) continue
    const best = Math.max(...done.map((x) => (x.kg > 0 ? estimate(x.kg, x.reps)?.oneRepMax ?? 0 : 0)))
    const before = last[ex.name]?.best ?? 0
    if (before > 0 && best > before + 0.01) prs.push(ex.name)
    last[ex.name] = { day: s.day, sets: done, best: Math.max(best, before) }
    done.forEach((x, i) => remotePut('session_logs', {
      id: uuid(), exercise_id: media[ex.name]?.id ?? null, set_number: i + 1, reps_completed: x.reps, weight_kg: x.kg || null,
      notes: ex.name, logged_at: new Date().toISOString(),
    }))
  }
  setValue('last', last, {})
  setValue<Session[]>('sessions', (all) => [s, ...all].slice(0, 400), [])
  return prs
}

export function WorkoutScreen({ title, items, rir, warmup, swaps, onFinish, onAdd }: {
  title: string; items: Item[]; rir?: Record<string, number> | null
  warmup?: { name: string; moves: { name: string; amount: string }[] } | null
  swaps?: Record<string, string[]> | null
  onFinish: (s: Session, prs: string[]) => void
  onAdd?: () => Promise<Item | null>
}) {
  const nav = useNav()
  const [list, setList] = useState<Item[]>(items)
  const media = useExerciseMedia(list.map((i) => i.name))
  const [started] = useState(Date.now())
  const [log, setLog] = useState<Record<number, { kg: string; reps: string; done: boolean }[]>>(() =>
    Object.fromEntries(items.map((it, i) => {
      const prev = lastFor(it.name)?.sets
      return [i, Array.from({ length: it.sets }, (_, s) => ({ kg: prev?.[s]?.kg ? String(prev[s].kg) : prev?.[0]?.kg ? String(prev[0].kg) : '', reps: '', done: false }))]
    })))
  const rest = useCountdown()
  const set = (ex: number, s: number, patch: Partial<{ kg: string; reps: string; done: boolean }>) =>
    setLog((l) => ({ ...l, [ex]: l[ex].map((row, i) => (i === s ? { ...row, ...patch } : row)) }))
  const tick = (ex: number, s: number) => {
    const row = log[ex][s]
    const reps = row.reps || (list[ex].reps.match(/\d+/)?.[0] ?? '')
    set(ex, s, { done: !row.done, reps })
    if (!row.done) { tap(); rest.start(list[ex].rest || 90) }
  }
  const finish = () => {
    rest.stop()
    const s: Session = {
      id: uuid(), day: dayKey(), title, minutes: Math.max(1, Math.round((Date.now() - started) / 60000)),
      exercises: list.map((it, i) => ({ name: it.name, sets: (log[i] ?? []).filter((r) => r.done).map((r) => ({ kg: Number(r.kg) || 0, reps: Number(r.reps) || 0 })) })),
    }
    onFinish(s, saveSession(s, media))
  }
  const swap = (ex: number, name: string) => {
    setList((l) => l.map((it, i) => (i === ex ? { ...it, name } : it)))
    setLog((l) => ({ ...l, [ex]: l[ex].map((r) => ({ ...r, kg: '' })) }))
  }
  const doneSets = Object.values(log).flat().filter((r) => r.done).length

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <Screen>
        <Back title={title} sub={`${list.length} exercises`} right={<Text onPress={finish} style={{ color: C, fontWeight: '800', fontSize: 16 }}>Finish</Text>} />
        {warmup ? (
          <Card style={{ backgroundColor: tint(C, 0.07) }}>
            <H>Warm-up: {warmup.name}</H>
            {warmup.moves.map((m) => <P key={m.name}>{m.name}, {m.amount}</P>)}
          </Card>
        ) : null}
        {list.map((it, ex) => {
          const prev = lastFor(it.name)
          const target = rir && it.effort ? rir[it.effort] : null
          return (
            <Card key={ex + it.name}>
              <TouchableOpacity onPress={() => nav.push(<ExerciseInfo name={it.name} media={media[it.name]} swaps={swaps?.[it.name] ?? null} onSwap={(n) => swap(ex, n)} />)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: T.ink, flexShrink: 1 }}>{it.name}</Text>
                <Icon name="Info" size={15} colour={T.muted} />
              </TouchableOpacity>
              <Text style={{ fontSize: 13, color: T.muted, marginTop: 2 }}>
                {it.sets} x {it.reps}{prev ? `. Last time ${prev.sets.map((x) => (x.kg ? `${fmt(x.kg, 1)} kg x ${x.reps}` : `${x.reps}`)).slice(0, 2).join(', ')}` : ''}
              </Text>
              {target != null ? <Text style={{ fontSize: 13, color: C, fontWeight: '700', marginTop: 4 }}>{rirText(target)}</Text> : null}
              <View style={{ flexDirection: 'row', marginTop: 10, marginBottom: 2 }}>
                {['Set', 'kg', 'Reps', ''].map((h, i) => <Text key={i} style={{ flex: i === 3 ? 0.6 : 1, fontSize: 12, color: T.muted, fontWeight: '700' }}>{h}</Text>)}
              </View>
              {(log[ex] ?? []).map((r, s) => (
                <View key={s} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderTopWidth: 1, borderColor: T.line, opacity: r.done ? 0.6 : 1 }}>
                  <Text style={{ flex: 1, fontSize: 16, fontWeight: '800', color: T.ink }}>{s + 1}</Text>
                  <Cell value={r.kg} placeholder="0" onChange={(v) => set(ex, s, { kg: v })} />
                  <Cell value={r.reps} placeholder={it.reps.match(/\d+/)?.[0] ?? ''} onChange={(v) => set(ex, s, { reps: v })} />
                  <View style={{ flex: 0.6, alignItems: 'flex-end' }}>
                    <TouchableOpacity onPress={() => tick(ex, s)} accessibilityRole="checkbox" accessibilityState={{ checked: r.done }}
                      style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: r.done ? C : T.line, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name="Check" size={17} colour={r.done ? ON : T.muted} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
              <Text onPress={() => setLog((l) => ({ ...l, [ex]: [...l[ex], { kg: l[ex][l[ex].length - 1]?.kg ?? '', reps: '', done: false }] }))}
                style={{ color: C, fontWeight: '700', marginTop: 8 }}>+ Add a set</Text>
            </Card>
          )
        })}
        {onAdd ? <Button title="Add exercise" icon="Plus" ghost onPress={async () => {
          const it = await onAdd(); if (!it) return
          setList((l) => [...l, it]); setLog((l) => ({ ...l, [list.length]: Array.from({ length: it.sets }, () => ({ kg: '', reps: '', done: false })) }))
        }} /> : null}
        <Button title={doneSets ? 'Finish workout' : 'Finish'} onPress={finish} />
        <View style={{ height: rest.active ? 70 : 0 }} />
      </Screen>
      {rest.active ? (
        <View style={{ position: 'absolute', left: 14, right: 14, bottom: 24, backgroundColor: T.ink, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Icon name="Timer" size={22} colour="#fff" />
          <Text style={{ color: '#fff', fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'], flex: 1 }}>Rest {clock(rest.left)}</Text>
          <Text onPress={() => rest.add(15)} style={{ color: '#fff', fontWeight: '800' }}>+15 s</Text>
          <Text onPress={rest.stop} style={{ color: '#fff', fontWeight: '800', marginLeft: 8 }}>Skip</Text>
        </View>
      ) : null}
    </View>
  )
}

function Cell({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <View style={{ flex: 1, paddingRight: 10 }}>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={T.muted} keyboardType="decimal-pad"
        style={{ fontSize: 16, color: T.ink, backgroundColor: T.bg, borderRadius: 8, paddingHorizontal: 8, paddingVertical: Platform.OS === 'web' ? 6 : 4 }} />
    </View>
  )
}

/** The 3D demo (when there is one) and swaps. */
export function ExerciseInfo({ name, media, swaps, onSwap }: { name: string; media?: Media; swaps: string[] | null; onSwap?: (n: string) => void }) {
  const nav = useNav()
  return (
    <Screen>
      <Back title={name} />
      <Demo media={media} />
      {swaps?.length && onSwap ? (
        <Card>
          <H>Swap it for</H>
          <P muted>Machine taken, or it does not feel right? These work the same muscles.</P>
          {swaps.map((s) => <Button key={s} title={s} ghost small onPress={() => { onSwap(s); nav.pop() }} />)}
        </Card>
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
