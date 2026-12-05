// Sleep Sounds. The same sound engine and sounds as Totality's sleep sounds (src/lib/sleep.ts).
// Free: every scene and every timer. Upgrade: make and save your own mixes (Taj, 5 Dec 2026).
import React, { useEffect, useState } from 'react'
import { Platform, Text, TouchableOpacity, View } from 'react-native'
import {
  CATEGORIES, SCENES, SOUNDS, TIMERS, isSaved, loadPrefs, mixName, pause, playMix, removeMix, resume, saveMix, setTimer, soundsIn, stop, timeLeft, toggleLive, useSleep,
  type CategoryId,
} from '../lib/sleep'
import { BigLink, Button, C, Card, Chip, Header, Icon, Label, Locked, ON, P, Row, Screen, Settings, T, TINT, Tali, UpgradeCard, lift, usePro, useNav, useUpgrade } from './shared'

const FREE_SCENES = ['tin_roof', 'campfire_sea', 'brown', 'storm', 'bush_night', 'fan'] // every scene is free (Taj, 5 Dec 2026)
const SCENE_ICON: Record<string, any> = { tin_roof: 'CloudRain', campfire_sea: 'Flame', brown: 'AudioLines', storm: 'CloudLightning', bush_night: 'TreePine', fan: 'Fan' }
const CAT_ICON: Record<CategoryId, any> = { noise: 'AudioLines', rain: 'CloudRain', wind: 'Wind', water: 'Waves', fire: 'Flame', night: 'Moon', hum: 'Fan' }

export default function Sleep() {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const s = useSleep()
  const [cat, setCat] = useState<CategoryId | null>(null)
  useEffect(() => { loadPrefs('device') }, [])
  const playing = s.status === 'playing'
  const title = mixName(s.picks) ?? s.picks.map((p) => SOUNDS.find((x) => x.id === p.id)?.name).filter(Boolean).join(' + ')
  const left = timeLeft(s)
  const label = (t: { minutes: number | null; label: string }) => t.label.replace(' min', '').replace(' hour', ' hr').replace('Until morning', 'All night')
  return (
    <Screen>
      <Header title="Sleep sounds" onSettings={() => nav.push(<Settings />)} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: TINT, borderRadius: 14, padding: 14 }}>
        <Tali pose={playing ? 'idle' : 'wave'} h={52} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink }}>One tap and I'll play you to sleep</Text>
          <Text style={{ fontSize: 12.5, color: T.muted, marginTop: 2 }}>Rain, fire, brown noise and more. I'll fade it out so it doesn't wake you.</Text>
        </View>
      </View>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <TouchableOpacity onPress={playing ? pause : s.status === 'paused' ? resume : () => playMix((SCENES.find((x) => x.id === FREE_SCENES[0]) ?? SCENES[0]).picks)}
            accessibilityRole="button" accessibilityLabel={playing ? 'Pause' : 'Play'}
            style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: C, alignItems: 'center', justifyContent: 'center', ...lift.button(C) }}>
            <Icon name={playing ? 'Pause' : 'Play'} size={24} colour={ON} fill={ON} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 10.5, fontWeight: '800', letterSpacing: 1.5, color: C }}>{playing ? 'PLAYING NOW' : s.status === 'paused' ? 'PAUSED' : 'TAP TO PLAY'}</Text>
            <Text style={{ fontSize: 17, fontWeight: '700', color: T.ink }} numberOfLines={1}>{title || 'Rain on a tin roof'}</Text>
            <Text style={{ fontSize: 12.5, color: T.muted }}>{left ? `${left} left, then a slow fade` : s.timerMinutes ? `${s.timerMinutes} minutes, then a slow fade` : 'Plays until morning'}</Text>
          </View>
          {playing || s.status === 'paused' ? <TouchableOpacity onPress={stop} hitSlop={10} accessibilityLabel="Stop"><Icon name="X" size={20} colour={T.muted} /></TouchableOpacity> : null}
        </View>
      </Card>
      <Label>Tap a scene</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {SCENES.map((sc) => {
          const free = FREE_SCENES.includes(sc.id) || pro
          const on = mixName(s.picks) === sc.name && playing
          return (
            <TouchableOpacity key={sc.id} activeOpacity={0.85} onPress={() => (free ? playMix(sc.picks) : upgrade())}
              style={{ width: '48.4%', backgroundColor: T.card, borderRadius: 14, padding: 14, gap: 8, borderWidth: 1.5, borderColor: on ? C : 'transparent', ...lift.card }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: TINT, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={SCENE_ICON[sc.id] ?? 'Moon'} size={17} colour={C} />
                </View>
                {free ? null : <Icon name="Lock" size={14} colour={T.muted} />}
              </View>
              <View>
                <Text style={{ color: free ? T.ink : T.muted, fontWeight: '700', fontSize: 14.5 }}>{sc.name}</Text>
                <Text style={{ color: T.muted, fontSize: 12 }} numberOfLines={1}>{sc.picks.map((p) => SOUNDS.find((x) => x.id === p.id)?.name).filter(Boolean).join(' + ')}</Text>
              </View>
            </TouchableOpacity>
          )
        })}
      </View>
      <Label>Your mixes</Label>
      {pro && s.saved.length ? (
        <Card pad={6}>
          {s.saved.map((m, i) => (
            <Row key={m.id} last={i === s.saved.length - 1} onPress={() => playMix(m.picks)} style={{ paddingHorizontal: 12 }}>
              <Icon name="Play" size={16} colour={C} fill={C} />
              <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: T.ink }} numberOfLines={1}>{m.name}</Text>
              <TouchableOpacity onPress={() => removeMix(m.id)} hitSlop={10} accessibilityLabel={`Remove ${m.name}`}><Icon name="X" size={16} colour={T.muted} /></TouchableOpacity>
            </Row>
          ))}
        </Card>
      ) : null}
      {cat && pro ? (
        <Card>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
            {CATEGORIES.map((c) => <Chip key={c.id} text={c.name} on={cat === c.id} onPress={() => setCat(c.id)} />)}
          </View>
          {soundsIn(cat).map((snd, i, a) => {
            const on = s.picks.some((p) => p.id === snd.id)
            return (
              <Row key={snd.id} last={i === a.length - 1} onPress={() => toggleLive(snd.id)}>
                <Icon name={CAT_ICON[cat]} size={18} colour={C} />
                <View style={{ flex: 1 }}><Text style={{ color: T.ink, fontWeight: '700' }}>{snd.name}</Text><Text style={{ color: T.muted, fontSize: 12.5 }}>{snd.sub}</Text></View>
                {on ? <Icon name="Check" size={18} colour={C} /> : <Icon name="Plus" size={18} colour={T.muted} />}
              </Row>
            )
          })}
          {s.picks.length && !isSaved(s.picks) ? <View style={{ marginTop: 10 }}><Button title="Save this mix" small onPress={saveMix} /></View> : null}
        </Card>
      ) : (
        <>
          <P muted style={{ fontSize: 13 }}>Pick up to two sounds and set each one's level.</P>
          <Button title="Make your own" icon={pro ? 'AudioLines' : 'Lock'} ghost onPress={() => (pro ? setCat(CATEGORIES[0].id) : upgrade())} />
        </>
      )}
      <Label>How long</Label>
      <Card pad={6}>
        <View style={{ flexDirection: 'row' }}>
          {TIMERS.map((t) => {
            const lock = false
            const on = s.timerMinutes === t.minutes
            return (
              <TouchableOpacity key={t.label} onPress={() => (lock ? upgrade() : setTimer(t.minutes))} accessibilityRole="button" accessibilityState={{ selected: on }}
                style={{ flex: 1, paddingVertical: 9, borderRadius: 8, alignItems: 'center', backgroundColor: on ? C : 'transparent' }}>
                <Text style={{ fontSize: 12.5, fontWeight: on ? '700' : '500', color: on ? ON : lock ? T.muted : T.ink }} numberOfLines={1}>{label(t)}</Text>
              </TouchableOpacity>
            )
          })}
        </View>
      </Card>
      {Platform.OS !== 'web' ? <P muted style={{ textAlign: 'center', fontSize: 13 }}>Keeps playing with the screen off.</P> : null}
      {!pro ? <><Locked text="Every scene and timer is free. Make your own mix with the upgrade." /><UpgradeCard onPress={() => upgrade()} /></> : null}
      <BigLink />
    </Screen>
  )
}
