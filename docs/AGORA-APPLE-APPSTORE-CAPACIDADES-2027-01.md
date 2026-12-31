# Agora app · Capacidades y requisitos Apple App Store Connect (2027-01)

**Alcance:** revisión de capacidades iOS/Android necesarias para TestFlight/App Store y qué ya está integrado en `apps/agora-mobile` vs qué depende de cuentas/credenciales externas. **Estado:** código local, pendiente build EAS/credenciales.

## 1. Ya integrado en código/config

| Requisito / capacidad | Estado | Evidencia |
|---|---|---|
| **Sign in with Apple** (Guideline 4.8 si hay login social de terceros) | `IMPLEMENTED + WIRED` | Botón Apple en onboarding `/wallet` vía `inAppWallet` de thirdweb (OAuth web). Paridad visual con email/Google. |
| **Face ID / biometría** | `IMPLEMENTED + WIRED` | `expo-local-authentication` + `BiometricGate`; `NSFaceIDUsageDescription`; toggle en Configuración; prompt tras registro/login; protección de reclamo PBOX. |
| **Notificaciones push** | `IMPLEMENTED + WIRED` (token/registro); envío pendiente APNs/FCM | `expo-notifications` plugin, `UIBackgroundModes: ["remote-notification"]`, `src/notifications/push.ts` pide permiso, obtiene Expo push token y lo registra en Core `POST /api/v1/me/push/devices` (tabla `push_devices` + migración 0157); toggle en Configuración; `DELETE` revoca token. |
| **Deep links / universal links** | `IMPLEMENTED` (config) | `ios.associatedDomains: ["applinks:app.pandoras.finance"]`; Android intent filter `https://app.pandoras.finance/listing`; web `/listing/[slug]` redirige a `/marketplace/[slug]`. |
| **Export compliance** | `IMPLEMENTED` | `ITSAppUsesNonExemptEncryption: false` (sólo HTTPS estándar). |
| **Build iOS** | `IMPLEMENTED` (config) | `buildNumber: "1"`, `expo-build-properties` Android `minSdkVersion 26` (requerido por aes-gcm-crypto), `eas.json` con perfiles development/preview/production. |
| **thirdweb RN** | `IMPLEMENTED` (config) | `index.js` con `@thirdweb-dev/react-native-adapter`, `metro.config.js` con package exports/conditionNames y alias `crypto → react-native-quick-crypto`, peers declarados. |
| **Analítica sin tracking cross-app** | `IMPLEMENTED` | Eventos anónimos first-party (`marketplace_events`); sin SDK de ads/IDFA → no requiere ATT (revisar al añadir SDKs). |
| **Cámara/fotos/ubicación** | No aplica todavía | No se piden permisos; agregar `NSCameraUsageDescription`/`NSPhotoLibraryUsageDescription` sólo si se añade subir avatar/evidencia. |

## 1.b Avance Apple (1 ene 2027)

- **EAS project:** `@pandoras-finance/agora` ID `7909f92c-d6b8-4add-b93a-cf9f54ac3c05`; `app.json` con `owner`/`extra.eas.projectId`; env EAS production/preview/development: `EXPO_PUBLIC_AGORA_API_URL`, `EXPO_PUBLIC_THIRDWEB_CLIENT_ID`.
- **App Store Connect API key validada:** `AuthKey_N7TA398ARA.p8` (keyId `N7TA398ARA`) con issuer `8312a285-9580-4baa-b1cb-75589f532ee0`; **Team ID `FW97275K5X`**.
- **Bundle ID registrado:** `finance.pandoras.agora` (resource id `GXHXHA4CDF`) con capability **PUSH_NOTIFICATIONS** habilitada vía API.
- **App record en App Store Connect:** creado por Marco como **“Agora — By Pandora's”**; ASC App ID **`6854849023`**, SKU `agora-pandoras`, locale `es-MX`, versión 1.0 `PREPARE_FOR_SUBMISSION`. `eas.json` → `submit.production.ios` con `ascAppId 6854849023` y `appleTeamId FW97275K5X`. Ver `docs/AGORA-APPSTORE-METADATA-2027-01.md`.
- **AASA publicado:** `apps/dashboard/public/.well-known/apple-app-site-association` con `appID FW97275K5X.finance.pandoras.agora`, paths `/listing/*` y `/marketplace/*` + `webcredentials`; header `Content-Type: application/json` en `apps/dashboard/vercel.json`. Smoke live: HTTP 200 `content-type: application/json`.
- **Privacidad y soporte públicos:** `https://app.pandoras.finance/privacy` y `https://app.pandoras.finance/support` (páginas creadas en Core; contacto `privacy@pandoras.finance` / `soporte@pandoras.finance`). Enlazadas desde Configuración de la app.
- **Credenciales iOS EAS configuradas (ASC API key):** Distribution Certificate serial `6CFD54A480C139C010EAF104DBA8690B` (expira 31 dic 2027, Team `FW97275K5X`) y Provisioning Profile App Store `A7FZD9H6G8` activo (`finance.pandoras.agora`), creados vía `credentials:configure-build -p ios -e production`.
- **Bundling iOS:** `ox` resuelto vía package exports/_esm en `metro.config.js`; `npx expo export --platform ios` local termina OK (bundle HBC 15MB).
- **Build simulator:** `cccff65c-6834-48d5-8c75-e5d5203878d5` SUCCESS; instalado/lanzado en iPhone 17 Pro Simulator; home carga S'Narai, 1 ficha, 1 oportunidad, 1 DAO space; captura `~/Downloads/agora-sim-home.png`.
- **Build production:** `9c712ee6-8a0f-4e16-ada0-654dab3497c7` SUCCESS; `.ipa` en `https://expo.dev/artifacts/eas/3veDQr1eF7ae0gyX-DkZqp-LvJcEenwdxHJw31hdk4I.ipa`; `buildNumber=2`.
- **Pendiente TestFlight:** crear app record en App Store Connect (API key sin permiso `apps:CREATE`) y luego `eas submit -p ios --profile production --latest --non-interactive` con `EXPO_ASC_*`.
- **Assets:** `apps/agora-mobile/assets/{icon.png,logo-mark.svg,logo-mark.png,logo-lockup.svg,logo-lockup.png}` (icono 1024 opaco; logos transparentes); `app.json` con `icon` y plugin `expo-splash-screen`.
- **Metro fix:** alias `ox → node_modules/ox/_esm` en `metro.config.js` para resolver subrutas `.js` de ox 0.7.0; build simulator iOS relanzado.

## 2. Pendientes que dependen de Apple/Google/EAS (no inventar valores)

1. **Proyecto EAS / `projectId`:** ✅ creado (`7909f92c-d6b8-4add-b93a-cf9f54ac3c05`).
2. **Push Notifications capability + APNs key:** ✅ capability habilitada en bundle ID; **pendiente subir la Auth Key `.p8` a EAS** (`eas credentials`) para builds de distribución y envío real de push. Android queda en pausa por DUNS.
3. **Associated Domains / AASA:** ✅ archivo publicado con Team ID `FW97275K5X`; verificar live `https://app.pandoras.finance/.well-known/apple-app-site-association` tras deploy. Android `assetlinks.json` queda en pausa.
4. **Passkey nativa (opcional):** `react-native-passkey` está instalado pero no expuesto como botón de login; requiere `passkeyDomain` en `inAppWallet` y `webcredentials` (AASA ya lo incluye). Hoy Face ID protege la app y OTP/Apple/Google autentica.
5. **Eliminación de cuenta in-app (Guideline 5.1.1(v)):** ✅ implementada (`POST /api/v1/me/account/delete` + `Configuración → Eliminar mi cuenta` con doble confirmación; revoca sesiones, borra push tokens/identidades, anonimiza leads/usuario, desvincula wallet y conserva ledger/auditoría pseudónimos).
6. **Icono/splash:** ✅ assets generados y configurados (`icon.png` 1024 opaco, splash con `logo-mark.png`); capturas de App Store pendientes.
7. **Privacidad:** publicar Privacy Policy URL + Support URL; App Privacy nutrition labels en App Store Connect; declarar recogida de email/wallet/identificadores de dispositivo/diagnóstico; verificar Privacy Manifests de SDKs (Expo/thirdweb/notifications) y `PrivacyInfo.xcprivacy` en build.
8. **Cuenta demo/testers:** App Review requiere cuenta/demo o modo invitado funcional; el modo invitado ya explora catálogo/ofertas; para wallet/PBOX se necesita login (email OTP) y credenciales de revisión o explicar flujo.
9. **Cumplimiento cripto/utility:** PBOX no se vende por fiat en la app, no hay redención cash ni IAP de PBOX; mantener copy de utilidad; revisar guideline 3.1.1/3.1.5 con counsel.
10. **iOS build:** validar en EAS simulator/preview que thirdweb, react-native-mmkv (nitro), aes-gcm y passkey compilan con Expo SDK 58/RN 0.88. Primer intento falló en Bundle JS; relanzado con fix `ox`.

## 3. Orden recomendado antes de TestFlight

1. `eas init` (projectId) + icono/splash + privacy policy/support URLs.
2. `eas credentials` (APNs key + distribución) y `eas build --profile preview --platform ios`.
3. Probar en dispositivo: login email/Apple/Google, Face ID, push permission + token en `push_devices`, reclamo PBOX, deep link `/listing/snarai`.
4. Implementar eliminación de cuenta y publicar AASA/assetlinks con Team ID/fingerprint reales.
5. App Privacy labels + capturas + `eas submit`.
