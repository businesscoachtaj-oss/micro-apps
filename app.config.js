// app.config.js: one codebase, 20 apps. APP_VARIANT picks which one is built.
// No APP_VARIANT = the review build (all 20 side by side, for checking only, never released).
// Phone only: no PWA and no website (Taj, 5 Dec 2026).
const apps = require('./src/apps.json')

const id = process.env.APP_VARIANT || 'review'
// One Expo project for all 20 (one place for builds and phone updates); each app has its own channel.
const EAS_PROJECT_ID = '46fecbef-d9ce-49e0-b56a-2da1fd7c037b' // Totality Micro Apps on Expo (account livewellpt)
const app = apps.find((a) => a.id === id)

// Native permissions only for the apps that need them.
const extraPlugins = {
  // Same setup as Totality's wearables (options object required, read only, no background).
  steps: [
    ['@kingstinct/react-native-healthkit', { NSHealthShareUsageDescription: 'Steps reads your step count from Apple Health to show your daily steps.', NSHealthUpdateUsageDescription: 'Steps does not write any data to Health.', background: false }],
    'react-native-health-connect',
    ['expo-build-properties', { android: { minSdkVersion: 26 } }],
  ],
  // ADDED (12 Dec 2026, Taj): Protein's barcode scanner. The only app with the camera.
  protein: [['expo-camera', { cameraPermission: 'Protein uses the camera to scan the barcode on packaged food.', microphonePermission: false, recordAudioAndroid: false }]],
  // Progress photos come from the photo library only, so no camera permission.
  body: [['expo-image-picker', { photosPermission: 'My Progress uses your photos so you can add progress photos.', cameraPermission: false, microphonePermission: false }]],
}
// Apps with a reminder: Nutrition's streak reminder (daily streak apps), the workout reminder or Water's drink
// reminders (src/engine/reminders.tsx). They need notifications; the others don't ask for them.
// CHANGED (5 Dec 2026): was Habits only, which blocked the new reminders on Android 13 and later.
const NOTIFY = ['habits', 'water', 'protein', 'steps', 'stretch', 'seven', 'pushups', 'plank', 'squats', 'abs', 'ppl', 'upperlower', 'fullbody', 'strength', 'learn', 'homeworkout', 'dumbbell', 'glutes', 'arms', 'splits', 'walking', 'fasting']
const notify = NOTIFY.includes(id)
if (app && notify) extraPlugins[app.id] = [...(extraPlugins[app.id] || []), ['expo-notifications', { color: app.colour || '#6C3483', icon: `./assets/icons/${app.id}-notif.png` }]]
// Only Sleep and Gym Timer play sound with the screen off (Android's media playback service, iPhone's background
// audio). Declaring it in the other apps would need a Play Console foreground service declaration they can't justify.
// CHANGED (6 Dec 2026, Taj): Gym Timer too, so the beeps keep going with the phone locked (from its next build;
// Play Console needs the media playback foreground service declaration for it).
const backgroundAudio = id === 'sleep' || id === 'timer' || id === 'review'

// Each app only asks for what it uses. The shared libraries would otherwise add the camera, storage and
// notifications to every app. Android pays through Stripe, never Google Play billing (Taj, 5 Dec 2026).
// CHANGED (5 Dec 2026, checked with expo prebuild for every app): SYSTEM_ALERT_WINDOW (draw over other apps) and
// the camera are never used, and Body only needs storage on Android 12 and older (the photo picker needs none after).
const blocked = [
  'android.permission.RECORD_AUDIO', 'com.android.vending.BILLING', 'android.permission.SYSTEM_ALERT_WINDOW', ...(id === 'protein' ? [] : ['android.permission.CAMERA']),
  ...(backgroundAudio ? [] : ['android.permission.FOREGROUND_SERVICE', 'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK']),
  ...(id === 'body' ? [] : ['android.permission.READ_EXTERNAL_STORAGE', 'android.permission.WRITE_EXTERNAL_STORAGE']),
  ...(notify ? [] : ['android.permission.POST_NOTIFICATIONS', 'android.permission.RECEIVE_BOOT_COMPLETED']),
]

module.exports = () => ({
  name: app ? app.short : 'Micro apps review',
  slug: 'totality-micro-apps',
  owner: 'livewellpt',
  scheme: app ? `totality${app.id}` : 'totalitymicro',
  version: '1.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  icon: app ? `./assets/icons/${app.id}.png` : './assets/icons/water.png',
  splash: { backgroundColor: '#FFFFFF', image: app ? `./assets/icons/${app.id}-splash.png` : undefined, resizeMode: 'contain' },
  ios: {
    bundleIdentifier: app ? `app.totality.${app.id}` : 'app.totality.microreview',
    supportsTablet: false,
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
    ...(id === 'steps' ? { entitlements: { 'com.apple.developer.healthkit': true, 'com.apple.developer.healthkit.access': [] } } : {}),
  },
  android: {
    package: app ? `app.totality.${app.id}` : 'app.totality.microreview',
    adaptiveIcon: { foregroundImage: app ? `./assets/icons/${app.id}-fg.png` : undefined, backgroundColor: '#FFFFFF' },
    permissions: id === 'steps' ? ['android.permission.health.READ_STEPS'] : [],
    blockedPermissions: blocked,
  },
  web: { bundler: 'metro', output: 'single' }, // review screenshots only
  plugins: [
    'expo-router',
    ['expo-audio', { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: backgroundAudio }],
    // expo-image-picker is installed for Body, and Expo adds its camera and photo wording to every app unless told not to.
    ...(id === 'body' ? [] : [['expo-image-picker', { cameraPermission: false, photosPermission: false, microphonePermission: false }]]),
    ...((app && extraPlugins[app.id]) || []),
  ],
  runtimeVersion: { policy: 'appVersion' },
  ...(EAS_PROJECT_ID ? { updates: { url: `https://u.expo.dev/${EAS_PROJECT_ID}` } } : {}),
  extra: { app: id, ...(EAS_PROJECT_ID ? { eas: { projectId: EAS_PROJECT_ID } } : {}) },
})
