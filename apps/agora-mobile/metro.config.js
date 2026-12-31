const fs = require('fs');
const path = require('path');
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

// ox 0.7.0 mezcla fuentes .ts (raíz) con JS compilado en _esm. Algunos imports
// de viem/thirdweb piden subrutas "ox/<nombre>" o "ox/erc4337/..."; resolvemos
// usando los exports de ox y, si no existen, _esm/*.js (nunca el .ts raíz).
const oxRoot = path.dirname(require.resolve('ox/package.json'));
const oxPkg = JSON.parse(fs.readFileSync(path.join(oxRoot, 'package.json'), 'utf8'));
const oxExports = oxPkg.exports || {};
function resolveOx(moduleName) {
  if (moduleName === 'ox') {
    return path.join(oxRoot, '_esm', 'index.js');
  }
  const key = './' + moduleName.slice(3);
  const entry = oxExports[key];
  if (entry) {
    const rel = typeof entry === 'string' ? entry : entry.import || entry.default || Object.values(entry)[0];
    if (typeof rel === 'string') return path.join(oxRoot, rel);
  }
  const sub = moduleName.slice(3).replace(/\.js$/, '');
  const candidates = [
    path.join(oxRoot, '_esm', sub + '.js'),
    path.join(oxRoot, '_esm', sub, 'index.js'),
    path.join(oxRoot, '_esm', 'core', sub + '.js'),
  ];
  return candidates.find((c) => fs.existsSync(c)) || path.join(oxRoot, '_esm', sub + '.js');
}
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'ox' || moduleName.startsWith('ox/')) {
    return context.resolveRequest(context, resolveOx(moduleName), platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
