// src/kit.tsx: the shared look for all 20 apps. Totality's warm grey and white cards, Tali, and each
// app's own colour. Light screens only (Taj, 5 Dec 2026: no black backgrounds).
import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import {
  Animated, BackHandler, Image, Linking, Platform, ScrollView, Text, TextInput, TouchableOpacity, View,
  type TextStyle, type ViewStyle,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Path, Rect } from 'react-native-svg'
import * as I from './icons'
import { BIG, FAMILY, priceFor } from './apps'
import { Spot } from './spots'
import { APP } from './variant'

// Same values as the main apps (livewell constants/colours.ts and constants/elevation.ts), so a feature
// looks the same here as it does in Totality, Training or Nutrition (Taj, 5 Dec 2026).
export const T = { bg: '#F2F1EF', card: '#FFFFFF', ink: '#272626', muted: '#A0A0A0', line: '#EDEDED', soft: '#F6F5F3', track: '#E8E7E4' }
const F = FAMILY[APP.family]
export const C = F.primary
export const LIGHT = F.light
export const DARK = F.dark
export const TINT = F.tint

export function onColour(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
  return lum > 0.66 ? '#1B1B1B' : '#FFFFFF'
}
export const ON = onColour(C)
export const tint = (hex: string, a: number) => hex + Math.round(a * 255).toString(16).padStart(2, '0')

const ink = T.ink
export const lift = {
  card: { shadowColor: ink, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 3 },
  tile: { shadowColor: ink, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 2, elevation: 1 },
  button: (colour: string) => ({ shadowColor: colour, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.28, shadowRadius: 8, elevation: 4 }),
  bar: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 2 },
} as const

export function Icon({ name, size = 20, colour = T.ink, fill }: { name: keyof typeof I; size?: number; colour?: string; fill?: string }) {
  const Comp = (I as any)[name] ?? I.Circle
  return <Comp size={size} color={colour} strokeWidth={2} fill={fill ?? 'none'} />
}

const TALI = {
  idle: require('../assets/tali/tali_idle.png'),
  wave: require('../assets/tali/tali_wave.png'),
  thumbs: require('../assets/tali/tali_thumbs.png'),
  celebrate: require('../assets/tali/tali_celebrate.png'),
  point: require('../assets/tali/tali_point.png'),
  cook: require('../assets/tali/tali_cook.png'),
  head: require('../assets/tali/tali_head.png'), // Tali's head, for her tips (as in the main apps)
  sleep: require('../assets/tali/tali_sleep.png'), // eyes closed, on the sleep sounds player (Training's TaliAvatar pose sleep)
}
export type TaliPose = keyof typeof TALI
export function Tali({ pose = 'idle', h = 64 }: { pose?: TaliPose; h?: number }) {
  if (pose === 'head') return <Image source={TALI.head} style={{ width: h, height: h, resizeMode: 'contain' }} />
  return <Image source={TALI[pose]} style={{ width: (h * 300) / 430, height: h, resizeMode: 'contain' }} />
}

// ── In-app screens (each app is small, so a simple stack is enough) ─────────────
type Nav = { push: (el: React.ReactElement) => void; pop: () => void; depth: number }
const NavCtx = createContext<Nav>({ push: () => {}, pop: () => {}, depth: 0 })
export const useNav = () => useContext(NavCtx)

export function NavRoot({ children }: { children: React.ReactNode }) {
  const [stack, setStack] = useState<React.ReactElement[]>([])
  const nav: Nav = { push: (el) => setStack((s) => [...s, el]), pop: () => setStack((s) => s.slice(0, -1)), depth: stack.length }
  useEffect(() => {
    if (Platform.OS !== 'android') return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (stack.length) { nav.pop(); return true } return false })
    return () => sub.remove()
  }, [stack.length])
  return (
    <NavCtx.Provider value={nav}>
      <View style={{ flex: 1 }}>
        {children}
        {stack.map((el, i) => (
          // CHANGED (6 Dec 2026): above the screen under it, top bar included (the fixed bar has elevation on Android).
          <View key={i} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: T.bg, zIndex: 10 + i, elevation: 10 + i }}>{el}</View>
        ))}
      </View>
    </NavCtx.Provider>
  )
}

const PAD = 18
const topPad = (top: number) => Math.max(top, 20) + 12

// CHANGED (6 Dec 2026, Taj): the top bar stays put and shrinks as you scroll, the same as the main apps'
// CollapsibleHeader (livewell components/ui/CollapsibleHeader.tsx: 60 of scroll, ring to 0.7, title to
// 0.82, padding halves). Before, the bar scrolled away with the page.
const SHRINK = 60
const BarCtx = createContext<{ fixed: boolean; y: Animated.Value | null }>({ fixed: false, y: null })

export function Screen({ children, scroll = true, pad = PAD }: { children: React.ReactNode; scroll?: boolean; pad?: number }) {
  const insets = useSafeAreaInsets()
  const y = useRef(new Animated.Value(0)).current
  const kids = React.Children.toArray(children)
  const first = kids[0]
  const top = React.isValidElement(first) && (first.type === Header || first.type === Back) ? (first as React.ReactElement<any>) : null
  if (!top) {
    const style = { paddingHorizontal: pad, paddingTop: topPad(insets.top), paddingBottom: insets.bottom + 40, gap: 14 }
    if (!scroll) return <View style={[{ flex: 1, backgroundColor: T.bg }, style]}>{children}</View>
    return (
      <ScrollView style={{ flex: 1, backgroundColor: T.bg }} contentContainerStyle={style} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    )
  }
  // The bar sits above the scrolling part. A Header's status line stays with the page and scrolls.
  const sub: string | undefined = top.type === Header ? top.props.sub : undefined
  const bar = top.type === Header ? <Header {...top.props} sub={undefined} /> : top
  const style = { paddingHorizontal: pad, paddingTop: 14, paddingBottom: insets.bottom + 40, gap: 14 }
  const body = [sub ? <SubLine key="__sub" text={sub} /> : null, ...kids.slice(1)]
  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <BarCtx.Provider value={{ fixed: true, y: scroll ? y : null }}>{bar}</BarCtx.Provider>
      {scroll ? (
        <Animated.ScrollView style={{ flex: 1 }} contentContainerStyle={style} keyboardShouldPersistTaps="handled" scrollEventThrottle={16}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y } } }], { useNativeDriver: false })}>
          {body}
        </Animated.ScrollView>
      ) : <View style={[{ flex: 1 }, style]}>{body}</View>}
    </View>
  )
}

function SubLine({ text }: { text: string }) {
  return <Text style={{ fontSize: 13.5, color: T.muted, marginTop: -2, marginBottom: -4 }}>{text}</Text>
}

export function AppIcon({ size = 40, colour = C, icon = APP.icon }: { size?: number; colour?: string; icon?: string }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.24, backgroundColor: colour, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon as any} size={size * 0.52} colour={onColour(colour)} />
    </View>
  )
}

/** The ring in the top left of every main app screen, in this app's colour. */
export function RingMark({ size = 38 }: { size?: number }) {
  const sw = size * 0.09, r = (size - sw) / 2 - 1
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, ...lift.button(C) }}>
      <Svg width={size} height={size}><Circle cx={size / 2} cy={size / 2} r={r} stroke={C} strokeWidth={sw} fill="#fff" /></Svg>
      {/* CHANGED (12 Dec 2026, Taj: "wrong logo"): the ring was empty. It now holds the app's own symbol, like its icon. */}
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={APP.icon as any} size={size * 0.46} colour={C} />
      </View>
    </View>
  )
}

/** The app's mark, as on its store icon: a ring in the app's colour with the app's icon inside, glowing like
 * Training's icon_glow on its welcome. */
export function BrandMark({ size }: { size: number }) {
  const sw = size * 0.085, r = size / 2 - sw / 2 - 2
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center',
      shadowColor: C, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 18, elevation: 8 }}>
      <View style={{ position: 'absolute' }}>
        <Svg width={size} height={size}><Circle cx={size / 2} cy={size / 2} r={r} stroke={C} strokeWidth={sw} fill="#fff" /></Svg>
      </View>
      <View style={{ zIndex: 1 }}><Icon name={APP.icon as any} size={size * 0.4} colour={C} /></View>
    </View>
  )
}


/** The white bar across the top, like the main apps' header. */
// Above a Screen it stays put and shrinks as the page scrolls (Screen passes the scroll in). Anywhere else
// (the workout screen's own sticky header) it sits in the page as before.
function TopBar({ left, title, right, shrinkLeft }: { left: React.ReactNode; title: React.ReactNode; right?: React.ReactNode; shrinkLeft?: boolean }) {
  const insets = useSafeAreaInsets()
  const { fixed, y } = useContext(BarCtx)
  const base = Math.max(insets.top, 20)
  const at = (a: number, b: number): any => (y ? y.interpolate({ inputRange: [0, SHRINK], outputRange: [a, b], extrapolate: 'clamp' }) : a)
  return (
    <Animated.View style={{ ...(fixed ? { zIndex: 2 } : { marginHorizontal: -PAD, marginTop: -topPad(insets.top) }),
      paddingTop: at(base + 8, base + 4), paddingBottom: at(12, 6), paddingHorizontal: 20,
      backgroundColor: T.card, flexDirection: 'row', alignItems: 'center', gap: 12, ...lift.bar }}>
      {shrinkLeft ? <Animated.View style={{ transform: [{ scale: at(1, 0.7) }] }}>{left}</Animated.View> : left}
      <Animated.View style={{ flex: 1, minWidth: 0, transformOrigin: 'left center', transform: [{ scale: at(1, 0.82) }] }}>{title}</Animated.View>
      {right}
    </Animated.View>
  )
}
const titleStyle: TextStyle = { fontSize: 21, fontWeight: '600', color: T.ink, letterSpacing: 1.2 }

/** Top of every main screen: the ring, the app's name, "by Totality", and settings. A status line sits under the bar. */
export function Header({ title, sub, right, onSettings }: { title: string; sub?: string; right?: React.ReactNode; onSettings?: () => void }) {
  return (
    <>
      <TopBar
        shrinkLeft
        left={<RingMark />}
        title={<>
          <Text style={titleStyle} numberOfLines={1}>{title}</Text>
          <Text style={{ fontSize: 10.5, fontWeight: '800', letterSpacing: 2, color: C, marginTop: 1 }}>BY TOTALITY</Text>
        </>}
        right={right || onSettings ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            {right ? <Spot name="action">{right}</Spot> : null}
            {onSettings ? (
              <Spot name="settings">
                <TouchableOpacity onPress={onSettings} hitSlop={12} accessibilityRole="button" accessibilityLabel="Settings">
                  <Icon name="Settings" size={22} colour={T.ink} />
                </TouchableOpacity>
              </Spot>
            ) : null}
          </View>
        ) : null}
      />
      {sub ? <SubLine text={sub} /> : null}
    </>
  )
}

/** Top of a pushed screen: back arrow and a title, like Hydration or Off day in the main apps. */
export function Back({ title, sub, right, onBack }: { title: string; sub?: string; right?: React.ReactNode; onBack?: () => void }) {
  const nav = useNav()
  return (
    <TopBar
      left={
        <TouchableOpacity onPress={onBack ?? nav.pop} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back" style={{ marginLeft: -4 }}>
          <Icon name="ArrowLeft" size={24} colour={T.ink} />
        </TouchableOpacity>
      }
      title={<>
        <Text style={titleStyle} numberOfLines={1}>{title}</Text>
        {sub ? <Text style={{ fontSize: 12.5, color: T.muted, marginTop: 1 }} numberOfLines={1}>{sub}</Text> : null}
      </>}
      right={right}
    />
  )
}

export function Card({ children, style, pad = 16, onPress }: { children: React.ReactNode; style?: ViewStyle; pad?: number; onPress?: () => void }) {
  const s: ViewStyle = { backgroundColor: T.card, borderRadius: 14, padding: pad, ...lift.card }
  if (onPress) return <TouchableOpacity activeOpacity={0.85} onPress={onPress} style={[s, style]}>{children}</TouchableOpacity>
  return <View style={[s, style]}>{children}</View>
}

/** The coloured card at the top of some apps, like "Choose from a template" in Training. */
export function Hero({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[{ backgroundColor: C, borderRadius: 14, padding: 18, ...lift.button(C) }, style]}>{children}</View>
}

/** The small grey capitals above a group ("TODAY", "LAST 7 DAYS"). */
export function Label({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  return <Text style={[{ fontSize: 11, fontWeight: '700', letterSpacing: 1.2, color: T.muted, textTransform: 'uppercase', marginTop: 4, marginBottom: -6 }, style]}>{children}</Text>
}

/** A grey box inside a card for one number (macros, totals). */
export function Tile({ value, label, colour = T.ink, style }: { value: string; label: string; colour?: string; style?: ViewStyle }) {
  return (
    <View style={[{ flex: 1, backgroundColor: T.soft, borderRadius: 10, paddingVertical: 9, alignItems: 'center', ...lift.tile }, style]}>
      <Text style={{ fontSize: 15, fontWeight: '700', color: colour }}>{value}</Text>
      <Text style={{ fontSize: 10.5, color: T.muted, marginTop: 1 }}>{label}</Text>
    </View>
  )
}

/** The grey switch with a white pill, like Warm-ups / Mobility / Correctives on Off day. */
/** brand: a white card with the chosen tab filled in the app's colour, like Photos / Measures / Weight on My Progress. */
export function Tabs<K extends string>({ items, value, onChange, locked, brand }: { items: [K, string][]; value: K; onChange: (k: K) => void; locked?: (k: K) => boolean; brand?: boolean }) {
  return (
    <Spot name="tabs">
    <View style={{ flexDirection: 'row', backgroundColor: brand ? T.card : T.track, borderRadius: 10, padding: brand ? 4 : 3, ...(brand ? lift.card : {}) }}>
      {items.map(([k, label]) => {
        const on = k === value
        return (
          <TouchableOpacity key={k} onPress={() => onChange(k)} activeOpacity={0.8} accessibilityRole="tab" accessibilityState={{ selected: on }}
            style={{ flex: label.length > 12 ? 1.35 : 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 4, backgroundColor: on ? (brand ? C : T.card) : 'transparent', ...(on ? (brand ? lift.button(C) : lift.tile) : {}) }}>
            {locked?.(k) ? <Icon name="Lock" size={11} colour={on && brand ? ON : T.muted} /> : null}
            <Text style={{ fontSize: 13, fontWeight: on ? '700' : '500', color: on ? (brand ? ON : T.ink) : brand ? T.ink : T.muted }} numberOfLines={1}>{label}</Text>
          </TouchableOpacity>
        )
      })}
    </View>
    </Spot>
  )
}

export function H({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  return <Text style={[{ fontSize: 16, fontWeight: '700', color: T.ink, marginBottom: 8 }, style]}>{children}</Text>
}
export function P({ children, muted, style }: { children: React.ReactNode; muted?: boolean; style?: TextStyle }) {
  return <Text style={[{ fontSize: 14.5, color: muted ? T.muted : T.ink, lineHeight: 21 }, style]}>{children}</Text>
}

export function Row({ children, style, onPress, last }: { children: React.ReactNode; style?: ViewStyle; onPress?: () => void; last?: boolean }) {
  const s: ViewStyle = { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: last ? 0 : 1, borderColor: T.line }
  if (onPress) return <TouchableOpacity activeOpacity={0.7} onPress={onPress} style={[s, style]}>{children}</TouchableOpacity>
  return <View style={[s, style]}>{children}</View>
}

/** Primary and secondary buttons, the same as the main apps (filled with a glow, or white with a coloured edge). */
export function Button({ title, icon, onPress, ghost, colour = C, disabled, small }: { title: string; icon?: keyof typeof I; onPress?: () => void; ghost?: boolean; colour?: string; disabled?: boolean; small?: boolean }) {
  const fg = ghost ? colour : onColour(colour)
  return (
    <TouchableOpacity activeOpacity={0.8} onPress={onPress} disabled={disabled} accessibilityRole="button"
      style={{ backgroundColor: ghost ? T.card : colour, borderWidth: ghost ? 1.5 : 0, borderColor: colour, opacity: disabled ? 0.6 : 1,
        borderRadius: 12, paddingVertical: small ? 10 : 14, paddingHorizontal: 18, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8,
        ...(ghost || disabled ? {} : lift.button(colour)) }}>
      {icon ? <Icon name={icon} size={17} colour={fg} /> : null}
      <Text style={{ color: fg, fontWeight: '600', fontSize: small ? 14 : 15, letterSpacing: 0.6 }}>{title}</Text>
    </TouchableOpacity>
  )
}

/** Quick picks, like + 250 ml in Hydration. Filled when chosen. */
export function Chip({ text, on, onPress, locked }: { text: string; on?: boolean; onPress?: () => void; locked?: boolean }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8} accessibilityRole="button" accessibilityState={{ selected: !!on }}
      style={{ paddingHorizontal: 13, paddingVertical: 8, borderRadius: 10, backgroundColor: on ? C : TINT, borderWidth: 1, borderColor: on ? C : tint(C, 0.18), flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      {locked ? <Icon name="Lock" size={12} colour={on ? ON : C} /> : null}
      <Text style={{ fontSize: 13.5, fontWeight: '600', color: on ? ON : C }}>{text}</Text>
    </TouchableOpacity>
  )
}

export function Locked({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4 }}>
      <Icon name="Lock" size={14} colour={T.muted} />
      <Text style={{ fontSize: 13, color: T.muted, flex: 1 }}>{text}</Text>
    </View>
  )
}

export function Field({ label, value, onChange, placeholder, numeric, suffix, autoFocus, style }: {
  label?: string; value: string; onChange: (v: string) => void; placeholder?: string; numeric?: boolean; suffix?: string; autoFocus?: boolean; style?: ViewStyle
}) {
  return (
    <View style={style}>
      {label ? <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase', color: T.muted, marginBottom: 6 }}>{label}</Text> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: T.card, borderRadius: 10, borderWidth: 1, borderColor: '#E8E8E8', paddingHorizontal: 12 }}>
        <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={T.muted} autoFocus={autoFocus}
          keyboardType={numeric ? 'decimal-pad' : 'default'} accessibilityLabel={label ?? placeholder}
          style={{ flex: 1, fontSize: 16, color: T.ink, paddingVertical: 12 }} />
        {suffix ? <Text style={{ color: T.muted, fontSize: 15 }}>{suffix}</Text> : null}
      </View>
    </View>
  )
}

export function Stepper({ value, onChange, step = 1, min = 0, suffix }: { value: number; onChange: (v: number) => void; step?: number; min?: number; suffix?: string }) {
  const b = (n: number, icon: 'Minus' | 'Plus') => (
    <TouchableOpacity onPress={() => onChange(Math.max(min, Math.round((value + n) * 100) / 100))} accessibilityRole="button" accessibilityLabel={icon === 'Plus' ? 'More' : 'Less'}
      style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: TINT, borderWidth: 1, borderColor: tint(C, 0.18), alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={18} colour={C} />
    </TouchableOpacity>
  )
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      {b(-step, 'Minus')}
      <Text style={{ minWidth: 64, textAlign: 'center', fontSize: 18, fontWeight: '700', color: T.ink }}>{value >= 1000 ? value.toLocaleString('en-AU') : value}{suffix ? ` ${suffix}` : ''}</Text>
      {b(step, 'Plus')}
    </View>
  )
}

// ── Charts ────────────────────────────────────────────────────────────────────
export function Ring({ size, stroke, value, colour = C, track = TINT }: { size: number; stroke: number; value: number; colour?: string; track?: string }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r
  return (
    <Svg width={size} height={size}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={colour} strokeWidth={stroke} fill="none" strokeLinecap="round"
        strokeDasharray={`${c * Math.max(0, Math.min(1, value))} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    </Svg>
  )
}

export function Bar({ value, h = 10, colour = C }: { value: number; h?: number; colour?: string }) {
  return (
    <View style={{ height: h, borderRadius: h, backgroundColor: colour === C ? TINT : tint(colour, 0.14), overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(100, value * 100))}%`, height: h, borderRadius: h, backgroundColor: colour }} />
    </View>
  )
}

export function Line({ points, w, h, colour = C }: { points: number[]; w: number; h: number; colour?: string }) {
  if (points.length < 2) return <View style={{ height: h }} />
  const min = Math.min(...points), max = Math.max(...points)
  const xy = points.map((p, i) => [(i / (points.length - 1)) * (w - 10) + 5, h - 8 - ((p - min) / (max - min || 1)) * (h - 16)])
  const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  return (
    <Svg width={w} height={h}>
      <Path d={d} stroke={colour} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={xy[xy.length - 1][0]} cy={xy[xy.length - 1][1]} r={5} fill={colour} />
    </Svg>
  )
}

export function Bars({ values, labels, w, h, colour = C, highlight }: { values: number[]; labels: string[]; w: number; h: number; colour?: string; highlight?: number }) {
  const max = Math.max(1, ...values), bw = w / values.length
  const hi = highlight ?? values.length - 1
  return (
    <View>
      <Svg width={w} height={h}>
        {values.map((v, i) => {
          const bh = Math.max(4, (v / max) * (h - 4))
          return <Rect key={i} x={i * bw + bw * 0.2} y={h - bh} width={bw * 0.6} height={bh} rx={6} fill={i === hi ? colour : tint(colour, 0.3)} />
        })}
      </Svg>
      <View style={{ flexDirection: 'row', width: w }}>
        {labels.map((l, i) => <Text key={i} style={{ width: bw, textAlign: 'center', fontSize: 11, color: T.muted, marginTop: 4 }}>{l}</Text>)}
      </View>
    </View>
  )
}

// ── The two money cards ────────────────────────────────────────────────────────
/** The Plus card, laid out like a plan on the main apps' Plans screen. Shown until they have it. */
export function UpgradeCard({ onPress, price = priceFor(APP.id) }: { onPress: () => void; price?: string }) {
  if (!APP.paid) return null
  // The Plus card from the Plans screen (Training's plan card).
  return (
    <View style={{ backgroundColor: T.card, borderRadius: 16, padding: 16, borderWidth: 2, borderColor: C, ...lift.card }}>
      <Text style={{ fontSize: 20, fontWeight: '800', color: T.ink }}>{APP.short} Plus</Text>
      <Text style={{ fontSize: 13, color: T.muted }}>Everything in this app</Text>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 10, marginBottom: 4 }}>
        <Text style={{ fontSize: 30, fontWeight: '800', color: T.ink }}>{price}</Text>
        <Text style={{ fontSize: 14, fontWeight: '600', color: T.muted }}>a month</Text>
      </View>
      {APP.paid.map((p) => (
        <View key={p} style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 6 }}>
          <Icon name="Check" size={16} colour={C} />
          <Text style={{ flex: 1, fontSize: 14, fontWeight: '600', color: T.ink }}>{p}</Text>
        </View>
      ))}
      <TouchableOpacity onPress={onPress} activeOpacity={0.85} style={{ marginTop: 14, borderRadius: 12, paddingVertical: 14, alignItems: 'center', backgroundColor: C, ...lift.button(C) }}>
        <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>Choose {APP.short} Plus</Text>
      </TouchableOpacity>
    </View>
  )
}

/** Training's settings row (livewell components/training/kit.tsx Row): icon, title, sub, chevron. */
export function MenuRow({ icon, colour = C, title, sub, eyebrow, right, onPress, tint: bg }: { icon: keyof typeof I; colour?: string; title: string; sub?: string; eyebrow?: string; right?: React.ReactNode; onPress?: () => void; tint?: string }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} accessibilityRole="button"
      style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: bg ?? T.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', gap: 14, ...lift.card }}>
      <Icon name={icon} size={24} colour={colour} />
      <View style={{ flex: 1, minWidth: 0 }}>
        {eyebrow ? <Text style={{ fontSize: 10, fontWeight: '800', color: colour, letterSpacing: 1, marginBottom: 2 }}>{eyebrow}</Text> : null}
        <Text style={{ fontSize: 16, fontWeight: '800', color: T.ink, marginBottom: sub ? 2 : 0 }}>{title}</Text>
        {sub ? <Text style={{ fontSize: 13, color: T.muted, fontWeight: '500', lineHeight: 18 }}>{sub}</Text> : null}
      </View>
      {right ?? <Icon name="ChevronRight" size={20} colour={T.muted} />}
    </TouchableOpacity>
  )
}
/** Training's section label (YOUR PLAN, ABOUT). */
export function Section({ children }: { children: string }) {
  return <Text style={{ fontSize: 11, fontWeight: '700', color: T.muted, letterSpacing: 1, marginTop: 6, marginBottom: -4 }}>{children.toUpperCase()}</Text>
}

/** The one button to Training or Nutrition. */
export function BigLink() {
  const b = BIG[APP.big]
  return (
    <TouchableOpacity activeOpacity={0.85} onPress={() => Linking.openURL(b.url)} accessibilityRole="link"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, backgroundColor: T.card, ...lift.card }}>
      {/* CHANGED (5 Dec 2026, Taj): the real Training and Nutrition rings (their LogoMark files), not a drawn ring. */}
      <Image source={APP.big === 'nutrition' ? require('../assets/brand/nutrition.png') : require('../assets/brand/training.png')}
        style={{ width: 42, height: 42 }} resizeMode="contain" accessibilityIgnoresInvertColors />

      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 10.5, fontWeight: '800', letterSpacing: 1.6, color: b.colour }}>WANT MORE?</Text>
        <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink, marginTop: 1 }}>{b.name}</Text>
        <Text style={{ fontSize: 12.5, color: T.muted, marginTop: 2 }}>{b.line}</Text>
      </View>
      <Icon name="ChevronRight" size={18} colour={T.muted} />
    </TouchableOpacity>
  )
}

export function Empty({ text, pose = 'wave' }: { text: string; pose?: TaliPose }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 18, gap: 8 }}>
      <Tali pose={pose} h={70} />
      <Text style={{ fontSize: 14.5, color: T.muted, textAlign: 'center' }}>{text}</Text>
    </View>
  )
}

export const fmt = (n: number, dp = 0) => n.toLocaleString('en-AU', { maximumFractionDigits: dp, minimumFractionDigits: dp })
