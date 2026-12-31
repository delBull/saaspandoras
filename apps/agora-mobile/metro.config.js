const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Requerido por thirdweb React Native (package exports / condition names).
config.resolver.unstable_enablePackageExports = true;
config.resolver.unstable_conditionNames = ['react-native', 'browser', 'require'];

// thirdweb x402 hace `require("crypto").webcrypto` como fallback; en RN se
// resuelve con react-native-quick-crypto (implementa webcrypto/getRandomValues).
// ox 0.7.0 publica source .ts en la raíz pero sus exports apuntan a _esm/.js;
// Metro debe resolver subrutas de ox contra _esm para no entrar a .ts.
const oxDir = path.join(path.dirname(require.resolve('ox/package.json')), '_esm');
config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  crypto: require.resolve('react-native-quick-crypto'),
  ox: oxDir,
};

module.exports = config;
