// lib/cookbook.ts
// ADDED (Nov 9 2026): the Cookbook tab's recipes, from the 200 High Protein Meals book.
//
// constants/cookbook.json is built from the book's own data (the High Protein Meals
// artifact): every recipe, both versions (standard and about 500 kcal), ingredient amounts,
// steps and notes. Macros per ingredient are worked out the same way the book does (per
// 100g label values, or per item for eggs, tins, wraps and slices), so the totals match
// the book. Ingredient rows are per ONE serve; the screen scales them by the servings
// picked. Book prices are left out on purpose: they are shelf estimates that date fast.

// [key, amount for one serve (grams, ml or a count), grams, energy kcal, protein g, carbs g, fat g, fibre g]
export type CookbookItem = [string, number, number, number, number, number, number, number]
// [kcal, protein, carbs, fat, fibre] for one serve
export type CookbookTotal = [number, number, number, number, number]

export type CookbookRecipe = {
  id: string
  name: string
  time: string
  tags: string[]
  blurb: string
  extra: string[]
  steps: string[]
  note: string
  items: CookbookItem[]
  total: CookbookTotal
  lite: CookbookItem[] | null      // null = the standard recipe is already about 500 kcal
  liteTotal: CookbookTotal | null
  liteNote: string
}

// key -> [name, 'g' | 'ml'] for weighed foods, or [name, singular, plural] for counted ones
type CookbookFood = [string, string] | [string, string, string]
type CookbookData = { foods: Record<string, CookbookFood>; recipes: CookbookRecipe[] }

// CHANGED (1 Dec 2026, Taj: the apps sat on the opening screen for seconds): the book's data is read
// the first time the Cookbook (or a shared recipe card) needs it, not while the app opens.
let DATA: CookbookData | null = null
function data(): CookbookData {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  if (!DATA) DATA = require('../data/cookbook.json') as CookbookData
  return DATA
}

export function cookbookRecipes(): CookbookRecipe[] { return data().recipes }
export const foodName = (key: string) => data().foods[key]?.[0] ?? key

const FRACTIONS: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾' }
export function amountText(n: number): string {
  const whole = Math.floor(n)
  const frac = Math.round((n - whole) * 100) / 100
  if (frac === 0) return String(whole)
  const f = FRACTIONS[String(frac)]
  if (f) return (whole ? String(whole) : '') + f
  return String(Math.round(n * 10) / 10)
}

// "300g", "150ml", "½ egg", "3 eggs", scaled to the servings picked.
export function ingredientAmount(item: CookbookItem, servings: number): string {
  const food = data().foods[item[0]]
  const n = item[1] * servings
  if (!food) return amountText(n)
  if (food.length === 2) return `${Math.round(n)}${food[1]}`
  return `${amountText(n)} ${n > 1 ? food[2] : food[1]}`
}

export const COOKBOOK_CATEGORIES: { key: string; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'chicken', label: 'Chicken' },
  { key: 'beef', label: 'Beef' },
  { key: 'pork', label: 'Pork and turkey' },
  { key: 'seafood', label: 'Seafood' },
  { key: 'pasta', label: 'Pasta' },
  { key: 'bowls', label: 'Bowls' },
  { key: 'wraps', label: 'Wraps and sandwiches' },
  { key: 'veg', label: 'Veg and soups' },
  { key: 'snacks', label: 'Snacks' },
  { key: 'airfryer', label: 'Air fryer' },
  { key: 'mealprep', label: 'Meal prep' },
]

export function matchesCategory(r: CookbookRecipe, cat: string): boolean {
  if (cat === 'all') return true
  if (cat === 'pork') return r.tags.includes('pork') || r.tags.includes('turkey')
  return r.tags.includes(cat)
}

export function matchesSearch(r: CookbookRecipe, q: string): boolean {
  const t = q.trim().toLowerCase()
  if (!t) return true
  const hay = [r.name, r.blurb, ...r.items.map(i => foodName(i[0]))].join(' ').toLowerCase()
  return t.split(/\s+/).every(w => hay.includes(w))
}

const r1 = (n: number) => Math.round(n * 10) / 10

// One ingredient row, scaled to `servings`, in the shape food_logs / meal_plan_items /
// saved_recipe_items use. food_id stays null: these are the book's ingredients, not rows
// from the foods table (same as an unmatched ingredient in Import Recipe).
export function scaledRow(item: CookbookItem, servings: number) {
  const [key, , g, cal, p, c, f, fi] = item
  return {
    food_id: null as string | null,
    food_name: foodName(key),
    serving_grams: r1(g * servings),
    calories: Math.round(cal * servings),
    protein_g: r1(p * servings),
    carbs_g: r1(c * servings),
    fat_g: r1(f * servings),
    fibre_g: r1(fi * servings),
    sodium_mg: null as number | null,
    sugar_g: null as number | null,
    saturated_fat_g: null as number | null,
    micronutrients: null as Record<string, number> | null,
  }
}
