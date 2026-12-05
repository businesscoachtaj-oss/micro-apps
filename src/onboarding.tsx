// src/onboarding.tsx: the first open of every micro app.
// ADDED (5 Dec 2026, Taj): a welcome with Tali and what the app does, one setup question for the apps that
// have a goal to set, then "Save your history" (a Totality account), which can be skipped. Shown once per
// phone; 'onboarded' is kept on the phone like everything else (src/store.ts).
import AsyncStorage from '@react-native-async-storage/async-storage'
import React, { useEffect, useRef, useState } from 'react'
import { Animated, Easing, Platform, ScrollView, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ACCOUNTS_ON } from './account'
import { BIG } from './apps'
import { SignIn } from './common'
import { AppIcon, BrandMark, Button, C, Field, Icon, ON, Stepper, T, TINT, Tali, type TaliPose, lift, tint, useNav } from './kit'
import { setValue } from './store'
import { APP, APP_ID, IS_REVIEW } from './variant'
import { WELCOME } from './welcome'

const KEY = 'onboarded'

/** null while the phone is checked, then whether to show onboarding. */
export function useNeedsOnboarding(): [boolean | null, () => void] {
  const [need, setNeed] = useState<boolean | null>(null)
  useEffect(() => {
    // The review build (screens for checking) only shows it when asked for with ?onboard=1.
    if (IS_REVIEW) {
      const q = Platform.OS === 'web' && typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('onboard') : null
      setNeed(q === '1')
      return
    }
    AsyncStorage.getItem(`micro:${APP_ID}:${KEY}`).then((v) => setNeed(v == null)).catch(() => setNeed(false))
  }, [])
  return [need, () => { setValue(KEY, true); setNeed(false) }]
}

// ── One setup question, for the apps with a goal ──────────────────────────────
type Pick = { label: string; sub?: string; value: unknown }
type Setup =
  | { kind: 'pick'; key: string; title: string; sub: string; options: Pick[]; initial: unknown }
  | { kind: 'number'; key: string; title: string; sub: string; initial: number; step: number; min: number; suffix: string }
  | { kind: 'protein' }

const SETUP: Record<string, Setup> = {
  water: {
    kind: 'pick', key: 'goal', title: 'How much water a day?', sub: 'You can change it any time in Settings.', initial: 2500,
    options: [
      { label: '2,000 ml', sub: 'About 8 glasses', value: 2000 },
      { label: '2,500 ml', sub: 'A good place to start', value: 2500 },
      { label: '3,000 ml', sub: 'If you train or sweat a lot', value: 3000 },
      { label: '3,500 ml', sub: 'Hot days and long sessions', value: 3500 },
    ],
  },
  steps: {
    kind: 'pick', key: 'goal', title: 'Your daily step goal', sub: 'You can change it any time in Settings.', initial: 10000,
    options: [
      { label: '6,000 steps', value: 6000 },
      { label: '8,000 steps', value: 8000 },
      { label: '10,000 steps', value: 10000 },
      { label: '12,000 steps', value: 12000 },
    ],
  },
  fasting: {
    kind: 'pick', key: 'plan', title: 'Pick your fasting plan', sub: 'Hours fasting, then hours eating. You can change it any time.', initial: { fast: 16 },
    options: [
      { label: '13:11', sub: 'A gentle start', value: { fast: 13 } },
      { label: '14:10', sub: 'A step up', value: { fast: 14 } },
      { label: '16:8', sub: 'The most popular', value: { fast: 16 } },
    ],
  },
  body: { kind: 'number', key: 'heightCm', title: 'How tall are you?', sub: 'It works out your BMI from your weight.', initial: 170, step: 1, min: 120, suffix: 'cm' },
  protein: { kind: 'protein' },
}

// ── Tali, gently moving (every Tali in the apps moves; Taj, 12 Nov 2026) ──────
function MovingTali({ pose, h }: { pose: TaliPose; h: number }) {
  const y = useRef(new Animated.Value(0)).current
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(y, { toValue: -6, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(y, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' }),
    ]))
    loop.start()
    return () => loop.stop()
  }, [])
  return <Animated.View style={{ transform: [{ translateY: y }], alignItems: 'center' }}><Tali pose={pose} h={h} /></Animated.View>
}


function Dots({ count, at }: { count: number; at: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center' }} accessibilityLabel={`Step ${at + 1} of ${count}`}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={{ width: i === at ? 20 : 7, height: 7, borderRadius: 4, backgroundColor: i === at ? C : tint(C, 0.25) }} />
      ))}
    </View>
  )
}

function Page({ children, footer, step, steps }: { children: React.ReactNode; footer: React.ReactNode; step: number; steps: number }) {
  const insets = useSafeAreaInsets()
  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 22, paddingTop: Math.max(insets.top, 20) + 24, paddingBottom: 24, gap: 16, flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <Dots count={steps} at={step} />
        {children}
      </ScrollView>
      <View style={{ paddingHorizontal: 22, paddingTop: 10, paddingBottom: insets.bottom + 18, gap: 10 }}>{footer}</View>
    </View>
  )
}

function Option({ label, sub, on, onPress }: { label: string; sub?: string; on: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} accessibilityRole="radio" accessibilityState={{ selected: on }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 14, backgroundColor: on ? TINT : T.card, borderWidth: 1.5, borderColor: on ? C : 'transparent', ...lift.card }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, fontWeight: '800', color: T.ink }}>{label}</Text>
        {sub ? <Text style={{ fontSize: 13, color: T.muted, marginTop: 2 }}>{sub}</Text> : null}
      </View>
      <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: on ? C : '#D6D3D1', alignItems: 'center', justifyContent: 'center' }}>
        {on ? <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: C }} /> : null}
      </View>
    </TouchableOpacity>
  )
}

export function Onboarding({ onDone }: { onDone: () => void }) {
  const nav = useNav()
  const setup = SETUP[APP.id]
  const steps = 1 + (setup ? 1 : 0) + (ACCOUNTS_ON ? 1 : 0)
  const [step, setStep] = useState(0)
  const [choice, setChoice] = useState<unknown>(setup && setup.kind !== 'protein' ? setup.initial : null)
  const [weight, setWeight] = useState('')
  const [proteinGoal, setProteinGoal] = useState(150)
  const short = useWindowDimensions().height < 700
  const finish = () => onDone()
  const next = () => (step + 1 >= steps ? finish() : setStep(step + 1))
  const freeList = (APP as any).free as string[] | null | undefined

  // 1. Welcome, laid out like Training's (livewell app/training/welcome.tsx): the mark, TOTALITY, the app's
  // name and one line, four points, then Tali by the button.
  // CHANGED (6 Dec 2026, Taj): was Tali and one sentence ("lazy" next to the main apps).
  if (step === 0) {
    const w = WELCOME[APP.id]
    const points = w?.points ?? (freeList ?? []).slice(0, 4).map((f) => ['Check', f, ''] as const)
    return (
      <Page step={0} steps={steps} footer={
        <View>
          <View style={{ position: 'absolute', right: 6, top: -92 }}><MovingTali pose="wave" h={90} /></View>
          <Button title="Get started" onPress={next} />
          <Text style={{ fontSize: 13, color: T.muted, fontWeight: '600', textAlign: 'center', marginTop: 12 }}>Free to use. No account needed.</Text>
        </View>
      }>
        <View style={{ alignItems: 'center', marginTop: short ? 0 : 8 }}>
          <BrandMark size={short ? 64 : 84} />
          <Text style={{ fontSize: 13, fontWeight: '800', letterSpacing: 4, color: C, marginTop: 12 }}>TOTALITY</Text>
          <Text style={{ fontSize: short ? 30 : 36, fontWeight: '800', color: T.ink, marginTop: 2, textAlign: 'center' }} accessibilityRole="header">{APP.short}</Text>
          <Text style={{ fontSize: short ? 14 : 16, fontWeight: '600', color: T.muted, textAlign: 'center', marginTop: 8, lineHeight: 22, paddingHorizontal: 8 }}>{w?.tag ?? `${APP.sub}.`}</Text>
        </View>
        <View style={{ marginTop: short ? 6 : 14, gap: short ? 10 : 16 }}>
          {points.map(([icon, title, line]) => (
            <View key={title} style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
              <View style={{ width: short ? 38 : 44, height: short ? 38 : 44, borderRadius: 12, backgroundColor: TINT, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={icon as any} size={22} colour={C} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: '800', color: T.ink }}>{title}</Text>
                {line && !short ? <Text style={{ fontSize: 13, fontWeight: '500', color: T.muted, lineHeight: 18, marginTop: 1 }}>{line}</Text> : null}
              </View>
            </View>
          ))}
        </View>
      </Page>
    )
  }

  // 2. Setup, for the apps with a goal
  if (setup && step === 1) {
    const save = () => {
      if (setup.kind === 'protein') setValue('goal', proteinGoal)
      else setValue(setup.key, choice)
      next()
    }
    if (setup.kind === 'protein') {
      const w = Number(weight)
      const suggest = w > 30 ? Math.round((w * 1.8) / 5) * 5 : null
      return (
        <Page step={1} steps={steps} footer={<><Button title="Next" onPress={save} /><TouchableOpacity onPress={next} style={{ alignItems: 'center', paddingVertical: 6 }}><Text style={{ fontSize: 15, fontWeight: '700', color: T.muted }}>Skip</Text></TouchableOpacity></>}>
          <MovingTali pose="point" h={110} />
          <Text style={{ fontSize: 24, fontWeight: '800', color: T.ink, textAlign: 'center' }} accessibilityRole="header">Your daily protein goal</Text>
          <Text style={{ fontSize: 15, color: T.muted, textAlign: 'center', lineHeight: 21 }}>Put in your weight and I'll work it out. Around 1.8g for each kg suits most people who lift.</Text>
          <Field label="Your weight" value={weight} onChange={(v) => { setWeight(v); const n = Number(v); if (n > 30) setProteinGoal(Math.round((n * 1.8) / 5) * 5) }} numeric suffix="kg" placeholder="80" />
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Stepper value={proteinGoal} step={5} min={40} suffix="g" onChange={setProteinGoal} />
            <Text style={{ fontSize: 13, color: T.muted }}>{suggest ? `${suggest}g a day for ${w} kg` : 'You can change it any time in Settings.'}</Text>
          </View>
        </Page>
      )
    }
    return (
      <Page step={1} steps={steps} footer={<><Button title="Next" onPress={save} /><TouchableOpacity onPress={next} style={{ alignItems: 'center', paddingVertical: 6 }}><Text style={{ fontSize: 15, fontWeight: '700', color: T.muted }}>Skip</Text></TouchableOpacity></>}>
        <MovingTali pose="point" h={110} />
        <Text style={{ fontSize: 24, fontWeight: '800', color: T.ink, textAlign: 'center' }} accessibilityRole="header">{setup.title}</Text>
        <Text style={{ fontSize: 15, color: T.muted, textAlign: 'center', lineHeight: 21 }}>{setup.sub}</Text>
        {setup.kind === 'pick'
          ? setup.options.map((o) => <Option key={o.label} label={o.label} sub={o.sub} on={JSON.stringify(choice) === JSON.stringify(o.value)} onPress={() => setChoice(o.value)} />)
          : <View style={{ alignItems: 'center', marginTop: 8 }}><Stepper value={Number(choice)} step={setup.step} min={setup.min} suffix={setup.suffix} onChange={setChoice} /></View>}
      </Page>
    )
  }

  // 3. Save your history (can be skipped)
  return (
    <Page step={steps - 1} steps={steps} footer={<>
      <Button title="Save your history" onPress={() => { finish(); nav.push(<SignIn />) }} />
      <TouchableOpacity onPress={finish} style={{ alignItems: 'center', paddingVertical: 6 }} accessibilityRole="button"><Text style={{ fontSize: 15, fontWeight: '700', color: T.muted }}>Skip for now</Text></TouchableOpacity>
    </>}>
      {/* CHANGED (6 Dec 2026, Taj): laid out like the welcome, with what an account does, not one paragraph. */}
      <View style={{ alignItems: 'center', gap: 10, marginTop: short ? 0 : 10 }}>
        <MovingTali pose="thumbs" h={short ? 96 : 130} />
        <Text style={{ fontSize: 26, fontWeight: '800', color: T.ink, textAlign: 'center' }} accessibilityRole="header">Keep your history safe</Text>
        <Text style={{ fontSize: 15, fontWeight: '600', color: T.muted, textAlign: 'center', lineHeight: 21 }}>Everything saves on this phone already. A free Totality account adds:</Text>
      </View>
      <View style={{ gap: short ? 10 : 16, marginTop: short ? 4 : 10 }}>
        {([
          ['Shield', 'Safe if you change phones', 'Sign in on a new phone and it is all there.'],
          ['Repeat', `There in ${BIG[APP.big].name} too`, 'One account works in every Totality app.'],
          ['User', 'Free, no card', 'An email and a password, nothing else.'],
        ] as const).map(([icon, title, line]) => (
          <View key={title} style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
            <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: TINT, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={22} colour={C} /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: T.ink }}>{title}</Text>
              <Text style={{ fontSize: 13, fontWeight: '500', color: T.muted, lineHeight: 18, marginTop: 1 }}>{line}</Text>
            </View>
          </View>
        ))}
      </View>
      <Text style={{ fontSize: 13, color: T.muted, textAlign: 'center', marginTop: 6 }}>You can do it any time later in Settings.</Text>
    </Page>
  )
}
