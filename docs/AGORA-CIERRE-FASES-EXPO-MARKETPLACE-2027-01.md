# Agora · Revisión de fases (marketplace + app Expo) y cierre de huecos — 2027-01

**Alcance:** revisar contra `docs/PANDORAS-MARKETPLACE-APPS-NATIVAS-PLAN-2026-12-31.md` y `docs/AGORA-FASE4-PREPARACION-2026-12-31.md` qué fases faltaban para el marketplace Agora y la app nativa, y cerrar lo que no dependía de terceros/dispositivos.

## 1. Fases del plan vs estado real

| Fase | Estado | Evidencia / qué falta |
|---|---|---|
| Fase 0 · decisiones, contrato v1, tabla curada, seed S'Narai | **Completa** | `marketplace_listings`, migración 0153, DTO v1, `isPublicListing` |
| Fase 1 · API pública, curación admin, web Agora, leads consentidos | **Completa** | `/api/v1/marketplace/listings`, `/api/v1/nexus/marketplace/listings`, `AdminMarketplaceView`, `/marketplace`, leads + UTM; live 200 |
| Fase 2 · contenido y adquisición | **Completa (borradores)** | keyword/deliverable MARKETPLACE, PDF, landing, MK01–MK08 DRAFT (aprobación humana pendiente) |
| Fase 3 · app nativa Expo scaffold | **Completa (scaffold)** | `apps/agora-mobile`: home, detalle, lead form, theme/config; `tsc` 0 |
| Fase 4 WP1/WP2 · Edge proxy marketplace + TMA consume contrato | **Completa** | Edge `MarketplaceModule` proxy; TMA link a Agora; live `200`, `total:1` |
| Fase 4 WP3 · identidad nativa-first (login Core consumidor, link Telegram, `/me/pbox/*`) | **Parcial implementada** | `GET /api/v1/me/pbox/summary` + `POST /api/v1/me/pbox/claim` con sesión verificada Core (JWT cookie, wallet de sesión como autoridad) y página web `/pbox` (“Mi PBOX”: saldo, claims, reclamar, disclaimer). Reutiliza `/api/auth/login` existente (thirdweb social/wallet); falta login/almacenamiento de sesión en la app Expo y el link Telegram desde nativo. |
| Fase 4 WP4 · analítica marketplace | **Parcial implementada** | `marketplace_events` + `POST /api/v1/marketplace/events` + `trackMarketplaceEvent`; web y mobile registran view/click/lead; TMA aún no emite eventos (usar el mismo contrato cuando se despliegue TMA). |
| Fase 5 · participación/monetización | **Parcial** | Leads y PBOX EARN/claim background activos; planes SaaS/checkout y revisión legal quedan para negocio/counsel (documentado en `AGORA-LEGAL-COMPLIANCE-MAINNET-2027-01.md` y economía). |

## 2. MVP app Expo (§3.3 del plan)

| Ítem MVP | Estado | Nota |
|---|---|---|
| 1. Onboarding + login consumidor / modo invitado | **Implementado en código (Expo)** | Onboarding de una pantalla en `/wallet` con thirdweb embedded wallet (email OTP / Apple / Google) + SIWE contra Core; invitado sigue operando catálogo/detalle/lead. Requiere `EXPO_PUBLIC_THIRDWEB_CLIENT_ID` y rebuild nativo con deps peer de thirdweb; **runtime en dispositivo NOT VERIFIED**. |
| 2. Explorar catálogo, filtros, búsqueda | **Completo** | Home mobile con API v1. |
| 3. Detalle + CTA contextual | **Completo** | `listing/[slug].tsx`; view/click/lead trackeados. |
| 4. Favoritos / Mi espacio | **Parcial** | Web `/pbox` (“Mi PBOX”) ya muestra saldo/claims/reclamo con sesión Core. Expo `/wallet` (“Agora Wallet”) ya muestra onboarding + saldo/claims/reclamo; falta favoritos y persistencia de listings guardados. |
| 5. Push notifications | **Pendiente (DEPENDENT)** | Requiere certificados APNs/FCM y proyecto EAS; no simulable en local. |
| 6. Deep links / universal links | **Implementado (config)** | `app.json` associatedDomains + Android intentFilter `/listing`; web `/listing/[slug]` redirige a `/marketplace/[slug]`; share de ficha. Runtime en dispositivo NOT VERIFIED. |
| 7. Hermes contextual sobre catálogo | **Opcional MVP** | No bloquea release; depende de endpoint público curado. |
| 8. Analítica + consentimiento | **Implementado** | Eventos anónimos sin PII; leads con consentimiento explícito. |

## 2.b Cierres añadidos (ronda 2, 1 ene 2027)

- **API consumidor PBOX Core (WP3 backend):** `GET /api/v1/me/pbox/summary` y `POST /api/v1/me/pbox/claim`; autoridad exclusivamente de la sesión verificada (`getAuth`), nunca de wallet en body; reutiliza ledger/outbox/topes existentes. Tests 4 passed; `tsc` 0.
- **UI web “Mi PBOX” (`/pbox`):** saldo (disponible/ganado/reservado/reclamado), botón “Reclamar PBOX”, estado de claims con poll mientras hay claim activo, gate de login (link a `/auth`) y disclaimer utility; enlace “Mi PBOX” en el header del marketplace.
- **Deploy Core:** `pandoras-dashboard-5ibonlo3m-deltoros-projects.vercel.app` READY (commit `7a4100385`). Smoke live: `/pbox` 200; `/marketplace` 200 con link “Mi PBOX”; `GET /api/v1/me/pbox/summary` y `POST /api/v1/me/pbox/claim` sin sesión → 401; `GET /api/v1/internal/pbox/status` S2S → 200 `configured=true`.
- **Worker mainnet fondeado por Marco:** balance `0.00880653 ETH` en Base (tras el `0.0003 ETH` inicial); ~5,800 claims al gas actual; alerta del panel admin `>0.002 ETH` ya en verde.

## 2.c F1 Expo implementada (1 ene 2027 · código, sin build nativo)

- **Deps** (`apps/agora-mobile/package.json`): `thirdweb ^5.121.6`, `@react-native-async-storage/async-storage 2.2.0`, `react-native-svg 15.16.0`, peers nativos de thirdweb (`react-native-aes-gcm-crypto`, `react-native-passkey`, `react-native-quick-crypto`).
- **AuthContext** (`src/auth/AuthContext.tsx`): `ThirdwebProvider` + `AutoConnect`; `inAppWallet({ auth: { options: ['email','google','apple'] } })`; login Core por SIWE (`/api/auth/nonce` → firma → `/api/auth/login` con cookie `__pbox_sid`) y `signOut` (`/api/auth/logout` + disconnect). La autoridad de sesión sigue siendo la cookie JWT de Core; nunca se envía wallet en body.
- **Wallet premium** (`src/wallet/WalletScreen.tsx`, ruta `/wallet`, link “Wallet” en home): onboarding tipo Ramp (hero + “Continuar con email” + Apple/Google), OTP por correo, home con balance PBOX grande, 4 acciones circulares (Reclamar/Refrescar/Dirección/Market), banner de estado (config/claim en proceso/disponible), stats Ganado/En proceso/Reclamado, actividad con estados reales y poll cada 15s si hay claim activo; disclaimer utility.
- **PBOX API** (`src/wallet/pboxApi.ts`): consume `/api/v1/me/pbox/summary` y `/claim` con `credentials: 'include'`; 401 → banner “Renovar sesión” (`retryLogin`).
- **Config**: `EXPO_PUBLIC_THIRDWEB_CLIENT_ID` (obligatorio para login) y `EXPO_PUBLIC_AGORA_API_URL`; `.env.example` agregado.
- **Validación:** `npx tsc --noEmit` mobile → 0 errores. **NOT VERIFIED:** runtime en iOS/Android (requiere `expo prebuild`/EAS para autolink de módulos nativos thirdweb), persistencia de cookie en RN, OTP real y claim autenticado en dispositivo.

## 2.d F1 ampliada: app completa (código local, sin commit/deploy)

- **Navegación**: `BottomNav` con Inicio / Catálogo / Ofertas / DAOs / Wallet (`app/index.tsx`, `catalog.tsx`, `opportunities.tsx`, `governance.tsx`, `wallet.tsx`).
- **Inicio**: hero, ficha destacada, accesos a catálogo/ofertas/DAOs/wallet, tenants y ofertas (catálogo real), pasos “cómo funciona” y CTA de adquisición de tenants.
- **Catálogo**: pantalla existente movida a `catalog.tsx` con búsqueda, filtros, detalle y tracking de eventos.
- **Ofertas / participación**: `opportunities.tsx` consume `GET /api/v1/catalog`; muestra tipo de participación, precio/formato, flags de verificación, contrato Base/Whitepaper, CTA a ficha/portal y pasos “Cómo participar”; sin promesas de rendimiento; estados vacío/error honestos.
- **DAOs**: nueva API pública `GET /api/v1/agora/governance` (Sólo tenants con listing PUBLISHED; espacios con governor contract y propuestas sin targets/calldatas; fail-closed 503) + `governance.tsx` con espacios, propuestas o vacío honesto. Test de ruta 2 passed.
- **Detalle de ficha**: enriquece con “Oferta y evidencia” (tipo, precio, flags, contrato Base, whitepaper, cómo participar).
- **Seguridad / onboarding**:
  - `BiometricGate` + `src/security/biometrics.ts` (expo-local-authentication + AsyncStorage): desbloqueo con Face ID/Touch ID, prompt único tras registro/login y toggle en `settings.tsx`.
  - Reclamo PBOX protegido con Face ID si está activo; `settings.tsx` con cuenta, wallet, 2FA/OTP informativo, recuperación thirdweb (misma cuenta en otro dispositivo), disclaimer y logout.
  - `app.json`: permiso `NSFaceIDUsageDescription`, plugin `expo-local-authentication`, `expo-build-properties` Android `minSdkVersion 26`.
- **thirdweb RN oficial**: `index.js` con `@thirdweb-dev/react-native-adapter` como entrypoint (`main: ./index.js`); peers declarados (`react-native-get-random-values`, `@react-native-community/netinfo`, `expo-application`, `amazon-cognito-identity-js`, `@coinbase/wallet-mobile-sdk`, `react-native-mmkv`, `react-native-nitro-modules`, `react-native-svg`, `@walletconnect/react-native-compat`, `react-native-passkey`, aes-gcm, quick-crypto 0.7.14); `metro.config.js` con package exports/conditionNames y alias `crypto → react-native-quick-crypto`.
- **Validación:** mobile `tsc` 0; dashboard `tsc` 0; vitest 14 passed (incluye gobernanza). **NOT VERIFIED:** export Metro iOS se detiene en resolución de `ox` (root `node_modules/ox@0.7.0`, import `.js`→`.ts`) del entorno local; runtime/device, Face ID real, OTP y claim autenticado siguen pendientes de build nativo/EAS. La API `/api/v1/agora/governance` aún no está desplegada.

- **Deploy Core (1 ene 2027):** commit `c1d3a34c3` + `778a18af8` (bun.lock); Vercel `pandoras-dashboard-l95fo32ow-deltoros-projects.vercel.app` READY. Smoke live: `GET /api/v1/agora/governance` → 200 con espacio S'Narai (`0x9F75…Db9b`, Base) y `proposals: []`; `GET /api/v1/me/push/devices` sin sesión → 401; `/pbox` → 200. Migración `0157_push_devices` aplicada en Neon prod (`push_devices` existe).

## 3. Cierres añadidos en esta ronda

- Deep links iOS/Android y redirect web `/listing/[slug]`.
- Compartir ficha con URL pública y tracking de clic `share`.
- Pantalla `about` nativa con cláusulas PBOX (utilidad, sin inversión/rendimiento/redención), privacidad/consentimiento y topes; enlace desde Home.
- Analítica anónima de marketplace (`view`/`click`/`lead`) en web y mobile.
- Copy TMA alineado a utilidad (VirtualGuide, Home, FAQ) y `Privacy.tsx` existente.

## 4. Pendientes explícitos (no bloquean deploy técnico, sí release pública)

1. **Auth consumidor Core** (WP3): definir proveedor (passkey/email/Apple/Google) y endpoints `/api/v1/me/pbox/summary` + `/claim`; conectar Expo login/perfil y “Conectar Telegram” opcional.
2. **Favoritos/Mi espacio** con storage local o auth.
3. **Push** con EAS/APNs/FCM y opt-in explícito.
4. **Runtime nativo real** (TestFlight/Internal testing) y capturas/links de tienda de tenants Forge/Rabbitty/ARK.
5. **ToS/Aviso de Privacidad/Aviso de Riesgo** revisados por counsel y publicados en las tres superficies.
6. **TMA analytics**: emitir `view`/`click` desde el frontend TMA usando el mismo endpoint (requiere deploy del frontend TMA).
