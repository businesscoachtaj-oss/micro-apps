// src/pro.ts: the Plus upgrade, monthly or yearly, at this app's price (src/apps.ts priceFor).
// CHANGED (5 Dec 2026, Taj): iPhone pays through Apple's in-app purchase (product app.totality.<id>.monthly);
// the phone's own App Store record says whether it is active. Android (and the web) always pay through
// Stripe, never Google Play: the micro-billing edge function makes the checkout and keeps
// micro_app_billing up to date, so Stripe purchases need the person signed in.
import { useEffect, useSyncExternalStore } from 'react'
import { AppState, Linking, Platform } from 'react-native'
import { supabase } from './account'
import { priceFor, productId, type Interval } from './apps'
import { APP, REVIEW_PRO } from './variant'
import { getValue, setValue, useStore } from './store'

/** True everywhere but iPhone: pay with Stripe. */
export const STRIPE_PAY = Platform.OS !== 'ios'

type IapModule = typeof import('expo-iap')
let mod: IapModule | null | undefined
function iap(): IapModule | null {
  if (STRIPE_PAY) return null
  if (mod === undefined) {
    try { mod = require('expo-iap') as IapModule; if (!mod?.initConnection) mod = null } catch { mod = null }
  }
  return mod
}

const SKU = productId(APP.id)
const SKU_YEAR = productId(APP.id, 'year')
const SKUS = [SKU, SKU_YEAR]
let connected: Promise<boolean> | null = null
function connect(): Promise<boolean> {
  const m = iap()
  if (!m) return Promise.resolve(false)
  if (!connected) connected = m.initConnection().then(() => true).catch(() => { connected = null; return false })
  return connected
}

// The last answer is kept on the phone so the app opens unlocked straight away.
const KEY = 'pro'
const listeners = new Set<() => void>()
let storePrices: { month?: string; year?: string } = {}
function setPro(v: boolean) { setValue(KEY, v, false); listeners.forEach((f) => f()) }

// ── Stripe (Android and web) ────────────────────────────────────────────────
async function billing<T>(action: string, extra?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('micro-billing', { body: { action, app: APP.id, ...extra } })
  if (error) {
    let msg = 'Payments are having trouble right now. Try again in a minute.'
    try { msg = (await (error as any).context?.json())?.error ?? msg } catch { /* keep the plain message */ }
    throw new Error(msg)
  }
  return data as T
}
const signedIn = async () => !!(await supabase.auth.getSession()).data.session

/** Stripe's billing page, to change the card or cancel. */
export async function managePro(): Promise<string | null> {
  try { const r = await billing<{ url: string }>('portal'); await Linking.openURL(r.url); return null } catch (e: any) { return e.message }
}

export async function refreshPro(): Promise<boolean> {
  if (!APP.paid) return false
  if (STRIPE_PAY) {
    if (!(await signedIn())) return getValue(KEY, false)
    try { const r = await billing<{ pro: boolean }>('sync'); setPro(!!r.pro); return !!r.pro } catch { return getValue(KEY, false) }
  }
  if (!(await connect())) return getValue(KEY, false)
  try {
    const list: any[] = (await iap()!.getAvailablePurchases()) ?? []
    const on = list.some((p) => SKUS.includes(p.productId))
    setPro(on)
    return on
  } catch { return getValue(KEY, false) }
}

async function loadPrice() {
  if (!(await connect())) return
  try {
    const list: any[] = (await iap()!.fetchProducts({ skus: SKUS, type: 'subs' })) ?? []
    storePrices = { month: list.find((p) => p.id === SKU || p.productId === SKU)?.displayPrice, year: list.find((p) => p.id === SKU_YEAR || p.productId === SKU_YEAR)?.displayPrice }
    listeners.forEach((f) => f())
  } catch { /* the store fills it in later */ }
}

/** 'sign-in' means the person needs to sign in first (Stripe purchases belong to an account). */
export async function buyPro(interval: Interval = 'month'): Promise<string | null> {
  if (STRIPE_PAY) {
    if (!(await signedIn())) return 'sign-in'
    try {
      const r = await billing<{ url?: string; already?: boolean }>('checkout', { interval })
      if (r.already) { await refreshPro(); return null }
      if (r.url) await Linking.openURL(r.url) // Stripe sends them back to the app, which checks again
      return null
    } catch (e: any) { return e.message }
  }
  if (!(await connect())) return 'The App Store is not available right now. Try again soon.'
  try {
    const m = iap()!
    await m.requestPurchase({ request: { ios: { sku: interval === 'year' ? SKU_YEAR : SKU } }, type: 'subs' })
    return null
  } catch (e: any) {
    return e?.code === iap()?.ErrorCode?.UserCancelled ? null : (e?.message || 'The purchase did not go through.')
  }
}

export async function restorePro(): Promise<boolean> { return refreshPro() }

/** Listens for finished purchases once, from the root layout. */
export function usePurchaseListener() {
  // Stripe: check again on open, when they come back to the app (from Stripe) and when they sign in.
  useEffect(() => {
    if (!STRIPE_PAY || !APP.paid || Platform.OS === 'web') return
    refreshPro()
    const a = AppState.addEventListener('change', (st) => { if (st === 'active') refreshPro() })
    const b = Linking.addEventListener('url', () => refreshPro())
    const c = supabase.auth.onAuthStateChange((e) => { if (e === 'SIGNED_IN') refreshPro() })
    return () => { a.remove(); b.remove(); c.data.subscription.unsubscribe() }
  }, [])
  useEffect(() => {
    const m = iap()
    if (!m || !APP.paid) return
    connect().then(() => { refreshPro(); loadPrice() })
    const a = m.purchaseUpdatedListener(async (p: any) => {
      if (!SKUS.includes(p?.productId)) return
      try { await m.finishTransaction({ purchase: p, isConsumable: false }) } catch { /* already finished */ }
      setPro(true)
    })
    return () => { a.remove() }
  }, [])
}

export function usePro(): { pro: boolean; price: string; yearPrice: string } {
  const [saved] = useStore<boolean>(KEY, false)
  const shown = useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => { listeners.delete(cb) } },
    () => storePrices,
    () => storePrices,
  )
  return { pro: !!APP.paid && (REVIEW_PRO || saved), price: shown.month ?? priceFor(APP.id), yearPrice: shown.year ?? priceFor(APP.id, 'year') }
}
