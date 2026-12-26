/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  // Disable source maps in production to save memory
  productionBrowserSourceMaps: false,
  // El OM vive en `private/` y solo se sirve por la ruta gateada. Sin esto,
  // el archivo no viaja en el bundle de la función.
  outputFileTracingIncludes: {
    '/api/public/deals/**': ['./private/**/*'],
  },
  poweredByHeader: false,
  // Hide the Next.js dev tools badge so it never overlaps app UI in local/staging runs.
  devIndicators: false,

  // Prevent heavy server-only libs from being bundled into every serverless function.
  // These are required at runtime but should not be inlined into the lambda bundle,
  // reducing Function Storage consumption and cold start time.
  serverExternalPackages: [
    '@aws-sdk/client-s3',
    '@aws-sdk/s3-request-presigner',
    'sharp',
    'canvas',
    'puppeteer',
    'playwright',
    'pg',
    'pg-native',
    'ioredis',
  ],

  // Turbopack ignores the webpack `resolve.fallback` below; stub Node builtins for the browser only.
  turbopack: {
    resolveAlias: {
      dns: { browser: './src/lib/empty-module.js' },
      'node:dns': { browser: './src/lib/empty-module.js' },
      net: { browser: './src/lib/empty-module.js' },
      'node:net': { browser: './src/lib/empty-module.js' },
      tls: { browser: './src/lib/empty-module.js' },
      fs: { browser: './src/lib/empty-module.js' },
      'util/types': { browser: './src/lib/empty-module.js' },
      perf_hooks: { browser: './src/lib/empty-module.js' },
      'node:diagnostics_channel': { browser: './src/lib/empty-module.js' },
    },
  },

  experimental: {
    // Enable Next.js 15 memory optimizations during production build
    webpackMemoryOptimizations: true,
    // DESACTIVADO: el build worker spawnea un segundo proceso que hereda
    // NODE_OPTIONS; en una máquina de 8 GB eso duplica el pico y el contenedor
    // mata el build con SIGKILL (OOM del contenedor, no del heap).
    webpackBuildWorker: false,
    /**
     * El build corre con `next build --turbopack`, y turbopack **ignora** las dos
     * opciones de memoria de arriba (son de webpack). Sin presupuesto propio,
     * turbopack crecía sin límite y el contenedor lo mataba con SIGKILL:
     *   "Next.js build worker exited with code: null and signal: SIGKILL"
     *   "At least one Out of Memory (OOM) event was detected during the build"
     * 3 GB deja el resto del contenedor para el heap de Node (`--max-old-space-size=3584`).
     */
    turbopackMemoryLimit: 3 * 1024 * 1024 * 1024,
    // Fix Next.js 14+ barrel file imports for client and icon libraries
    optimizePackageImports: [
      'lucide-react',
      'framer-motion',
      'date-fns',
      '@radix-ui/react-icons',
      '@saasfly/shared',
      '@saasfly/db-core',
      '@saasfly/hermes-core',
      '@saasfly/auth-sdk',
      '@saasfly/nexus-deals-sdk'
    ],
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: '**',
      },
    ],
  },
  // Ensure we can bundle Node.js built-ins correctly if they are referenced
  webpack: (config, { isServer }) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      '@x402/core': false,
      '@x402/core/client': false,
      '@x402/evm': false,
      '@x402/evm/exact/client': false,
      '@x402/evm/upto/client': false,
      '@x402/svm': false,
      '@x402/svm/exact/client': false,
      '@x402/extensions': false,
    };
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        'node:net': false,
        tls: false,
        crypto: false,
        perf_hooks: false,
        bufferutil: false,
        dns: false,
        'node:dns': false,
        'node:diagnostics_channel': false,
        'util/types': false,
        'utf-8-validate': false,
        '@x402/core': false,
        '@x402/core/client': false,
        '@x402/evm': false,
        '@x402/evm/exact/client': false,
        '@x402/evm/upto/client': false,
        '@x402/svm': false,
        '@x402/svm/exact/client': false,
        '@x402/extensions': false,
      };
    }
    // Server-side: mark ws native addons as external to prevent unmask errors
    if (isServer) {
      config.externals = [
        ...(config.externals || []),
        'bufferutil',
        'utf-8-validate',
        '@x402/core',
        '@x402/core/client',
        '@x402/evm',
        '@x402/evm/exact/client',
        '@x402/evm/upto/client',
        '@x402/svm',
        '@x402/svm/exact/client',
        '@x402/extensions',
      ];
    }
    return config;
  },
  async redirects() {
    return [
      // ── Historically promoted sovereign booking link → canonical /schedule route ──
      {
        source: '/p/scheduling/:slug',
        destination: '/schedule/:slug',
        permanent: false,
      },
      {
        source: '/p/scheduling/:slug/:path*',
        destination: '/schedule/:slug/:path*',
        permanent: false,
      },
      // ── Landings públicas antiguas → verticales canónicas en pandoras.finance ──
      // Las rutas operativas (`/growth-os/organizations/...`, `/growth-os/hermes/checkout`,
      // `/growth-os/hermes/sandbox`, etc.) no se tocan: sólo las portadas viejas.
      {
        source: '/growth-os',
        destination: 'https://pandoras.finance/es/growth',
        permanent: false,
      },
      {
        source: '/growth-os/hermes',
        destination: 'https://pandoras.finance/es/hermes',
        permanent: false,
      },
      {
        source: '/growth-os/hermes/architecture',
        destination: 'https://pandoras.finance/es/hermes#cto',
        permanent: false,
      },
      {
        source: '/growth-os/hermes/autonomous-closing',
        destination: 'https://pandoras.finance/es/hermes',
        permanent: false,
      },
      {
        source: '/revenue-closer',
        destination: 'https://pandoras.finance/es/hermes',
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      // ── Global Security Headers ──────────────────────────────────────────
      {
        source: '/(.*)',
        headers: [
          // Wallet-connect requires unsafe-none for COOP (thirdweb popup flows)
          { key: 'Cross-Origin-Opener-Policy', value: 'unsafe-none' },

          // Prevent MIME-type sniffing attacks
          { key: 'X-Content-Type-Options', value: 'nosniff' },

          // Control referrer leakage
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },

          // Permissions-Policy se define en `src/middleware.ts` (una sola fuente,
          // condicional por ruta: /meet delega cámara/mic a 8x8.vc y el resto la deniega).
          // Duplicarlo aquí provoca intersección de políticas y bloquea los dispositivos.

          // HSTS: force HTTPS for 1 year (only applies on HTTPS connections)
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },

          // Content Security Policy — allows Thirdweb, IPFS, Vercel, and app domains.
          //
          // NOTA (deuda declarada): `script-src` conserva 'unsafe-inline' y
          // 'unsafe-eval' porque Next.js inyecta scripts inline y las librerías de
          // wallet (thirdweb / WalletConnect) usan eval. Quitarlos requiere migrar a
          // CSP con nonce por request (middleware → header `x-nonce`), lo que no se
          // hace a ciegas: un error ahí deja la app en blanco. Impacto actual
          // acotado: ya no existe ninguna credencial de sesión legible por JS
          // (cookie httpOnly), así que un XSS no puede exfiltrar el token.
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              // Jitsi (JaaS) carga `external_api.js` en el documento padre; sin este
              // origen la sala se queda en "Estableciendo conexión soberana".
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.thirdweb.com https://cdn.jsdelivr.net https://8x8.vc https://*.8x8.vc https://meet.jit.si",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' https://fonts.gstatic.com",
              "img-src 'self' data: blob: https: ipfs:",
              // Streams/videos que Jitsi reproduce localmente (blob:) y desde su CDN.
              "media-src 'self' blob: data: https:",
              "connect-src 'self' https: wss: data:",
              // Proveedores de rampa (tarjeta) que thirdweb embebe durante el checkout.
              // Sin esto el modal del proveedor se abre y el navegador lo bloquea
              // (síntoma: "aparece y se quita" / queda cargando).
              "frame-src 'self' https://*.thirdweb.com https://*.pandoras.finance https://verify.walletconnect.org https://*.walletconnect.org https://8x8.vc https://*.8x8.vc https://meet.jit.si https://*.transak.com https://*.moonpay.com https://pay.coinbase.com https://ramp.stripe.com https://*.mercuryo.io https://*.banxa.com https://*.onramper.com",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              // NO se declara `frame-ancestors` aquí a propósito: el middleware aplica
              // `X-Frame-Options: DENY` en todas las rutas EXCEPTO /pay, /schedule y
              // /pitch (deck embebido en la sala). Un frame-ancestors global (aunque sea 'self')
              // anularía esa excepción en navegadores modernos y rompería los embeds.
              "worker-src 'self' blob:",
              "manifest-src 'self'",
              "upgrade-insecure-requests",
            ].join('; '),
          },
        ],
      },

      // ── API Routes: force no caching on auth/sensitive endpoints ─────────
      {
        source: '/api/nexus/(.*)',
        headers: [
          { key: 'Cache-Control', value: 'no-store, private' },
          { key: 'X-Robots-Tag', value: 'noindex' },
        ],
      },
      {
        source: '/api/v1/(.*)',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex' },
        ],
      },
    ];
  },
}

export default nextConfig;

