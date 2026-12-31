# Agora iOS · Revisión App Store Review Guidelines y pendientes de distribución (2027-01)

**Alcance:** revisión de cumplimiento para App Store Review de la app Agora (`finance.pandoras.agora`, ASC App ID `6854849023`, versión `1.0`). **No es asesoría legal.** Referencia: App Store Review Guidelines (secciones 1.2, 1.5, 2.1, 2.3, 2.5, 3.1, 4.2, 4.8, 5.1). Basado en código/config real y credenciales/ASC verificadas.

---

## 1. Estado contra guidelines

| Guideline | Requisito | Estado Agora | Evidencia / pendiente |
|---|---|---|---|
| **2.1 App Completeness** | App funcional, sin placeholders ni bugs bloqueantes | `PARCIAL` | Build simulator `cccff65c` ejecutada en iPhone 17 Pro Max con Home/Catálogo/Ofertas/DAOs/Wallet/Hermes; build production `cb1d2250` con logo final y último código. **Pendiente** probar en dispositivo real (TestFlight): login OTP/Apple/Google, Face ID, push, PBOX, Hermes. |
| **2.3 Accurate Metadata** | Nombre/subtítulo/descripción/keywords/capturas exactos y sin promesas | `IMPLEMENTADO` | Metadata cargada en ASC vía API (subtitle, description, keywords, promotionalText, marketingUrl, supportUrl, privacyPolicyUrl). 6 capturas 6.9" subidas a ASC (`APP_IPHONE_67`, estado `COMPLETE`). Copy PBOX sin promesas financieras. |
| **2.3.3 Screenshots** | Capturas reales de la app | `IMPLEMENTADO` | `docs/app-store/screenshots/6.9-inch/01–06` (1320×2868) capturadas del simulador; subidas a App Store Connect. |
| **2.3.7 Name/Trademark** | Nombre sin infracción | `REVISAR` | “Agora — By Pandora's”; validar marca “Pandora's” en tienda/territorio con counsel. |
| **2.5.1 APIs / 2.5.2 Code loading** | Sólo APIs públicas; sin descargar código ejecutable | `IMPLEMENTADO` | Expo SDK 58, thirdweb, expo-notifications, expo-local-authentication; sin WebView de código arbitrario ni hot-update fuera de App Store. |
| **2.5.4 Background Modes** | Modos declarados y usados correctamente | `IMPLEMENTADO` | `UIBackgroundModes: ["remote-notification"]` para push. |
| **3.1.1 / 3.1.3 / 3.1.5 In-App Purchase & crypto** | Si hay compra de bienes/servicios digitales, usar IAP; servicios financieros/cripto con cumplimiento | `REVISAR LEGAL` | No se vende PBOX con fiat ni hay redención cash/IAP; marketplace muestra fichas y enlaza a portales externos (S'Narai RWA). Confirmar con counsel que lead-gen/portales externos no requieren IAP. |
| **4.2 Minimum Functionality** | App nativa con contenido/función real | `IMPLEMENTADO` | Catálogo curado real (S'Narai), ofertas con evidencia, DAO space on-chain, wallet PBOX, Hermes IA, favoritos, Face ID. |
| **4.8 Login Services (Sign in with Apple)** | Si hay login social de terceros, ofrecer opción equivalente Apple con branding correcto | `IMPLEMENTADO` | Botón “Continuar con Apple” con logo Apple (``, negro, mismo peso que Google) y “Continuar con email”. **Verificar en dispositivo** que abre flujo Apple correctamente. |
| **5.1.1(i) Privacy Policy** | Política de privacidad accesible en app y ASC | `IMPLEMENTADO` | `https://app.pandoras.finance/privacy` live 200; URL cargada en ASC y enlazada en onboarding y Configuración. |
| **5.1.1(ii) Permissions** | Strings claros de permisos | `IMPLEMENTADO` | `NSFaceIDUsageDescription`; sin cámara/fotos/ubicación/contactos. Push pide permiso con prompt del sistema. |
| **5.1.1(v) Account deletion** | Si hay creación de cuenta, eliminación in-app | `IMPLEMENTADO` | `Configuración → Eliminar mi cuenta` + `POST /api/v1/me/account/delete` (doble confirmación; revoca sesiones, borra push tokens/identidades, anonimiza PII/leads, desvincula wallet, conserva ledger/auditoría pseudónimos). |
| **5.1.2 Data Use and Sharing** | Consentimiento para compartir datos; App Privacy labels | `PARCIAL` | Leads con consentimiento explícito sólo al tenant; terceros declarados en Privacy; **pendiente** llenar App Privacy labels en ASC (manual). |
| **5.1.4 Kids** | Edad mínima/age rating | `PENDIENTE` | App 18+; **pendiente** responder Age Rating en ASC (recomendado 17+ por cripto/finanzas). |
| **1.2 User-Generated Content** | Moderación/report/block si hay UGC pública | `NO APLICA / REVISAR` | No hay contenido público de usuarios; Hermes es IA de lectura con disclaimer y contacto de soporte; leads son privados. Documentar en Review Notes. |
| **1.5 Cryptography** | Export compliance | `IMPLEMENTADO` | `ITSAppUsesNonExemptEncryption=false` (HTTPS estándar). |
| **5.1.5 Location / 5.1.3 Health** | Permisos sensibles | `NO APLICA` | No se solicitan. |
| **ATT / Tracking** | No tracking sin permiso | `IMPLEMENTADO` | Analítica anónima first-party (`marketplace_events`); sin IDFA/SDK ads; no requiere ATT; declarar “Data Not Used to Track You”. |
| **Privacy Manifest** | `PrivacyInfo.xcprivacy` y manifests de SDKs | `VERIFICAR EN BUILD` | Revisar en el build de EAS que Expo/thirdweb incluyan manifests; si Apple lo pide, añadir `ios.privacyManifests` en app.json. |
| **2.5.4 Push** | Capability + APNs key configurada | `INCOMPLETO` | Capability `PUSH_NOTIFICATIONS` habilitada en bundle ID y código de permisos/token listo; **falta subir la Auth Key de APNs (`.p8` de Apple Developer → Keys → Apple Push Notifications service)** a EAS (`eas credentials -p ios` → Push Notifications). La llave `AuthKey_N7TA398ARA.p8` es App Store Connect API, no sirve para APNs. |
| **App Review Notes / demo** | Explicar login, modo invitado y funciones | `PENDIENTE (texto listo)` | Ver §3; modo invitado explora catálogo/ofertas/DAOs; email OTP permite crear cuenta con el correo del reviewer; no hay pagos ni compra de PBOX. |
| **Sign in with Apple entitlement** | Si se usa ASAuthorization nativo | `NO APLICA` | Login Apple vía OAuth web de thirdweb (sin entitlement nativo); si se migra a native Apple Sign In, habilitar capability. |

---

## 2. Lo que falta antes de App Store review

### Bloqueantes técnicos
1. **APNs Auth Key para push real:** crear en Apple Developer → Certificates, Identifiers & Profiles → Keys → “Apple Push Notifications service (APNs)”, descargar `.p8` (una sola vez), subir a EAS (`eas credentials -p ios` → Push Notifications → Add a new push key). Sin esto el permiso/token funciona pero no llegan notificaciones.
2. **Probar en dispositivo real (TestFlight):** login email OTP / Apple / Google, Face ID, push permission/token, reclamar PBOX, Hermes, deep link `/listing/snarai`, eliminar cuenta.
3. **Rebuild production final:** el build `cb1d2250` se hizo antes de los últimos retoques de UI (botón Apple con logo/“Continuar con Apple”, enlace Privacy/Support en onboarding, fallback de portada IPFS en detalle, `headerBackTitle`). Hay que reconstruir production y subir a TestFlight.

### Bloqueantes de configuración ASC (manual en App Store Connect)
4. **App Privacy labels:** declarar Email, Wallet/Other Financial Info, Device ID/Push token, Product Interaction (analítica anónima), Diagnostics si aplica; “Data Not Used to Track You”; consentimiento para leads compartidos con tenants.
5. **Age Rating:** responder cuestionario; recomendado 17+ por contenido financiero/cripto.
6. **Categoría principal/secundaria:** decidir Finanzas vs Empresas (recomendado Finanzas o Empresas; validar con counsel).
7. **App Review Notes + cuenta/demo:** ver §3.
8. **Metadata restante:** copyright `2027 Pandora's`, versión `1.0` whatsNew, soporte URL ya cargada.

### Revisión legal (no bloquea build, sí submission)
9. **Privacy Policy/Support revisados por counsel** y coherencia con App Privacy labels; confirmar categoría y si vínculos a portales RWA/cripto requieren disclaimers adicionales o restricciones geográficas.
10. **Términos de uso:** la app ya no dice “Términos” en onboarding (sólo Aviso de Privacidad); si se añade EULA, publicar URL y enlazarla.

---

## 3. App Review Notes sugeridas (para ASC)

> Agora es un marketplace curado. El catálogo, las ofertas y los espacios DAO son visibles en modo invitado sin iniciar sesión. Para wallet/PBOX se requiere iniciar sesión con correo (código OTP de un solo uso), Apple o Google; el revisor puede usar su propio correo para recibir el OTP y crear una cuenta. No se vende PBOX por dinero fiat, no hay redención en efectivo ni compras dentro de la app. PBOX es un token de utilidad con topes diarios y reclamos procesados en segundo plano que sólo se confirman con transacción on-chain exitosa. Hermes es un asistente de IA de sólo lectura sobre información pública curada y no ejecuta pagos ni acciones; puede equivocarse. La eliminación de cuenta está en Configuración → Eliminar mi cuenta. Privacidad: https://app.pandoras.finance/privacy · Soporte: https://app.pandoras.finance/support

---

## 4. Evidencia / validaciones

- Core endpoints: `/privacy` 200, `/support` 200, AASA 200, `/api/v1/me/account/delete` 401 sin sesión; vitest 20 tests passed; Core/mobile `tsc` 0.
- Simulador: 7 pantallas capturadas; 6 subidas a ASC (`APP_IPHONE_67`) y marcadas `COMPLETE`.
- ASC metadata actualizada vía API: subtitle, description, keywords, promotionalText, marketingUrl, supportUrl, privacyPolicyUrl.
- Build production `cb1d2250-1c76-4606-9a50-6a84afe64e87` SUCCESS; `.ipa` generada con Distribution Certificate `6CFD54A480C139C010EAF104DBA8690B` y Provisioning Profile `A7FZD9H6G8`.
- **NOT VERIFIED:** dispositivo real/TestFlight, push real (falta APNs key), login Apple/Google en dispositivo, App Privacy labels/age rating en ASC.
