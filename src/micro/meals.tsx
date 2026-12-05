// Protein Meals. The 200 recipes from the High Protein Meals book (the same data as Totality Nutrition's
// Cookbook). CHANGED (5 Dec 2026, Taj: the micro apps keep the main apps' standards): a copy of Nutrition's
// screens. The list is Nutrition's Cookbook (totalitynutrition-1 app/(tabs)/cookbook.tsx): the search, the
// Category drop down with counts, Standard / About 500 kcal, and the recipe cards with the macro tiles.
// A recipe opens in Nutrition's recipe sheet: SERVINGS (½ to 5), INGREDIENTS, METHOD, and at the bottom
// Save to favourites, Add to meal plan (WHICH DAY, WHICH MEAL) and Add to shopping list. The Meal Plan is
// Nutrition's (app/(tabs)/meal-plan.tsx: the week arrows, the day tabs, Copy from the day before and a card
// for each meal), and the Shopping List is Nutrition's Grocery List (app/(tabs)/grocery-list.tsx: x of y
// got, grouped by aisle with lib/grocery.ts's aisles, round green ticks, "For Mon dinner").
// Free: all 200 recipes (Taj, 5 Dec 2026). Plus: the meal plan, its shopping list and favourites, which
// are paid in Nutrition too ("Meal plans, grocery lists and My Recipes are on the Nutrition plan").
import React, { useMemo, useState } from 'react'
import { Modal, ScrollView, Text, TextInput, TouchableOpacity, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { COOKBOOK_CATEGORIES, cookbookRecipes, foodName, ingredientAmount, matchesCategory, matchesSearch, type CookbookItem, type CookbookRecipe } from '../lib/cookbook'
import { AISLE_LABELS, AISLE_ORDER, aisleFor, type Aisle } from '../lib/aisles'
import { addDays, dayKey } from '../day'
import { useStore } from '../store'
import { Back, BigLink, C, Header, Icon, Screen, Settings, T, TINT, UpgradeCard, lift, usePro, useNav, useUpgrade } from './shared'

type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack'
type PlanItem = { id: string; date: string; meal: MealType; recipe: string; serves: number }
type Extra = { id: string; week: string; recipe: string; serves: number }
const MEALS: { type: MealType; label: string }[] = [{ type: 'breakfast', label: 'Breakfast' }, { type: 'lunch', label: 'Lunch' }, { type: 'dinner', label: 'Dinner' }, { type: 'snack', label: 'Snack' }]
const SERVINGS = [0.5, 1, 1.5, 2, 3, 4, 5]
const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const SUCCESS = '#15803D', BORDER = '#E5E5E5', LOCKED = '#9CA3AF'
const servingLabel = (n: number) => (n === 0.5 ? '½' : n === 1.5 ? '1½' : String(n))
const parse = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12) }
const shortDate = (k: string) => { const d = parse(k); return `${d.getDate()} ${MONTHS[d.getMonth()]}` }
/** The Monday of the week a day is in (Nutrition's weeks start on Monday). */
const mondayOf = (k: string) => addDays(k, -((parse(k).getDay() + 6) % 7))
const newId = () => Math.random().toString(36).slice(2) + Date.now().toString(36)
const card = { backgroundColor: T.card, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card } as const

let BY_ID: Record<string, CookbookRecipe> | null = null
const recipeById = (id: string) => (BY_ID ??= Object.fromEntries(cookbookRecipes().map((r) => [r.id, r])))[id]

export default function Meals() {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const { height } = useWindowDimensions()
  const all = useMemo(() => cookbookRecipes(), [])
  const [cat, setCat] = useState('all')
  const [catOpen, setCatOpen] = useState(false)
  const [q, setQ] = useState('')
  const [lite, setLite] = useState(false)
  const [open, setOpen] = useState<CookbookRecipe | null>(null)
  const [favs] = useStore<string[]>('favs', [])
  const list = all.filter((r) => matchesCategory(r, cat) && matchesSearch(r, q))
  const counts = useMemo(() => Object.fromEntries(COOKBOOK_CATEGORIES.map((c) => [c.key, all.filter((r) => matchesCategory(r, c.key)).length])), [all])
  const catLabel = cat === 'all' ? 'All meals' : COOKBOOK_CATEGORIES.find((c) => c.key === cat)?.label ?? 'All meals'
  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <Screen>
        <Header title="Protein Meals" onSettings={() => nav.push(<Settings />)} />
        <Text style={{ fontSize: 13, fontWeight: '500', color: T.muted, marginTop: -2 }}>200 high protein meals</Text>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <MiniLink icon="Calendar" label="Meal Plan" locked={!pro} onPress={() => (pro ? nav.push(<MealPlan />) : upgrade('Meal plans'))} />
          <MiniLink icon="ShoppingCart" label="Shopping List" locked={!pro} onPress={() => (pro ? nav.push(<Shopping />) : upgrade('Shopping lists'))} />
          <MiniLink icon="Bookmark" label="Favourites" locked={!pro} onPress={() => (pro ? nav.push(<Favourites />) : upgrade('Favourites'))} />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: T.card, borderRadius: 12, paddingHorizontal: 12, borderWidth: 1, borderColor: BORDER }}>
          <Icon name="Search" size={16} colour={T.muted} />
          <TextInput value={q} onChangeText={setQ} placeholder="Search meals or ingredients" placeholderTextColor={T.muted} returnKeyType="search" style={{ flex: 1, paddingVertical: 11, fontSize: 15, color: T.ink }} />
          {q ? <TouchableOpacity onPress={() => setQ('')} hitSlop={10} accessibilityLabel="Clear search"><Icon name="X" size={16} colour={T.muted} /></TouchableOpacity> : null}
        </View>

        <View>
          <TouchableOpacity onPress={() => setCatOpen((o) => !o)} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={`Category: ${catLabel}. Change category`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: BORDER, backgroundColor: T.card, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 }}>
            <Text style={{ fontSize: 13, color: T.muted, fontWeight: '600' }}>Category</Text>
            <Text style={{ flex: 1, fontSize: 15, color: T.ink, fontWeight: '700' }} numberOfLines={1}>{catLabel}</Text>
            <Icon name={catOpen ? 'ChevronUp' : 'ChevronDown'} size={18} colour={T.muted} />
          </TouchableOpacity>
          {catOpen ? (
            <ScrollView nestedScrollEnabled style={{ marginTop: 6, borderWidth: 1, borderColor: BORDER, backgroundColor: T.card, borderRadius: 12, overflow: 'hidden', maxHeight: Math.round(height * 0.5) }}>
              {COOKBOOK_CATEGORIES.map((c, i) => {
                const on = c.key === cat
                return (
                  <TouchableOpacity key={c.key} onPress={() => { setCat(c.key); setCatOpen(false) }} activeOpacity={0.8}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: i === COOKBOOK_CATEGORIES.length - 1 ? 0 : 1, borderBottomColor: BORDER, backgroundColor: on ? TINT : T.card }}>
                    <Text style={{ flex: 1, fontSize: 15, color: on ? C : T.ink, fontWeight: on ? '700' : '400' }}>{c.label}</Text>
                    <Text style={{ fontSize: 13, color: T.muted }}>{counts[c.key]}</Text>
                    {on ? <Icon name="Check" size={16} colour={C} /> : <View style={{ width: 16 }} />}
                  </TouchableOpacity>
                )
              })}
            </ScrollView>
          ) : null}
          <Seg lite={lite} onChange={setLite} style={{ marginTop: 10 }} />
        </View>

        <Text style={{ fontSize: 12, color: T.muted, marginBottom: -6 }}>{list.length} {list.length === 1 ? 'meal' : 'meals'}</Text>
        {list.length === 0 ? <Text style={{ fontSize: 14, color: T.muted, textAlign: 'center', paddingVertical: 32 }}>No meals match that. Try another word or category.</Text> : null}
        {list.map((r) => <RecipeCard key={r.id} r={r} lite={lite} fav={favs.includes(r.id)} onPress={() => setOpen(r)} />)}
        {!pro ? <UpgradeCard onPress={() => upgrade()} /> : null}
        <BigLink />
      </Screen>
      {open ? <RecipeSheet recipe={open} startLite={lite} onClose={() => setOpen(null)} /> : null}
    </View>
  )
}

function MiniLink({ icon, label, locked, onPress }: { icon: 'Calendar' | 'ShoppingCart' | 'Bookmark'; label: string; locked: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={locked ? `${label}, on Protein Meals Plus` : label}
      style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 12, ...card, backgroundColor: locked ? '#F7F8FA' : T.card }}>
      <Icon name={locked ? 'Lock' : icon} size={18} colour={locked ? LOCKED : C} />
      <Text style={{ fontSize: 12.5, fontWeight: '700', color: locked ? LOCKED : T.ink }}>{label}</Text>
    </TouchableOpacity>
  )
}

function Seg({ lite, onChange, style }: { lite: boolean; onChange: (v: boolean) => void; style?: object }) {
  return (
    <View style={[{ flexDirection: 'row', backgroundColor: TINT, borderRadius: 12, padding: 4 }, style]}>
      {[{ k: false, l: 'Standard' }, { k: true, l: 'About 500 kcal' }].map((o) => {
        const on = lite === o.k
        return (
          <TouchableOpacity key={o.l} onPress={() => onChange(o.k)} activeOpacity={0.8} accessibilityRole="button" accessibilityState={{ selected: on }}
            style={{ flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center', backgroundColor: on ? T.card : 'transparent', ...(on ? lift.tile : {}) }}>
            <Text style={{ fontSize: 14, color: on ? C : T.ink, fontWeight: on ? '800' : '400' }}>{o.l}</Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

function Macros({ total, servings = 1 }: { total: number[]; servings?: number }) {
  const [cal, p, c, f] = total.map((n) => n * servings)
  return (
    <View style={{ flexDirection: 'row', gap: 6, marginTop: 12 }}>
      {[[String(Math.round(cal)), 'cal'], [`${Math.round(p)}g`, 'protein'], [`${Math.round(c)}g`, 'carbs'], [`${Math.round(f)}g`, 'fat']].map(([v, l]) => (
        <View key={l} style={{ flex: 1, backgroundColor: TINT, borderRadius: 10, paddingVertical: 8, alignItems: 'center' }}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink }}>{v}</Text>
          <Text style={{ fontSize: 11, color: T.muted, marginTop: 1 }}>{l}</Text>
        </View>
      ))}
    </View>
  )
}

function RecipeCard({ r, lite, fav, onPress }: { r: CookbookRecipe; lite: boolean; fav: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} accessibilityRole="button" style={{ ...card, padding: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <Text style={{ flex: 1, fontSize: 16, fontWeight: '700', color: T.ink }}>{r.name}</Text>
        {fav ? <Icon name="Bookmark" size={16} colour={C} fill={C} /> : null}
      </View>
      <Text style={{ fontSize: 13, color: T.muted, marginTop: 4, lineHeight: 18 }}>{r.blurb}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 }}>
        <Icon name="Clock" size={12} colour={T.muted} />
        <Text style={{ fontSize: 12, color: T.muted }}>{r.time}</Text>
      </View>
      <Macros total={lite && r.liteTotal ? r.liteTotal : r.total} />
    </TouchableOpacity>
  )
}

const label = { fontSize: 11, fontWeight: '800', letterSpacing: 0.8, color: T.muted, marginTop: 18, marginBottom: 8 } as const
const chip = (on: boolean) => ({ minWidth: 44, alignItems: 'center' as const, borderWidth: 1, borderColor: on ? C : BORDER, backgroundColor: on ? C : T.card, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 })
const chipText = (on: boolean) => ({ fontSize: 13, fontWeight: '600' as const, color: on ? '#fff' : T.ink })

/** Nutrition's recipe sheet. */
function RecipeSheet({ recipe, startLite, onClose, onPicked }: { recipe: CookbookRecipe; startLite: boolean; onClose: () => void; onPicked?: { date: string; meal: MealType } }) {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const insets = useSafeAreaInsets()
  const [lite, setLite] = useState(startLite && !!recipe.lite)
  const [servings, setServings] = useState(1)
  const [favs, setFavs] = useStore<string[]>('favs', [])
  const [, setPlan] = useStore<PlanItem[]>('mealplan', [])
  const [, setExtras] = useStore<Extra[]>('extras', [])
  const [planOpen, setPlanOpen] = useState(false)
  const week = mondayOf(dayKey())
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i)).filter((d) => d >= dayKey()).concat(Array.from({ length: 7 }, (_, i) => addDays(week, 7 + i))).slice(0, 7)
  const [day, setDay] = useState(days[0])
  const [meal, setMeal] = useState<MealType>('dinner')
  const [done, setDone] = useState<string | null>(null)
  const items: CookbookItem[] = lite && recipe.lite ? recipe.lite : recipe.items
  const total = lite && recipe.liteTotal ? recipe.liteTotal : recipe.total
  const saved = favs.includes(recipe.id)
  const locked = (f: string) => { onClose(); upgrade(f) }
  const addToPlan = (date: string, m: MealType) => {
    setPlan((p) => [...p, { id: newId(), date, meal: m, recipe: recipe.id, serves: servings }])
    if (onPicked) { onClose(); nav.pop(); return }
    setPlanOpen(false)
    setDone(`Added to ${DAY_NAMES[(parse(date).getDay() + 6) % 7]} ${MEALS.find((x) => x.type === m)!.label.toLowerCase()}.`)
  }
  const addToShopping = () => {
    if (!pro) return locked('Shopping lists')
    setExtras((x) => [...x, { id: newId(), week, recipe: recipe.id, serves: servings }])
    setDone(`The ingredients for ${servingLabel(servings)} ${servings > 1 ? 'serves' : 'serve'} are on this week's shopping list.`)
  }
  const outline = { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, borderRadius: 12, paddingVertical: 13 }
  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '92%', width: '100%', maxWidth: 640, alignSelf: 'center', paddingBottom: insets.bottom + 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 20, paddingBottom: 8 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 19, fontWeight: '800', color: T.ink }}>{recipe.name}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 }}>
                <Icon name="Clock" size={12} colour={T.muted} /><Text style={{ fontSize: 12, color: T.muted }}>{recipe.time}</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} accessibilityLabel="Close" hitSlop={12}><Icon name="X" size={22} colour={T.ink} /></TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
            <Text style={{ fontSize: 13, color: T.muted, marginTop: 4, lineHeight: 18 }}>{recipe.blurb}</Text>
            {recipe.lite ? <Seg lite={lite} onChange={setLite} style={{ marginTop: 14 }} /> : <Text style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Already about 500 kcal a serve.</Text>}
            <Text style={label}>SERVINGS</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {SERVINGS.map((n) => (
                <TouchableOpacity key={n} onPress={() => setServings(n)} activeOpacity={0.8} style={chip(servings === n)} accessibilityLabel={`${servingLabel(n)} servings`}>
                  <Text style={chipText(servings === n)}>{servingLabel(n)}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Macros total={total} servings={servings} />
            <Text style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>{servings === 1 ? 'For one serve.' : `For ${servingLabel(servings)} serves.`}</Text>
            <Text style={label}>INGREDIENTS</Text>
            {items.map((it) => (
              <View key={it[0]} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#F1F2F4' }}>
                <Text style={{ flex: 1, fontSize: 14, color: T.ink }}>{foodName(it[0])}</Text>
                <Text style={{ fontSize: 14, fontWeight: '700', color: T.ink }}>{ingredientAmount(it, servings)}</Text>
              </View>
            ))}
            {recipe.extra.length ? <Text style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Also: {recipe.extra.join(', ')}</Text> : null}
            {lite && recipe.liteNote ? <Text style={{ fontSize: 13, color: T.ink, backgroundColor: TINT, borderRadius: 10, padding: 12, marginTop: 12, lineHeight: 19 }}>{recipe.liteNote}</Text> : null}
            <Text style={label}>METHOD</Text>
            {recipe.steps.map((s, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
                <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: C, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>{i + 1}</Text></View>
                <Text style={{ flex: 1, fontSize: 14, color: T.ink, lineHeight: 20 }}>{s}</Text>
              </View>
            ))}
            {recipe.note ? <Text style={{ fontSize: 13, color: T.ink, backgroundColor: TINT, borderRadius: 10, padding: 12, marginTop: 12, lineHeight: 19 }}>{recipe.note}</Text> : null}
          </ScrollView>

          {onPicked ? (
            <View style={{ paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#F1F2F4' }}>
              <TouchableOpacity onPress={() => addToPlan(onPicked.date, onPicked.meal)} activeOpacity={0.85} style={{ ...outline, flex: 0, backgroundColor: C, ...lift.button(C) }}>
                <Icon name="Plus" size={16} colour="#fff" />
                <Text style={{ color: '#fff', fontSize: 14, fontWeight: '800' }}>Add {servingLabel(servings)} {servings > 1 ? 'serves' : 'serve'} to the plan</Text>
              </TouchableOpacity>
            </View>
          ) : planOpen && pro ? (
            <View style={{ marginTop: 8, marginHorizontal: 20, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: BORDER, backgroundColor: '#FAFBFC' }}>
              <Text style={[label, { marginTop: 0 }]}>WHICH DAY</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {days.map((d) => (
                  <TouchableOpacity key={d} onPress={() => setDay(d)} activeOpacity={0.8} style={chip(day === d)}>
                    <Text style={chipText(day === d)}>{d === dayKey() ? 'Today' : `${DAY_NAMES[(parse(d).getDay() + 6) % 7]} ${parse(d).getDate()}`}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={label}>WHICH MEAL</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {MEALS.map((m) => (
                  <TouchableOpacity key={m.type} onPress={() => setMeal(m.type)} activeOpacity={0.8} style={chip(meal === m.type)}>
                    <Text style={chipText(meal === m.type)}>{m.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TouchableOpacity onPress={() => addToPlan(day, meal)} activeOpacity={0.85} style={{ marginTop: 16, backgroundColor: C, borderRadius: 12, paddingVertical: 13, alignItems: 'center', ...lift.button(C) }}>
                <Text style={{ color: '#fff', fontSize: 15, fontWeight: '800' }}>Add {servingLabel(servings)} {servings > 1 ? 'serves' : 'serve'} to the plan</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setPlanOpen(false)} style={{ alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 16, marginTop: 2 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: T.muted }}>Cancel</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {done ? <Text style={{ fontSize: 13, color: SUCCESS, fontWeight: '700', textAlign: 'center', paddingHorizontal: 20, paddingTop: 10 }}>{done}</Text> : null}
              <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#F1F2F4' }}>
                <TouchableOpacity onPress={() => (!pro ? locked('Favourites') : setFavs((f) => (saved ? f.filter((x) => x !== recipe.id) : [...f, recipe.id])))} activeOpacity={0.85}
                  accessibilityLabel={!pro ? 'Save to favourites, on Protein Meals Plus' : saved ? 'Remove from favourites' : 'Save to favourites'}
                  style={[outline, !pro ? { backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: BORDER } : { borderWidth: 1.5, borderColor: C, backgroundColor: '#fff' }]}>
                  <Icon name={!pro ? 'Lock' : saved ? 'Check' : 'Bookmark'} size={!pro ? 14 : 16} colour={!pro ? LOCKED : C} />
                  <Text style={{ color: !pro ? LOCKED : C, fontSize: 14, fontWeight: '800' }}>{saved && pro ? 'Saved' : 'Save to favourites'}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => (!pro ? locked('Meal plans') : setPlanOpen(true))} activeOpacity={0.85}
                  accessibilityLabel={!pro ? 'Add to meal plan, on Protein Meals Plus' : 'Add to meal plan'}
                  style={[outline, !pro ? { backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: BORDER } : { backgroundColor: C, ...lift.button(C) }]}>
                  <Icon name={!pro ? 'Lock' : 'Calendar'} size={!pro ? 14 : 16} colour={!pro ? LOCKED : '#fff'} />
                  <Text style={{ color: !pro ? LOCKED : '#fff', fontSize: 14, fontWeight: '800' }}>Add to meal plan</Text>
                </TouchableOpacity>
              </View>
              {!pro ? <Text style={{ fontSize: 12, color: T.muted, textAlign: 'center', marginTop: 8, paddingHorizontal: 20 }}>Meal plans, shopping lists and favourites are on Protein Meals Plus.</Text> : null}
              <TouchableOpacity onPress={addToShopping} accessibilityLabel={!pro ? 'Add to shopping list, on Protein Meals Plus' : 'Add ingredients to shopping list'}
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 12, paddingVertical: 6 }}>
                <Icon name={!pro ? 'Lock' : 'ShoppingCart'} size={!pro ? 14 : 15} colour={!pro ? LOCKED : C} />
                <Text style={{ color: !pro ? LOCKED : C, fontWeight: '700', fontSize: 14 }}>Add to shopping list</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </Modal>
  )
}

// ── Meal Plan (Nutrition app/(tabs)/meal-plan.tsx) ───────────────────────────────────────────────
function WeekNav({ week, onShift }: { week: string; onShift: (n: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 10, marginHorizontal: -18, marginTop: -14, backgroundColor: T.card, borderBottomWidth: 1, borderBottomColor: BORDER }}>
      <TouchableOpacity onPress={() => onShift(-1)} style={{ padding: 6 }} activeOpacity={0.6} accessibilityLabel="Week before"><Icon name="ChevronLeft" size={20} colour={C} /></TouchableOpacity>
      <Text style={{ fontSize: 14, fontWeight: '700', color: T.ink }}>{shortDate(week)} to {shortDate(addDays(week, 6))}</Text>
      <TouchableOpacity onPress={() => onShift(1)} style={{ padding: 6 }} activeOpacity={0.6} accessibilityLabel="Week after"><Icon name="ChevronRight" size={20} colour={C} /></TouchableOpacity>
    </View>
  )
}

function MealPlan() {
  const nav = useNav()
  const [plan, setPlan] = useStore<PlanItem[]>('mealplan', [])
  const [week, setWeek] = useState(mondayOf(dayKey()))
  const [sel, setSel] = useState((parse(dayKey()).getDay() + 6) % 7)
  const [copy, setCopy] = useState(false)
  const date = addDays(week, sel)
  const dayItems = plan.filter((p) => p.date === date)
  const prev = DAY_NAMES[(sel + 6) % 7]
  const copyPrev = () => {
    const from = plan.filter((p) => p.date === addDays(date, -1))
    setPlan((p) => [...p, ...from.map((x) => ({ ...x, id: newId(), date }))])
    setCopy(false)
  }
  return (
    <Screen>
      <Back title="Meal Plan" right={<TouchableOpacity onPress={() => nav.push(<Shopping />)} hitSlop={8} accessibilityLabel="Shopping list"><Icon name="ShoppingCart" size={20} colour={C} /></TouchableOpacity>} />
      <WeekNav week={week} onShift={(n) => setWeek(addDays(week, 7 * n))} />
      <View style={{ flexDirection: 'row', gap: 4, paddingHorizontal: 8, paddingVertical: 8, marginHorizontal: -18, marginTop: -14, backgroundColor: T.card, borderBottomWidth: 1, borderBottomColor: BORDER }}>
        {DAY_NAMES.map((name, i) => {
          const d = addDays(week, i), on = sel === i, has = plan.some((p) => p.date === d)
          return (
            <TouchableOpacity key={name} onPress={() => { setSel(i); setCopy(false) }} activeOpacity={0.7}
              style={{ flex: 1, minWidth: 0, paddingHorizontal: 2, paddingVertical: 8, borderRadius: 10, alignItems: 'center', backgroundColor: on ? C : T.bg, borderWidth: 1, borderColor: on ? C : BORDER }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: on ? '#fff' : T.muted }}>{name}</Text>
              <Text style={{ fontSize: 10, color: on ? 'rgba(255,255,255,0.85)' : T.muted, marginTop: 1 }}>{shortDate(d)}</Text>
              {has ? <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: on ? '#fff' : C, marginTop: 3 }} /> : <View style={{ height: 7 }} />}
            </TouchableOpacity>
          )
        })}
      </View>
      {copy ? (
        <View style={{ backgroundColor: TINT, borderRadius: 12, padding: 12, gap: 10 }}>
          <Text style={{ fontSize: 13, color: T.ink, fontWeight: '600', lineHeight: 18 }}>Add everything from {prev} to {DAY_NAMES[sel]}? What is already on {DAY_NAMES[sel]} stays.</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
            <TouchableOpacity onPress={() => setCopy(false)} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: '#D1D5DB', backgroundColor: '#fff' }}><Text style={{ fontSize: 13, fontWeight: '700', color: C }}>Cancel</Text></TouchableOpacity>
            <TouchableOpacity onPress={copyPrev} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: C }}><Text style={{ fontSize: 13, fontWeight: '700', color: '#fff' }}>Copy</Text></TouchableOpacity>
          </View>
        </View>
      ) : (
        <TouchableOpacity onPress={() => setCopy(true)} activeOpacity={0.7} accessibilityLabel={`Copy ${prev} into ${DAY_NAMES[sel]}`}
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 11, borderRadius: 12, borderWidth: 1.5, borderColor: C, backgroundColor: T.card }}>
          <Icon name="Copy" size={15} colour={C} />
          <Text style={{ fontSize: 13, fontWeight: '700', color: C }}>Copy from {prev}</Text>
        </TouchableOpacity>
      )}
      {MEALS.map((m) => {
        const items = dayItems.filter((p) => p.meal === m.type)
        const cals = items.reduce((s, p) => s + (recipeById(p.recipe)?.total[0] ?? 0) * p.serves, 0)
        return (
          <View key={m.type} style={{ ...card, padding: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: T.ink }}>{m.label}</Text>
              {items.length ? <Text style={{ fontSize: 12, color: T.muted, fontWeight: '600' }}>{Math.round(cals)} cal</Text> : null}
            </View>
            {items.map((p) => {
              const r = recipeById(p.recipe)
              if (!r) return null
              return (
                <View key={p.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: T.ink }} numberOfLines={1}>{r.name}</Text>
                    <Text style={{ fontSize: 11, color: T.muted, marginTop: 1 }}>{servingLabel(p.serves)} {p.serves > 1 ? 'serves' : 'serve'} · {Math.round(r.total[0] * p.serves)} cal · {Math.round(r.total[1] * p.serves)}g protein</Text>
                  </View>
                  <TouchableOpacity onPress={() => setPlan((all) => all.filter((x) => x.id !== p.id))} hitSlop={8} accessibilityLabel={`Remove ${r.name}`}><Icon name="Trash2" size={14} colour={T.muted} /></TouchableOpacity>
                </View>
              )
            })}
            <TouchableOpacity onPress={() => nav.push(<PickRecipe date={date} meal={m.type} />)} activeOpacity={0.7} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, marginTop: 4 }}>
              <Icon name="Plus" size={14} colour={C} />
              <Text style={{ fontSize: 12, color: C, fontWeight: '600' }}>Add a recipe</Text>
            </TouchableOpacity>
          </View>
        )
      })}
      <Text style={{ fontSize: 11, color: T.muted, textAlign: 'center', lineHeight: 16, paddingHorizontal: 8 }}>Everything on your plan goes on that week's shopping list.</Text>
    </Screen>
  )
}

function PickRecipe({ date, meal }: { date: string; meal: MealType }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<CookbookRecipe | null>(null)
  const list = cookbookRecipes().filter((r) => matchesSearch(r, q)).slice(0, 60)
  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <Screen>
        <Back title={`Add to ${MEALS.find((m) => m.type === meal)!.label}`} sub={`${DAY_NAMES[(parse(date).getDay() + 6) % 7]} ${shortDate(date)}`} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: T.card, borderRadius: 12, paddingHorizontal: 12, borderWidth: 1, borderColor: BORDER }}>
          <Icon name="Search" size={16} colour={T.muted} />
          <TextInput value={q} onChangeText={setQ} placeholder="Search meals or ingredients" placeholderTextColor={T.muted} autoFocus style={{ flex: 1, paddingVertical: 11, fontSize: 15, color: T.ink }} />
        </View>
        {list.map((r) => <RecipeCard key={r.id} r={r} lite={false} fav={false} onPress={() => setOpen(r)} />)}
      </Screen>
      {open ? <RecipeSheet recipe={open} startLite={false} onClose={() => setOpen(null)} onPicked={{ date, meal }} /> : null}
    </View>
  )
}

// ── Shopping List (Nutrition app/(tabs)/grocery-list.tsx) ────────────────────────────────────────
type Line = { key: string; name: string; item: CookbookItem; serves: number; aisle: Aisle; uses: string[] }

function Shopping() {
  const nav = useNav()
  const [plan] = useStore<PlanItem[]>('mealplan', [])
  const [extras, setExtras] = useStore<Extra[]>('extras', [])
  const [got, setGot] = useStore<Record<string, string[]>>('got', {})
  const [week, setWeek] = useState(mondayOf(dayKey()))
  const ticked = got[week] ?? []
  const lines = useMemo(() => {
    const m = new Map<string, Line>()
    const add = (recipeId: string, serves: number, use: string) => {
      const r = recipeById(recipeId)
      if (!r) return
      for (const it of r.items) {
        const cur = m.get(it[0])
        if (cur) { cur.serves += (it[1] * serves) / cur.item[1]; if (!cur.uses.includes(use)) cur.uses.push(use) }
        else { const name = foodName(it[0]); m.set(it[0], { key: it[0], name, item: it, serves, aisle: aisleFor(name.toLowerCase()), uses: [use] }) }
      }
    }
    for (const p of plan.filter((x) => x.date >= week && x.date <= addDays(week, 6))) add(p.recipe, p.serves, `${DAY_NAMES[(parse(p.date).getDay() + 6) % 7]} ${p.meal}`)
    for (const x of extras.filter((e) => e.week === week)) add(x.recipe, x.serves, recipeById(x.recipe)?.name ?? '')
    return [...m.values()]
  }, [plan, extras, week])
  const total = lines.length, done = lines.filter((l) => ticked.includes(l.key)).length
  const toggle = (k: string) => setGot((g) => ({ ...g, [week]: ticked.includes(k) ? ticked.filter((x) => x !== k) : [...ticked, k] }))
  const groups = AISLE_ORDER.map((a) => ({ aisle: a, items: lines.filter((l) => l.aisle === a).sort((x, y) => Number(ticked.includes(x.key)) - Number(ticked.includes(y.key)) || x.name.localeCompare(y.name)) })).filter((g) => g.items.length)
  return (
    <Screen>
      <Back title="Shopping List" />
      <WeekNav week={week} onShift={(n) => setWeek(addDays(week, 7 * n))} />
      {total === 0 ? (
        <View style={{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: 16 }}>
          <Icon name="ShoppingCart" size={48} colour={T.muted} />
          <Text style={{ fontSize: 18, fontWeight: '700', color: T.ink, marginTop: 16, marginBottom: 8 }}>No items this week</Text>
          <Text style={{ fontSize: 13, color: T.muted, textAlign: 'center', lineHeight: 19, marginBottom: 24 }}>Add recipes to your Meal Plan, or tap Add to shopping list on a recipe.</Text>
          <TouchableOpacity onPress={() => nav.push(<MealPlan />)} activeOpacity={0.85} style={{ backgroundColor: C, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 24, ...lift.button(C) }}>
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>Go to Meal Plan</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <View>
            <View style={{ height: 6, backgroundColor: BORDER, borderRadius: 3, marginBottom: 6 }}>
              <View style={{ height: 6, backgroundColor: SUCCESS, borderRadius: 3, width: `${(done / total) * 100}%` }} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ fontSize: 12, color: T.muted, fontWeight: '600' }}>{done} of {total} got</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {done ? <TouchableOpacity onPress={() => setGot((g) => ({ ...g, [week]: [] }))} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: BORDER, backgroundColor: '#fff' }}><Text style={{ fontSize: 12, fontWeight: '700', color: C }}>Untick all</Text></TouchableOpacity> : null}
                {extras.some((e) => e.week === week) ? <TouchableOpacity onPress={() => setExtras((x) => x.filter((e) => e.week !== week))} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: BORDER, backgroundColor: '#fff' }}><Text style={{ fontSize: 12, fontWeight: '700', color: C }}>Clear added recipes</Text></TouchableOpacity> : null}
              </View>
            </View>
          </View>
          {groups.map((g) => (
            <View key={g.aisle}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: T.muted, letterSpacing: 0.5, marginBottom: 6, marginTop: 4, textTransform: 'uppercase' }}>{AISLE_LABELS[g.aisle]}</Text>
              <View style={{ ...card, overflow: 'hidden' }}>
                {g.items.map((l) => {
                  const on = ticked.includes(l.key)
                  return (
                    <TouchableOpacity key={l.key} onPress={() => toggle(l.key)} activeOpacity={0.7} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' }}>
                      {on ? <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: SUCCESS, borderWidth: 2, borderColor: SUCCESS, alignItems: 'center', justifyContent: 'center' }}><Icon name="Check" size={12} colour="#fff" /></View>
                        : <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#D1D5DB' }} />}
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 15, fontWeight: '600', color: on ? T.muted : T.ink, textDecorationLine: on ? 'line-through' : 'none' }}>{l.name}</Text>
                        <Text style={{ fontSize: 12, color: T.muted, marginTop: 1 }}>{ingredientAmount(l.item, l.serves)}</Text>
                        <Text style={{ fontSize: 11, color: T.muted, marginTop: 1 }} numberOfLines={2}>For {l.uses.join(', ')}</Text>
                      </View>
                    </TouchableOpacity>
                  )
                })}
              </View>
            </View>
          ))}
        </>
      )}
    </Screen>
  )
}

// ── Favourites (Nutrition's My Recipes) ──────────────────────────────────────────────────────────
function Favourites() {
  const [favs] = useStore<string[]>('favs', [])
  const [open, setOpen] = useState<CookbookRecipe | null>(null)
  const list = favs.map(recipeById).filter(Boolean) as CookbookRecipe[]
  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <Screen>
        <Back title="Favourites" />
        {list.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 60, paddingHorizontal: 16 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink, marginBottom: 8 }}>No favourites yet</Text>
            <Text style={{ fontSize: 13, color: T.muted, textAlign: 'center', lineHeight: 19 }}>Open a recipe and tap Save to favourites to keep it here.</Text>
          </View>
        ) : list.map((r) => <RecipeCard key={r.id} r={r} lite={false} fav onPress={() => setOpen(r)} />)}
      </Screen>
      {open ? <RecipeSheet recipe={open} startLite={false} onClose={() => setOpen(null)} /> : null}
    </View>
  )
}

