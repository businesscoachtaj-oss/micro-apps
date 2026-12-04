# Totality micro apps

20 small single-purpose apps from one codebase (Expo SDK 58), spun out of Totality, Totality Training and
Totality Nutrition. Same Supabase project as the main apps (spqazfyxxhzizbtmxklr) and the same tables.

- `APP_VARIANT=<id>` picks the app at build time (see `src/apps.json` for the 20 ids). Each app has its own
  build profile in `eas.json`, its own bundle id `app.totality.<id>` and its own phone update channel.
- No `APP_VARIANT` is the review build: all 20 in one web page (`?app=<id>`, `?pro=1`, `?icon=full|fg|splash`),
  for screenshots and the store icons only. Phone only otherwise: no PWA, no website.
- Colours by family: nutrition apps Totality Nutrition blue, training apps Totality Training red, tools the
  Super Admin purple. Light screens only, styled like the main apps.
- Payments: iPhone uses Apple's in-app purchase (`app.totality.<id>.monthly`). Android always pays through
  Stripe via the `micro-billing` edge function in the Livewell repo (table `micro_app_billing`).
- House rules: Australian English, no em or en dashes, accurate product claims.
- Phone updates (OTA): each app has `.eas/workflows/update-<id>.yml` (channel `<id>`, runtime = app version).
  Run it from Expo or the Expo connection after a fix is on main. Android only until the iPhone versions are out.
- Native libraries: Health Connect and HealthKit are linked into the Steps app only (`react-native.config.js`).
