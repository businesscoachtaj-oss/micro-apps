// Protein Tracker. Search a food, pick the amount, see protein for the day. Saves to food_logs
// (the same table as Totality Nutrition) once signed in. Upgrade: saved meals, history, trend.
import React, { useMemo, useState } from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import { AUSTRALIAN_FOODS, type LocalFood } from '../data/australianFoods'
import { onFirstSignIn, remoteDelete, remotePut, supabase, useSession } from '../account'
import { dayKey, lastDays, uuid, weekdayLetter } from '../day'
import { getValue, useStore } from '../store'
import { Back, Bar, Bars, BigLink, Button, C, Card, Chip, Field, H, Header, Icon, Line, Locked, P, Row, Screen, Settings, Stepper, T, UpgradeCard, fmt, usePro, useNav, useUpgrade } from './shared'

type Entry = { id: string; day: string; name: string; grams: number; protein: number; kcal: number; carbs: number; fat: number }
type Food = { id: string; name: string; brand?: string | null; p: number; kcal: number; carbs: number; fat: number; serve: number; label?: string | null }
type Meal = { id: string; name: string; items: Omit<Entry, 'id' | 'day'>[] }

const toFood = (f: LocalFood): Food => ({ id: f.id, name: f.name, brand: f.brand, p: f.protein_per_100g, kcal: f.calories_per_100g, carbs: f.carbs_per_100g, fat: f.fat_per_100g, serve: f.default_serving_g, label: f.serving_label })
const row = (e: Entry) => ({ id: e.id, food_name: e.name, serving_grams: e.grams, protein_g: e.protein, calories: e.kcal, carbs_g: e.carbs, fat_g: e.fat, logged_date: e.day, meal_type: 'snack' })

onFirstSignIn(async () => { for (const e of getValue<Entry[]>('entries', [])) remotePut('food_logs', row(e)) })

export default function Protein() {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const [entries, setEntries] = useStore<Entry[]>('entries', [])
  const [goal] = useStore<number>('goal', 150)
  const [meals] = useStore<Meal[]>('meals', [])
  const today = dayKey()
  const todays = entries.filter((e) => e.day === today)
  const total = Math.round(todays.reduce((s, e) => s + e.protein, 0))
  const left = Math.max(0, goal - total)
  const remove = (id: string) => { setEntries((all) => all.filter((e) => e.id !== id)); remoteDelete('food_logs', id) }
  const logMeal = (m: Meal) => {
    const add = m.items.map((it) => ({ ...it, id: uuid(), day: today }))
    setEntries((all) => [...add, ...all])
    add.forEach((e) => remotePut('food_logs', row(e)))
  }
  const trend = lastDays(14).map((d) => entries.filter((e) => e.day === d).reduce((s, e) => s + e.protein, 0))

  return (
    <Screen>
      <Header title="Protein" sub={`Goal ${goal} g a day`} onSettings={() => nav.push(<ProteinSettings />)} />
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          <Text style={{ fontSize: 64, fontWeight: '800', color: C, letterSpacing: -2, lineHeight: 66 }}>{total}</Text>
          <Text style={{ fontSize: 20, fontWeight: '800', color: T.muted, marginBottom: 8 }}>/ {goal} g</Text>
        </View>
        <View style={{ marginTop: 12 }}><Bar value={total / goal} h={14} /></View>
        <Text style={{ fontSize: 14, color: T.ink, fontWeight: '700', marginTop: 10 }}>
          {left > 0 ? `${left} g to go. ${left > 40 ? 'A chicken breast is about 46 g.' : left > 20 ? 'A tin of tuna is about 25 g.' : 'A Greek yoghurt would do it.'}` : 'Goal done for today'}
        </Text>
      </Card>
      <TouchableOpacity onPress={() => nav.push(<FoodSearch />)} accessibilityRole="button"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: T.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: T.line }}>
        <Icon name="Search" size={18} colour={T.muted} />
        <Text style={{ color: T.muted, fontSize: 15 }}>Search a food</Text>
      </TouchableOpacity>
      {meals.length && pro ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {meals.map((m) => <Chip key={m.id} text={`+ ${m.name}`} onPress={() => logMeal(m)} />)}
        </View>
      ) : null}
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <H>Today</H>
          {todays.length > 1 ? <Text onPress={() => (pro ? nav.push(<SaveMeal items={todays} />) : upgrade())} style={{ color: C, fontWeight: '700' }}>Save as a meal</Text> : null}
        </View>
        {todays.length === 0 ? <Text style={{ color: T.muted }}>Nothing yet today.</Text> : todays.map((e, i) => (
          <Row key={e.id} last={i === todays.length - 1}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: T.ink, fontSize: 15 }}>{e.name}</Text>
              <Text style={{ color: T.muted, fontSize: 12.5 }}>{e.grams} g</Text>
            </View>
            <Text style={{ color: C, fontSize: 15, fontWeight: '800' }}>{fmt(e.protein)} g</Text>
            <TouchableOpacity onPress={() => remove(e.id)} hitSlop={10} accessibilityLabel={`Remove ${e.name}`}><Icon name="X" size={16} colour={T.muted} /></TouchableOpacity>
          </Row>
        ))}
      </Card>
      {(
        <Card>
          <H>Last 2 weeks</H>
          <Bars values={trend} labels={lastDays(14).map((d, i) => (i % 2 ? '' : weekdayLetter(d)))} w={300} h={100} />
        </Card>
      )}
      {!pro ? <UpgradeCard onPress={() => upgrade()} /> : null}
      <BigLink />
    </Screen>
  )
}

function FoodSearch() {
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
      <Back title="Add food" />
      <Field value={q} onChange={search} placeholder="Chicken, eggs, yoghurt" autoFocus />
      <Card pad={6}>
        {list.map((f, i) => (
          <Row key={f.id} last={i === list.length - 1} onPress={() => nav.push(<Amount food={f} />)} style={{ paddingHorizontal: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: T.ink, fontSize: 15 }}>{f.name}{f.brand ? `, ${f.brand}` : ''}</Text>
              <Text style={{ color: T.muted, fontSize: 12.5 }}>{fmt(f.p, 1)} g protein in 100 g</Text>
            </View>
            <Icon name="Plus" size={18} colour={C} />
          </Row>
        ))}
      </Card>
    </Screen>
  )
}

function Amount({ food }: { food: Food }) {
  const nav = useNav()
  const [, setEntries] = useStore<Entry[]>('entries', [])
  const [grams, setGrams] = useState(food.serve || 100)
  const k = grams / 100
  const add = () => {
    const e: Entry = { id: uuid(), day: dayKey(), name: food.name, grams, protein: Math.round(food.p * k * 10) / 10, kcal: Math.round(food.kcal * k), carbs: Math.round(food.carbs * k * 10) / 10, fat: Math.round(food.fat * k * 10) / 10 }
    setEntries((all) => [e, ...all])
    remotePut('food_logs', row(e))
    nav.pop(); nav.pop()
  }
  return (
    <Screen>
      <Back title={food.name} sub={food.label ? `1 serve is ${food.label}` : undefined} />
      <Card style={{ alignItems: 'center', gap: 14 }}>
        <Text style={{ fontSize: 56, fontWeight: '800', color: C }}>{fmt(food.p * k, 1)} g</Text>
        <P muted>protein</P>
        <Stepper value={grams} step={10} min={10} suffix="g" onChange={setGrams} />
      </Card>
      <Button title="Add" onPress={add} />
    </Screen>
  )
}

function SaveMeal({ items }: { items: Entry[] }) {
  const nav = useNav()
  const [, setMeals] = useStore<Meal[]>('meals', [])
  const [name, setName] = useState('')
  return (
    <Screen>
      <Back title="Save as a meal" />
      <P muted>Log all of these again in one tap.</P>
      <Field label="Name" value={name} onChange={setName} placeholder="Usual breakfast" autoFocus />
      <Button title="Save" disabled={!name.trim()} onPress={() => {
        setMeals((m) => [...m, { id: uuid(), name: name.trim(), items: items.map(({ id, day, ...rest }) => rest) }]); nav.pop()
      }} />
    </Screen>
  )
}

function ProteinSettings() {
  const [goal, setGoal] = useStore<number>('goal', 150)
  const [weight, setWeight] = useState('')
  const w = Number(weight)
  return (
    <Settings>
      <Card>
        <H>Daily goal</H>
        <Stepper value={goal} step={5} min={40} suffix="g" onChange={setGoal} />
        <View style={{ height: 14 }} />
        <Field label="Not sure? Your weight" value={weight} onChange={setWeight} numeric suffix="kg" placeholder="80" />
        {w > 30 ? (
          <View style={{ marginTop: 10, gap: 8 }}>
            <P muted>Around 1.6 to 2.2 g for each kg of body weight suits most people who lift. For you that is {Math.round(w * 1.6)} to {Math.round(w * 2.2)} g.</P>
            <Button title={`Use ${Math.round(w * 1.8)} g`} small onPress={() => setGoal(Math.round(w * 1.8 / 5) * 5)} />
          </View>
        ) : null}
      </Card>
    </Settings>
  )
}
