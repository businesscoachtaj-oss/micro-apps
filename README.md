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
- Native libraries: Health Connect and HealthKit are linked into the Steps app only (`react-native.config.js`, and
  `scripts/eas-post-install.js` adds both to `expo.autolinking.exclude` on EAS for every other app, because
  Health Connect's Expo module needs the React Native part and broke the Gradle build without it).
- Screens are copies of the main apps' screens, not new designs: the plans use Training's workout screen
  (`src/engine/workout.tsx`) and Session Complete (`src/engine/plan.tsx`), Stretch and 7 Minute use Training's
  RoutinePlayer (`src/engine/player.tsx`), Workout Log uses Training's history and rep max calculator
  (`src/engine/repmax.tsx`), Body, Protein, Meals and Water copy Nutrition, Habits copies Totality's Daily
  habits. Every daily tracker has Nutrition's streak card, badges, celebration and 7:30pm streak reminder (with its
  Settings switch); the workout apps (plans, Workout Log, Learn to Lift) use Training's week streak instead, since
  workouts aren't daily (`src/engine/streak.tsx`).
- Free and Plus for each app are in `src/apps.json` (`free` and `paid`); a feature that is free in the main
  apps is free here too. Water, Learn to Lift, Sleep and Stretch are all free (`paid: null`).
- Reminders and voice (5 Dec 2026): `src/engine/reminders.tsx` (a daily workout reminder in the workout apps, drink
  reminders in Water, local notifications, free) and `src/engine/voice.ts` (the voice coach in the routine player and
  challenge days, expo-speech, free, Settings switch). Builds before 5 Dec don't carry expo-speech, so the voice checks
  for it and stays quiet there. Challenge days have Training's quick warm-up before and a mobility routine after.
- Challenge days log what you actually did (5 Dec 2026, free): Done saves the target, a done rep set can be changed
  to the reps you got, a hold stopped early saves the seconds held. Saved per day (store key 'log'); tap a done day in
  Your 30 days to see its sets. The day done numbers use what you did.
- Permissions (checked 5 Dec 2026 with `expo prebuild` for all 20, Android and iPhone): every app has internet, vibrate
  and audio settings only, plus notifications in the 15 apps with a reminder (white symbol icons in
  `assets/icons/<id>-notif.png`), storage on Android 12 and older in Body, step reading in Steps, and background audio
  in Sleep only. Draw over other apps, the camera, the microphone, Google Play billing and the media service are
  blocked everywhere else (`app.config.js`).

