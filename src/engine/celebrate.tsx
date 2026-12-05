// src/engine/celebrate.tsx: Tali's end of workout celebration, copied from Training
// (livewell components/tali/TaliWorkoutCelebration.tsx) so it is the same here: "You lifted a hippo!"
// from the workout's total weight x reps, picked at random from the same big list but fixed for that
// workout, and the new personal bests (max weight, best set volume, estimated 1RM) against every earlier
// set of that exercise on this phone. Taj, 5 Dec 2026: the micro apps keep the main apps' standards.
import React, { useEffect, useMemo, useRef } from 'react'
import { Animated, Platform, Text, View } from 'react-native'
import { C, T, Tali, lift } from '../kit'

export type Thing = { kg: number; name: string; plural: string; article: string; emoji: string }
const TH = (kg: number, name: string, plural: string, emoji: string, article = 'a'): Thing => ({ kg, name, plural, article, emoji })
const THINGS: Thing[] = [
  // tiny things (counts only, they never win as "one")
  TH(0.000003, 'ant', 'ants', '🐜', 'an'),
  TH(0.0001, 'honeybee', 'honeybees', '🐝'),
  TH(0.00015, 'piece of popcorn', 'pieces of popcorn', '🍿'),
  TH(0.000025, 'grain of rice', 'grains of rice', '🍚'),
  TH(0.001, 'paperclip', 'paperclips', '📎'),
  TH(0.0015, 'blueberry', 'blueberries', '🫐'),
  TH(0.005, 'grape', 'grapes', '🍇'),
  TH(0.007, 'pencil', 'pencils', '✏️'),
  TH(0.009, 'one dollar coin', 'one dollar coins', '🪙'),
  TH(0.012, 'strawberry', 'strawberries', '🍓'),
  TH(0.03, 'rubber duck', 'rubber ducks', '🦆'),
  TH(0.046, 'golf ball', 'golf balls', '⛳'),
  TH(0.058, 'tennis ball', 'tennis balls', '🎾'),
  TH(0.06, 'egg', 'eggs', '🥚', 'an'),
  TH(0.07, 'doughnut', 'doughnuts', '🍩'),
  TH(0.1, 'hamster', 'hamsters', '🐹'),
  TH(0.12, 'banana', 'bananas', '🍌'),
  TH(0.17, 'pool ball', 'pool balls', '🎱'),
  TH(0.175, 'meat pie', 'meat pies', '🥧'),
  TH(0.2, 'avocado', 'avocados', '🥑', 'an'),
  TH(0.2, 'smartphone', 'smartphones', '📱'),
  TH(0.25, 'burger', 'burgers', '🍔'),
  TH(0.43, 'soccer ball', 'soccer balls', '⚽'),
  TH(0.45, 'footy', 'footies', '🏉'),
  TH(0.6, 'basketball', 'basketballs', '🏀'),
  TH(0.7, 'coconut', 'coconuts', '🥥'),
  TH(0.9, 'large pizza', 'large pizzas', '🍕'),
  TH(1, 'pineapple', 'pineapples', '🍍'),
  TH(1, 'little penguin', 'little penguins', '🐧'),
  // things that can win as "one"
  TH(2, 'rabbit', 'rabbits', '🐇'),
  TH(2.5, 'chicken', 'chickens', '🐓'),
  TH(3, 'brick', 'bricks', '🧱'),
  TH(4, 'house cat', 'house cats', '🐈'),
  TH(4, 'pumpkin', 'pumpkins', '🎃'),
  TH(7, 'bowling ball', 'bowling balls', '🎳'),
  TH(7, 'watermelon', 'watermelons', '🍉'),
  TH(12, 'koala', 'koalas', '🐨'),
  TH(12, 'corgi', 'corgis', '🐕'),
  TH(30, 'golden retriever', 'golden retrievers', '🦮'),
  TH(30, 'emperor penguin', 'emperor penguins', '🐧', 'an'),
  TH(70, 'sheep', 'sheep', '🐑'),
  TH(85, 'red kangaroo', 'red kangaroos', '🦘'),
  TH(100, 'giant panda', 'giant pandas', '🐼'),
  TH(100, 'pig', 'pigs', '🐖'),
  TH(150, 'green sea turtle', 'green sea turtles', '🐢'),
  TH(160, 'silverback gorilla', 'silverback gorillas', '🦍'),
  TH(190, 'lion', 'lions', '🦁'),
  TH(220, 'tiger', 'tigers', '🐅'),
  TH(270, 'grizzly bear', 'grizzly bears', '🐻'),
  TH(450, 'grand piano', 'grand pianos', '🎹'),
  TH(450, 'polar bear', 'polar bears', '🐻‍❄️'),
  TH(500, 'saltwater crocodile', 'saltwater crocodiles', '🐊'),
  TH(500, 'horse', 'horses', '🐎'),
  TH(550, 'camel', 'camels', '🐪'),
  TH(650, 'dairy cow', 'dairy cows', '🐄'),
  TH(900, 'giraffe', 'giraffes', '🦒'),
  TH(900, 'bison', 'bison', '🦬'),
  TH(1000, 'tonne of bricks', 'tonnes of bricks', '🧱'),
  TH(1100, 'great white shark', 'great white sharks', '🦈'),
  TH(1200, 'small car', 'small cars', '🚗'),
  TH(1500, 'hippo', 'hippos', '🦛'),
  TH(2000, 'ute', 'utes', '🛻', 'a'),
  TH(2300, 'rhino', 'rhinos', '🦏'),
  TH(4000, 'orca', 'orcas', '🐬', 'an'),
  TH(4500, 'ambulance', 'ambulances', '🚑', 'an'),
  TH(6000, 'African elephant', 'African elephants', '🐘', 'an'),
  TH(6000, 'woolly mammoth', 'woolly mammoths', '🦣'),
  TH(8000, 'T. rex', 'T. rexes', '🦖'),
  TH(11000, 'school bus', 'school buses', '🚌'),
  TH(12500, 'Easter Island head', 'Easter Island heads', '🗿', 'an'),
  TH(15000, 'fire truck', 'fire trucks', '🚒'),
  TH(30000, 'humpback whale', 'humpback whales', '🐋'),
  TH(40000, 'Brachiosaurus', 'Brachiosauruses', '🦕'),
  TH(41000, 'Boeing 737', 'Boeing 737s', '✈️'),
  TH(50000, 'train carriage', 'train carriages', '🚃'),
  TH(78000, 'space shuttle', 'space shuttles', '🚀'),
  TH(120000, 'diesel locomotive', 'diesel locomotives', '🚂'),
  TH(150000, 'blue whale', 'blue whales', '🐳'),
  TH(204000, 'Statue of Liberty', 'Statues of Liberty', '🗽', 'the'),
]

// Small, fast, repeatable random numbers from a string, so a workout keeps the same pick
// every time its summary opens, but different workouts get different picks.
function seeded(key: string) {
  let h = 2166136261
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619) }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296 }
}

export type Pick = { thing: Thing; count: number | null }

export function pickComparison(volume: number, key: string): Pick | null {
  if (!(volume > 0)) return null
  const rnd = seeded(key)
  // One big thing: anything it beats that weighs at least about a third of the total.
  const singles = THINGS.filter(t => t.kg >= 2 && t.kg <= volume && t.kg >= volume * 0.3)
  // A count: anything that fits at least twice.
  const counts = THINGS.filter(t => volume / t.kg >= 2)
  const useSingle = singles.length > 0 && (counts.length === 0 || rnd() < 0.4)
  if (useSingle) return { thing: singles[Math.floor(rnd() * singles.length)], count: null }
  if (counts.length === 0) return null
  const t = counts[Math.floor(rnd() * counts.length)]
  return { thing: t, count: volume / t.kg }
}

// "41", "1,280", "3.6 million", "4.2 billion". Under 10 keeps one decimal ("2.5 hippos").
export function fmtCount(n: number, locale = 'en-AU'): string {
  const one = (x: number) => (Math.round(x * 10) / 10).toLocaleString(locale)
  if (n >= 1e12) return `${one(n / 1e12)} trillion`
  if (n >= 1e9) return `${one(n / 1e9)} billion`
  if (n >= 1e6) return `${one(n / 1e6)} million`
  if (n < 10) return one(n)
  return Math.round(n).toLocaleString(locale)
}

// The weight of one thing: kg (or lb) for 1 kg and up, grams or milligrams below that.
export function fmtThingWeight(kg: number, L: (kg: number) => string): string {
  if (kg >= 1) return L(kg)
  const g = kg * 1000
  if (g >= 1) return `${Math.round(g)} g`
  return `${Math.round(g * 1000)} mg`
}

// ── Personal bests ───────────────────────────────────────────────────────────────────────────────
export type Best = { maxWeight: number; maxSetVolume: number; max1rm: number }
export type PbRow = { name: string; items: { label: string; value: string; delta: string }[] }

// Epley estimate. Only trusted up to 12 reps (as in the main app).
function est1rm(w: number, r: number): number {
  if (r <= 0 || r > 12) return 0
  return r === 1 ? w : w * (1 + r / 30)
}

export function bestsOf(rows: { kg: number; reps: number }[]): Best {
  const b: Best = { maxWeight: 0, maxSetVolume: 0, max1rm: 0 }
  for (const r of rows) {
    const w = Number(r.kg) || 0, reps = Number(r.reps) || 0
    if (w <= 0 || reps <= 0) continue
    b.maxWeight = Math.max(b.maxWeight, w)
    b.maxSetVolume = Math.max(b.maxSetVolume, w * reps)
    b.max1rm = Math.max(b.max1rm, est1rm(w, reps))
  }
  return b
}

export const fmtKg = (kg: number) => `${Math.round(kg * 10) / 10 % 1 === 0 ? Math.round(kg).toLocaleString('en-AU') : (Math.round(kg * 10) / 10).toLocaleString('en-AU')} kg`
const pct = (now: number, before: number) => `${(Math.round(((now - before) / before) * 1000) / 10).toLocaleString('en-AU')}%`

/** The rows for the "new personal bests" card. Only real improvements over an earlier log count. */
export function pbRows(name: string, now: Best, prev: Best | undefined): PbRow | null {
  if (!prev) return null
  const items: PbRow['items'] = []
  if (prev.maxWeight > 0 && now.maxWeight > prev.maxWeight)
    items.push({ label: 'Max weight', value: fmtKg(now.maxWeight), delta: `+${fmtKg(now.maxWeight - prev.maxWeight)}` })
  if (prev.maxSetVolume > 0 && now.maxSetVolume > prev.maxSetVolume)
    items.push({ label: 'Best set volume', value: fmtKg(now.maxSetVolume), delta: `+${pct(now.maxSetVolume, prev.maxSetVolume)}` })
  if (prev.max1rm > 0 && now.max1rm > prev.max1rm && Math.round(now.max1rm) > Math.round(prev.max1rm))
    items.push({ label: 'Est. 1RM', value: fmtKg(Math.round(now.max1rm)), delta: `+${fmtKg(Math.round(now.max1rm) - Math.round(prev.max1rm))}` })
  return items.length ? { name, items } : null
}

const useNative = Platform.OS !== 'web'
const card = { backgroundColor: T.card, borderRadius: 20, borderWidth: 1, borderColor: '#EDEDED', ...lift.card } as const

/** The "TALI SAYS" card and the personal bests card, as at the top of Training's Session Complete. */
export function TaliWorkoutCelebration({ volume, seed, pbs }: { volume: number; seed: string; pbs: PbRow[] }) {
  const pop = useRef(new Animated.Value(0)).current
  useEffect(() => { Animated.spring(pop, { toValue: 1, friction: 5, tension: 70, useNativeDriver: useNative }).start() }, [pop])
  const pick = useMemo(() => pickComparison(volume, seed), [volume, seed])
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] })
  const what = pick ? (pick.count != null ? `${fmtCount(pick.count)} ${pick.thing.plural}` : `${pick.thing.article} ${pick.thing.name}`) : ''
  const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1)
  const sub = pick
    ? `You lifted ${fmtKg(volume)} this workout. ${cap(pick.thing.article)} ${pick.thing.name} weighs about ${fmtThingWeight(pick.thing.kg, fmtKg)}.`
    : 'Every session counts. Keep stacking them.'
  const pbCount = pbs.reduce((s, r) => s + r.items.length, 0)
  return (
    <View>
      <View style={[card, { paddingTop: 20, paddingBottom: 24, paddingHorizontal: 22, alignItems: 'center' }]}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', marginBottom: 14 }}>
          <Tali pose={pick ? 'celebrate' : 'thumbs'} h={104} />
          {pick ? (
            <Animated.View style={{ width: 84, height: 84, borderRadius: 42, marginLeft: -6, marginBottom: 18, backgroundColor: '#FFF4E5', borderWidth: 2, borderColor: '#FFD9A0', alignItems: 'center', justifyContent: 'center', transform: [{ scale }] }}>
              <Text style={{ fontSize: 46 }}>{pick.thing.emoji}</Text>
            </Animated.View>
          ) : null}
        </View>
        <Text style={{ fontSize: 11, fontWeight: '800', color: C, letterSpacing: 1.4, marginBottom: 6 }}>TALI SAYS</Text>
        <Text style={{ fontSize: 24, fontWeight: '900', color: T.ink, textAlign: 'center', lineHeight: 30 }}>
          {pick ? <>You lifted <Text style={{ color: C }}>{what}!</Text></> : 'Nice work today!'}
        </Text>
        <Text style={{ fontSize: 14.5, color: T.muted, textAlign: 'center', marginTop: 8, lineHeight: 21 }}>{sub}</Text>
      </View>
      {pbCount > 0 ? (
        <View style={[card, { padding: 16, marginTop: 12 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFF0E0', borderColor: '#FFD9A0', borderWidth: 1, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 6 }}>
            <Text style={{ fontSize: 26 }}>🔥</Text>
            <Text style={{ flex: 1, fontSize: 15, color: '#7A3E00' }}>You set <Text style={{ fontWeight: '800' }}>{pbCount} new personal best{pbCount === 1 ? '' : 's'}</Text></Text>
          </View>
          {pbs.map((row, i) => (
            <View key={row.name} style={[{ paddingTop: 12, paddingBottom: 4 }, i > 0 && { borderTopWidth: 1, borderTopColor: '#EDEDED', marginTop: 8 }]}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink, marginBottom: 6 }}>{row.name}</Text>
              {row.items.map((it) => (
                <View key={it.label} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 }}>
                  <Text style={{ fontSize: 14, color: T.muted }}>{it.label}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Text style={{ fontSize: 14.5, fontWeight: '800', color: T.ink }}>{it.value}</Text>
                    <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#16A34A', minWidth: 64, textAlign: 'right' }}>▲ {it.delta}</Text>
                  </View>
                </View>
              ))}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  )
}
