// src/tour.tsx: the little first-open tour in every micro app.
// ADDED (12 Dec 2026, Taj: "All 27 apps are meant to have the little tours"). The same tour the main apps
// show the first time you open a tab (livewell components/ui/TabTour.tsx): a few steps with Tali, Next and
// Skip, each one pointing at a real spot on the screen. A screen marks a spot with <Spot name="...">. If a
// spot isn't on screen when its step comes up, the step still shows, without the outline.
// Shown once per phone, straight after the welcome and setup ('toured' in src/store.ts). The steps for
// each app are in src/tours.ts. Settings has "Show the tour again".
import AsyncStorage from '@react-native-async-storage/async-storage'
import React, { useEffect, useState } from 'react'
import { Dimensions, Modal, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { C, T, Tali, lift, type TaliPose, useNav } from './kit'
import { hasSpot, measureSpot, type Rect } from './spots'
import { setValue } from './store'
import { TOURS } from './tours'
import { APP_ID, IS_REVIEW } from './variant'

export type TourStep = { title: string; text: string; spot?: string; pose?: TaliPose }

// ── Seen once per phone ──────────────────────────────────────────────────────
const KEY = 'toured'
const subs = new Set<() => void>()
let replay = false
/** Settings: "Show the tour again". */
export function showTourAgain() { replay = true; subs.forEach((f) => f()) }

function useTourVisible(): [boolean, () => void] {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const again = () => { if (replay) { replay = false; setShow(true) } }
    subs.add(again)
    // The review build (screens for checking) only shows it when asked for with ?tour=1.
    if (IS_REVIEW) {
      const q = Platform.OS === 'web' && typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('tour') : null
      setShow(q === '1')
    } else {
      AsyncStorage.getItem(`micro:${APP_ID}:${KEY}`).then((v) => setShow(v == null)).catch(() => {})
    }
    return () => { subs.delete(again) }
  }, [])
  return [show, () => { setValue(KEY, true); setShow(false) }]
}

const PAD = 6
const DIM = 'rgba(20,18,18,0.55)'

/** Mounted once over the app's main screen (app/index.tsx). */
export function Tour() {
  const steps = TOURS[APP_ID] ?? []
  const [visible, finish] = useTourVisible()
  const { depth } = useNav()
  const insets = useSafeAreaInsets()
  const [i, setI] = useState(0)
  const [rect, setRect] = useState<Rect | null>(null)
  const step = steps[Math.min(i, steps.length - 1)]

  useEffect(() => { if (visible) setI(0) }, [visible])

  // Wait for the main screen. The plan apps open on "Let's set up your plan", and the tour is about the
  // screen after it, so it holds until the first spot it points at is there.
  const first = steps.find((x) => x.spot)?.spot
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!visible) { setReady(false); return }
    if (!first) { setReady(true); return }
    const check = () => { if (hasSpot(first)) { setReady(true); clearInterval(t) } }
    const t = setInterval(check, 400)
    check()
    return () => clearInterval(t)
  }, [visible, first])

  // Measure the step's spot. Only outline it when it's on screen.
  useEffect(() => {
    if (!visible || !step?.spot) { setRect(null); return }
    let alive = true
    const t = setTimeout(() => {
      measureSpot(step.spot as string).then((r) => {
        const { height: H, width: W } = Dimensions.get('window')
        // A tall spot that starts on screen and runs off the bottom (a long exercise list) is outlined as far as the screen goes.
        const startsOn = r && r.y >= insets.top && (r.y + r.height <= H - 8 || r.y <= H * 0.6) && r.x >= 0 && r.x + r.width <= W + 1
        if (alive) setRect(startsOn ? { ...r, height: Math.min(r.height, H - 14 - r.y) } : null)
      })
    }, 300)
    return () => { alive = false; clearTimeout(t) }
  }, [visible, i, step?.spot, insets.top])

  // FIX (30 Dec 2026): "Save your history" at the end of setup opens the sign up form, and the tour then opened
  // on top of it and covered it until it was skipped. The tour waits until they are back on the main screen.
  if (!visible || !ready || !step || depth > 0) return null
  const last = i >= steps.length - 1
  const { height: H, width: W } = Dimensions.get('window')
  const hole = rect ? { x: Math.max(4, rect.x - PAD), y: Math.max(insets.top, rect.y - PAD), w: Math.min(W - 8, rect.width + PAD * 2), h: rect.height + PAD * 2 } : null
  // The card sits at the bottom unless the outlined spot is in the bottom half.
  const cardTop = !!hole && hole.y + hole.h / 2 > H / 2

  return (
    <Modal visible transparent animationType="fade" onRequestClose={finish} statusBarTranslucent>
      <View style={StyleSheet.absoluteFill}>
        {hole ? (<>
          <View style={[s.dim, { top: 0, left: 0, right: 0, height: hole.y }]} />
          <View style={[s.dim, { top: hole.y + hole.h, left: 0, right: 0, bottom: 0 }]} />
          <View style={[s.dim, { top: hole.y, left: 0, width: hole.x, height: hole.h }]} />
          <View style={[s.dim, { top: hole.y, left: hole.x + hole.w, right: 0, height: hole.h }]} />
          <View pointerEvents="none" style={[s.ring, { top: hole.y, left: hole.x, width: hole.w, height: hole.h }]} />
        </>) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: DIM }]} />
        )}

        <View style={[s.cardWrap, cardTop ? { top: insets.top + 12 } : { bottom: insets.bottom + 16 }]}>
          <View style={s.card} accessibilityViewIsModal>
            <View style={s.head}>
              <Tali pose={step.pose ?? (i === 0 ? 'wave' : last ? 'thumbs' : 'point')} h={62} />
              <View style={{ flex: 1 }}>
                <Text style={s.count}>{`${i + 1} of ${steps.length}`}</Text>
                <Text style={s.title} accessibilityRole="header">{step.title}</Text>
              </View>
            </View>
            <Text style={s.text}>{step.text}</Text>
            <View style={s.foot}>
              <View style={s.dots}>
                {steps.map((_, n) => <View key={n} style={[s.dot, { backgroundColor: n === i ? C : T.line }]} />)}
              </View>
              {!last ? (
                <TouchableOpacity onPress={finish} hitSlop={10} accessibilityRole="button" accessibilityLabel="Skip the tour">
                  <Text style={s.skip}>Skip</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity onPress={() => (last ? finish() : setI(i + 1))} style={s.next} activeOpacity={0.85} accessibilityRole="button">
                <Text style={s.nextText}>{last ? 'Got it' : 'Next'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  )
}

const s = StyleSheet.create({
  dim: { position: 'absolute', backgroundColor: DIM },
  ring: { position: 'absolute', borderWidth: 3, borderRadius: 14, borderColor: C },
  cardWrap: { position: 'absolute', left: 0, right: 0, paddingHorizontal: 14, alignItems: 'center' },
  card: { width: '100%', maxWidth: 520, backgroundColor: T.card, borderRadius: 20, padding: 18, ...lift.card },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  count: { fontSize: 12, fontWeight: '700', color: T.muted },
  title: { fontSize: 18, fontWeight: '800', color: T.ink, marginTop: 2 },
  text: { fontSize: 15, color: T.ink, lineHeight: 22 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 16 },
  dots: { flex: 1, flexDirection: 'row', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  skip: { fontSize: 15, fontWeight: '700', color: T.muted },
  next: { borderRadius: 12, paddingVertical: 11, paddingHorizontal: 22, backgroundColor: C },
  nextText: { fontSize: 15, fontWeight: '800', color: '#fff' },
})
