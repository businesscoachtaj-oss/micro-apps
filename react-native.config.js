// react-native.config.js
// The health libraries are only linked into the Steps app (5 Dec 2026). The other apps don't use them,
// Health Connect needs Android 8 or newer (minSdk 26, set for Steps in app.config.js), and leaving them
// out keeps health permissions away from the other apps' store reviews.
const steps = process.env.APP_VARIANT === 'steps'

module.exports = {
  dependencies: steps ? {} : {
    'react-native-health-connect': { platforms: { android: null, ios: null } },
    '@kingstinct/react-native-healthkit': { platforms: { android: null, ios: null } },
  },
}
