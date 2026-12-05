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
  training: { name: 'Totality Training', line: 'Every plan, your full history and progress. A$8.99 a month.', colour: '#D92B2B', url: 'https://totality360.com.au/training' },
  nutrition: { name: 'Totality Nutrition', line: 'Track every meal, not just one number. A$8.99 a month.', colour: '#1565A0', url: 'https://totality360.com.au/nutrition' },
}

/** A$1.99 a month, one product per app. */
export const productId = (id: string) => `app.totality.${id}.monthly`
