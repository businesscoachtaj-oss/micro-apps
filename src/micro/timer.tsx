// Gym Timer. Free: rest timer, every sound, the Tabata, every minute and 40 on 20 off intervals. Upgrade: build
// and save your own intervals, and the cold plunge and sauna timer (Taj, 5 Dec 2026).
import React, { useState } from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import { useStore } from '../store'
import { dayKey, niceDay, uuid } from '../day'
import { clock, useCountdown } from '../engine/countdown'
import { beep } from '../engine/beep'
import { TIMER_SOUNDS } from '../lib/timerSound'
import { Back, BigLink, Button, C, Card, Chip, H, Header, Icon, Locked, ON, P, Ring, Row, Screen, Settings, Stepper, T, TINT, UpgradeCard, tint, usePro, useNav, useUpgrade } from './shared'

type Mode = 'rest' | 'intervals' | 'heat'
type Interval = { id: string; name: string; work: number; rest: number; rounds: number }
type Plunge = { id: string; day: string; kind: 'Cold plunge' | 'Sauna'; secs: number }
const PRESETS: Interval[] = [
  { id: 'tabata', name: 'Tabata', work: 20, rest: 10, rounds: 8 },
  { id: 'emom', name: 'Every minute', work: 60, rest: 0, rounds: 10 },
  { id: 'hiit', name: '40 on, 20 off', work: 40, rest: 20, rounds: 10 },
]

export default function Timer() {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [mode, setMode] = useState<Mode>('rest')
  const go = (m: Mode) => (m !== 'heat' || pro ? setMode(m) : upgrade('Cold plunge and sauna'))
  return (
    <Screen>
      <Header title="Gym Timer" onSettings={() => nav.push(<Settings />)} />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Chip text="Rest" on={mode === 'rest'} onPress={() => go('rest')} />
        <Chip text="Intervals" on={mode === 'intervals'} onPress={() => go('intervals')} />
        <Chip text="Plunge and sauna" on={mode === 'heat'} locked={!pro} onPress={() => go('heat')} />
      </View>
      {mode === 'rest' ? <Rest /> : mode === 'intervals' ? <Intervals /> : <Heat />}
      <SoundRow />
      {!pro ? <UpgradeCard onPress={() => upgrade()} /> : null}
      <BigLink />
    </Screen>
  )
}

/** Free: the sound that plays when a timer ends. */
function SoundRow() {
  const nav = useNav()
  const [id] = useStore<string>('sound', 'chime')
  return (
    <Card pad={14} onPress={() => nav.push(<SoundPicker />)}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: TINT, alignItems: 'center', justifyContent: 'center' }}><Icon name="Volume2" size={18} colour={C} /></View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink }}>Timer sound</Text>
          <Text style={{ fontSize: 12.5, color: T.muted }}>{TIMER_SOUNDS.find((x) => x.id === id)?.name ?? 'Chime'}</Text>
        </View>
        <Icon name="ChevronRight" size={18} colour={T.muted} />
      </View>
    </Card>
  )
}

function SoundPicker() {
  const [id, setId] = useStore<string>('sound', 'chime')
  return (
    <Screen>
      <Back title="Timer sound" sub="Plays when a timer ends. Tap one to hear it." />
      <Card pad={6}>
        {TIMER_SOUNDS.map((x, i) => (
          <Row key={x.id} last={i === TIMER_SOUNDS.length - 1} onPress={() => { setId(x.id); beep(x.id) }} style={{ paddingHorizontal: 12 }}>
            <Icon name={x.file ? 'Volume2' : 'Bell'} size={17} colour={x.id === id ? C : T.muted} />
            <Text style={{ flex: 1, fontSize: 15, fontWeight: x.id === id ? '700' : '500', color: T.ink }}>{x.name}</Text>
            {x.id === id ? <Icon name="Check" size={18} colour={C} /> : null}
          </Row>
        ))}
      </Card>
      <P muted style={{ textAlign: 'center', fontSize: 13 }}>Plays with the silent switch on. Your music keeps playing underneath.</P>
    </Screen>
  )
}

function Dial({ left, total, sub, colour = C }: { left: number; total: number; sub: string; colour?: string }) {
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', height: 310 }}>
      <View style={{ position: 'absolute' }}><Ring size={290} stroke={14} value={total ? left / total : 0} colour={colour} track={tint(colour, 0.15)} /></View>
      <Text style={{ fontSize: 84, fontWeight: '800', color: T.ink, letterSpacing: -3, fontVariant: ['tabular-nums'] }}>{clock(left)}</Text>
      <Text style={{ fontSize: 15, color: T.muted }}>{sub}</Text>
    </View>
  )
}

function Controls({ t }: { t: ReturnType<typeof useCountdown> }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {[-15, 15].map((n) => (
        <TouchableOpacity key={n} onPress={() => t.add(n)} style={{ flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: T.card, borderWidth: 1.5, borderColor: C, alignItems: 'center' }}>
          <Text style={{ color: C, fontWeight: '600', fontSize: 15 }}>{n > 0 ? '+' : '-'}{Math.abs(n)} s</Text>
        </TouchableOpacity>
      ))}
      <TouchableOpacity onPress={() => (t.paused ? t.resume() : t.pause())} accessibilityLabel={t.paused ? 'Resume' : 'Pause'}
        style={{ flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: C, alignItems: 'center' }}>
        <Icon name={t.paused ? 'Play' : 'Pause'} size={20} colour={ON} />
      </TouchableOpacity>
    </View>
  )
}

function Rest() {
  const [secs, setSecs] = useStore<number>('restSecs', 120)
  const t = useCountdown()
  return (
    <>
      <Dial left={t.active ? t.left : secs} total={t.active ? t.total : secs} sub={t.active ? `of ${clock(t.total)}` : 'Tap start after your set'} />
      {t.active ? <Controls t={t} /> : <Button title={`Start ${clock(secs)}`} icon="Play" onPress={() => t.start(secs)} />}
      {t.active ? <Button title="Stop" ghost onPress={t.stop} /> : null}
      <Card>
        <H>Rest for</H>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {[60, 90, 120, 180, 300].map((s) => <Chip key={s} text={clock(s)} on={secs === s} onPress={() => { setSecs(s); if (t.active) t.start(s) }} />)}
        </View>
        <P muted style={{ marginTop: 10 }}>About 1 to 2 minutes for smaller exercises, 2 to 3 for big lifts.</P>
      </Card>
    </>
  )
}

function Intervals() {
  const { pro } = usePro()
  const upgrade = useUpgrade()
  const [saved, setSaved] = useStore<Interval[]>('intervals', [])
  const [pick, setPick] = useState<Interval>(PRESETS[0])
  const [run, setRun] = useState<{ round: number; work: boolean } | null>(null)
  const t = useCountdown(() => {
    if (!run) return
    if (run.work && pick.rest > 0) { setRun({ ...run, work: false }); t.start(pick.rest); return }
    if (run.round < pick.rounds) { setRun({ round: run.round + 1, work: true }); t.start(pick.work); return }
    setRun(null); beep()
  })
  const begin = () => { setRun({ round: 1, work: true }); t.start(pick.work) }
  const all = [...PRESETS, ...saved]
  return run ? (
    <>
      <Dial left={t.left} total={t.total} sub={`${run.work ? 'Work' : 'Rest'}, round ${run.round} of ${pick.rounds}`} colour={run.work ? C : '#2E9E5B'} />
      <Controls t={t} />
      <Button title="Stop" ghost onPress={() => { t.stop(); setRun(null) }} />
    </>
  ) : (
    <>
      <Card>
        <H>{pick.name}</H>
        <Row><Text style={{ flex: 1, color: T.ink }}>Work</Text><Stepper value={pick.work} step={5} min={5} suffix="s" onChange={(v) => (pro ? setPick({ ...pick, work: v }) : upgrade('Your own intervals'))} /></Row>
        <Row><Text style={{ flex: 1, color: T.ink }}>Rest</Text><Stepper value={pick.rest} step={5} min={0} suffix="s" onChange={(v) => (pro ? setPick({ ...pick, rest: v }) : upgrade('Your own intervals'))} /></Row>
        <Row last><Text style={{ flex: 1, color: T.ink }}>Rounds</Text><Stepper value={pick.rounds} step={1} min={1} onChange={(v) => (pro ? setPick({ ...pick, rounds: v }) : upgrade('Your own intervals'))} /></Row>
        <P muted style={{ marginTop: 8 }}>Total {clock(pick.rounds * (pick.work + pick.rest))}</P>
      </Card>
      <Button title="Start" icon="Play" onPress={begin} />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {all.map((p) => <Chip key={p.id} text={p.name} on={pick.id === p.id} onPress={() => setPick(p)} />)}
        <Chip text="+ Save this one" locked={!pro} onPress={() => (pro ? setSaved((s) => [...s, { ...pick, id: uuid(), name: `${pick.work} on, ${pick.rest} off` }]) : upgrade('Saved timers'))} />
      </View>
    </>
  )
}

function Heat() {
  const [log, setLog] = useStore<Plunge[]>('plunges', [])
  const [kind, setKind] = useState<Plunge['kind']>('Cold plunge')
  const [mins, setMins] = useState(3)
  const t = useCountdown(() => setLog((l) => [{ id: uuid(), day: dayKey(), kind, secs: mins * 60 }, ...l].slice(0, 200)))
  const colour = kind === 'Sauna' ? '#D9480F' : '#1497D4'
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['Cold plunge', 'Sauna'] as const).map((k) => <Chip key={k} text={k} on={kind === k} onPress={() => { setKind(k); setMins(k === 'Sauna' ? 15 : 3) }} />)}
      </View>
      <Dial left={t.active ? t.left : mins * 60} total={t.active ? t.total : mins * 60} sub={kind} colour={colour} />
      {t.active ? <Controls t={t} /> : (
        <>
          <Card style={{ alignItems: 'center' }}><Stepper value={mins} step={1} min={1} suffix="min" onChange={setMins} /></Card>
          <Button title="Start" icon="Play" onPress={() => t.start(mins * 60)} />
        </>
      )}
      <P muted>Start short and build up. Get out if you feel dizzy or unwell, and skip it if a doctor has told you to.</P>
      {log.length ? (
        <Card>
          <H>Recent</H>
          {log.slice(0, 6).map((p, i, a) => (
            <Row key={p.id} last={i === a.length - 1}>
              <Icon name={p.kind === 'Sauna' ? 'Sun' : 'Snowflake'} size={18} colour={p.kind === 'Sauna' ? '#D9480F' : '#1497D4'} />
              <Text style={{ flex: 1, color: T.ink }}>{p.kind}, {Math.round(p.secs / 60)} min</Text>
              <Text style={{ color: T.muted, fontSize: 12.5 }}>{niceDay(p.day, { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
            </Row>
          ))}
        </Card>
      ) : null}
    </>
  )
}
