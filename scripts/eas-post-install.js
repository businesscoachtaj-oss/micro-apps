// Runs on EAS after the packages install (package.json "eas-build-post-install").
// The health libraries are only for the Steps app. react-native.config.js already leaves out their
// React Native part for the other apps, but react-native-health-connect also ships an Expo module
// (android-expo) that needs that part, so the Gradle build fails unless it is left out here too.
const fs = require('fs')
const path = require('path')

if (process.env.APP_VARIANT !== 'steps') {
  const file = path.join(__dirname, '..', 'package.json')
  const pkg = JSON.parse(fs.readFileSync(file, 'utf8'))
  pkg.expo = pkg.expo || {}
  pkg.expo.autolinking = pkg.expo.autolinking || {}
  const ex = new Set(pkg.expo.autolinking.exclude || [])
  ex.add('react-native-health-connect')
  ex.add('@kingstinct/react-native-healthkit')
  pkg.expo.autolinking.exclude = [...ex]
  fs.writeFileSync(file, JSON.stringify(pkg, null, 2) + '\n')
  console.log(`Left the health libraries out of ${process.env.APP_VARIANT || 'review'}: ${pkg.expo.autolinking.exclude.join(', ')}`)
}

// ADDED (12 Dec 2026): the camera is only for Protein's barcode scanner. Left out of every other app so
// none of them carries the camera or asks for it.
if (process.env.APP_VARIANT !== 'protein') {
  const file = path.join(__dirname, '..', 'package.json')
  const pkg = JSON.parse(fs.readFileSync(file, 'utf8'))
  pkg.expo = pkg.expo || {}
  pkg.expo.autolinking = pkg.expo.autolinking || {}
  const ex = new Set(pkg.expo.autolinking.exclude || [])
  ex.add('expo-camera')
  pkg.expo.autolinking.exclude = [...ex]
  fs.writeFileSync(file, JSON.stringify(pkg, null, 2) + '\n')
  console.log(`Left the camera out of ${process.env.APP_VARIANT || 'review'}`)
}
