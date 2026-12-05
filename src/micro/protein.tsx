// Protein Tracker. CHANGED (5 Dec 2026, Taj: the micro apps keep the main apps' standards): a copy of
// Totality Nutrition's Food Log (totalitynutrition-1 app/(tabs)/food-log.tsx): Copy Yesterday, the day
// arrows, the day's card, Breakfast / Lunch / Dinner / Snack with the round + button and "Tap to add food",
// each food's P / C / F line with the two step delete, "Save breakfast as a meal", Saved Meals and the
// note for the day. Adding food is Nutrition's add-food screen (search, the food rows, then the serving
// size with 50 / 100 / 150 / 200 g and the "Your serving" card). Saved Meals is Nutrition's saved-meals
// screen. Plus Nutrition's logging streak, badges and celebration (src/engine/streak.tsx).
// Free, as in Nutrition: logging, the goal, every past day and up to 10 saved meals
// (totalitynutrition-1 lib/freeTier.ts FREE_SAVED_MEALS). Plus: unlimited saved meals and the protein
// trend (Nutrition's 7-Day Average and the last 2 weeks, which are on Nutrition's paid Insights).
// Food saves to food_logs (the same table as Totality Nutrition) once signed in.
import React, { useMemo, useState } from 'react'
import { Text, TextInput, TouchableOpacity, View } from 'react-native'
import Svg, { Line as SvgLine, Rect, Text as SvgText } from 'react-native-svg'
import { AUSTRALIAN_FOODS, type LocalFood } from '../data/australianFoods'
import { onFirstSignIn, remoteDelete, remotePut, supabase, useSession } from '../account'
import { addDays, dayKey, lastDays, uuid } from '../day'
import { getValue, useStore } from '../store'
import { useStreak } from '../engine/streak'
import { Back, BigLink, C, Header, Icon, MenuRow, Screen, Settings, Stepper, Field, P, T, UpgradeCard, fmt, lift, usePro, useNav, useUpgrade } from './shared'

type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack_1'
type Entry = { id: string; day: string; name: string; grams: number; protein: number; kcal: number; carbs: number; fat: number; meal?: MealType }
type Food = { id: string; name: string; brand?: string | null; p: number; kcal: number; carbs: number; fat: number; serve: number; label?: string | null }
type Meal = { id: string; name: string; items: Omit<Entry, 'id' | 'day' | 'meal'>[] }

export const FREE_SAVED_MEALS = 10
const MEALS: { type: MealType; label: string; icon: 'Sun' | 'CloudSun' | 'Moon' | 'Apple' }[] = [
  { type: 'breakfast', label: 'Breakfast', icon: 'Sun' }, { type: 'lunch', label: 'Lunch', icon: 'CloudSun' },
  { type: 'dinner', label: 'Dinner', icon: 'Moon' }, { type: 'snack_1', label: 'Snack', icon: 'Apple' },
]
const mealLabel = (m: MealType) => MEALS.find((x) => x.type === m)!.label
// Nutrition's macro colours.
const PROTEIN = '#E74C3C', CARBS = '#3498DB', FAT = '#F39C12', ERROR = '#E74C3C', BORDER = '#E5E5E5'
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const parse = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12) }
function dayLabel(k: string) {
  const today = dayKey()
  if (k === today) return 'Today'
  if (k === addDays(today, -1)) return 'Yesterday'
  const d = parse(k)
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`
}

const toFood = (f: LocalFood): Food => ({ id: f.id, name: f.name, brand: f.brand, p: f.protein_per_100g, kcal: f.calories_per_100g, carbs: f.carbs_per_100g, fat: f.fat_per_100g, serve: f.default_serving_g, label: f.serving_label })
const row = (e: Entry) => ({ id: e.id, food_name: e.name, serving_grams: e.grams, protein_g: e.protein, calories: e.kcal, carbs_g: e.carbs, fat_g: e.fat, logged_date: e.day, meal_type: e.meal ?? 'snack_1' })
const sum = (xs: Entry[]) => xs.reduce((a, e) => ({ kcal: a.kcal + e.kcal, protein: a.protein + e.protein, carbs: a.carbs + e.carbs, fat: a.fat + e.fat }), { kcal: 0, protein: 0, carbs: 0, fat: 0 })

onFirstSignIn(async () => { for (const e of getValue<Entry[]>('entries', [])) remotePut('food_logs', row(e)) })

const card = { backgroundColor: T.card, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card } as const

export default function Protein() {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [entries, setEntries] = useStore<Entry[]>('entries', [])
  const [goal] = useStore<number>('goal', 150)
  const [notes, setNotes] = useStore<Record<string, string>>('notes', {})
  const today = dayKey()
  const [selected, setSelected] = useState(today)
  const [confirm, setConfirm] = useState<string | null>(null)
  const isToday = selected === today
  const logs = entries.filter((e) => e.day === selected)
  const totals = sum(logs)
  const protein = Math.round(totals.protein)
  const left = goal - protein
  const { card: streakCard, modals } = useStreak([...new Set(entries.map((e) => e.day))], { title: 'Logging Streak', nudge: (n) => `Log today to keep your ${n} day streak` })

  const remove = (id: string) => { setEntries((all) => all.filter((e) => e.id !== id)); remoteDelete('food_logs', id); setConfirm(null) }
  const copyYesterday = () => {
    const y = entries.filter((e) => e.day === addDays(today, -1))
    if (!y.length) return
    const add = y.map((e) => ({ ...e, id: uuid(), day: today }))
    setEntries((all) => [...add, ...all])
    add.forEach((e) => remotePut('food_logs', row(e)))
  }
  const addFood = (meal: MealType) => nav.push(<AddFood meal={meal} day={selected} />)

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <Screen>
        <Header title="Protein" onSettings={() => nav.push(<ProteinSettings />)}
          right={isToday ? (
            <TouchableOpacity onPress={copyYesterday} activeOpacity={0.8} accessibilityRole="button"
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: T.card, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: C, ...lift.button(C) }}>
              <Icon name="Copy" size={14} colour={C} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: C }}>Copy Yesterday</Text>
            </TouchableOpacity>
          ) : undefined} />

        {/* Nutrition's day arrows */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 10, marginHorizontal: -18, marginTop: -14, backgroundColor: T.card, borderBottomWidth: 1, borderBottomColor: BORDER }}>
          <DayArrow dir={-1} off={false} onPress={() => setSelected(addDays(selected, -1))} />
          <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink, minWidth: 100, textAlign: 'center' }}>{dayLabel(selected)}</Text>
          <DayArrow dir={1} off={!(selected < today)} onPress={() => setSelected(addDays(selected, 1))} />
        </View>

        {/* The day's card (Nutrition's macro card, protein first) */}
        <View style={[card, { padding: 20 }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 12 }}>
            <View>
              <Text style={{ fontSize: 36, fontWeight: '900', color: T.ink }}>{protein}g</Text>
              <Text style={{ fontSize: 12, color: T.muted, fontWeight: '600', marginTop: 2 }}>protein eaten</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ fontSize: 22, fontWeight: '800', color: C }}>{Math.abs(left)}g</Text>
              <Text style={{ fontSize: 11, color: T.muted }}>{left > 0 ? 'to go' : left === 0 ? 'goal reached' : 'over your goal'}</Text>
              <Text style={{ fontSize: 11, color: T.muted }}>of {goal}g</Text>
            </View>
          </View>
          <View style={{ height: 8, backgroundColor: T.bg, borderRadius: 999, overflow: 'hidden', marginBottom: 16 }}>
            <View style={{ height: 8, borderRadius: 999, width: `${Math.min(100, (protein / goal) * 100)}%`, backgroundColor: C }} />
          </View>
          <View style={{ flexDirection: 'row', backgroundColor: '#F8F8F8', borderRadius: 10, padding: 10, ...lift.tile }}>
            {[[fmt(totals.kcal), 'cal', T.ink], [`${Math.round(totals.carbs)}g`, 'carbs', CARBS], [`${Math.round(totals.fat)}g`, 'fat', FAT]].map(([v, l, c], i) => (
              <React.Fragment key={l}>
                {i ? <View style={{ width: 1, backgroundColor: BORDER, marginVertical: 2 }} /> : null}
                <View style={{ flex: 1, alignItems: 'center' }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: c }}>{v}</Text>
                  <Text style={{ fontSize: 9, color: T.muted, fontWeight: '600', textTransform: 'uppercase', marginTop: 1 }}>{l}</Text>
                </View>
              </React.Fragment>
            ))}
          </View>
          {left > 0 && isToday ? (
            <Text style={{ fontSize: 13, color: T.muted, marginTop: 12, lineHeight: 19 }}>
              {left > 40 ? 'A chicken breast is about 46g of protein.' : left > 20 ? 'A tin of tuna is about 25g.' : 'A tub of Greek yoghurt would do it.'}
            </Text>
          ) : null}
        </View>

        {streakCard}

        {MEALS.map((m) => {
          const items = logs.filter((e) => (e.meal ?? 'snack_1') === m.type)
          const t = sum(items)
          return (
            <View key={m.type}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: C + '18' }}>
                    <Icon name={m.icon} size={16} colour={C} />
                  </View>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink }}>{m.label}</Text>
                </View>
                <TouchableOpacity onPress={() => addFood(m.type)} accessibilityRole="button" accessibilityLabel={`Add food to ${m.label}`}
                  style={{ borderRadius: 999, width: 30, height: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: C }}>
                  <Icon name="Plus" size={16} colour="#fff" />
                </TouchableOpacity>
              </View>
              {items.length ? (
                <>
                  <View style={{ flexDirection: 'row', backgroundColor: '#F8F8F8', borderRadius: 10, padding: 10, marginBottom: 8, ...lift.tile }}>
                    {[[`${Math.round(t.protein)}g`, 'protein', PROTEIN], [fmt(t.kcal), 'cal', T.ink], [`${Math.round(t.carbs)}g`, 'carbs', CARBS], [`${Math.round(t.fat)}g`, 'fat', FAT]].map(([v, l, c], i) => (
                      <React.Fragment key={l}>
                        {i ? <View style={{ width: 1, backgroundColor: BORDER, marginVertical: 2 }} /> : null}
                        <View style={{ flex: 1, alignItems: 'center' }}>
                          <Text style={{ fontSize: 13, fontWeight: '700', color: c }}>{v}</Text>
                          <Text style={{ fontSize: 9, color: T.muted, fontWeight: '600', textTransform: 'uppercase', marginTop: 1 }}>{l}</Text>
                        </View>
                      </React.Fragment>
                    ))}
                  </View>
                  <View style={{ ...card, borderRadius: 14, overflow: 'hidden' }}>
                    {items.map((e) => (
                      <View key={e.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: BORDER }}>
                        <View style={{ flex: 1, marginRight: 12 }}>
                          <Text style={{ fontSize: 14, fontWeight: '600', color: T.ink, marginBottom: 2 }} numberOfLines={1}>{e.name}</Text>
                          <Text style={{ fontSize: 11, color: T.muted }}>{Math.round(e.grams)}g · P: {Math.round(e.protein)} · C: {Math.round(e.carbs)} · F: {Math.round(e.fat)}</Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Text style={{ fontSize: 15, fontWeight: '700', color: C }}>{fmt(e.protein, e.protein < 10 ? 1 : 0)}g</Text>
                          {confirm === e.id ? (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                              <TouchableOpacity onPress={() => remove(e.id)} accessibilityLabel={`Confirm delete ${e.name}`} style={{ backgroundColor: ERROR, borderRadius: 6, padding: 5 }}><Icon name="Check" size={13} colour="#fff" /></TouchableOpacity>
                              <TouchableOpacity onPress={() => setConfirm(null)} accessibilityLabel="Cancel delete" style={{ backgroundColor: T.bg, borderRadius: 6, padding: 5, borderWidth: 1, borderColor: BORDER }}><Icon name="X" size={13} colour={T.muted} /></TouchableOpacity>
                            </View>
                          ) : (
                            <TouchableOpacity onPress={() => setConfirm(e.id)} style={{ padding: 4 }} accessibilityLabel={`Delete ${e.name}`}><Icon name="Trash2" size={15} colour={ERROR} /></TouchableOpacity>
                          )}
                        </View>
                      </View>
                    ))}
                    <TouchableOpacity onPress={() => nav.push(<SaveMeal items={items} label={m.label} />)} activeOpacity={0.7} accessibilityRole="button"
                      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11 }}>
                      <Icon name="Star" size={15} colour={C} />
                      <Text style={{ fontSize: 13, fontWeight: '700', color: C }}>Save {m.label.toLowerCase()} as a meal</Text>
                    </TouchableOpacity>
                  </View>
                </>
              ) : (
                <TouchableOpacity onPress={() => addFood(m.type)} activeOpacity={0.6}
                  style={{ borderRadius: 12, borderWidth: 1.5, borderColor: BORDER, borderStyle: 'dashed', paddingVertical: 18, alignItems: 'center', backgroundColor: T.card }}>
                  <Text style={{ fontSize: 13, color: T.muted, fontWeight: '500' }}>Tap to add food</Text>
                </TouchableOpacity>
              )}
            </View>
          )
        })}

        <TouchableOpacity onPress={() => nav.push(<SavedMeals day={selected} />)} activeOpacity={0.8} accessibilityRole="button"
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 12, borderWidth: 1.5, borderColor: C, backgroundColor: T.card, ...lift.button(C) }}>
          <Icon name="Bookmark" size={17} colour={C} />
          <Text style={{ fontSize: 14, fontWeight: '700', color: C }}>Saved Meals</Text>
        </TouchableOpacity>

        <View style={{ ...card, borderRadius: 14, padding: 14 }}>
          <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 1, color: T.muted, marginBottom: 6 }}>NOTE FOR THIS DAY</Text>
          <TextInput value={notes[selected] ?? ''} onChangeText={(t) => setNotes((n) => ({ ...n, [selected]: t }))} placeholder="Ate out, felt flat, big training day..."
            placeholderTextColor={T.muted} multiline maxLength={500} style={{ fontSize: 14, color: T.ink, minHeight: 44, textAlignVertical: 'top', padding: 0 }} />
        </View>

        <Trend entries={entries} goal={goal} pro={pro} onLocked={() => upgrade('Your protein trend')} />
        {!pro ? <UpgradeCard onPress={() => upgrade()} /> : null}
        <BigLink />
      </Screen>
      {modals}
    </View>
  )
}

function DayArrow({ dir, off, onPress }: { dir: -1 | 1; off: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={() => !off && onPress()} activeOpacity={0.6} accessibilityLabel={dir < 0 ? 'Day before' : 'Day after'}
      style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: T.bg, borderWidth: 1, borderColor: BORDER, justifyContent: 'center', alignItems: 'center', opacity: off ? 0.35 : 1 }}>
      <Text style={{ fontSize: 22, color: off ? T.muted : C, fontWeight: '600', lineHeight: 26 }}>{dir < 0 ? '‹' : '›'}</Text>
    </TouchableOpacity>
  )
}

/** Plus: Nutrition's 7-Day Average card, protein first, and the last 2 weeks against the goal. */
function Trend({ entries, goal, pro, onLocked }: { entries: Entry[]; goal: number; pro: boolean; onLocked: () => void }) {
  const [w, setW] = useState(0)
  if (!pro) {
    return (
      <TouchableOpacity onPress={onLocked} activeOpacity={0.85} style={[card, { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#F7F8FA' }]}>
        <Icon name="Lock" size={18} colour={T.muted} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: T.muted }}>Your protein trend</Text>
          <Text style={{ fontSize: 13, color: T.muted, marginTop: 2 }}>Your 7 day average and the last 2 weeks against your goal.</Text>
        </View>
        <Icon name="ChevronRight" size={18} colour={T.muted} />
      </TouchableOpacity>
    )
  }
  const week = lastDays(7).map((d) => entries.filter((e) => e.day === d)).filter((xs) => xs.length)
  const avg = (k: 'protein' | 'kcal' | 'carbs' | 'fat') => (week.length ? Math.round(week.reduce((s, xs) => s + sum(xs)[k], 0) / week.length) : 0)
  const days = lastDays(14)
  const vals = days.map((d) => sum(entries.filter((e) => e.day === d)).protein)
  const top = Math.max(goal * 1.2, ...vals)
  const H = 120, PB = 18, bw = w ? (w - 4) / 14 : 0
  const y = (v: number) => (H - PB) * (1 - v / top)
  return (
    <>
      {week.length >= 2 ? (
        <View style={[card, { padding: 16 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <Icon name="Calendar" size={18} colour={C} />
            <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink, flex: 1 }}>7-Day Average</Text>
            <Text style={{ fontSize: 12, color: T.muted, fontWeight: '600' }}>{week.length} days logged</Text>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' }}>
            {[[`${avg('protein')}g`, 'protein', PROTEIN], [fmt(avg('kcal')), 'cal/day', T.ink], [`${avg('carbs')}g`, 'carbs', CARBS], [`${avg('fat')}g`, 'fat', FAT]].map(([v, l, c], i) => (
              <View key={l} style={{ flexDirection: 'row', alignItems: 'center' }}>
                {i ? <View style={{ width: 1, height: 36, backgroundColor: BORDER }} /> : null}
                <View style={{ alignItems: 'center', paddingHorizontal: 8 }}>
                  <Text style={{ fontSize: 18, fontWeight: '800', color: c }}>{v}</Text>
                  <Text style={{ fontSize: 11, color: T.muted, fontWeight: '600', marginTop: 2 }}>{l}</Text>
                </View>
              </View>
            ))}
          </View>
          <Text style={{ fontSize: 12, color: T.muted, textAlign: 'center', marginTop: 12, fontWeight: '500' }}>
            {avg('protein') >= goal ? 'vs goal: on track' : `vs goal: ${goal - avg('protein')}g a day under`}
          </Text>
        </View>
      ) : null}
      <View style={[card, { padding: 16 }]} onLayout={(e) => setW(e.nativeEvent.layout.width - 32)}>
        <Text style={{ fontSize: 11, fontWeight: '700', color: T.muted, letterSpacing: 1, marginBottom: 12 }}>LAST 2 WEEKS</Text>
        {w ? (
          <Svg width={w} height={H}>
            {vals.map((v, i) => (
              <Rect key={i} x={i * bw + 3} y={y(v)} width={Math.max(2, bw - 6)} height={Math.max(0, H - PB - y(v))} rx={4} fill={v >= goal ? C : C + '66'} />
            ))}
            <SvgLine x1={0} x2={w} y1={y(goal)} y2={y(goal)} stroke={T.muted} strokeDasharray="4 4" strokeWidth={1} />
            {days.map((d, i) => (i % 2 === 0 ? <SvgText key={d} x={i * bw + bw / 2} y={H - 4} fontSize="9" fill={T.muted} textAnchor="middle">{parse(d).getDate()}</SvgText> : null))}
          </Svg>
        ) : null}
        <Text style={{ fontSize: 11, color: T.muted, marginTop: 6 }}>Darker bars hit your {goal}g goal. The dashed line is the goal.</Text>
      </View>
    </>
  )
}

// ── Add food (Nutrition app/(tabs)/add-food.tsx) ─────────────────────────────────────────────────
function AddFood({ meal, day }: { meal: MealType; day: string }) {
  const nav = useNav()
  const session = useSession()
  const [q, setQ] = useState('')
  const [remote, setRemote] = useState<Food[]>([])
  const local = useMemo(() => {
    const s = q.trim().toLowerCase()
    const list = AUSTRALIAN_FOODS.map(toFood)
    return (s ? list.filter((f) => f.name.toLowerCase().includes(s)) : list.sort((a, b) => b.p - a.p)).slice(0, 30)
  }, [q])
  const search = async (text: string) => {
    setQ(text)
    // Signed in: the full Totality food list as well (it needs an account to read).
    if (!session || text.trim().length < 3) { setRemote([]); return }
    const { data } = await supabase.from('foods').select('id,name,brand,protein_per_100g,calories_per_100g,carbs_per_100g,fat_per_100g,default_serving_g,serving_label').ilike('name', `%${text.trim()}%`).limit(25)
    setRemote(((data ?? []) as any[]).map((f) => ({ id: f.id, name: f.name, brand: f.brand, p: Number(f.protein_per_100g ?? 0), kcal: Number(f.calories_per_100g ?? 0), carbs: Number(f.carbs_per_100g ?? 0), fat: Number(f.fat_per_100g ?? 0), serve: Number(f.default_serving_g ?? 100), label: f.serving_label })))
  }
  const list = [...local, ...remote.filter((r) => !local.some((l) => l.name === r.name))]
  return (
    <Screen>
      <Back title={`Add to ${mealLabel(meal)}`} />
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: T.card, borderRadius: 10, paddingHorizontal: 12, height: 44, borderWidth: 1, borderColor: BORDER, gap: 8 }}>
        <Icon name="Search" size={18} colour={T.muted} />
        <TextInput value={q} onChangeText={search} placeholder="Search foods..." placeholderTextColor={T.muted} autoFocus style={{ flex: 1, minWidth: 0, fontSize: 15, color: T.ink, height: '100%' }} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ fontSize: 13, color: T.muted, fontWeight: '600' }}>{q.trim() ? `${list.length} results` : 'Highest protein first'}</Text>
        <TouchableOpacity onPress={() => nav.push(<Serving food={{ id: 'manual', name: q.trim() || 'My food', p: 0, kcal: 0, carbs: 0, fat: 0, serve: 100 }} meal={meal} day={day} manual />)} hitSlop={8}>
          <Text style={{ fontSize: 13, color: C, fontWeight: '700' }}>Manual entry</Text>
        </TouchableOpacity>
      </View>
      <View style={{ gap: 6 }}>
        {list.map((f) => (
          <TouchableOpacity key={f.id} onPress={() => nav.push(<Serving food={f} meal={meal} day={day} />)} activeOpacity={0.7}
            style={{ ...card, borderRadius: 12, padding: 14, flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink, marginBottom: 2 }}>{f.name}</Text>
              {f.brand ? <Text style={{ fontSize: 12, color: C, fontWeight: '600', marginBottom: 2 }}>{f.brand}</Text> : null}
              <Text style={{ fontSize: 11, color: T.muted }}>{fmt(f.kcal)} cal · {fmt(f.p, 1)}p · {fmt(f.carbs, 1)}c · {fmt(f.fat, 1)}f per 100g</Text>
            </View>
            <View style={{ alignItems: 'flex-end', marginLeft: 12 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: T.ink }}>{f.serve}g</Text>
              {f.label ? <Text style={{ fontSize: 10, color: T.muted, marginTop: 1 }}>{f.label}</Text> : null}
            </View>
          </TouchableOpacity>
        ))}
        {q.trim() && !list.length ? (
          <View style={{ alignItems: 'center', paddingVertical: 30, gap: 6 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink }}>No results</Text>
            <Text style={{ fontSize: 13, color: T.muted }}>Try a different search term or use manual entry</Text>
          </View>
        ) : null}
      </View>
    </Screen>
  )
}

/** Nutrition's serving screen: SERVING SIZE, the grams box, 50 / 100 / 150 / 200 g and "Your serving". */
function Serving({ food, meal, day, manual }: { food: Food; meal: MealType; day: string; manual?: boolean }) {
  const nav = useNav()
  const [, setEntries] = useStore<Entry[]>('entries', [])
  const [grams, setGrams] = useState(String(food.serve || 100))
  const [name, setName] = useState(food.name)
  const [m, setM] = useState({ p: '', kcal: '', carbs: '', fat: '' })
  const g = parseFloat(grams) || 0
  const k = manual ? 1 : g / 100
  const per = manual ? { p: parseFloat(m.p) || 0, kcal: parseFloat(m.kcal) || 0, carbs: parseFloat(m.carbs) || 0, fat: parseFloat(m.fat) || 0 } : food
  const macros = { protein: Math.round(per.p * k * 10) / 10, kcal: Math.round(per.kcal * k), carbs: Math.round(per.carbs * k * 10) / 10, fat: Math.round(per.fat * k * 10) / 10 }
  const add = () => {
    if (!(g > 0) || !name.trim()) return
    const e: Entry = { id: uuid(), day, meal, name: name.trim(), grams: g, ...macros }
    setEntries((all) => [e, ...all])
    remotePut('food_logs', row(e))
    nav.pop(); nav.pop() // the serving screen and Add food
  }
  const box = { backgroundColor: T.card, borderRadius: 10, borderWidth: 1, borderColor: BORDER, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: T.ink } as const
  return (
    <Screen>
      <Back title={manual ? 'Manual entry' : food.name} />
      {manual ? (
        <View style={{ gap: 10 }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: T.muted, letterSpacing: 1 }}>FOOD</Text>
          <TextInput value={name} onChangeText={setName} placeholder="Food name" placeholderTextColor={T.muted} style={box} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {([['p', 'Protein (g)'], ['kcal', 'Calories'], ['carbs', 'Carbs (g)'], ['fat', 'Fat (g)']] as const).map(([key, label]) => (
              <View key={key} style={{ flex: 1 }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: T.muted, marginBottom: 4 }}>{label}</Text>
                <TextInput value={m[key]} onChangeText={(t) => setM({ ...m, [key]: t })} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={T.muted} style={box} />
              </View>
            ))}
          </View>
        </View>
      ) : null}
      <Text style={{ fontSize: 11, fontWeight: '700', color: T.muted, letterSpacing: 1 }}>SERVING SIZE</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <TextInput value={grams} onChangeText={setGrams} keyboardType="decimal-pad" selectTextOnFocus
          style={{ backgroundColor: T.card, borderRadius: 12, borderWidth: 2, borderColor: C, paddingHorizontal: 20, paddingVertical: 14, fontSize: 28, fontWeight: '800', color: T.ink, textAlign: 'center', minWidth: 120 }} />
        <Text style={{ fontSize: 16, fontWeight: '600', color: T.muted }}>g</Text>
      </View>
      {!manual ? (
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {[...new Set([food.serve, 50, 100, 150, 200])].filter((v) => v > 0).map((v) => {
            const on = g === v
            return (
              <TouchableOpacity key={v} onPress={() => setGrams(String(v))} activeOpacity={0.7}
                style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, borderColor: on ? C : BORDER, backgroundColor: on ? C : T.card }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: on ? '#fff' : T.ink }}>{v === food.serve && food.label ? food.label : `${v}g`}</Text>
              </TouchableOpacity>
            )
          })}
        </View>
      ) : null}
      <View style={{ backgroundColor: T.card, borderRadius: 14, padding: 18, borderWidth: 2, borderColor: C, ...lift.card }}>
        <Text style={{ fontSize: 12, fontWeight: '700', color: C, marginBottom: 14 }}>Your serving ({Math.round(g)}g)</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
          <View style={{ alignItems: 'center' }}><Text style={{ fontSize: 28, fontWeight: '900', color: PROTEIN }}>{fmt(macros.protein, 1)}g</Text><Text style={{ fontSize: 10, color: T.muted, marginTop: 3 }}>protein</Text></View>
          <View style={{ alignItems: 'center' }}><Text style={{ fontSize: 20, fontWeight: '800', color: T.ink }}>{macros.kcal}</Text><Text style={{ fontSize: 10, color: T.muted, marginTop: 3 }}>cal</Text></View>
          <View style={{ alignItems: 'center' }}><Text style={{ fontSize: 20, fontWeight: '800', color: CARBS }}>{fmt(macros.carbs, 1)}g</Text><Text style={{ fontSize: 10, color: T.muted, marginTop: 3 }}>carbs</Text></View>
          <View style={{ alignItems: 'center' }}><Text style={{ fontSize: 20, fontWeight: '800', color: FAT }}>{fmt(macros.fat, 1)}g</Text><Text style={{ fontSize: 10, color: T.muted, marginTop: 3 }}>fat</Text></View>
        </View>
      </View>
      <TouchableOpacity onPress={add} activeOpacity={0.85} disabled={!(g > 0) || !name.trim()}
        style={{ backgroundColor: C, borderRadius: 12, paddingVertical: 16, alignItems: 'center', opacity: g > 0 && name.trim() ? 1 : 0.5, ...lift.button(C) }}>
        <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>Add to {mealLabel(meal)}</Text>
      </TouchableOpacity>
    </Screen>
  )
}

// ── Saved Meals (Nutrition app/(tabs)/saved-meals.tsx) ───────────────────────────────────────────
function SavedMeals({ day }: { day: string }) {
  const nav = useNav()
  const [meals, setMeals] = useStore<Meal[]>('meals', [])
  const [, setEntries] = useStore<Entry[]>('entries', [])
  const [pick, setPick] = useState<Meal | null>(null)
  const [confirm, setConfirm] = useState<string | null>(null)
  const log = (m: Meal, meal: MealType) => {
    const add: Entry[] = m.items.map((it) => ({ ...it, id: uuid(), day, meal }))
    setEntries((all) => [...add, ...all])
    add.forEach((e) => remotePut('food_logs', row(e)))
    setPick(null); nav.pop()
  }
  return (
    <Screen>
      <Back title="Saved Meals" />
      {meals.length === 0 ? (
        <View style={{ alignItems: 'center', paddingVertical: 60, paddingHorizontal: 16 }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink, marginBottom: 8 }}>No saved meals yet</Text>
          <Text style={{ fontSize: 13, color: T.muted, textAlign: 'center', lineHeight: 19 }}>Log a meal in your food log, then tap "Save as a meal" to add it here for one-tap logging next time.</Text>
        </View>
      ) : meals.map((m) => {
        const p = m.items.reduce((s, i) => s + i.protein, 0)
        const grams = m.items.reduce((s, i) => s + i.grams, 0)
        return (
          <View key={m.id} style={{ ...card, borderRadius: 14, padding: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
              <Icon name="Star" size={18} colour={C} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink }}>{m.name}</Text>
                <Text style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>{m.items.length} item{m.items.length !== 1 ? 's' : ''} · {Math.round(p)}g protein · {Math.round(grams)}g</Text>
              </View>
              {confirm === m.id ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <TouchableOpacity onPress={() => { setMeals((all) => all.filter((x) => x.id !== m.id)); setConfirm(null) }} accessibilityLabel={`Confirm delete ${m.name}`} style={{ backgroundColor: ERROR, borderRadius: 6, padding: 5 }}><Icon name="Check" size={13} colour="#fff" /></TouchableOpacity>
                  <TouchableOpacity onPress={() => setConfirm(null)} accessibilityLabel="Cancel delete" style={{ backgroundColor: T.bg, borderRadius: 6, padding: 5, borderWidth: 1, borderColor: BORDER }}><Icon name="X" size={13} colour={T.muted} /></TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity onPress={() => setConfirm(m.id)} hitSlop={8} accessibilityLabel={`Delete ${m.name}`}><Icon name="Trash2" size={16} colour={T.muted} /></TouchableOpacity>
              )}
            </View>
            <Text style={{ fontSize: 12, color: T.muted, marginBottom: 12 }} numberOfLines={2}>{m.items.map((i) => i.name).join(', ')}</Text>
            {pick?.id === m.id ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {MEALS.map((s) => (
                  <TouchableOpacity key={s.type} onPress={() => log(m, s.type)} activeOpacity={0.8}
                    style={{ flexGrow: 1, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1.5, borderColor: C, alignItems: 'center', backgroundColor: T.card }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: C }}>{s.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <TouchableOpacity onPress={() => setPick(m)} activeOpacity={0.85}
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: C, borderRadius: 10, paddingVertical: 10, ...lift.button(C) }}>
                <Icon name="CirclePlus" size={16} colour="#fff" />
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>Log this meal</Text>
              </TouchableOpacity>
            )}
          </View>
        )
      })}
    </Screen>
  )
}

/** Nutrition's Save Meal box. Free keeps 10 saved meals, as in Nutrition. */
function SaveMeal({ items, label }: { items: Entry[]; label: string }) {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [meals, setMeals] = useStore<Meal[]>('meals', [])
  const [name, setName] = useState(label)
  const full = !pro && meals.length >= FREE_SAVED_MEALS
  return (
    <Screen>
      <Back title="Save Meal" />
      <P muted>{items.length} item{items.length !== 1 ? 's' : ''}. Log them all again in one tap from Saved Meals.</P>
      {full ? (
        <View style={{ ...card, borderRadius: 14, padding: 16, gap: 10 }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink }}>Free keeps {FREE_SAVED_MEALS} saved meals</Text>
          <Text style={{ fontSize: 13, color: T.muted, lineHeight: 19 }}>Delete one in Saved Meals, or move to Protein Plus for unlimited saved meals.</Text>
          <TouchableOpacity onPress={() => upgrade('Unlimited saved meals')} style={{ alignSelf: 'flex-start' }}><Text style={{ color: C, fontWeight: '800' }}>See Protein Plus</Text></TouchableOpacity>
        </View>
      ) : (
        <>
          <Field label="Name" value={name} onChange={setName} placeholder="e.g. My usual breakfast" autoFocus />
          <TouchableOpacity disabled={!name.trim()} activeOpacity={0.85}
            onPress={() => { setMeals((m) => [...m, { id: uuid(), name: name.trim(), items: items.map(({ id, day, meal, ...rest }) => rest) }]); nav.pop() }}
            style={{ paddingVertical: 14, borderRadius: 10, backgroundColor: C, alignItems: 'center', opacity: name.trim() ? 1 : 0.5, ...lift.button(C) }}>
            <Text style={{ fontSize: 15, fontWeight: '800', color: '#fff' }}>Save</Text>
          </TouchableOpacity>
        </>
      )}
    </Screen>
  )
}

function ProteinSettings() {
  const [goal, setGoal] = useStore<number>('goal', 150)
  const [weight, setWeight] = useState('')
  const w = Number(weight)
  return (
    <Settings>
      <View style={{ ...card, padding: 16, gap: 12 }}>
        <Text style={{ fontSize: 16, fontWeight: '800', color: T.ink }}>Daily protein goal</Text>
        <Stepper value={goal} step={5} min={40} suffix="g" onChange={setGoal} />
        <Field label="Not sure? Your weight" value={weight} onChange={setWeight} numeric suffix="kg" placeholder="80" />
        {w > 30 ? (
          <View style={{ gap: 8 }}>
            <P muted>Around 1.6 to 2.2g for each kg of body weight suits most people who lift. For you that is {Math.round(w * 1.6)} to {Math.round(w * 2.2)}g.</P>
            <MenuRow icon="Target" title={`Use ${Math.round((w * 1.8) / 5) * 5}g`} sub="The middle of that range" onPress={() => setGoal(Math.round((w * 1.8) / 5) * 5)} />
          </View>
        ) : null}
      </View>
    </Settings>
  )
}
