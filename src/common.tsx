// src/common.tsx: the screens every app shares. Upgrade, settings and saving your history.
import React, { useState } from 'react'
import { Linking, Platform, Text, View } from 'react-native'
import { ACCOUNTS_ON, sendCode, signOut, useSession, verifyCode } from './account'
import { BIG } from './apps'
import { STRIPE_PAY, buyPro, managePro, restorePro, usePro } from './pro'
import { APP } from './variant'
import { AppIcon, Back, BigLink, Button, C, Card, Field, H, Icon, P, Row, Screen, T, Tali, useNav } from './kit'

const PRIVACY = 'https://totality360.com.au/privacy'
const TERMS = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/'
const SUPPORT = 'https://totality360.com.au/support'

export function useUpgrade() {
  const nav = useNav()
  return () => nav.push(<Paywall />)
}

export function Paywall() {
  const nav = useNav()
  const { pro, price } = usePro()
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (pro) {
    return (
      <Screen>
        <Back title="All unlocked" />
        <View style={{ alignItems: 'center', gap: 10, paddingVertical: 30 }}>
          <Tali pose="celebrate" h={110} />
          <Text style={{ fontSize: 22, fontWeight: '800', color: T.ink }}>You have everything</Text>
          <P muted>Thanks for supporting Totality.</P>
        </View>
        <Button title="Back to the app" onPress={nav.pop} />
      </Screen>
    )
  }
  return (
    <Screen>
      <Back title="" />
      <View style={{ alignItems: 'center', gap: 10 }}>
        <AppIcon size={72} />
        <Text style={{ fontSize: 24, fontWeight: '800', color: T.ink, textAlign: 'center' }}>Everything in {APP.short}</Text>
        <Text style={{ fontSize: 15, color: T.muted }}>{price} a month. Cancel any time.</Text>
      </View>
      <Card>
        {(APP.paid ?? []).map((p, i, a) => (
          <Row key={p} last={i === a.length - 1}>
            <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: C, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="Check" size={15} colour="#fff" />
            </View>
            <Text style={{ fontSize: 16, color: T.ink, fontWeight: '600', flex: 1 }}>{p}</Text>
          </Row>
        ))}
      </Card>
      <Button title={busy ? 'One moment' : `Unlock for ${price} a month`} disabled={busy} onPress={async () => {
        setBusy(true); const r = await buyPro(); setBusy(false)
        if (r === 'sign-in') { setMsg('Sign in first, so the upgrade is kept on your account.'); nav.push(<SignIn />) } else setMsg(r)
      }} />
      <Button title={STRIPE_PAY ? 'Already paid? Check again' : 'Restore a purchase'} ghost onPress={async () => setMsg((await restorePro()) ? null : STRIPE_PAY ? 'No upgrade found. Sign in with the email you paid with.' : 'No purchase found on this account.')} />
      {msg ? <P muted style={{ textAlign: 'center' }}>{msg}</P> : null}
      <Text style={{ fontSize: 12, color: T.muted, textAlign: 'center', lineHeight: 18 }}>
        {STRIPE_PAY
          ? `${price} a month, paid securely with Stripe. It renews each month until you cancel, any time, from Settings in this app.`
          : `${price} a month, charged to your Apple account. It renews each month until you cancel in your App Store subscriptions, at least a day before it renews.`}
      </Text>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 18 }}>
        <Text onPress={() => Linking.openURL(PRIVACY)} style={{ color: C, fontWeight: '700', fontSize: 13 }}>Privacy</Text>
        <Text onPress={() => Linking.openURL(TERMS)} style={{ color: C, fontWeight: '700', fontSize: 13 }}>Terms of use</Text>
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
