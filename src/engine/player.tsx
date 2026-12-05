// src/engine/player.tsx: Totality Training's routine player (livewell components/offday/RoutinePlayer.tsx),
// for Stretch and 7 Minute. ADDED (5 Dec 2026, Taj: the micro apps keep the main apps' standards).
// The coloured timer card at the top (move name, then the time left or the amount, with Start / Pause or
// Done), the list of moves that tick off as you go (tap one to jump to it), and the Finish button fixed at
// the bottom ("Finish and save", or "Finish, 3 of 10 done"). Timed holds count down and move on by
// themselves (the other side first). restSecs adds a short rest between timed moves (7 Minute's 10 seconds),
// shown in the same card in green. The voice coach talks you through it (src/engine/voice.ts).
import React, { useEffect, useState } from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { clock, useCountdown } from './countdown'
import { tap } from './beep'
import { countdown, quiet, say, spoken } from './voice'
import { Back, C, Icon, Screen, T, lift } from '../kit'

export type PlayMove = { name: string; amount: string; how?: string; secs?: number; sides?: boolean }
const REST = '#2E9E5B'

export function RoutinePlayer({ title, sub, moves, restSecs, onFinish, footerNote }: {
  title: string; sub?: string; moves: PlayMove[]; restSecs?: number; onFinish: (count: number) => void; footerNote?: string
}) {
  const insets = useSafeAreaInsets()
  const [at, setAt] = useState(0)
  const [side, setSide] = useState(0)
  const [resting, setResting] = useState(false)
  const [auto, setAuto] = useState(false) // keeps going from one timed move to the next once started
  const [done, setDone] = useState<boolean[]>(moves.map(() => false))
  const hold = useCountdown(() => ended())
  const cur = moves[at]
  const all = done.every(Boolean)
  const count = done.filter(Boolean).length

  // The voice coach (src/engine/voice.ts): the move and its time, the last three seconds, rest and what's next.
  useEffect(() => { countdown(hold.left, hold.running) }, [hold.left, hold.running])
  useEffect(() => () => quiet(), [])
  function startMove(i: number, s = 0) {
    setResting(false)
    setAt(i); setSide(s)
    const m = moves[i]
    if (m) say(s ? 'Other side' : `${m.name}. ${spoken(m.amount, m.secs)}${m.sides && m.secs ? ' each side' : ''}`)
    if (m?.secs) hold.start(m.secs)
  }
  function ended() {
    if (resting) { startMove(at); return }
    if (cur?.sides && side === 0) { setSide(1); say('Other side'); hold.start(cur.secs!); return }
    next(true)
  }
  function next(fromTimer = false) {
    tap()
    hold.stop()
    const marked = done.map((v, i) => (i === at ? true : v))
    setDone(marked)
    const n = marked.findIndex((v, i) => i > at && !v) !== -1 ? marked.findIndex((v, i) => i > at && !v) : marked.findIndex((v) => !v)
    if (n === -1) { setAuto(false); setResting(false); say('All done. Nice work.'); return }
    if (fromTimer && auto && moves[n].secs) {
      if (restSecs) { setAt(n); setSide(0); setResting(true); say(`Rest. Next, ${moves[n].name}`); hold.start(restSecs) } else startMove(n)
      return
    }
    setAt(n); setSide(0); setResting(false)
    say(`Next, ${moves[n].name}. ${spoken(moves[n].amount, moves[n].secs)}`)
  }
  function goTo(i: number) { hold.stop(); setResting(false); setAt(i); setSide(0) }
  const start = () => { setAuto(true); startMove(at, side) }

  const label = all ? 'ALL DONE' : resting ? `REST · NEXT: ${cur.name.toUpperCase()}` : `${cur.name.toUpperCase()}${cur.sides ? (side ? ' · SECOND SIDE' : ' · FIRST SIDE') : ''}`
  const big = all ? `${count} of ${moves.length}` : hold.active ? clock(hold.left) : cur.secs ? clock(cur.secs) : cur.amount
  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <Screen>
        <Back title={title} sub={sub ?? (all ? 'All done' : `Move ${at + 1} of ${moves.length}`)} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, padding: 16, backgroundColor: resting ? REST : C }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 12, fontWeight: '800', letterSpacing: 0.6, color: 'rgba(255,255,255,0.9)' }} numberOfLines={1}>{label}</Text>
            <Text style={{ fontSize: 40, fontWeight: '800', color: '#fff', letterSpacing: -1, fontVariant: ['tabular-nums'] }} numberOfLines={1}>{big}</Text>
          </View>
          {!all && cur ? (cur.secs || resting ? (
            hold.active
              ? <PillButton icon={hold.paused ? 'Play' : 'Pause'} text={hold.paused ? 'Resume' : 'Pause'} onPress={hold.paused ? hold.resume : hold.pause} />
              : <PillButton icon="Play" text="Start" onPress={start} />
          ) : <PillButton icon="Check" text="Done" onPress={() => next()} />) : null}
        </View>
        <View style={{ borderRadius: 14, overflow: 'hidden', backgroundColor: T.card, ...lift.card }}>
          {moves.map((m, i) => (
            <TouchableOpacity key={`${m.name}-${i}`} onPress={() => goTo(i)} activeOpacity={0.8} accessibilityLabel={`${m.name}, ${m.amount}${done[i] ? ', done' : ''}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: i === moves.length - 1 ? 0 : 1, borderBottomColor: '#F2F1EF', backgroundColor: i === at && !all ? '#FBFAF8' : T.card }}>
              <View style={[{ width: 26, height: 26, borderRadius: 13, backgroundColor: T.bg, alignItems: 'center', justifyContent: 'center' },
                done[i] ? { backgroundColor: C } : i === at && !all ? { borderWidth: 2, borderColor: C, backgroundColor: '#fff' } : null]}>
                {done[i] ? <Icon name="Check" size={14} colour="#fff" /> : <Text style={{ fontSize: 13, fontWeight: '800', color: i === at ? C : T.ink }}>{i + 1}</Text>}
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink }}>{m.name}</Text>
                {m.how ? <Text style={{ fontSize: 12, fontWeight: '600', color: T.muted, lineHeight: 16, marginTop: 2 }}>{m.how}</Text> : null}
              </View>
              <Text style={{ fontSize: 13, fontWeight: '800', color: T.ink, maxWidth: 110, textAlign: 'right' }}>{m.amount}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {footerNote ? <Text style={{ fontSize: 13, color: T.muted, textAlign: 'center' }}>{footerNote}</Text> : null}
        <View style={{ height: 90 }} />
      </Screen>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, paddingBottom: insets.bottom + 16, backgroundColor: T.card, borderTopWidth: 1, borderTopColor: '#EDEDED' }}>
        <TouchableOpacity onPress={() => { hold.stop(); onFinish(count) }} activeOpacity={0.85} accessibilityRole="button"
          style={[{ borderRadius: 12, paddingVertical: 15, alignItems: 'center', backgroundColor: C }, lift.button(C)]}>
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>{all ? 'Finish and save' : `Finish, ${count} of ${moves.length} done`}</Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}

export function PillButton({ icon, text, onPress }: { icon: 'Play' | 'Check' | 'Pause'; text: string; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={text}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 999, paddingVertical: 10, paddingHorizontal: 14 }}>
      <Icon name={icon} size={18} colour="#fff" />
      <Text style={{ fontSize: 15, fontWeight: '800', color: '#fff' }}>{text}</Text>
    </TouchableOpacity>
  )
}
