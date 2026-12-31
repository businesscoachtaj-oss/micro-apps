// src/apps.ts: the Totality micro apps (5 Dec 2026, Taj): one thing each, really good and cheap. 20 at first,
// 27 with the apps from the Leap Fitness comparison. Each is useful free, with Plus at A$1.99 a month for the
// extras (Water, Stretch and Sleep have no Plus). The list and each app's free and Plus features: apps.json.
// Same Supabase and the same tables as Totality, Training and Nutrition, so history carries over.
import LIST from './apps.json'

export type BigApp = 'training' | 'nutrition'
export type Family = 'nutrition' | 'training' | 'tools'
export type MicroApp = { id: string; short: string; store: string; sub: string; colour: string; family: Family; icon: string; big: BigApp; paid: string[] | null; free?: string[] }

/** The same colours as the main apps (livewell constants/colours.ts, 5 Dec 2026, Taj): nutrition apps are
 *  Totality Nutrition blue, training apps Totality Training red, tools the Super Admin purple. */
export const FAMILY: Record<Family, { primary: string; light: string; dark: string; tint: string }> = {
  nutrition: { primary: '#1565A0', light: '#4A8BC2', dark: '#0F4C7A', tint: '#E8F1FA' },
  training: { primary: '#D92B2B', light: '#E9615A', dark: '#A81D1D', tint: '#FCEBEA' },
  tools: { primary: '#6C3483', light: '#D7BDE2', dark: '#5B2C83', tint: '#F0E6F6' },
}

export const APPS = LIST as MicroApp[]
export const appById = (id: string) => APPS.find((a) => a.id === id)

export const BIG: Record<BigApp, { name: string; line: string; colour: string; url: string }> = {
  training: { name: 'Totality Training', line: 'Every plan, your full history and progress.', colour: '#D92B2B', url: 'https://totality360.com.au/training' },
  nutrition: { name: 'Totality Nutrition', line: 'Track every meal, not just one number.', colour: '#1565A0', url: 'https://totality360.com.au/nutrition' },
}

/** Plus prices. CHANGED (6 Dec 2026, Taj): three tiers, so a timer no longer costs the same as a full plan, and
 * a yearly option at about 10 times the monthly (save 16%). Same table as livewell micro-billing. */
export type Interval = 'month' | 'year'
const TIERS = { tool: ['A$0.99', 'A$9.99'], plus: ['A$1.99', 'A$19.99'], plan: ['A$2.99', 'A$29.99'] } as const
const TIER: Record<string, keyof typeof TIERS> = {
  timer: 'tool', habits: 'tool', steps: 'tool', fasting: 'tool',
  ppl: 'plan', upperlower: 'plan', fullbody: 'plan', strength: 'plan', homeworkout: 'plan', dumbbell: 'plan', glutes: 'plan',
}
export const priceFor = (id: string, interval: Interval = 'month') => TIERS[TIER[id] ?? 'plus'][interval === 'year' ? 1 : 0]

/** ADDED (1 Jan 2027, Taj): new year, 75% off the first year on a yearly plan until 31 Jan 2027 23:59 Sydney. Stripe
 * only, so never on iPhone. The micro-billing function puts it on at checkout with the same end time. */
export const newYearOn = () => Date.now() < (1801400340 - 600) * 1000
export const newYearPrice = (id: string) => `A$${(Math.round(parseFloat(priceFor(id, 'year').slice(2)) * 25) / 100).toFixed(2)}`

/** One iPhone product per app and period. */
export const productId = (id: string, interval: Interval = 'month') => `app.totality.${id}.${interval === 'year' ? 'yearly' : 'monthly'}`
