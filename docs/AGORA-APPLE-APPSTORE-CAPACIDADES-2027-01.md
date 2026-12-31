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

## 2. Pendientes que dependen de Apple/Google/EAS (no inventar valores)

1. **Proyecto EAS / `projectId`:** ejecutar `eas init` en `apps/agora-mobile` (crea `extra.eas.projectId` en app.json) o definir `EXPO_PUBLIC_EAS_PROJECT_ID`. Sin esto `getExpoPushTokenAsync` falla honestamente y el toggle muestra el motivo.
2. **Push Notifications capability + APNs key:** en Apple Developer habilitar Push Notifications para `finance.pandoras.agora` y subir la Auth Key `.p8` a EAS (`eas credentials`). En Android, configurar FCM (`google-services.json`) en EAS.
3. **Associated Domains / AASA:** publicar `https://app.pandoras.finance/.well-known/apple-app-site-association` con `appID: <TEAM_ID>.finance.pandoras.agora` y paths `/listing/*` (requiere Apple Team ID real; para passkey/webcredentials añadir `webcredentials` si se habilita passkey nativa). Android: `/.well-known/assetlinks.json` con SHA-256 del certificado de firma.
4. **Passkey nativa (opcional):** `react-native-passkey` está instalado pero no expuesto como botón de login; requiere `webcredentials:app.pandoras.finance` + AASA y `passkeyDomain` en `inAppWallet`. Hoy Face ID protege la app y OTP/Apple/Google autentica.
5. **Eliminación de cuenta in-app (Guideline 5.1.1(v)):** **obligatoria** al permitir creación de cuenta. Requiere endpoint Core de eliminación/anonimización (revocar sesiones, borrar PII y push tokens, conservar ledger por integridad) y revisión legal; pendiente.
6. **Icono 1024×1024, splash y capturas:** `app.json` aún no declara `icon`/`splash`; App Store Connect exige icono y capturas de dispositivo. Diseñar assets antes de build de tienda.
7. **Privacidad:** publicar Privacy Policy URL + Support URL; App Privacy nutrition labels en App Store Connect; declarar recogida de email/wallet/identificadores de dispositivo/diagnóstico; verificar Privacy Manifests de SDKs (Expo/thirdweb/notifications) y `PrivacyInfo.xcprivacy` en build.
8. **Cuenta demo/testers:** App Review requiere cuenta/demo o modo invitado funcional; el modo invitado ya explora catálogo/ofertas; para wallet/PBOX se necesita login (email OTP) y credenciales de revisión o explicar flujo.
9. **Cumplimiento cripto/utility:** PBOX no se vende por fiat en la app, no hay redención cash ni IAP de PBOX; mantener copy de utilidad; revisar guideline 3.1.1/3.1.5 con counsel.
10. **iOS deployment target / pods:** validar en `expo prebuild`/EAS que thirdweb, react-native-mmkv (nitro), aes-gcm y passkey compilan con Expo SDK 58/RN 0.88. El export Metro local falló por resolución de `ox` en `node_modules` raíz (entorno local), no por TypeScript; hacer build limpio EAS.

## 3. Orden recomendado antes de TestFlight

1. `eas init` (projectId) + icono/splash + privacy policy/support URLs.
2. `eas credentials` (APNs key + distribución) y `eas build --profile preview --platform ios`.
3. Probar en dispositivo: login email/Apple/Google, Face ID, push permission + token en `push_devices`, reclamo PBOX, deep link `/listing/snarai`.
4. Implementar eliminación de cuenta y publicar AASA/assetlinks con Team ID/fingerprint reales.
5. App Privacy labels + capturas + `eas submit`.
