// src/UpdateGate.tsx: instant updates, copied from the main apps (livewell components/UpdateGate.tsx).
// ADDED (6 Dec 2026, Taj): the micro apps downloaded a phone update on one open and only used it on the
// next, so fixes looked like they had not gone out. Now, the same as Totality, Training and Nutrition:
//  - On open: if there is a newer update, show "Updating <app>" with Tali, download it and restart into it.
//    Tali stays up for at least 3 seconds. If the check or download takes too long (bad signal), the app
//    opens as it is and Expo keeps downloading in the background for the next open.
//  - Coming back after 10 minutes or more away: check quietly, then offer Restart in a small banner. It
//    never restarts on its own then, in case someone is halfway through a workout.
//  - Does nothing on web, in development, or when updates are switched off.
import React, { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, AppState, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import * as Updates from 'expo-updates'
import { C, T, Tali } from './kit'
import { APP } from './variant'

const CHECK_MS = 5000
const OPEN_DOWNLOAD_MS = 8000
const MIN_SHOW_MS = 3000
const RESUME_AFTER_MS = 10 * 60 * 1000

let checkedThisLaunch = false

function withTimeout<X>(p: Promise<X>, ms: number): Promise<X> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms)
    p.then((v) => { clearTimeout(t); resolve(v) }, (e) => { clearTimeout(t); reject(e) })
  })
}

const enabled = () => Platform.OS !== 'web' && !__DEV__ && Updates.isEnabled

export default function UpdateGate() {
  const [phase, setPhase] = useState<'idle' | 'updating' | 'ready'>('idle')
  const backgroundedAt = useRef<number | null>(null)
  const busy = useRef(false)
  const name = APP.short

  async function run(onOpen: boolean) {
    if (!enabled() || busy.current) return
    busy.current = true
    let shownAt = 0
    try {
      const check = await withTimeout(Updates.checkForUpdateAsync(), CHECK_MS)
      if (!check.isAvailable) return
      if (onOpen) { shownAt = Date.now(); setPhase('updating') }
      const res = await withTimeout(Updates.fetchUpdateAsync(), onOpen ? OPEN_DOWNLOAD_MS : 120000)
      if (!res.isNew) { setPhase('idle'); return }
      if (onOpen) {
        const wait = MIN_SHOW_MS - (Date.now() - shownAt)
        if (wait > 0) await new Promise((r) => setTimeout(r, wait))
        await Updates.reloadAsync()
      } else setPhase('ready')
    } catch {
      setPhase((p) => (p === 'updating' ? 'idle' : p))
    } finally {
      busy.current = false
    }
  }

  useEffect(() => {
    if (!checkedThisLaunch) { checkedThisLaunch = true; void run(true) }
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') backgroundedAt.current = Date.now()
      if (state === 'active' && backgroundedAt.current && Date.now() - backgroundedAt.current >= RESUME_AFTER_MS) {
        backgroundedAt.current = null
        void run(false)
      }
    })
    return () => sub.remove()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (phase === 'updating') {
    return (
      <View style={[StyleSheet.absoluteFill, s.screen]} accessibilityLiveRegion="polite" accessibilityLabel={`Updating ${name}`}>
        <Tali pose="wave" h={120} />
        <Text style={s.title}>Updating {name}</Text>
        <Text style={s.sub}>Getting you the newest version.{'\n'}This only takes a few seconds.</Text>
        <ActivityIndicator color={C} style={{ marginTop: 22 }} />
      </View>
    )
  }
  if (phase === 'ready') {
    return (
      <View style={s.bannerWrap} pointerEvents="box-none">
        <View style={s.banner}>
          <Tali pose="idle" h={34} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.bannerTitle}>A new version of {name} is ready</Text>
            <Text style={s.bannerSub}>Restart now, or it updates next time you open it.</Text>
          </View>
          <TouchableOpacity onPress={() => setPhase('idle')} hitSlop={8} accessibilityRole="button" style={s.laterBtn}>
            <Text style={s.laterText}>Later</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => { Updates.reloadAsync().catch(() => setPhase('idle')) }} accessibilityRole="button" style={[s.restartBtn, { backgroundColor: C }]}>
            <Text style={s.restartText}>Restart</Text>
          </TouchableOpacity>
        </View>
      </View>
    )
  }
  return null
}

const s = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: T.bg, zIndex: 100, elevation: 100 },
  title: { marginTop: 18, fontSize: 22, fontWeight: '800', color: T.ink, textAlign: 'center' },
  sub: { marginTop: 8, fontSize: 15, lineHeight: 21, color: '#6B6B6B', textAlign: 'center' },
  bannerWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 12, paddingBottom: Platform.OS === 'ios' ? 40 : 28, zIndex: 100 },
  banner: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 12,
    shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 8,
  },
  bannerTitle: { fontSize: 13.5, fontWeight: '800', color: T.ink },
  bannerSub: { fontSize: 12, color: '#6B6B6B', marginTop: 2 },
  laterBtn: { paddingHorizontal: 6, paddingVertical: 8 },
  laterText: { fontSize: 13, fontWeight: '700', color: '#6B6B6B' },
  restartBtn: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 },
  restartText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
})
