// metro.config.js
// '@current' points at the app being built (src/variants/<id>.tsx), so each app only carries its
// own screens and data. No APP_VARIANT = the review build with all 20.
const path = require('path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
// Mock-up stage only: node_modules is shared with the main Totality repo (same Expo SDK 58 set).
config.watchFolders = [path.resolve(__dirname, '../livewell/node_modules')]
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')]

const variant = process.env.APP_VARIANT || 'review'
const upstream = config.resolver.resolveRequest
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === '@current') {
    return { type: 'sourceFile', filePath: path.resolve(__dirname, `src/variants/${variant}.tsx`) }
  }
  return upstream ? upstream(context, moduleName, platform) : context.resolveRequest(context, moduleName, platform)
}
module.exports = config
