import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg'
import React from 'react'
// The review build: all 27, picked with ?app=<id>. Never released.
import { Text, View } from 'react-native'
import { APP, APP_ID } from '../variant'
import { C, Icon, T } from '../kit'
import Habits from '../micro/habits'
import Steps from '../micro/steps'
import Water from '../micro/water'
import Protein from '../micro/protein'
import Body from '../micro/body'
import Ppl from '../micro/ppl'
import Upperlower from '../micro/upperlower'
import Fullbody from '../micro/fullbody'
import Strength from '../micro/strength'
import Log from '../micro/log'
import Timer from '../micro/timer'
import Learn from '../micro/learn'
import Stretch from '../micro/stretch'
import Sleep from '../micro/sleep'
import Meals from '../micro/meals'
import Pushups from '../micro/pushups'
import Plank from '../micro/plank'
import Squats from '../micro/squats'
import Abs from '../micro/abs'
import Seven from '../micro/seven'
import Homeworkout from '../micro/homeworkout'
import Dumbbell from '../micro/dumbbell'
import Glutes from '../micro/glutes'
import Fasting from '../micro/fasting'
import Arms from '../micro/arms'
import Walking from '../micro/walking'
import Splits from '../micro/splits'
const ALL: Record<string, () => React.ReactElement | null> = {habits: Habits, steps: Steps, water: Water, protein: Protein, body: Body, ppl: Ppl, upperlower: Upperlower, fullbody: Fullbody, strength: Strength, log: Log, timer: Timer, learn: Learn, stretch: Stretch, sleep: Sleep, meals: Meals, pushups: Pushups, plank: Plank, squats: Squats, abs: Abs, seven: Seven, homeworkout: Homeworkout, dumbbell: Dumbbell, glutes: Glutes, fasting: Fasting, arms: Arms, walking: Walking, splits: Splits}
// ?icon=full|fg|splash draws the app icon for the store files (scripts/icons.js).
const ICON = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('icon') : null

export default function Review() {
  if (ICON) return <IconOnly mode={ICON} />
  const Main = ALL[APP_ID]
  return <Main />
}

// The store icon, in the same style as the main apps' icons (a glowing ring, Totality Training's red one
// on white): this app's family colour, with its own symbol in the middle. full = iPhone icon (white square),
// fg = Android's foreground (smaller, transparent), splash = the opening screen mark.
function IconOnly({ mode }: { mode: string }) {
  const S = 1024, c = C
  const k = mode === 'full' ? 1 : mode === 'fg' ? 0.72 : 0.66
  const ring = (
    <Svg width={S} height={S}>
      <Defs>
        <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
          <Stop offset="0.62" stopColor={c} stopOpacity="0.38" />
          <Stop offset="0.78" stopColor={c} stopOpacity="0.14" />
          <Stop offset="1" stopColor={c} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Circle cx={S / 2} cy={S / 2} r={470 * k} fill="url(#glow)" />
      <Circle cx={S / 2} cy={S / 2} r={318 * k} fill="#fff" stroke={c} strokeWidth={50 * k} />
    </Svg>
  )
  // The symbol sits in its own positioned layer after the ring, so it draws on top of the white disc.
  return (
    <View style={{ width: S, height: S, backgroundColor: mode === 'fg' ? 'transparent' : '#FFFFFF' }}>
      <View style={{ position: 'absolute', top: 0, left: 0 }}>{ring}</View>
      <View style={{ position: 'absolute', top: 0, left: 0, width: S, height: S, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={APP.icon as any} size={300 * k} colour={c} />
      </View>
      {mode === 'splash' ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 40, alignItems: 'center' }}>
          <Text style={{ fontSize: 44, fontWeight: '800', letterSpacing: 14, color: T.ink }}>TOTALITY</Text>
          <Text style={{ fontSize: 30, fontWeight: '700', letterSpacing: 6, color: c, marginTop: 4 }}>{APP.short.toUpperCase()}</Text>
        </View>
      ) : null}
    </View>
  )
}
