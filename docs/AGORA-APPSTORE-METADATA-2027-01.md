# Agora iOS · App Store Connect metadata (borrador 2027-01)

**App record creado por Marco:** `Agora — By Pandora's`
- **ASC App ID:** `6854849023`
- **Bundle ID:** `finance.pandoras.agora`
- **SKU:** `agora-pandoras`
- **Primary Locale:** `es-MX`
- **Versión:** `1.0` en estado `PREPARE_FOR_SUBMISSION`
- **Team ID:** `FW97275K5X`
- **EAS Submit:** `eas.json` → `submit.production.ios = { ascAppId: "6854849023", appleTeamId: "FW97275K5X" }`

> Borrador de copy para cargar en App Store Connect cuando el logo definitivo esté integrado. No inventar URLs legales ni capturas: los placeholders están marcados `PENDIENTE`.

## 1. Textos (es-MX)

- **Nombre (30):** `Agora — By Pandora's`
- **Subtítulo (30):** `Explora apps, activos y PBOX`
- **Texto promocional (170):** `Descubre apps y proyectos curados, participa en ofertas y DAOs, y gestiona tu PBOX desde una cuenta sin fricción con Face ID.`
- **Descripción:**
  `Agora es el marketplace curado de Pandora's: apps, activos reales y servicios verificados en un solo lugar.

  Explora fichas revisadas por humanos, revisa la evidencia de cada proyecto y solicita información directamente a su equipo. Participa en espacios de gobernanza, guarda tus favoritos y gestiona tu PBOX, el token de utilidad del ecosistema.

  Entra con tu correo, Apple o Google: tu wallet se crea integrada a tu cuenta, sin frases semilla, y puedes recuperarla iniciando sesión con el mismo método en otro dispositivo. Protege tu acceso con Face ID.

  PBOX es un token de utilidad y participación: no es una inversión, no promete rendimiento ni precio y no se redime por dinero fiat. Los reclamos tienen topes diarios y pueden pausarse.`
- **Palabras clave (100):** `agora,pandoras,marketplace,apps,activos,rwa,dao,pbox,wallet,participacion,gobernanza`
- **Categoría principal:** `Finanzas` (o `Empresas` si se prefiere evitar categoría financiera; decidir con counsel)
- **Categoría secundaria:** `Empresas` / `Estilo de vida`
- **Copyright:** `2027 Pandora's`

## 2. Requisitos de App Store Connect

- [ ] **Icono 1024×1024** final (lo está creando Marco; reemplazar `assets/icon.png` con `scripts/prepare-brand-assets.mjs`).
- [ ] **Capturas 6.9"/6.7"** (iPhone 17 Pro Max / 6.7"): Home, Catálogo, Ofertas, DAOs, Wallet/onboarding, Hermes. Se pueden capturar del simulador tras integrar logo.
- [x] **Privacy Policy URL:** `https://app.pandoras.finance/privacy` (página pública creada en Core).
- [x] **Support URL:** `https://app.pandoras.finance/support` (página pública con contacto `soporte@pandoras.finance`).
- [ ] **App Privacy labels:** declarar email (login), wallet address (sesión/ledger), identificadores de dispositivo (push token), diagnóstico si aplica; NO tracking cross-app (sin ATT).
- [ ] **Age rating:** 17+ por contenido financiero/cripto o 12+ según cuestionario; completar según counsel.
- [ ] **App Review Notes:** explicar que el catálogo/ofertas son públicos en modo invitado; wallet/PBOX requieren login con email OTP; no hay compra de PBOX con fiat ni redención cash; Hermes es asistente de lectura y no ejecuta pagos.
- [ ] **Cuenta demo para review:** crear usuario/demo o documentar flujo OTP con correo de revisión; el modo invitado ya permite explorar catálogo, ofertas y DAOs.
- [x] **Eliminación de cuenta in-app (5.1.1(v)):** implementada. Core `POST /api/v1/me/account/delete` (sesión verificada + `confirm:"DELETE"`): revoca sesiones, borra push tokens/identidades/tokens de recuperación/telegram bindings, anonimiza leads y usuario, desvincula wallet y conserva ledger/claims/auditoría pseudónimos; UI en `Configuración → Eliminar mi cuenta` con doble confirmación. Tests 401/400 passed.
- [ ] **Export compliance:** ya declarado `ITSAppUsesNonExemptEncryption=false`.
- [ ] **Push:** capability habilitada en bundle ID; APNs key `.p8` subida/credenciales EAS configuradas; falta probar en dispositivo real.
- [ ] **AASA:** live en `https://app.pandoras.finance/.well-known/apple-app-site-association` con Team `FW97275K5X`.

## 2.b Aplicado en App Store Connect (1 ene 2027)

- **Metadata cargada vía API en `es-MX`:** subtitle `Explora apps, activos y PBOX`; description, keywords, promotionalText, `marketingUrl=https://app.pandoras.finance`, `supportUrl=https://app.pandoras.finance/support`, `privacyPolicyUrl=https://app.pandoras.finance/privacy`.
- **Capturas subidas:** set `APP_IPHONE_67` (6.9") con 6 capturas `1320×2868` en estado `COMPLETE`: inicio, catálogo, ofertas, DAOs, wallet y Hermes (`docs/app-store/screenshots/6.9-inch/`).
- **Pendiente manual ASC:** App Privacy labels, Age Rating, categoría, Review Notes/demo y APNs Auth Key (ver `docs/AGORA-APPSTORE-REVIEW-GUIDELINES-2027-01.md`).

## 3. Secuencia cuando esté el logo

1. Colocar logo en `apps/agora-mobile/assets/brand/agora-logo.svg` y correr `node scripts/prepare-brand-assets.mjs`; revisar `assets/icon.png` y `assets/logo-mark.png`.
2. Build production iOS (`eas build --profile production --platform ios --non-interactive` con `EXPO_ASC_*`).
3. Submit a TestFlight (`eas submit --platform ios --profile production --latest --non-interactive` con `EXPO_ASC_*`); `eas.json` ya tiene `ascAppId`.
4. Probar en dispositivo real: login email/Apple/Google, Face ID, push token, Mi PBOX, Hermes, deep links.
5. Completar metadata de App Store Connect, Privacy labels, capturas, eliminación de cuenta y enviar a review.
