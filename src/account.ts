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
import { cleanEmail } from './email'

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
  const { error } = await supabase.auth.signInWithOtp({ email: cleanEmail(email), options: { shouldCreateUser: true } })
  return error ? 'That email did not work. Check it and try again.' : null
}

export async function verifyCode(email: string, code: string): Promise<string | null> {
  const { data, error } = await supabase.auth.verifyOtp({ email: cleanEmail(email), token: code.trim(), type: 'email' })
  if (error || !data.session) return 'That code did not work. Check it, or send a new one.'
  // Which micro app they came from (micro_app_signups). Safe to ignore if it fails.
  await supabase.from('micro_app_signups').upsert({ user_id: data.session.user.id, app_id: APP.id, platform: Platform.OS }, { onConflict: 'user_id,app_id', ignoreDuplicates: true })
  for (const b of backfills) await b().catch(() => {})
  return null
}

// FIX (28 Dec 2026): the server also wants a capital, a lowercase letter and a number, and turns down common
// passwords. The old message only said "at least 8 characters", so people kept trying and some gave up.
export const PASSWORD_RULE = 'Use at least 8 characters, with a capital letter, a lowercase letter and a number.'
export const passwordOk = (p: string) => p.length >= 8 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /[0-9]/.test(p)
export const NO_MATCH = 'We could not find a Totality account with that email and password. If you have not made one yet, create an account first. It is free.'
function friendly(msg: string): string {
  const m = msg.toLowerCase()
  if (m.includes('invalid login')) return NO_MATCH
  if (m.includes('already registered') || m.includes('already been registered')) return 'There is already an account with this email. Log in instead, with the same password you use in Totality, Training or Nutrition.'
  if (m.includes('weak and easy') || m.includes('pwned')) return 'That password is too common, so it is easy to guess. Try a different one.'
  if (m.includes('password')) return PASSWORD_RULE
  if (m.includes('email')) return 'Check the email address and try again.'
  if (m.includes('network') || m.includes('fetch')) return 'Could not connect. Check your internet and try again.'
  return msg
}
async function afterSignIn(userId: string) {
  // Which micro app they came from (micro_app_signups). Safe to ignore if it fails.
  await supabase.from('micro_app_signups').upsert({ user_id: userId, app_id: APP.id, platform: Platform.OS }, { onConflict: 'user_id,app_id', ignoreDuplicates: true })
  for (const b of backfills) await b().catch(() => {})
}
/** Sign up and log in with email and password, the same as Training and Nutrition (one Totality account).
 * Returns an error to show, 'check-email' when the email needs confirming first, or null when signed in. */
export async function signUp(name: string, email: string, password: string): Promise<string | null> {
  const { data, error } = await supabase.auth.signUp({ email: cleanEmail(email), password, options: { data: { first_name: name.trim() } } })
  if (error) return friendly(error.message)
  if (!data.session) return 'check-email'
  await new Promise((r) => setTimeout(r, 1200)) // the profile row is made by the sign up trigger
  await supabase.from('profiles').update({ full_name: name.trim(), terms_accepted_at: new Date().toISOString() }).eq('id', data.user!.id)
  await afterSignIn(data.user!.id)
  return null
}
export async function logIn(email: string, password: string): Promise<string | null> {
  const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail(email), password })
  if (error || !data.session) return friendly(error?.message ?? 'Something went wrong. Try again.')
  await afterSignIn(data.session.user.id)
  return null
}
export async function forgotPassword(email: string): Promise<string | null> {
  const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail(email), { redirectTo: 'https://totality-training.vercel.app/reset-password' })
  return error ? friendly(error.message) : null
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
