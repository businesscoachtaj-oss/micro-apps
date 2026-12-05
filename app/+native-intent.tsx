// app/+native-intent.tsx
// ADDED (6 Dec 2026, Taj): Stripe sends people back to the app as totality<id>://paid (after paying) or
// totality<id>://back (after leaving the checkout). Those are not screens, so the app showed "Unmatched
// Route". Now they open the app right where they were; the purchase listener (src/pro.ts) checks Stripe
// again when the link comes in.
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    const p = path.replace(/^[a-z0-9.+-]+:\/*/i, '').replace(/^\/+/, '')
    if (/^(paid|back)(\/|\?|$)/.test(p)) return '/'
  } catch { /* keep the path */ }
  return path
}
