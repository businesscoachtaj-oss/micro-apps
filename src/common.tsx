// src/common.tsx: the screens every app shares. Upgrade, settings and saving your history.
import React, { useState } from 'react'
import { Linking, Platform, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { ACCOUNTS_ON, forgotPassword, logIn, NO_MATCH, PASSWORD_RULE, passwordOk, signOut, signUp, useSession } from './account'
import { cleanEmail, emailProblem } from './email'
import { BIG, newYearOn, newYearPrice, priceFor } from './apps'
import { STRIPE_PAY, buyPro, managePro, restorePro, usePro } from './pro'
import { APP } from './variant'
import { useStore } from './store'
import { showTourAgain } from './tour'
import { DrinkRemindersCard, WORKOUT_REMINDER_APPS, WorkoutReminderCard, canNotify } from './engine/reminders'
import { hasVoice } from './engine/voice'
import { AppIcon, Back, BigLink, BrandMark, Button, C, Card, Field, H, Icon, MenuRow, ON, P, Row, Screen, Section, T, TINT, Tali, lift, useNav } from './kit'

const PRIVACY = 'https://totality360.com.au/privacy'
// CHANGED (6 Dec 2026, Taj): Apple's licence only on iPhone, where Plus is paid through Apple. Android pays us
// through Stripe, so it links to our own terms (totality360.com.au/terms, section 5a).
const TERMS = Platform.OS === 'ios' ? 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/' : 'https://totality360.com.au/terms#micro-apps'
const SUPPORT = 'https://totality360.com.au/support'
const TERMS_TOTALITY = 'https://totality360.com.au/terms.html'

/** Opens the plans, or (with a feature name) the main apps' "part of the plan" screen for that feature first. */
export function useUpgrade() {
  const nav = useNav()
  return (feature?: string) => nav.push(feature ? <PaidGate feature={feature} /> : <Paywall />)
}

const LOCKED_BG = '#F7F8FA'
/** The main apps' lock screen for a paid feature (Nutrition components/PaidGate.tsx, Training PaidOnly). */
export function PaidGate({ feature }: { feature: string }) {
  const nav = useNav()
  const free = APP.free ?? []
  const paid = APP.paid ?? []
  return (
    <Screen>
      <Back title="" />
      <View style={{ alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingTop: 60, gap: 10 }}>
        {/* CHANGED (6 Dec 2026, Taj): the app's own mark, not Tali's head. */}
        <BrandMark size={84} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 }}>
          <Icon name="Lock" size={14} colour="#6B7280" />
          <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 0.8, color: '#6B7280' }}>PART OF {APP.short.toUpperCase()} PLUS</Text>
        </View>
        <Text style={{ fontSize: 22, fontWeight: '800', color: T.ink, textAlign: 'center' }}>{feature} {/s$/.test(feature) && !/ss$/.test(feature) ? 'are' : 'is'} on {APP.short} Plus</Text>
        {/* CHANGED (5 Dec 2026): two short lines instead of one long sentence listing every free feature. */}
        <Text style={{ fontSize: 15, lineHeight: 22, color: T.ink, textAlign: 'center' }}>
          {APP.short} Plus adds {listText(paid.map(lc))}, for {priceFor(APP.id)} a month or {priceFor(APP.id, 'year')} a year.
        </Text>
        {free.length ? <Text style={{ fontSize: 13.5, lineHeight: 20, color: '#6B7280', textAlign: 'center' }}>Everything you have now stays free.</Text> : null}
        <TouchableOpacity onPress={() => nav.push(<Paywall />)} activeOpacity={0.85} accessibilityRole="button"
          style={{ marginTop: 12, backgroundColor: C, borderRadius: 999, paddingVertical: 13, paddingHorizontal: 36 }}>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>See plans</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={nav.pop} activeOpacity={0.7} style={{ paddingVertical: 8 }}>
          <Text style={{ color: '#6B7280', fontWeight: '600', fontSize: 14 }}>Not now</Text>
        </TouchableOpacity>
      </View>
    </Screen>
  )
}
/** Lower case the first letter, except names (Tali). */
const lc = (x: string) => (/^(Tali|[A-Z]{2})/.test(x) ? x : x[0].toLowerCase() + x.slice(1))
const listText = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
export { LOCKED_BG }

function Pill({ text, colour, bg }: { text: string; colour: string; bg: string }) {
  return <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}><Text style={{ fontSize: 11, fontWeight: '800', color: colour, letterSpacing: 0.4 }}>{text}</Text></View>
}
const planCard = { backgroundColor: T.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card } as const

/** The plans, laid out like Training's Plans screen (livewell app/training/plans.tsx): a card for Free and
 * one for Plus, each with its price and what it has, then the small print. */
export function Paywall() {
  const nav = useNav()
  const { pro, price: monthPrice, yearPrice } = usePro()
  // ADDED (6 Dec 2026, Taj): Monthly or Yearly, the same switch as Training's Plans screen.
  const offer = STRIPE_PAY && !pro && newYearOn() // ADDED (1 Jan 2027): 75% off the first year
  const [yearly, setYearly] = useState(STRIPE_PAY && newYearOn())
  const price = yearly ? yearPrice : monthPrice
  const per = yearly ? 'a year' : 'a month'
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const buy = async () => {
    setBusy(true); const r = await buyPro(yearly ? 'year' : 'month'); setBusy(false)
    if (r === 'sign-in') { setMsg('Sign in first, so the upgrade is kept on your account.'); nav.push(<SignIn />) } else setMsg(r)
  }
  const plans = [
    { id: 'free', name: 'Free', blurb: `${APP.short}, free for good`, points: APP.free ?? [] },
    { id: 'plus', name: `${APP.short} Plus`, blurb: 'Everything in this app', points: [...(APP.free ?? []).filter((x) => !/^up to /i.test(x)), ...(APP.paid ?? [])] }, // a free limit isn't listed next to the Plus that lifts it
  ]
  return (
    <Screen>
      <Back title="Plans" />
      {!pro ? (
        <View style={{ flexDirection: 'row', backgroundColor: T.card, borderRadius: 12, padding: 4, borderWidth: 1, borderColor: T.line }}>
          {([[false, 'Monthly'], [true, 'Yearly, save 16%']] as [boolean, string][]).map(([y, label]) => (
            <TouchableOpacity key={label} onPress={() => setYearly(y)} accessibilityRole="radio" accessibilityState={{ checked: yearly === y }}
              style={{ flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center', backgroundColor: yearly === y ? C : 'transparent' }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: yearly === y ? ON : T.ink }}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
      {offer ? (
        <TouchableOpacity onPress={() => setYearly(true)} activeOpacity={0.85} accessibilityRole="button"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C, borderRadius: 16, padding: 14 }}>
          <Icon name="Sparkles" size={22} colour={ON} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: ON }}>Happy new year: 75% off your first year</Text>
            <Text style={{ fontSize: 13, fontWeight: '600', color: ON, opacity: 0.9, marginTop: 2 }}>On the yearly plan, taken off at checkout. Ends 31 Jan.</Text>
          </View>
        </TouchableOpacity>
      ) : null}
      {plans.map((p) => {
        const deal = offer && yearly && p.id === 'plus'
        const current = p.id === 'plus' ? pro : !pro
        return (
          <View key={p.id} style={[planCard, p.id === 'plus' ? { borderColor: C, borderWidth: 2 } : null]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 2 }}>
              <Text style={{ fontSize: 20, fontWeight: '800', color: T.ink }}>{p.name}</Text>
              {current ? <Pill text="YOUR PLAN" colour="#2ECC71" bg="#E8F8F0" /> : p.id === 'free' ? <Pill text="NO CARD" colour="#2ECC71" bg="#E8F8F0" /> : null}
            </View>
            <Text style={{ fontSize: 13, color: T.muted }}>{p.blurb}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 10, marginBottom: 4 }}>
              <Text style={{ fontSize: 30, fontWeight: '800', color: T.ink }}>{p.id === 'free' ? 'A$0' : deal ? newYearPrice(APP.id) : price}</Text>
              {deal ? <Text style={{ fontSize: 16, fontWeight: '600', color: T.muted, textDecorationLine: 'line-through' }}>{price}</Text> : null}
              {p.id === 'free' ? null : <Text style={{ fontSize: 14, fontWeight: '600', color: T.muted }}>{deal ? 'for your first year' : per}</Text>}
            </View>
            {deal ? <Text style={{ fontSize: 13, fontWeight: '600', color: T.muted, marginBottom: 4 }}>Then {price} a year.</Text> : null}
            {p.points.map((x) => (
              <View key={x} style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 6 }}>
                <Icon name="Check" size={16} colour={C} />
                <Text style={{ flex: 1, fontSize: 14, fontWeight: '600', color: T.ink }}>{x}</Text>
              </View>
            ))}
            {p.id === 'plus' ? (
              <TouchableOpacity onPress={buy} disabled={pro || busy} activeOpacity={0.85}
                style={[{ marginTop: 14, borderRadius: 12, paddingVertical: 14, alignItems: 'center', backgroundColor: pro ? T.muted : C }, pro ? null : lift.button(C)]}>
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>{pro ? 'Your plan' : busy ? 'One moment' : `Choose ${APP.short} Plus`}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        )
      })}
      {msg ? <P muted style={{ textAlign: 'center' }}>{msg}</P> : null}
      <Text style={{ fontSize: 12, fontWeight: '600', color: T.muted, marginHorizontal: 4, lineHeight: 18, textAlign: 'center' }}>
        {STRIPE_PAY
          ? `Prices in Australian dollars. ${offer && yearly ? `${newYearPrice(APP.id)} for your first year, then ` : ''}${price} ${per}, paid securely with Stripe. It renews each ${yearly ? 'year' : 'month'} until you cancel, which you can do any time from Settings, Change card or cancel.`
          : `Prices in Australian dollars. ${price} ${per}, charged to your Apple account. It renews each ${yearly ? 'year' : 'month'} until you cancel in your App Store subscriptions, at least a day before it renews.`}
      </Text>
      {!pro ? (
        <TouchableOpacity onPress={async () => setMsg((await restorePro()) ? null : STRIPE_PAY ? 'No upgrade found. Sign in with the email you paid with.' : 'No purchase found on this account.')} style={{ alignItems: 'center' }}>
          <Text style={{ color: C, fontWeight: '800', fontSize: 14 }}>{STRIPE_PAY ? 'Already paid? Check again' : 'Restore a purchase'}</Text>
        </TouchableOpacity>
      ) : null}
      <TouchableOpacity onPress={nav.pop} style={{ alignItems: 'center' }}>
        <Text style={{ color: C, fontWeight: '800', fontSize: 14 }}>Stay on my current plan</Text>
      </TouchableOpacity>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 18 }}>
        <Text onPress={() => Linking.openURL(PRIVACY)} style={{ color: T.muted, fontWeight: '700', fontSize: 13 }}>Privacy</Text>
        <Text onPress={() => Linking.openURL(TERMS)} style={{ color: T.muted, fontWeight: '700', fontSize: 13 }}>Terms of use</Text>
      </View>
    </Screen>
  )
}

/** Save your history: Training's sign up and log in (livewell app/training/auth.tsx). One Totality account
 * works in every app, with the same email and password. */
export function SignIn() {
  const nav = useNav()
  const [mode, setMode] = useState<'signup' | 'login'>('signup')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const signup = mode === 'signup'
  const input = { backgroundColor: T.card, borderRadius: 12, borderWidth: 1, borderColor: '#E5E5E5', paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: T.ink } as const
  const lbl = { fontSize: 13, fontWeight: '800', color: T.ink, marginBottom: -8 } as const
  const link = { color: C, fontWeight: '800' } as const
  const submit = async () => {
    setError(null); setNote(null)
    const bad = emailProblem(cleanEmail(email))
    if (bad) return setError(bad)
    setEmail(cleanEmail(email))
    if (signup ? !passwordOk(password) : !password) return setError(signup ? PASSWORD_RULE : 'Enter your password.')
    if (signup && !name.trim()) return setError('Enter your first name.')
    if (signup && !agree) return setError('Tick the box to agree to the terms and privacy policy.')
    setBusy(true)
    const r = signup ? await signUp(name, email, password) : await logIn(email, password)
    setBusy(false)
    if (r === 'check-email') { setNote(`We have sent a link to ${cleanEmail(email)}. Tap it, then log in here.`); setMode('login'); return }
    if (r) return setError(r)
    nav.pop()
  }
  const forgot = async () => {
    setError(null); setNote(null)
    if (!email.trim()) return setError('Enter your email above first, then tap Forgot password.')
    const e = cleanEmail(email); const bad = emailProblem(e)
    if (bad) return setError(bad)
    setEmail(e); setBusy(true)
    const r = await forgotPassword(e)
    setBusy(false)
    if (r) setError(r)
    else setNote(`If ${e} has an account, a link to set a new password is on its way. No email after a few minutes? You may not have an account yet, so create one below.`)
  }
  return (
    <Screen>
      <Back title="" />
      <Text style={{ fontSize: 28, fontWeight: '800', color: T.ink }} accessibilityRole="header">{signup ? 'Save your history' : 'Welcome back'}</Text>
      <Text style={{ fontSize: 15, fontWeight: '500', color: T.muted, marginTop: -8 }}>{signup ? `Free, no card needed. It keeps your history safe and it is all there in ${BIG[APP.big].name}.` : 'Use the same login as Totality, Training or Nutrition.'}</Text>
      {signup ? <><Text style={lbl}>First name</Text><TextInput value={name} onChangeText={setName} style={input} autoCapitalize="words" textContentType="givenName" autoComplete="given-name" placeholder="Your first name" placeholderTextColor={T.muted} /></> : null}
      <Text style={lbl}>Email</Text>
      <TextInput value={email} onChangeText={setEmail} style={input} autoCapitalize="none" keyboardType="email-address" textContentType="emailAddress" autoComplete="email" placeholder="you@example.com" placeholderTextColor={T.muted} />
      <Text style={lbl}>Password</Text>
      <View>
        <TextInput value={password} onChangeText={setPassword} style={[input, { paddingRight: 48 }]} secureTextEntry={!show} textContentType={signup ? 'newPassword' : 'password'} autoComplete={signup ? 'new-password' : 'password'} placeholder={signup ? '8+ characters, a capital and a number' : 'Your password'} placeholderTextColor={T.muted} onSubmitEditing={submit} />
        <TouchableOpacity onPress={() => setShow(!show)} style={{ position: 'absolute', right: 12, top: 0, bottom: 0, justifyContent: 'center' }} accessibilityLabel={show ? 'Hide password' : 'Show password'}>
          <Icon name={show ? 'EyeOff' : 'Eye'} size={20} colour={T.muted} />
        </TouchableOpacity>
      </View>
      {signup ? (
        <TouchableOpacity onPress={() => setAgree(!agree)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }} accessibilityRole="checkbox" accessibilityState={{ checked: agree }}>
          <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: agree ? C : '#E5E5E5', backgroundColor: agree ? C : '#fff', alignItems: 'center', justifyContent: 'center' }}>{agree ? <Icon name="Check" size={14} colour="#fff" /> : null}</View>
          <Text style={{ flex: 1, fontSize: 14, color: T.ink, fontWeight: '500', lineHeight: 20 }}>I agree to the <Text style={link} onPress={() => Linking.openURL(TERMS_TOTALITY)}>terms</Text> and <Text style={link} onPress={() => Linking.openURL(PRIVACY)}>privacy policy</Text>.</Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity onPress={forgot} disabled={busy} style={{ alignSelf: 'flex-end' }}>
          <Text style={link}>Forgot password?</Text>
        </TouchableOpacity>
      )}
      {error ? <Text style={{ color: '#D92B2B', fontSize: 14, fontWeight: '600' }}>{error}</Text> : null}
      {error === NO_MATCH ? (
        <TouchableOpacity onPress={() => { setMode('signup'); setError(null) }} style={{ backgroundColor: TINT, borderRadius: 12, paddingVertical: 13, alignItems: 'center' }}>
          <Text style={{ color: C, fontWeight: '800', fontSize: 15 }}>Create an account</Text>
        </TouchableOpacity>
      ) : null}
      {note ? <Text style={{ color: '#15803D', fontSize: 14, fontWeight: '600' }}>{note}</Text> : null}
      <TouchableOpacity onPress={submit} disabled={busy} activeOpacity={0.85} style={[{ backgroundColor: C, borderRadius: 12, paddingVertical: 15, alignItems: 'center', opacity: busy ? 0.6 : 1 }, lift.button(C)]}>
        <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>{busy ? 'One moment' : signup ? 'Create account' : 'Log in'}</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => { setMode(signup ? 'login' : 'signup'); setError(null) }} style={{ alignItems: 'center' }}>
        <Text style={{ fontSize: 14, color: T.muted, fontWeight: '600' }}>{signup ? 'Already have an account? ' : 'New here? '}<Text style={link}>{signup ? 'Log in' : 'Create an account'}</Text></Text>
      </TouchableOpacity>
    </Screen>
  )
}

/** Settings, laid out like Training's (livewell app/training/me.tsx): your account, your plan, this app's
 * own settings, the big app, and About. */
// The voice coach (src/engine/voice.ts) talks through timed workouts in these apps. Only builds that carry
// expo-speech show the switch.
const VOICE_APPS = new Set(['seven', 'stretch', 'pushups', 'plank', 'squats', 'abs', 'arms', 'splits', 'learn', 'walking'])
function VoiceRow() {
  const [on, setOn] = useStore<boolean>('voice', true)
  return (
    <MenuRow icon="Volume2" title="Voice coach" sub="Says each move and its time, counts down and calls rest"
      right={<Switch value={on} onValueChange={setOn} trackColor={{ true: C, false: '#D6D3D1' }} thumbColor="#fff" {...({ activeThumbColor: '#fff' } as object)} />} />
  )
}
// Apps with Nutrition's daily streak, so they get its 7:30pm streak reminder (src/engine/streak.tsx).
const DAILY_STREAK = new Set(['water', 'protein', 'habits', 'steps', 'stretch', 'seven', 'pushups', 'plank', 'squats', 'abs', 'arms', 'splits'])
/** Nutrition's Settings switch: "Streak reminder at 7:30pm". */
function StreakReminderRow() {
  const [on, setOn] = useStore<boolean>('streakReminder', true)
  return (
    <MenuRow icon="Bell" title="Streak reminder at 7:30pm" sub="A phone reminder when today isn't done yet and your streak is about to end"
      right={<Switch value={on} onValueChange={setOn} trackColor={{ true: C, false: '#D6D3D1' }} thumbColor="#fff" {...({ activeThumbColor: '#fff' } as object)} />} />
  )
}
export function Settings({ children }: { children?: React.ReactNode }) {
  const nav = useNav()
  const session = useSession()
  const { pro } = usePro()
  const big = BIG[APP.big]
  const email = session?.user.email ?? null
  return (
    <Screen>
      <Back title="Settings" />
      {ACCOUNTS_ON ? (
        <View style={{ backgroundColor: T.card, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: TINT, alignItems: 'center', justifyContent: 'center' }}>
              {email ? <Text style={{ fontSize: 20, fontWeight: '800', color: C }}>{email.slice(0, 2).toUpperCase()}</Text> : <Icon name="User" size={26} colour={C} />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: T.ink }}>{email ? 'Your Totality account' : 'Saved on this phone'}</Text>
              <Text style={{ fontSize: 13, color: T.muted, fontWeight: '600' }}>{email ?? `Sign in to keep it safe and see it in ${big.name}.`}</Text>
              <TouchableOpacity onPress={() => (email ? signOut() : nav.push(<SignIn />))} hitSlop={6} style={{ marginTop: 4, alignSelf: 'flex-start' }}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: C }}>{email ? 'Sign out' : 'Save your history'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      ) : null}
      {APP.paid ? (
        <>
          <Section>Your plan</Section>
          <MenuRow icon="CreditCard" title={pro ? `${APP.short} Plus` : 'Free'} sub={pro ? 'Everything in this app' : STRIPE_PAY && newYearOn() ? 'New year: 75% off your first year' : `See what ${APP.short} Plus adds`}
            right={pro ? <View style={{ backgroundColor: '#E8F8F0', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}><Text style={{ fontSize: 11, fontWeight: '800', color: '#2ECC71' }}>ACTIVE</Text></View> : undefined}
            onPress={() => nav.push(<Paywall />)} />
          {pro && STRIPE_PAY ? <MenuRow icon="CreditCard" title="Change card or cancel" sub="Stripe's secure billing page" onPress={() => managePro()} /> : null}
          {!pro ? <MenuRow icon="RotateCcw" title={STRIPE_PAY ? 'Already paid? Check again' : 'Restore a purchase'} onPress={() => restorePro()} /> : null}
        </>
      ) : null}
      {(DAILY_STREAK.has(APP.id) || WORKOUT_REMINDER_APPS.has(APP.id)) && (canNotify() || Platform.OS === 'web') ? (
        <>
          <Section>Reminders</Section>
          {WORKOUT_REMINDER_APPS.has(APP.id) ? <WorkoutReminderCard /> : null}
          {APP.id === 'water' ? <DrinkRemindersCard /> : null}
          {DAILY_STREAK.has(APP.id) ? <StreakReminderRow /> : null}
        </>
      ) : null}
      {VOICE_APPS.has(APP.id) && hasVoice() ? (
        <>
          <Section>Workouts</Section>
          <VoiceRow />
        </>
      ) : null}
      {children ? <><Section>{APP.short}</Section>{children}</> : null}
      <Section>More from Totality</Section>
      <BigLink />
      <Section>About</Section>
      {/* ADDED (12 Dec 2026): the first-open tour, any time. */}
      <MenuRow icon="CirclePlay" colour={T.muted} title="Show the tour again" onPress={() => { nav.pop(); showTourAgain() }} />
      <MenuRow icon="Shield" colour={T.muted} title="Privacy policy" onPress={() => Linking.openURL(PRIVACY)} />
      <MenuRow icon="CircleQuestionMark" colour={T.muted} title="Help" onPress={() => Linking.openURL(SUPPORT)} />
      <Text style={{ textAlign: 'center', color: T.muted, fontSize: 12 }}>{APP.store}. Made in Australia by Totality 360.</Text>
    </Screen>
  )
}
