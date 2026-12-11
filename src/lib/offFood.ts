// src/lib/offFood.ts: packaged foods from Open Food Facts, by barcode or by name.
// ADDED (12 Dec 2026, Taj: "no barcode scanner?"). The maths is Totality Nutrition's, copied unchanged from
// livewell nutrition/lib/foodSearch.ts (per-serve numbers typed into per-100g fields, kJ read as kcal,
// servings written as text), so a scan here gives the same numbers as a scan in Nutrition.
// Open Food Facts needs no account, so scanning and brand search work before anyone signs in.

export type OffFood = { id: string; name: string; brand?: string; p: number; kcal: number; carbs: number; fat: number; serve: number; label?: string }

export function asText(v: unknown): string {
  if (v == null) return ''
  if (Array.isArray(v)) return v.filter((x) => x != null && String(x).trim()).map((x) => String(x).trim()).join(', ')
  return String(v)
}

function offKcal100(n: Record<string, any>): number | undefined {
  if (typeof n['energy-kcal_100g'] === 'number') return n['energy-kcal_100g']
  if (typeof n.energy_100g === 'number') return n.energy_100g / 4.184
  return undefined
}
function offKcalServing(n: Record<string, any>): number | undefined {
  if (typeof n['energy-kcal_serving'] === 'number') return n['energy-kcal_serving']
  if (typeof n.energy_serving === 'number') return n.energy_serving / 4.184
  return undefined
}
// FIX (Sep 2026): some Open Food Facts community entries mislabel their
// per-serving nutrition as "per 100g", a common data-entry mistake for
// drinks/protein products sold in large single-serve bottles, where the
// label's headline numbers are "per serve" but get typed into OFF's
// per-100g fields anyway. Left uncorrected, the app's own maths (serving
// total = per_100g * grams/100) then multiplies an already-serving-sized
// number back up again, e.g. a 500g bottle whose true calories are ~58/100g
// had its OFF entry read "292 cal/100g" (the whole-bottle total), so "your
// serving" showed 1460 cal instead of ~292. Detected by comparing OFF's own
// `_100g` energy figure against its `_serving` figure: when they're close to
// each other while the product's serving size is well over 100g, the `_100g`
// field is actually the per-serving value and needs dividing back down by
// servingG/100 instead of being trusted directly. Applied uniformly to all
// four macros once energy trips the check, since a mislabeled product has
// its protein/carbs/fat fields wrong the same way.
//
// FIX (Oct 14 2026): the original check only fired when servingG > 150, so a mislabeled
// 30g bar / 125g pack slipped through. If the per-100g and per-serving energy figures are
// within 15% of each other, the serving can only genuinely be ~100g (87-115g); any serving
// clearly away from 100g means the _100g fields are really per-serving. The window below
// (under 80g or over 125g) keeps a margin so a true ~100g serving is never "corrected".
export function resolveOffMacrosPer100g(n: Record<string, any>, servingG: number) {
  const kcal100 = offKcal100(n)
  const kcalServing = offKcalServing(n)

  const mislabeled =
    (servingG < 80 || servingG > 125) &&
    kcal100 != null && kcalServing != null && kcalServing > 0 &&
    Math.abs(kcal100 - kcalServing) < kcalServing * 0.15

  const factor = 100 / servingG
  function per100(v100: number | undefined, vServing: number | undefined): number {
    if (mislabeled && typeof vServing === 'number') return vServing * factor
    return typeof v100 === 'number' ? v100 : 0
  }

  const protein = Math.round(per100(n.proteins_100g, n.proteins_serving) * 10) / 10
  const carbs = Math.round(per100(n.carbohydrates_100g, n.carbohydrates_serving) * 10) / 10
  const fat = Math.round(per100(n.fat_100g, n.fat_serving) * 10) / 10

  return {
    calories_per_100g: fillMissingCalories(Math.round(per100(kcal100, kcalServing)), protein, carbs, fat),
    protein_per_100g: protein,
    carbs_per_100g: carbs,
    fat_per_100g: fat,
    mislabeled,
  }
}

// FIX (Oct 23 2026): some Open Food Facts entries have protein/carbs/fat filled in but no
// energy figure (or a 0), so the product showed "0 cal" while carrying 10g fat per 100g
// (reported on Québon Ultra'crème). When calories are missing or 0 but the macros clearly
// carry energy, work calories out from the macros (4/4/9 per gram) instead of trusting 0.
export function kcalFromMacros(protein: number, carbs: number, fat: number): number {
  return Math.round((protein || 0) * 4 + (carbs || 0) * 4 + (fat || 0) * 9)
}
export function fillMissingCalories(cal: number | null | undefined, protein: number, carbs: number, fat: number): number {
  const est = kcalFromMacros(protein, carbs, fat)
  if ((cal == null || !isFinite(cal) || cal <= 0) && est >= 5) return est
  return cal ?? 0
}


// ---------------------------------------------------------------------------
// Serving size resolution (FIX Oct 14 2026, barcode scan showed macros for far more
// food than the label's serve). Open Food Facts stores the label serving in two places:
// `serving_quantity` (a clean number) and `serving_size` (free text, e.g. "30 g",
// "1 cup (250 ml)", "2 biscuits (35g)"). Many products only fill the text field. We
// used to read just serving_quantity and silently fall back to 100g, so those products
// opened on 100g worth of macros and a "serve (100g)" unit that wasn't the label serve.
// ---------------------------------------------------------------------------

export type ServingSource = 'label' | 'inferred' | 'default'

const SERVING_MIN_G = 1
const SERVING_MAX_G = 2000

// Pulls the first gram/ml-style quantity out of free text. Returns grams (ml treated 1:1,
// the same assumption the rest of the app makes), or null if none found.
export function parseServingGrams(text: unknown): number | null {
  if (typeof text !== 'string') return null
  const re = /(\d+(?:[.,]\d+)?)\s*(kg|g|gm|grams?|ml|millilit(?:re|er)s?|cl|l|litres?|liters?|fl\.?\s*oz|oz)\b/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    const value = parseFloat(m[1].replace(',', '.'))
    const unit = m[2].toLowerCase().replace(/\s+/g, '').replace('.', '')
    if (!isFinite(value) || value <= 0) continue
    let grams: number
    if (unit === 'kg') grams = value * 1000
    else if (unit === 'l' || unit.startsWith('lit')) grams = value * 1000
    else if (unit === 'cl') grams = value * 10
    else if (unit === 'floz') grams = value * 29.5735
    else if (unit === 'oz') grams = value * 28.3495
    else grams = value
    if (grams >= SERVING_MIN_G && grams <= SERVING_MAX_G) return Math.round(grams * 10) / 10
  }
  return null
}

// Works out the label serving for an Open Food Facts product, in order of trust:
//   1. serving_quantity  2. serving_size text  3. inferred from energy_serving vs energy_100g
//   4. nothing usable -> 100g with source 'default' (caller shows a "no serving on label" note).
export function resolveOffServing(p: any): { grams: number; source: ServingSource } {
  const qty = parseFloat(p?.serving_quantity)
  if (isFinite(qty) && qty >= SERVING_MIN_G && qty <= SERVING_MAX_G) return { grams: qty, source: 'label' }

  const fromText = parseServingGrams(p?.serving_size)
  if (fromText != null) return { grams: fromText, source: 'label' }

  const n = p?.nutriments ?? {}
  const kcal100 = offKcal100(n)
  const kcalServing = offKcalServing(n)
  if (kcal100 != null && kcalServing != null && kcal100 > 20 && kcalServing > 0) {
    const ratio = kcalServing / kcal100
    // A ratio near 1 is ambiguous (a true ~100g serve, or a mislabeled per-serve entry), so
    // only infer when the two figures clearly differ.
    if (ratio < 0.85 || ratio > 1.18) {
      const grams = Math.round(ratio * 100)
      if (grams >= 5 && grams <= 1500) return { grams, source: 'inferred' }
    }
  }
  return { grams: 100, source: 'default' }
}

export async function fetchJsonWithTimeout(url: string, timeoutMs: number): Promise<any> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, { signal: controller.signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}


function toFood(p: any, id: string): OffFood | null {
  const name = asText(p?.product_name).trim()
  if (!name) return null
  const serving = resolveOffServing(p)
  const m = resolveOffMacrosPer100g(p?.nutriments ?? {}, serving.grams)
  if (!(m.calories_per_100g > 0 || m.protein_per_100g > 0)) return null
  return { id, name, brand: asText(p?.brands).split(',')[0].trim() || undefined, p: m.protein_per_100g, kcal: m.calories_per_100g, carbs: m.carbs_per_100g, fat: m.fat_per_100g,
    serve: serving.grams, label: serving.source === 'default' ? undefined : 'serve' }
}

/** A scanned barcode. null = Open Food Facts has never seen it. Throws when it can't be reached. */
export async function lookupBarcode(barcode: string): Promise<OffFood | null> {
  const url = `https://world.openfoodfacts.org/api/v0/product/${encodeURIComponent(barcode)}.json`
  let data: any
  try {
    try { data = await fetchJsonWithTimeout(url, 12000) }
    catch (first) { if (/HTTP 404/.test(first instanceof Error ? first.message : '')) throw first; data = await fetchJsonWithTimeout(url, 12000) }
  } catch (e) {
    if (/HTTP 404/.test(e instanceof Error ? e.message : '')) return null
    throw e
  }
  return data?.status === 1 ? toFood(data.product, `off_${barcode}`) : null
}

/** Packaged foods by name or brand. Empty when it can't be reached. */
export async function searchPackaged(term: string, limit = 15): Promise<OffFood[]> {
  let raw: any[] = []
  try {
    const d = await fetchJsonWithTimeout(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(term)}&page_size=${limit}&langs=en`, 6000)
    raw = Array.isArray(d?.hits) ? d.hits : []
  } catch {
    try {
      const d = await fetchJsonWithTimeout(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(term)}&search_simple=1&action=process&json=1&page_size=${limit}&lc=en`, 6000)
      raw = Array.isArray(d?.products) ? d.products : []
    } catch { return [] }
  }
  const out: OffFood[] = []
  for (const p of raw) { const f = toFood(p, `off_${asText(p?.code) || out.length}`); if (f) out.push(f) }
  return out
}
