const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Requerido por thirdweb React Native (package exports / condition names).
config.resolver.unstable_enablePackageExports = true;
config.resolver.unstable_conditionNames = ['react-native', 'browser', 'require'];

// thirdweb x402 hace `require("crypto").webcrypto` como fallback; en RN se
// resuelve con react-native-quick-crypto (implementa webcrypto/getRandomValues).
config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  crypto: require.resolve('react-native-quick-crypto'),
};

module.exports = config;
