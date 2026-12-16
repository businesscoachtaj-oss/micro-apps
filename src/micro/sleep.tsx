// Sleep Sounds. CHANGED (5 Dec 2026, Taj: the micro apps keep the main apps' standards, and Sleep is all
// free, mixes included): a copy of Totality Training's sleep sounds (livewell app/(client)/sleep.tsx) on the
// same sound engine (src/lib/sleep.ts). Three views of one screen, as in Training: the front page (Tali's
// card, last night's mix, the six scenes, your mixes, Make your own, How long and the fade switch), the
// player (dark, because it is used in bed with the lights off: the moon, the time left, your mix with a
// level for each sound, Add a sound, Save this mix, volume, how long, +15, pause and stop), and Make your own.
import React, { useEffect, useRef, useState } from 'react'
import { Spot } from '../spots'
import { BackHandler, Platform, ScrollView, Switch, Text, TouchableOpacity, View, type LayoutChangeEvent } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  CATEGORIES, MAX_PICKS, SCENES, SOUNDS, TIMERS, extend, fadeFactor, isSaved, loadPrefs, mixName, pause, playMix, removeMix, resume,
  saveMix, setFade, setLevel, setTimer, setVolume, soundsIn, start, stop, stopPreview, timeLeft, toggleLive, useSleep,
  type CategoryId, type SoundId,
} from '../lib/sleep'
import { Back, BigLink, C, Header, Icon, LIGHT, Screen, Settings, T, TINT, Tali, lift, useNav } from './shared'

const NIGHT = '#272626'
const MUTED = '#8A8A8A'
const BORDER = '#E5E5E5'
const SCENE_ICON: Record<string, any> = { tin_roof: 'CloudRain', campfire_sea: 'Flame', brown: 'AudioWaveform', storm: 'CloudLightning', bush_night: 'TreePine', fan: 'Fan' }
const CAT_ICON: Record<CategoryId, any> = { noise: 'AudioWaveform', rain: 'CloudRain', wind: 'Wind', water: 'Droplets', fire: 'Flame', night: 'Moon', hum: 'Fan' }
const soundName = (id: SoundId) => SOUNDS.find((x) => x.id === id)?.name ?? ''

function Slider({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const width = useRef(1)
  const setFrom = (x: number) => onChange(Math.max(0, Math.min(1, x / width.current)))
  return (
    <View onLayout={(e: LayoutChangeEvent) => { width.current = e.nativeEvent.layout.width || 1 }}
      onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true}
      onResponderGrant={(e) => setFrom(e.nativeEvent.locationX)} onResponderMove={(e) => setFrom(e.nativeEvent.locationX)}
      style={{ paddingVertical: 12 }} accessibilityRole="adjustable" accessibilityValue={{ now: Math.round(value * 100), min: 0, max: 100 }}>
      <View style={{ height: 4, borderRadius: 2, backgroundColor: 'rgba(128,128,128,0.3)' }} pointerEvents="none">
        <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 2, backgroundColor: LIGHT, width: `${value * 100}%` }} />
        <View style={{ position: 'absolute', top: -6, width: 16, height: 16, marginLeft: -8, borderRadius: 8, backgroundColor: '#fff', borderWidth: 1, borderColor: 'rgba(0,0,0,0.12)', left: `${value * 100}%` }} />
      </View>
    </View>
  )
}

function TimerRow({ minutes, dark }: { minutes: number | null; dark?: boolean }) {
  return (
    <View style={[{ flexDirection: 'row', backgroundColor: T.card, borderRadius: 12, padding: 4, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card },
      dark && { backgroundColor: 'rgba(255,255,255,0.08)', borderColor: 'rgba(255,255,255,0.14)', shadowOpacity: 0, elevation: 0 }]}>
      {TIMERS.map((t) => {
        const on = minutes === t.minutes
        const label = t.minutes === null ? 'All night' : t.minutes === 60 ? '1 hr' : String(t.minutes)
        return (
          <TouchableOpacity key={t.label} onPress={() => setTimer(t.minutes)} activeOpacity={0.8} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={t.label}
            style={{ flex: 1, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? (dark ? '#fff' : C) : 'transparent' }}>
            <Text style={{ fontSize: 13, fontWeight: '800', color: on ? (dark ? NIGHT : '#fff') : dark ? 'rgba(255,255,255,0.7)' : MUTED }} numberOfLines={1}>{label}</Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

const label = { fontSize: 11, fontWeight: '800', color: MUTED, textTransform: 'uppercase', letterSpacing: 1.5, marginTop: 6, marginBottom: -4, marginLeft: 2 } as const
const nightLabel = { color: 'rgba(255,255,255,0.5)', fontSize: 11, fontWeight: '800', letterSpacing: 1.5 } as const
const listCard = { backgroundColor: T.card, borderRadius: 14, paddingHorizontal: 14, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card } as const

export default function Sleep() {
  const nav = useNav()
  const s = useSleep()
  const insets = useSafeAreaInsets()
  const [view, setView] = useState<'home' | 'build'>('home')
  const [showPlayer, setShowPlayer] = useState(true)
  const [cat, setCat] = useState<CategoryId>('noise')
  useEffect(() => { void loadPrefs('device') }, [])
  useEffect(() => () => stopPreview(), [])
  // Make your own is a view inside this screen, not a pushed screen, so back has to bring the home view back itself.
  useEffect(() => {
    if (view !== 'build' || Platform.OS !== 'android') return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setView('home'); return true })
    return () => sub.remove()
  }, [view])
  const playing = s.status !== 'idle'
  const prev = useRef(s.status)
  useEffect(() => { if (prev.current === 'idle' && s.status !== 'idle') setShowPlayer(true); prev.current = s.status }, [s.status])
  const title = mixName(s.picks) ?? s.picks.map((p) => soundName(p.id)).filter(Boolean).join(' + ')
  const left = timeLeft(s)
  const fading = s.fade && s.endsAt ? fadeFactor(s) < 1 : false
  const saved = isSaved(s.picks)
  const timerText = s.timerMinutes ? `${s.timerMinutes} minutes${s.fade ? ', then a slow fade' : ''}` : 'Plays all night'

  // The player. Dark, for bed.
  if (playing && showPlayer && view === 'home') {
    return (
      <View style={{ flex: 1, backgroundColor: NIGHT, paddingTop: Math.max(insets.top, 20) }}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 16 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <TouchableOpacity onPress={() => setShowPlayer(false)} hitSlop={12} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessibilityRole="button" accessibilityLabel="Back to sounds">
              <Icon name="ArrowLeft" size={20} colour={LIGHT} />
              <Text style={{ color: LIGHT, fontSize: 15, fontWeight: '700' }}>Sounds</Text>
            </TouchableOpacity>
            <Icon name="Moon" size={18} colour="rgba(255,255,255,0.5)" />
          </View>
          <View style={{ height: 190, alignItems: 'center', justifyContent: 'center', marginTop: 8 }}>
            <View style={{ position: 'absolute', width: 168, height: 168, borderRadius: 84, borderWidth: 1, borderColor: 'rgba(255,233,184,0.4)' }} />
            <View style={{ width: 146, height: 146, borderRadius: 73, backgroundColor: '#F6D699', alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden', shadowColor: '#FFE9B8', shadowOpacity: 0.7, shadowRadius: 40, shadowOffset: { width: 0, height: 0 } }}>
              <View style={{ marginBottom: -6 }}><Tali pose="sleep" h={92} /></View>
            </View>
            <Text style={{ position: 'absolute', color: 'rgba(255,255,255,0.6)', fontWeight: '800', top: 6, right: 86, fontSize: 18 }}>Z</Text>
            <Text style={{ position: 'absolute', color: 'rgba(255,255,255,0.6)', fontWeight: '800', top: 26, right: 72, fontSize: 13 }}>z</Text>
          </View>
          <Text style={{ color: '#fff', fontSize: 48, fontWeight: '800', textAlign: 'center', letterSpacing: -1 }}>{left ?? '∞'}</Text>
          <Text style={{ color: 'rgba(255,255,255,0.65)', fontSize: 13, textAlign: 'center', marginTop: 2 }}>{s.status === 'paused' ? 'Paused' : left ? (fading ? 'Fading out now' : s.fade ? 'left, then a slow fade' : 'left') : 'Until you stop it'}</Text>
          <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800', textAlign: 'center', marginTop: 8 }}>{title}</Text>
          <View style={{ marginTop: 16, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', borderRadius: 16, padding: 14 }}>
            <Text style={nightLabel}>YOUR MIX</Text>
            {s.picks.map((p) => (
              <View key={p.id} style={{ marginTop: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}>{soundName(p.id)}</Text>
                  {s.picks.length > 1 ? (
                    <TouchableOpacity onPress={() => void toggleLive(p.id)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Take ${soundName(p.id)} out`}>
                      <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12, fontWeight: '700' }}>Take out</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
                <Slider value={p.level} onChange={(v) => setLevel(p.id, v)} />
              </View>
            ))}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
              <TouchableOpacity onPress={() => setView('build')} activeOpacity={0.8} accessibilityRole="button"
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 13, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', backgroundColor: 'rgba(255,255,255,0.08)' }}>
                <Icon name="Plus" size={15} colour="#fff" />
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>{s.picks.length < MAX_PICKS ? 'Add a sound' : 'Swap a sound'}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={saveMix} activeOpacity={0.8} accessibilityRole="button" accessibilityState={{ selected: saved }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 13, borderRadius: 999, borderWidth: 1, borderColor: saved ? LIGHT : 'rgba(255,255,255,0.2)', backgroundColor: saved ? LIGHT : 'rgba(255,255,255,0.08)' }}>
                <Icon name="Heart" size={14} colour={saved ? NIGHT : '#fff'} />
                <Text style={{ color: saved ? NIGHT : '#fff', fontSize: 13, fontWeight: '700' }}>{saved ? 'Saved' : 'Save this mix'}</Text>
              </TouchableOpacity>
            </View>
          </View>
          <Text style={[nightLabel, { marginTop: 18 }]}>VOLUME</Text>
          <Slider value={s.volume} onChange={setVolume} />
          <Text style={[nightLabel, { marginTop: 8, marginBottom: 8 }]}>HOW LONG</Text>
          <TimerRow minutes={s.timerMinutes} dark />
        </ScrollView>
        <View style={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 28, marginTop: 12 }}>
            <TouchableOpacity onPress={() => extend(15)} accessibilityRole="button" accessibilityLabel="Add 15 minutes"
              style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 14, fontWeight: '700' }}>+15</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => (s.status === 'paused' ? resume() : pause())} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={s.status === 'paused' ? 'Resume' : 'Pause'}
              style={{ width: 74, height: 74, borderRadius: 37, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={s.status === 'paused' ? 'Play' : 'Pause'} size={28} colour={NIGHT} fill={NIGHT} />
            </TouchableOpacity>
            <TouchableOpacity onPress={stop} accessibilityRole="button" accessibilityLabel="Stop"
              style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="X" size={18} colour="rgba(255,255,255,0.75)" />
            </TouchableOpacity>
          </View>
          <Text style={{ color: 'rgba(255,255,255,0.55)', fontSize: 12, textAlign: 'center', marginTop: 8 }}>{Platform.OS === 'web' ? 'Keep this tab open. Sound stops if the browser is closed.' : 'Keeps playing with the screen off.'}</Text>
        </View>
      </View>
    )
  }

  // Make your own: tap a sound and it joins the mix and plays. Tap it again and it leaves.
  if (view === 'build') {
    return (
      <Screen>
        <Back title="Make your own" onBack={() => setView('home')} />
        <Text style={{ fontSize: 13, color: MUTED, fontWeight: '500' }}>Tap a sound to hear it. Pick up to {MAX_PICKS}.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {CATEGORIES.map((c) => {
            const on = c.id === cat
            return (
              <TouchableOpacity key={c.id} onPress={() => setCat(c.id)} activeOpacity={0.8} accessibilityRole="tab" accessibilityState={{ selected: on }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9, paddingHorizontal: 14, borderRadius: 999, backgroundColor: on ? C : T.card, borderWidth: 1, borderColor: on ? C : 'rgba(39,38,38,0.06)', ...lift.tile }}>
                <Icon name={CAT_ICON[c.id]} size={16} colour={on ? '#fff' : C} />
                <Text style={{ fontSize: 13, fontWeight: '700', color: on ? '#fff' : T.ink }}>{c.name}</Text>
              </TouchableOpacity>
            )
          })}
        </View>
        <View style={listCard}>
          {soundsIn(cat).map((snd, i) => {
            const on = s.picks.some((p) => p.id === snd.id)
            return (
              <TouchableOpacity key={snd.id} onPress={() => void toggleLive(snd.id)} activeOpacity={0.7} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: BORDER }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink }} numberOfLines={1}>{snd.name}</Text>
                  <Text style={{ fontSize: 12, color: MUTED, marginTop: 2, fontWeight: '500' }} numberOfLines={1}>{on ? 'Playing now. Tap to take it out.' : snd.sub}</Text>
                </View>
                <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: on ? C : BORDER, backgroundColor: on ? C : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  {on ? <Icon name="Volume2" size={14} colour="#fff" /> : null}
                </View>
              </TouchableOpacity>
            )
          })}
        </View>
        {playing && s.picks.length ? (
          <View style={[listCard, { paddingVertical: 12 }]}>
            <Text style={{ fontSize: 10, fontWeight: '800', color: C, letterSpacing: 1, marginBottom: 2 }}>PLAYING NOW</Text>
            {s.picks.map((p) => (
              <View key={p.id}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink }}>{soundName(p.id)}</Text>
                  <Text style={{ fontSize: 12, color: MUTED }}>{Math.round(p.level * 100)}%</Text>
                </View>
                <Slider value={p.level} onChange={(v) => setLevel(p.id, v)} />
              </View>
            ))}
          </View>
        ) : null}
        <TouchableOpacity disabled={!playing} onPress={() => { setView('home'); setShowPlayer(true) }} activeOpacity={0.85} accessibilityRole="button"
          style={{ height: 50, borderRadius: 12, backgroundColor: C, alignItems: 'center', justifyContent: 'center', opacity: playing ? 1 : 0.5, ...lift.button(C) }}>
          <Text style={{ color: '#fff', fontSize: 15, fontWeight: '800' }}>{playing ? 'That sounds right' : 'Tap a sound to begin'}</Text>
        </TouchableOpacity>
      </Screen>
    )
  }

  // The front page.
  return (
    <Screen>
      <Header title="Sleep sounds" onSettings={() => nav.push(<Settings />)} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: TINT, borderRadius: 16, padding: 12, ...lift.tile }}>
        <Tali pose="head" h={50} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink }}>One tap and I'll play you to sleep</Text>
          <Text style={{ fontSize: 12, color: MUTED, marginTop: 2, lineHeight: 17 }}>Rain, fire, brown noise and more. I'll fade it out so it doesn't wake you.</Text>
        </View>
      </View>
      <Spot name="main"><TouchableOpacity onPress={() => (playing ? setShowPlayer(true) : void start())} disabled={!playing && !s.picks.length} activeOpacity={0.85} accessibilityRole="button"
        accessibilityLabel={playing ? 'Open the player' : `Play last night's mix: ${title}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: T.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card }}>
        <View style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: C, alignItems: 'center', justifyContent: 'center', ...lift.button(C) }}>
          <Icon name={playing ? 'Volume2' : 'Play'} size={24} colour="#fff" fill={playing ? undefined : '#fff'} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 10, fontWeight: '800', color: C, letterSpacing: 1, marginBottom: 2 }}>{playing ? (s.status === 'paused' ? 'PAUSED' : 'NOW PLAYING') : "LAST NIGHT'S MIX"}</Text>
          <Text style={{ fontSize: 17, fontWeight: '800', color: T.ink, marginBottom: 2 }} numberOfLines={1}>{title || 'Rain on a tin roof'}</Text>
          <Text style={{ fontSize: 13, color: MUTED, fontWeight: '500' }}>{playing ? `${left ? `${left} left` : 'Until you stop it'}. Tap to open the player.` : timerText}</Text>
        </View>
      </TouchableOpacity></Spot>

      <Text style={label}>Tap a scene</Text>
      <Spot name="scenes"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {SCENES.map((sc) => (
          <TouchableOpacity key={sc.id} onPress={() => void playMix(sc.picks)} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={`Play ${sc.name}`}
            style={{ flexBasis: '45%', flexGrow: 1, backgroundColor: T.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card }}>
            <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: TINT, alignItems: 'center', justifyContent: 'center' }}><Icon name={SCENE_ICON[sc.id] ?? 'Moon'} size={22} colour={C} /></View>
            <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink, marginTop: 10 }} numberOfLines={2}>{sc.name}</Text>
            <Text style={{ fontSize: 12, color: MUTED, marginTop: 2, fontWeight: '500' }} numberOfLines={1}>{sc.picks.length > 1 ? sc.picks.map((p) => soundName(p.id)).join(' + ') : SOUNDS.find((x) => x.id === sc.picks[0].id)?.sub}</Text>
          </TouchableOpacity>
        ))}
      </View></Spot>

      <Text style={label}>Your mixes</Text>
      {s.saved.length ? (
        <View style={listCard}>
          {s.saved.map((m, i) => (
            <TouchableOpacity key={m.id} onPress={() => void playMix(m.picks)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={`Play ${m.name}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: BORDER }}>
              <Icon name="Heart" size={16} colour={C} fill={C} />
              <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: T.ink }} numberOfLines={1}>{m.name}</Text>
              <TouchableOpacity onPress={() => removeMix(m.id)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Remove ${m.name}`}><Icon name="X" size={17} colour={MUTED} /></TouchableOpacity>
            </TouchableOpacity>
          ))}
        </View>
      ) : <Text style={{ fontSize: 13, color: MUTED, fontWeight: '500' }}>Tap Save this mix on the player and it lands here.</Text>}
      <TouchableOpacity onPress={() => setView('build')} activeOpacity={0.8} accessibilityRole="button"
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: 12, borderWidth: 1.5, borderColor: C, backgroundColor: T.card }}>
        <Icon name="SlidersHorizontal" size={18} colour={C} />
        <Text style={{ fontSize: 15, fontWeight: '800', color: C }}>Make your own</Text>
      </TouchableOpacity>

      <Text style={label}>How long</Text>
      <TimerRow minutes={s.timerMinutes} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 32 }}>
        <Text style={{ fontSize: 13, color: MUTED, fontWeight: '500' }}>{s.timerMinutes ? 'Gets quieter for the last 5 minutes' : 'Plays until you stop it'}</Text>
        {s.timerMinutes ? <Switch value={s.fade} onValueChange={setFade} trackColor={{ true: C, false: '#D1D5DB' }} thumbColor="#fff" {...({ activeThumbColor: '#fff' } as object)} /> : null}
      </View>
    </Screen>
  )
}
