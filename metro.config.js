// metro.config.js
// '@current' points at the app being built (src/variants/<id>.tsx), so each app only carries its
// own screens and data. No APP_VARIANT = the review build with all 20.
const path = require('path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
// On Claude's machine node_modules is a link to the main Totality repo's (same Expo SDK 58 set), so
// Metro has to watch that folder too. On Expo's build machines node_modules is a normal install.
const fs = require('fs')
const nm = path.resolve(__dirname, 'node_modules')
if (fs.existsSync(nm) && fs.lstatSync(nm).isSymbolicLink()) {
  config.watchFolders = [fs.realpathSync(nm)]
  config.resolver.nodeModulesPaths = [nm]
}

const variant = process.env.APP_VARIANT || 'review'
const upstream = config.resolver.resolveRequest
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === '@current') {
    return { type: 'sourceFile', filePath: path.resolve(__dirname, `src/variants/${variant}.tsx`) }
  }
  return upstream ? upstream(context, moduleName, platform) : context.resolveRequest(context, moduleName, platform)
}
module.exports = config
