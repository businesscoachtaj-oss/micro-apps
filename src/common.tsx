// src/common.tsx: the screens every app shares. Upgrade, settings and saving your history.
import React, { useState } from 'react'
import { Linking, Platform, Text, TouchableOpacity, View } from 'react-native'
import { ACCOUNTS_ON, sendCode, signOut, useSession, verifyCode } from './account'
import { BIG } from './apps'
import { STRIPE_PAY, buyPro, managePro, restorePro, usePro } from './pro'
import { APP } from './variant'
import { AppIcon, Back, BigLink, Button, C, Card, Field, H, Icon, P, Row, Screen, T, Tali, lift, useNav } from './kit'

const PRIVACY = 'https://totality360.com.au/privacy'
const TERMS = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/'
const SUPPORT = 'https://totality360.com.au/support'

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
        <Tali pose="head" h={72} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
          <Icon name="Lock" size={14} colour="#6B7280" />
          <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 0.8, color: '#6B7280' }}>PART OF {APP.short.toUpperCase()} PLUS</Text>
        </View>
        <Text style={{ fontSize: 22, fontWeight: '800', color: T.ink, textAlign: 'center' }}>{feature} {/s$/.test(feature) && !/ss$/.test(feature) ? 'are' : 'is'} on {APP.short} Plus</Text>
        <Text style={{ fontSize: 14, lineHeight: 21, color: '#6B7280', textAlign: 'center' }}>
          {free.length ? `You're on Free, which keeps ${listText(free).toLowerCase()}. ` : ''}{APP.short} Plus adds {listText(paid).toLowerCase()} for A$1.99 a month.
        </Text>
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
  const { pro, price } = usePro()
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const buy = async () => {
    setBusy(true); const r = await buyPro(); setBusy(false)
    if (r === 'sign-in') { setMsg('Sign in first, so the upgrade is kept on your account.'); nav.push(<SignIn />) } else setMsg(r)
  }
  const plans = [
    { id: 'free', name: 'Free', blurb: `${APP.short}, free for good`, points: APP.free ?? [] },
    { id: 'plus', name: `${APP.short} Plus`, blurb: 'Everything in this app', points: [...(APP.free ?? []), ...(APP.paid ?? [])] },
  ]
  return (
    <Screen>
      <Back title="Plans" />
      {plans.map((p) => {
        const current = p.id === 'plus' ? pro : !pro
        return (
          <View key={p.id} style={[planCard, p.id === 'plus' ? { borderColor: C, borderWidth: 2 } : null]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 2 }}>
              <Text style={{ fontSize: 20, fontWeight: '800', color: T.ink }}>{p.name}</Text>
              {current ? <Pill text="YOUR PLAN" colour="#2ECC71" bg="#E8F8F0" /> : p.id === 'free' ? <Pill text="NO CARD" colour="#2ECC71" bg="#E8F8F0" /> : null}
            </View>
            <Text style={{ fontSize: 13, color: T.muted }}>{p.blurb}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 10, marginBottom: 4 }}>
              <Text style={{ fontSize: 30, fontWeight: '800', color: T.ink }}>{p.id === 'free' ? 'A$0' : price}</Text>
              {p.id === 'free' ? null : <Text style={{ fontSize: 14, fontWeight: '600', color: T.muted }}>a month</Text>}
            </View>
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
          ? `Prices in Australian dollars. ${price} a month, paid securely with Stripe. It renews each month until you cancel, which you can do any time from Settings, Change card or cancel.`
          : `Prices in Australian dollars. ${price} a month, charged to your Apple account. It renews each month until you cancel in your App Store subscriptions, at least a day before it renews.`}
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

export function SignIn() {
  const nav = useNav()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  return (
    <Screen>
      <Back title="Save your history" />
      <P>Sign in with your email to keep your history safe. It saves to your Totality account, the same one {BIG[APP.big].name} uses, so it is all there if you upgrade.</P>
      {!sent ? (
        <>
          <Field label="Email" value={email} onChange={setEmail} placeholder="you@example.com" autoFocus />
          <Button title="Send me a code" disabled={!/.+@.+\..+/.test(email)} onPress={async () => { const e = await sendCode(email); setMsg(e); if (!e) setSent(true) }} />
        </>
      ) : (
        <>
          <P muted>We sent a 6 digit code to {email}.</P>
          <Field label="Code" value={code} onChange={setCode} placeholder="123456" numeric autoFocus />
          <Button title="Sign in" disabled={code.trim().length < 6} onPress={async () => { const e = await verifyCode(email, code); setMsg(e); if (!e) nav.pop() }} />
          <Text onPress={() => setSent(false)} style={{ color: C, fontWeight: '700', textAlign: 'center' }}>Use a different email</Text>
        </>
      )}
      {msg ? <P muted style={{ textAlign: 'center' }}>{msg}</P> : null}
    </Screen>
  )
}

/** Settings: the app's own settings first, then account, upgrade and links. */
export function Settings({ children }: { children?: React.ReactNode }) {
  const nav = useNav()
  const session = useSession()
  const { pro } = usePro()
  return (
    <Screen>
      <Back title="Settings" />
      {children}
      {ACCOUNTS_ON ? (
        <Card>
          <H>Your history</H>
          {session ? (
            <>
              <P>Saved to your Totality account ({session.user.email}).</P>
              <View style={{ height: 10 }} />
              <Button title="Sign out" ghost small onPress={signOut} />
            </>
          ) : (
            <>
              <P muted>It is saved on this phone. Sign in to keep it safe and see it in {BIG[APP.big].name}.</P>
              <View style={{ height: 10 }} />
              <Button title="Save your history" small onPress={() => nav.push(<SignIn />)} />
            </>
          )}
        </Card>
      ) : null}
      {APP.paid ? (
        <Card>
          <H>{pro ? 'Everything is unlocked' : 'Unlock everything'}</H>
          {pro ? <P muted>Thanks for supporting Totality.</P> : <Button title="See what you get" small onPress={() => nav.push(<Paywall />)} />}
          {pro && STRIPE_PAY ? <Text onPress={() => managePro()} style={{ color: C, fontWeight: '700', marginTop: 12, textAlign: 'center' }}>Change card or cancel</Text> : null}
          {!pro ? <Text onPress={() => restorePro()} style={{ color: C, fontWeight: '700', marginTop: 12, textAlign: 'center' }}>{STRIPE_PAY ? 'Already paid? Check again' : 'Restore a purchase'}</Text> : null}
        </Card>
      ) : null}
      <BigLink />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 18 }}>
        <Text onPress={() => Linking.openURL(PRIVACY)} style={{ color: T.muted, fontSize: 13 }}>Privacy</Text>
        <Text onPress={() => Linking.openURL(SUPPORT)} style={{ color: T.muted, fontSize: 13 }}>Help</Text>
      </View>
      <Text style={{ textAlign: 'center', color: T.muted, fontSize: 12 }}>{APP.store}. Made in Australia by Totality 360.</Text>
    </Screen>
  )
}
