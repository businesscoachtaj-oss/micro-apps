// src/engine/rest.tsx: the rest timer between sets. A copy of Training's rest timer (livewell
// app/(client)/session/[id].tsx, "Rest Timer Bottom Sheet") so it looks and works the same: a white
// sheet that slides up from the bottom, a thin progress bar, REST, the big countdown, the 1m 90s 2m 3m
// 4m presets and Skip. When it reaches 0 it turns green, plays the sound and closes itself.
// (Taj, 5 Dec 2026: "why isn't it just like the timer in training".)
import React, { useEffect, useRef, useState } from 'react'
import { Animated, Platform, Text, TouchableOpacity, View } from 'react-native'
import { C, T, TINT } from '../kit'
import { useCountdown } from './countdown'

export const TIMER_PRESETS = [60, 90, 120, 180, 240]
const SUCCESS = '#2ECC71' // colours.success in the main apps
const useNative = Platform.OS !== 'web'

export const formatTimer = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
export const formatPreset = (s: number) => (s % 60 === 0 ? `${s / 60}m` : `${s}s`)
/** "1m 15s", "2m", "45s": how the main app writes a rest on the exercise card. */
export const formatRest = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}m${s % 60 ? ` ${s % 60}s` : ''}` : `${s}s`)

/** The rest timer's state. start() opens the sheet; it closes itself 1.5 s after reaching 0. */
export function useRestTimer(onFinished?: () => void) {
  const [visible, setVisible] = useState(false)
  const [duration, setDuration] = useState(90)
  const [finished, setFinished] = useState(false)
  const after = useRef(onFinished)
  after.current = onFinished
  const close = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cd = useCountdown(() => {
    setFinished(true)
    close.current = setTimeout(() => { setVisible(false); setFinished(false); after.current?.() }, 1500)
  })
  useEffect(() => () => { if (close.current) clearTimeout(close.current) }, [])
  return {
    visible, duration, finished,
    seconds: finished ? 0 : cd.left,
    start(sec = 90) {
      if (close.current) clearTimeout(close.current)
      setFinished(false); setDuration(sec); setVisible(true); cd.start(sec)
    },
    skip() {
      if (close.current) clearTimeout(close.current)
      cd.stop(); setVisible(false); setFinished(false); after.current?.()
    },
  }
}

export function RestSheet({ timer }: { timer: ReturnType<typeof useRestTimer> }) {
  const slide = useRef(new Animated.Value(300)).current
  useEffect(() => {
    if (timer.visible) { slide.setValue(300); Animated.spring(slide, { toValue: 0, useNativeDriver: useNative, tension: 65, friction: 11 }).start() }
  }, [timer.visible])
  if (!timer.visible) return null
  const pct = timer.duration > 0 ? (timer.seconds / timer.duration) * 100 : 0
  return (
    <Animated.View style={{
      position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: T.card, borderTopLeftRadius: 24, borderTopRightRadius: 24,
      paddingHorizontal: 24, paddingTop: 16, paddingBottom: 36, alignItems: 'center',
      shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.12, shadowRadius: 16, elevation: 16,
      transform: [{ translateY: slide }],
    }}>
      <View style={{ width: '100%', height: 4, backgroundColor: '#E5E5E5', borderRadius: 2, overflow: 'hidden', marginBottom: 20 }}>
        <View style={{ height: 4, backgroundColor: C, borderRadius: 2, width: `${pct}%` as any }} />
      </View>
      <Text style={{ fontSize: 11, fontWeight: '700', color: T.muted, letterSpacing: 3, marginBottom: 8 }}>REST</Text>
      <Text style={{ fontSize: 72, fontWeight: '800', color: timer.finished ? SUCCESS : C, marginBottom: 24, fontVariant: ['tabular-nums'] }}>
        {formatTimer(timer.seconds)}
      </Text>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 20 }}>
        {TIMER_PRESETS.map((p) => {
          const on = timer.duration === p
          return (
            <TouchableOpacity key={p} onPress={() => timer.start(p)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={`Rest ${formatPreset(p)}`}
              style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, borderColor: on ? C : '#E5E5E5', backgroundColor: on ? TINT : 'transparent' }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: on ? C : T.muted }}>{formatPreset(p)}</Text>
            </TouchableOpacity>
          )
        })}
      </View>
      <TouchableOpacity onPress={timer.skip} activeOpacity={0.7} style={{ paddingVertical: 8, paddingHorizontal: 24 }} accessibilityRole="button" accessibilityLabel="Skip rest">
        <Text style={{ fontSize: 14, fontWeight: '600', color: T.muted }}>Skip</Text>
      </TouchableOpacity>
    </Animated.View>
  )
}
