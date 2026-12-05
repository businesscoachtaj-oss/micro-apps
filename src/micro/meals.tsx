// Protein Meals. The 200 recipes from the High Protein Meals book (the same data as Totality
// Nutrition's Cookbook). All 200 free (Taj, 5 Dec 2026). The weekly meal plan and shopping list with the upgrade.
import React, { useMemo, useState } from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import { COOKBOOK_CATEGORIES, cookbookRecipes, foodName, ingredientAmount, matchesCategory, matchesSearch, type CookbookItem, type CookbookRecipe } from '../lib/cookbook'
import { useStore } from '../store'
import { Back, BigLink, Button, C, Card, Chip, Field, H, Header, Icon, Label, Locked, ON, P, Row, Screen, Settings, Stepper, T, TINT, Tabs, Tile, UpgradeCard, tint, usePro, useNav, useUpgrade } from './shared'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
type Plan = Record<string, { id: string; serves: number } | null>
const isFree = (_i: number) => true // every recipe is free

export default function Meals() {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const all = useMemo(() => cookbookRecipes().map((r, i) => ({ r, free: isFree(i) })), [])
  const [cat, setCat] = useState('all')
  const [q, setQ] = useState('')
  const [lite, setLite] = useState(false)
  const [plan] = useStore<Plan>('plan', {})
  const list = all.filter(({ r }) => matchesCategory(r, cat) && matchesSearch(r, q)).sort((a, b) => Number(b.free || pro) - Number(a.free || pro))
  const open = (r: CookbookRecipe, free: boolean) => (free || pro ? nav.push(<Recipe r={r} />) : upgrade())
  const planned = DAYS.filter((d) => plan[d]).length
  return (
    <Screen>
      <Header title="Protein Meals" sub="200 high protein meals" onSettings={() => nav.push(<Settings />)} />
      <Card onPress={() => (pro ? nav.push(<WeekPlan />) : upgrade())}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <H>This week</H>
          <Text style={{ color: C, fontWeight: '800', fontSize: 14 }}>{pro ? `${planned} of 7 planned` : 'With the upgrade'}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {DAYS.map((d) => (
            <View key={d} style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 12, backgroundColor: plan[d] ? C : TINT }}>
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: plan[d] ? ON : C }}>{d}</Text>
              <Icon name={pro ? 'Utensils' : 'Lock'} size={13} colour={plan[d] ? ON : C} />
            </View>
          ))}
        </View>
      </Card>
      <Field value={q} onChange={setQ} placeholder="Search meals or ingredients" />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {COOKBOOK_CATEGORIES.slice(0, 9).map((c) => <Chip key={c.key} text={c.label} on={cat === c.key} onPress={() => setCat(c.key)} />)}
      </View>
      <Tabs items={[['std', 'Standard'], ['lite', 'About 500 cal']]} value={lite ? 'lite' : 'std'} onChange={(k) => setLite(k === 'lite')} />
      <Label>{list.length} meals</Label>
      {list.slice(0, 40).map(({ r, free }) => {
        const t = lite && r.liteTotal ? r.liteTotal : r.total
        const open_ = free || pro
        return (
          <Card key={r.id} pad={14} onPress={() => open(r, free)}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15.5, fontWeight: '700', color: open_ ? T.ink : T.muted }}>{r.name}</Text>
                <Text style={{ fontSize: 12.5, color: T.muted, marginTop: 2 }} numberOfLines={2}>{r.blurb}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                  <Icon name="Clock" size={12} colour={T.muted} /><Text style={{ fontSize: 12, color: T.muted }}>{r.time}</Text>
                </View>
              </View>
              {open_ ? null : <Icon name="Lock" size={14} colour={T.muted} />}
            </View>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
              <Tile value={`${t[0]}`} label="cal" />
              <Tile value={`${Math.round(t[1])}g`} label="protein" colour={C} />
              <Tile value={`${Math.round(t[2])}g`} label="carbs" />
              <Tile value={`${Math.round(t[3])}g`} label="fat" />
            </View>
          </Card>
        )
      })}
      {!pro ? <UpgradeCard onPress={() => upgrade()} /> : null}
      <BigLink />
    </Screen>
  )
}

function Recipe({ r }: { r: CookbookRecipe }) {
  const nav = useNav()
  const { pro } = usePro()
  const [serves, setServes] = useState(r.tags.includes('mealprep') ? 5 : 1)
  const [lite, setLite] = useState(false)
  const items: CookbookItem[] = lite && r.lite ? r.lite : r.items
  const total = lite && r.liteTotal ? r.liteTotal : r.total
  const [, setPlan] = useStore<Plan>('plan', {})
  return (
    <Screen>
      <Back title={r.name} sub={r.time} />
      <P muted>{r.blurb}</P>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Tile value={`${total[0]}`} label="cal" style={{ backgroundColor: T.card }} />
        <Tile value={`${Math.round(total[1])}g`} label="protein" colour={C} style={{ backgroundColor: T.card }} />
        <Tile value={`${Math.round(total[2])}g`} label="carbs" style={{ backgroundColor: T.card }} />
        <Tile value={`${Math.round(total[3])}g`} label="fat" style={{ backgroundColor: T.card }} />
      </View>
      {r.lite ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip text="Standard" on={!lite} onPress={() => setLite(false)} />
          <Chip text="About 500 cal" on={lite} onPress={() => setLite(true)} />
        </View>
      ) : null}
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <H style={{ marginBottom: 0 }}>Ingredients</H>
          <Stepper value={serves} min={1} onChange={setServes} suffix={serves === 1 ? 'serve' : 'serves'} />
        </View>
        {items.map((it, i) => (
          <Row key={it[0] + i} last={i === items.length - 1}>
            <Text style={{ flex: 1, color: T.ink }}>{foodName(it[0])}</Text>
            <Text style={{ color: T.muted, fontWeight: '700' }}>{ingredientAmount(it, serves)}</Text>
          </Row>
        ))}
        {r.extra.length ? <P muted style={{ marginTop: 8 }}>Also: {r.extra.join(', ')}</P> : null}
      </Card>
      <Card>
        <H>Method</H>
        {r.steps.map((s, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 10, paddingVertical: 6 }}>
            <Text style={{ color: C, fontWeight: '800', width: 18 }}>{i + 1}</Text>
            <P style={{ flex: 1 }}>{s}</P>
          </View>
        ))}
        {r.note ? <P muted style={{ marginTop: 6 }}>{r.note}</P> : null}
      </Card>
      {pro ? (
        <Card>
          <H>Add to this week</H>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            {DAYS.map((d) => <Chip key={d} text={d} onPress={() => { setPlan((p) => ({ ...p, [d]: { id: r.id, serves } })); nav.pop() }} />)}
          </View>
        </Card>
      ) : null}
    </Screen>
  )
}

function WeekPlan() {
  const nav = useNav()
  const [plan, setPlan] = useStore<Plan>('plan', {})
  const byId = useMemo(() => Object.fromEntries(cookbookRecipes().map((r) => [r.id, r])), [])
  return (
    <Screen>
      <Back title="This week" sub="One meal a day, tap a recipe and pick a day to add it" right={<Text onPress={() => nav.push(<Shopping />)} style={{ color: C, fontWeight: '800' }}>Shopping list</Text>} />
      {DAYS.map((d) => {
        const p = plan[d], r = p ? byId[p.id] : null
        return (
          <Card key={d} pad={14} onPress={r ? () => nav.push(<Recipe r={r} />) : undefined}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Text style={{ width: 40, fontWeight: '800', color: C }}>{d}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', color: r ? T.ink : T.muted }}>{r ? r.name : 'Nothing planned'}</Text>
                {r && p ? <Text style={{ color: T.muted, fontSize: 12.5 }}>{p.serves} serve{p.serves > 1 ? 's' : ''}, {Math.round(r.total[1])} g protein each</Text> : null}
              </View>
              {r ? <TouchableOpacity onPress={() => setPlan((x) => ({ ...x, [d]: null }))} hitSlop={10}><Icon name="X" size={16} colour={T.muted} /></TouchableOpacity> : null}
            </View>
          </Card>
        )
      })}
      <Button title="Shopping list" icon="ShoppingCart" onPress={() => nav.push(<Shopping />)} />
    </Screen>
  )
}

function Shopping() {
  const [plan] = useStore<Plan>('plan', {})
  const [got, setGot] = useStore<string[]>('got', [])
  const byId = useMemo(() => Object.fromEntries(cookbookRecipes().map((r) => [r.id, r])), [])
  const totals = useMemo(() => {
    const m = new Map<string, { item: CookbookItem; serves: number }>()
    for (const p of Object.values(plan)) {
      const r = p && byId[p.id]
      if (!r || !p) continue
      for (const it of r.items) {
        const cur = m.get(it[0])
        if (cur) cur.serves += (it[1] * p.serves) / cur.item[1]
        else m.set(it[0], { item: it, serves: p.serves })
      }
    }
    return [...m.values()].sort((a, b) => foodName(a.item[0]).localeCompare(foodName(b.item[0])))
  }, [plan])
  return (
    <Screen>
      <Back title="Shopping list" sub="For this week's plan" />
      {totals.length === 0 ? <Card><P muted>Add recipes to this week and they show up here.</P></Card> : (
        <Card>
          {totals.map(({ item, serves }, i) => {
            const on = got.includes(item[0])
            return (
              <Row key={item[0]} last={i === totals.length - 1} onPress={() => setGot((g) => (on ? g.filter((x) => x !== item[0]) : [...g, item[0]]))}>
                <View style={{ width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: C, backgroundColor: on ? C : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  {on ? <Icon name="Check" size={14} colour={ON} /> : null}
                </View>
                <Text style={{ flex: 1, color: T.ink, textDecorationLine: on ? 'line-through' : 'none', opacity: on ? 0.5 : 1 }}>{foodName(item[0])}</Text>
                <Text style={{ color: T.muted, fontWeight: '700' }}>{ingredientAmount(item, serves)}</Text>
              </Row>
            )
          })}
        </Card>
      )}
      {got.length ? <Button title="Clear ticks" ghost small onPress={() => setGot([])} /> : null}
    </Screen>
  )
}
