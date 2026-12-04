// src/store.ts: everything is saved on the phone first, so the app works with no account and no
// signal. Signing in also copies it to the person's Totality account (src/account.ts).
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect, useSyncExternalStore } from 'react'
import { APP_ID } from './variant'

const cache = new Map<string, unknown>()
const loaded = new Set<string>()
const subs = new Map<string, Set<() => void>>()
const k = (key: string) => `micro:${APP_ID}:${key}`

function emit(key: string) { subs.get(key)?.forEach((f) => f()) }

async function load(key: string) {
  if (loaded.has(key)) return
  loaded.add(key)
  try {
    const raw = await AsyncStorage.getItem(k(key))
    if (raw != null) { cache.set(key, JSON.parse(raw)); emit(key) }
  } catch { /* first run */ }
}

export function getValue<T>(key: string, initial: T): T {
  return (cache.has(key) ? cache.get(key) : initial) as T
}

export function setValue<T>(key: string, next: T | ((prev: T) => T), initial?: T) {
  const prev = getValue(key, initial as T)
  const value = typeof next === 'function' ? (next as (p: T) => T)(prev) : next
  cache.set(key, value)
  emit(key)
  AsyncStorage.setItem(k(key), JSON.stringify(value)).catch(() => {})
}

/** useState that lives on the phone. */
export function useStore<T>(key: string, initial: T): [T, (next: T | ((prev: T) => T)) => void] {
  useEffect(() => { load(key) }, [key])
  const value = useSyncExternalStore(
    (cb) => { const s = subs.get(key) ?? new Set(); s.add(cb); subs.set(key, s); return () => { s.delete(cb) } },
    () => getValue(key, initial),
    () => getValue(key, initial),
  )
  return [value, (next) => setValue(key, next, initial)]
}

/** For the review build: put demo data in before the screen loads. */
export function seed(values: Record<string, unknown>) {
  for (const [key, v] of Object.entries(values)) { cache.set(key, v); loaded.add(key) }
}
