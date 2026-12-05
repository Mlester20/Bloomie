const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

// NativeWind uses 14 for 1rem on native by default. 16 matches web.
module.exports = withNativeWind(config, { input: './src/global.css', inlineRem: 16 });
