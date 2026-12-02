import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  // Telegram WebApp requires the app to be served from HTTPS with no mixed content.
  // In production (Vercel), set NEXT_PUBLIC_APP_URL accordingly.
  server: {
    port: 5173,
    host: true,
  },
  build: {
    // Optimize for Telegram's WebView (Chromium-based)
    target: 'es2020',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/react-router-dom')) {
            return 'vendor-router';
          }
        },
      },
    },
  },
  define: {
    /**
     * URL del API en build time.
     *
     * Antes se leía `VITE_NEXUS_API_URL`, una variable pública (`VITE_`) que Vercel
     * rechaza con "remove the public framework prefix". El valor por defecto es
     * producción, que es lo que debe usar el mini app: la app se sirve en
     * `tma.pandoras.finance` y habla con `dash.pandoras.finance`.
     *
     * Para apuntar a otro entorno (local/staging) se usa `NEXUS_API_URL`, que no
     * lleva prefijo público y no se expone por accidente.
     */
    __NEXUS_API_URL__: JSON.stringify(
      process.env.NEXUS_API_URL || 'https://dash.pandoras.finance'
    ),
  },
})
