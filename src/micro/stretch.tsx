// Stretching. Totality Training's warm-ups, mobility routines and correctives, played move by move.
// Free: the quick warm-up and two mobility routines. Everything with the upgrade.
import React, { useState } from 'react'
import { Text, View } from 'react-native'
import R from '../data/routines.json'
import { dayKey } from '../day'
import { useStore } from '../store'
import { clock, useCountdown } from '../engine/countdown'
import { Back, BigLink, Button, C, Card, Header, Icon, Label, Locked, P, Ring, Screen, Settings, T, Tabs, Tali, UpgradeCard, lift, tint, usePro, useNav, useUpgrade } from './shared'

type Move = { name: string; amount: string; how: string; secs?: number; sides?: boolean }
type Routine = { key: string; kind: string; group?: string; name: string; minutes: number; blurb: string; moves: Move[] }
const FREE = [...(R as any).warmups, ...(R as any).mobility].map((r: any) => r.key) as string[] // correctives are the upgrade
const TABS: [string, string, Routine[]][] = [
  ['before', 'Warm-ups', (R as any).warmups],
  ['mobility', 'Mobility', (R as any).mobility],
  ['fixes', 'Correctives', (R as any).correctives],
]

export default function Stretch() {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [tab, setTab] = useState('before')
  const [done] = useStore<string[]>('daysDone', [])
  const list = TABS.find((t) => t[0] === tab)![2]
  const open = (r: Routine) => (FREE.includes(r.key) || pro ? nav.push(<Player routine={r} />) : upgrade('Corrective days'))
  const groups = [...new Set(list.map((r) => r.group ?? ''))]
  return (
    <Screen>
      <Header title="Stretch" sub={done.includes(dayKey()) ? 'Done today. Nice work.' : 'Warm-ups before training, mobility after'} onSettings={() => nav.push(<Settings />)} />
      <Tabs items={TABS.map(([k, label]) => [k, label] as [string, string])} value={tab} onChange={setTab} />
      {groups.map((g) => (
        <React.Fragment key={g}>
          {g ? <Label>{g}</Label> : null}
          {list.filter((r) => (r.group ?? '') === g).map((r) => {
            const lock = !FREE.includes(r.key) && !pro
            return (
              <Card key={r.key} pad={14} onPress={() => open(r)}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15.5, fontWeight: '700', color: lock ? T.muted : T.ink }}>{r.name}</Text>
                    <Text style={{ fontSize: 12.5, color: T.muted, marginTop: 2 }} numberOfLines={2}>{r.blurb}</Text>
                  </View>
                  {lock ? <Icon name="Lock" size={14} colour={T.muted} /> : (
                    <View style={{ backgroundColor: T.soft, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, ...lift.tile }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: T.ink }}>{r.minutes} min</Text>
                    </View>
                  )}
                </View>
              </Card>
            )
          })}
        </React.Fragment>
      ))}
      {!pro ? <><Locked text="Warm-ups and mobility are free. Corrective days for sore spots with the upgrade." /><UpgradeCard onPress={() => upgrade()} /></> : null}
      <BigLink />
    </Screen>
  )
}

function Player({ routine }: { routine: Routine }) {
  const nav = useNav()
  const [, setDone] = useStore<string[]>('daysDone', [])
  const [i, setI] = useState(0)
  const t = useCountdown(() => next())
  const m = routine.moves[i]
  const finish = () => { setDone((d) => [...new Set([...d, dayKey()])].slice(-120)); nav.pop() }
  function next() { t.stop(); if (i + 1 >= routine.moves.length) setI(routine.moves.length); else setI(i + 1) }
  if (i >= routine.moves.length) {
    return (
      <Screen>
        <View style={{ alignItems: 'center', gap: 10, paddingTop: 40 }}>
          <Tali pose="celebrate" h={120} />
          <Text style={{ fontSize: 26, fontWeight: '800', color: T.ink }}>{routine.name}, done</Text>
          <P muted>{routine.moves.length} moves</P>
        </View>
        <Button title="Done" onPress={finish} />
      </Screen>
    )
  }
  return (
    <Screen>
      <Back title={routine.name} sub={`Move ${i + 1} of ${routine.moves.length}`} />
      <View style={{ height: 6, borderRadius: 3, backgroundColor: tint(C, 0.15) }}>
        <View style={{ width: `${(i / routine.moves.length) * 100}%`, height: 6, borderRadius: 3, backgroundColor: C }} />
      </View>
      <Card style={{ gap: 10 }}>
        <Text style={{ fontSize: 26, fontWeight: '800', color: T.ink }}>{m.name}</Text>
        <Text style={{ fontSize: 17, fontWeight: '800', color: C }}>{m.amount}</Text>
        <P style={{ fontSize: 16, lineHeight: 24 }}>{m.how}</P>
      </Card>
      {m.secs ? (
        <View style={{ alignItems: 'center', justifyContent: 'center', height: 230 }}>
          <View style={{ position: 'absolute' }}><Ring size={210} stroke={12} value={t.active ? t.left / t.total : 1} /></View>
          <Text style={{ fontSize: 60, fontWeight: '800', color: T.ink, fontVariant: ['tabular-nums'] }}>{clock(t.active ? t.left : m.secs)}</Text>
        </View>
      ) : null}
      {m.secs && !t.active ? <Button title="Start" icon="Play" onPress={() => t.start(m.secs!)} /> : null}
      <Button title={i + 1 === routine.moves.length ? 'Finish' : 'Next move'} ghost={!!m.secs && !t.active} onPress={next} />
      {i + 1 < routine.moves.length ? <P muted style={{ textAlign: 'center' }}>Next: {routine.moves[i + 1].name}</P> : null}
    </Screen>
  )
}
