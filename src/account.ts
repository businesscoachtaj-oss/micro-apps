// src/account.ts: an optional Totality account. Everything works without one. Signing in copies the
// person's history into the same tables Training and Nutrition use (water_logs, weight_logs,
// body_measurements, food_logs, session_logs), so it is all there when they upgrade.
// Rows keep the id made on the phone, so sending one twice never doubles it.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient, type Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { Platform } from 'react-native'
import { APP } from './variant'
import { getValue, setValue, useStore } from './store'

const URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? ''
const KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? ''
export const ACCOUNTS_ON = !!URL && !!KEY

export const supabase = createClient(URL || 'https://example.supabase.co', KEY || 'none', {
  auth: { storage: AsyncStorage as any, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
})

let session: Session | null = null
const watchers = new Set<(s: Session | null) => void>()
if (ACCOUNTS_ON) {
  supabase.auth.getSession().then(({ data }) => { session = data.session; watchers.forEach((w) => w(session)); if (session) flush() })
  supabase.auth.onAuthStateChange((_e, s) => { session = s; watchers.forEach((w) => w(s)); if (s) flush() })
}

export function useSession(): Session | null {
  const [s, set] = useState<Session | null>(session)
  useEffect(() => { watchers.add(set); return () => { watchers.delete(set) } }, [])
  return s
}

export async function sendCode(email: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: true } })
  return error ? 'That email did not work. Check it and try again.' : null
}

export async function verifyCode(email: string, code: string): Promise<string | null> {
  const { data, error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'email' })
  if (error || !data.session) return 'That code did not work. Check it, or send a new one.'
  // Which micro app they came from (micro_app_signups). Safe to ignore if it fails.
  await supabase.from('micro_app_signups').upsert({ user_id: data.session.user.id, app_id: APP.id, platform: Platform.OS }, { onConflict: 'user_id,app_id', ignoreDuplicates: true })
  for (const b of backfills) await b().catch(() => {})
  return null
}

export async function signOut() { await supabase.auth.signOut() }

// ── Sending rows ──────────────────────────────────────────────────────────────
type Op = { kind: 'put'; table: string; row: Record<string, unknown> } | { kind: 'del'; table: string; id: string }
const QUEUE = 'syncQueue'

async function run(op: Op): Promise<boolean> {
  const uid = session?.user.id
  if (!uid) return false
  if (op.kind === 'put') {
    const { error } = await supabase.from(op.table).upsert({ ...op.row, client_id: uid }, { onConflict: 'id', ignoreDuplicates: true })
    return !error
  }
  const { error } = await supabase.from(op.table).delete().eq('id', op.id).eq('client_id', uid)
  return !error
}

let flushing = false
export async function flush() {
  if (flushing || !session) return
  flushing = true
  try {
    const left: Op[] = []
    for (const op of getValue<Op[]>(QUEUE, [])) if (!(await run(op))) left.push(op)
    setValue(QUEUE, left, [])
  } finally { flushing = false }
}

/** Saves a row to the person's account now, or as soon as they sign in. */
export function remotePut(table: string, row: Record<string, unknown>) {
  if (!ACCOUNTS_ON) return
  setValue<Op[]>(QUEUE, (q) => [...q, { kind: 'put', table, row }], [])
  flush()
}
export function remoteDelete(table: string, id: string) {
  if (!ACCOUNTS_ON) return
  setValue<Op[]>(QUEUE, (q) => [...q.filter((o) => !(o.kind === 'put' && o.row.id === id)), { kind: 'del', table, id }], [])
  flush()
}

/** Each app hands over what it already has on the phone the first time someone signs in. */
const backfills: (() => Promise<void>)[] = []
export function onFirstSignIn(f: () => Promise<void>) { backfills.push(f) }

// ── Exercise videos and ids (micro_exercise_media, readable without an account) ──
export type Media = { id: string; video: string | null; thumb: string | null }
export function useExerciseMedia(names: string[]): Record<string, Media> {
  const [media, setMedia] = useStore<Record<string, Media>>('media', {})
  const missing = names.filter((n) => !(n in media))
  const want = missing.join('|')
  useEffect(() => {
    if (!ACCOUNTS_ON || !missing.length) return
    supabase.rpc('micro_exercise_media', { p_names: missing }).then(({ data }) => {
      if (!Array.isArray(data)) return
      setMedia((m) => {
        const next = { ...m }
        for (const r of data as any[]) next[r.name] = { id: r.id, video: r.video_url?.endsWith('.mp4') ? r.video_url : null, thumb: r.thumbnail_url ?? null }
        return next
      })
    })
  }, [want])
  return media
}
