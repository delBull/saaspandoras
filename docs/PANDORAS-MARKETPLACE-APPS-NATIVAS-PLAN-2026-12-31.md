# Pandora's · Marketplace + apps nativas + 4 tenants (plan 2026-12-31)

**Estado:** análisis y plan (`SPECIFICATION`). No se cambió código ni datos en este documento.
**Objetivo:** abrir `app.pandoras.finance` como marketplace y convertir `pandoras_tgApp` en app nativa (iOS/Android) sobre la misma data, sumando Forge, Rabbitty, ARK y S'Narai como 4 tenants publicados para captar usuarios y tenants (RWA, Hermes, Growth) sin diversificar el foco.

---

## 0. Veredicto

Sí es buen momento, con **alcance controlado** y dos carriles en paralelo:

1. **Canal Marketplace**: abrir `app.pandoras.finance` (web) y la app nativa consumiendo **una sola API de catálogo curado**; mismo catálogo para web, Telegram y nativo.
2. **Oferta**: publicar 4 tenants reales (**S'Narai** [RWA] + **Forge** + **Rabbitty** + **ARK**). Pandora's es la plataforma y el marketplace; cada tenant conserva su app, su cuenta y sus datos.

Lo que **no** conviene hacer: mezclar Hermes/Growth como productos de consumo. Son herramientas del tenant/operador; el marketplace conecta con ellas por **onboarding de tenants, captura de leads con consentimiento → Growth CRM, y Hermes respondiendo sobre catálogo público curado**.

---

## 1. Hallazgos de la inspección (evidencia)

### 1.1 `app.pandoras.finance`

| Hecho | Evidencia |
|---|---|
| Hoy `app.pandoras.finance` responde desde Railway con la landing vieja (`Work-to-Earn Ecosystem`), no el marketplace. | `docs/APP-PANDORAS-PRE-Y-TMA-2026-12-21.md` §2; `docs/MARKETPLACE-PANDORAS-2026-12-21.md` §1 |
| El dashboard **ya implementa** el Consumer Home al entrar por `app.*`: `ConsumerHomePage` con Explorar / Vault / Partners, `CatalogCard`, filtros, `PartnersDirectory`, `UserSpaceVault`, `HermesConciergeDrawer`, `LeadCaptureModal`. | `apps/dashboard/src/app/()/page.tsx:95-100`; `apps/dashboard/src/components/consumer-home/*` |
| El catálogo público existe: `GET /api/v1/catalog` lee `projects` reales (`status in live/approved/completed`), mapea `CatalogItemDto` (vertical, productNature, pricing, integration, verificationFlags, evidence), fail-closed 503. | `apps/dashboard/src/app/api/v1/catalog/route.ts` |
| Está **bloqueado al público**: `()/layout.tsx` sólo deja pasar a admin/superadmin y manda al resto a `pandoras.finance`. | `apps/dashboard/src/app/()/layout.tsx:22-26` |
| Enlaces inconsistentes: Consumer Home apunta a `/project/[slug]`, el detalle existente es `/projects/[slug]`; `accessv2` sólo conoce S'Narai en `PROJECT_META`. | `docs/MARKETPLACE-PANDORAS-2026-12-21.md` §2 |
| El catálogo actual devuelve 4 proyectos: incluye `demo-celeste` (demo) y `pandoras`; no hay Forge/Rabbitty/ARK. | DB `projects` (7 filas), `GET /api/v1/catalog` |
| Auth separada por superficie: `/auth` (wallet/passkey), `/portal/login` (tenant magic link), `/accessv2` (legacy NFT gate). | `apps/dashboard/src/app/auth`, `/portal/login`, `/accessv2` |
| Docs previos recomiendan NO abrir hasta cerrar gate/routing/oferta mínima de 3–5 tenants verificados. | `docs/MARKETPLACE-PANDORAS-2026-12-21.md` §2 y §5 |

### 1.2 `pandoras_tgApp` (Telegram Mini App)

**Corrección de ubicación:** no está dentro del monorepo `saaspandoras`. Vive en:

```text
/Users/Marco/Documents/Company/Crypto/Pandoras/dApps/pandoras_tgApp
  ├─ pandoras-telegram-app   (frontend Vite + React 19)
  ├─ pandoras-edge-api       (NestJS + Prisma)
  └─ pandoras-telegram-bot   (Telegraf)
```

Repo aparte `delBull/pandoras_miniapp`, deploy `tma.pandoras.finance`.

| Hecho | Evidencia |
|---|---|
| Frontend: React 19 + Vite + `react-router-dom` + MUI + Tailwind + three.js + `@twa-dev/sdk` + thirdweb + viem + zustand. Rutas: Inicio, Explorar (`/explorar/:slug`), DAO (`/dao/:slug`), Mercado (`/mercado`, hoy “Soon”), Actividad, Logros, Roadmap, Perfil, FAQ, Ranking, Misiones, Evidence/Claims, About, Privacy. | `pandoras-telegram-app/package.json`, `src/App.tsx` |
| Backend: NestJS + Prisma con DB propia y modelos `Protocol`, `Artefact`, `ProtocolCache`, `TelegramUser`, `TelegramSession`, `Wallet`, `PboxBalance`, `User`, `Session`, gamification/missions/courses, governance/proposals/votes, faucet, wallet/link. Auth: `POST /auth/telegram`, `telegram-standalone`, JWT guards, wallet bind/SIWE nonce, link a Core. | `pandoras-edge-api/src/**`, `prisma/schema.prisma` |
| Contrato declarado: **Core = source of truth**; Edge = adaptador/contextualizador (`hasAccess`, `unlocked`, relayer); Mini App solo renderiza. Contratos `CoreProjectDTO` / `EdgeProtocolDTO`. | `docs/PANDORAS_DATA_CONTRACT.md` |
| Riesgo real: el Edge API mantiene `Protocol`/`ProtocolCache` con DB propia mientras el dashboard tiene `projects` + `/api/v1/catalog`. Si ambos crecen por separado, habrá **dos catálogos** y dos definiciones de tenant. | Prisma schema vs `projects`/`catalog/route.ts` |
| Dependencias de terceros que complican el paso a nativo: MUI + Tailwind (web), three.js (`Artifact3D`), `@twa-dev/sdk` (Telegram WebApp), thirdweb web. | `pandoras-telegram-app/package.json`, `src/components/ui/Artifact3D.tsx` |

### 1.3 Hermes y Growth

- Son **herramientas de operador/tenant** (`installed_products`, `portal/[slug]`, `content_*`, `growth-*`, `projects.extra_config`, `tenant_runtime_config`), no productos de consumo.
- No deben aparecer como “apps” del marketplace. Se conectan en tres puntos:
  1. **Onboarding de tenant**: al aprobar un tenant/app se provisiona Hermes + Growth (portal + CRM + contenido).
  2. **Leads del marketplace**: cada clic/interés/“quiero publicar mi app/proyecto” crea lead con consentimiento, origen y UTM en el Growth CRM del tenant correcto (Pandora's o tenant), con siguiente paso y dueño.
  3. **Hermes como guía del catálogo**: responde con el DTO público curado (nunca datos privados de otro tenant).

---

## 2. Arquitectura objetivo (una plataforma, dos superficies)

```text
PANDORA'S PLATFORM (Core: dashboard + DB + auth + governance + Growth)
  ├─ Projects / Tenants (operadores): portal, Hermes, Growth, contenido, RWA, Deal Rooms
  ├─ Marketplace (consumidores): catálogo curado, apps/proyectos, participación, leads
  ├─ Curation: Draft → Submitted → InReview → Approved → Published → Suspended
  └─ APIs públicas: Marketplace API (DTO público versionado) + auth consumidor

Canales (mismo contrato, distinta sesión):
  ├─ Web: app.pandoras.finance (ConsumerHomePage evolucionado)
  ├─ Telegram: tma.pandoras.finance (TMA actual; pasa a consumir Marketplace API)
  └─ Nativo: iOS/Android (Expo/React Native) consumiendo Marketplace API
```

### 2.1 Contrato público (`MarketplaceListingDto`)

No exponer `projects` crudo. El marketplace recibe un DTO construido desde una **versión aprobada** de la ficha:

```ts
interface MarketplaceListingDto {
  id: string;                 // listing_id
  slug: string;
  tenantSlug: string;
  title: string;
  tagline: string;
  description: string;
  category: 'RWA' | 'APP' | 'FITNESS' | 'FOODTECH' | 'IMPACT' | 'OTHER';
  vertical: 'RWA_REAL_ESTATE' | 'SAAS_SOFTWARE' | 'MARKETPLACE_APP' | ...;
  iconUrl?: string; coverUrl?: string; screenshots?: string[];
  platforms: Array<'ios' | 'android' | 'web' | 'telegram'>;
  links: { iosAppStore?: string; googlePlay?: string; web?: string; deepLink?: string };
  cta: { label: string; mode: 'OPEN_APP' | 'INSTALL' | 'VIEW_PROJECT' | 'REQUEST_ACCESS' | 'CONTACT' };
  badges: Array<'IOS_APPROVED' | 'TENANT_AUTHENTICATED' | 'LEGAL_STRUCTURE_REVIEWED' | ...>; // sólo si hay evidencia
  evidence?: { url?: string; verifiedAt?: string };
  featured: boolean;
  status: 'published';
  version: number;
  updatedAt: string;
}
```

Reglas:
- **Sin fallback sintético** (se mantiene FC-011): si la DB falla, 503; si un listing no está aprobado, no sale.
- **Sin `demo-*`/test** en público.
- **Badges verificables**: “App iOS disponible” sólo con URL de App Store validada; sin ratings/reseñas inventadas, sin cifras de usuarios, sin promesas de rendimiento.
- `links` validados contra allowlist (https, dominios/App Store/Play/deep links permitidos).
- Atribución por listing: `utm_content=pandoras-mkt-<slug>` y/o código de referido; evento de clic/instalación/lead.

### 2.2 Curación y fuente de verdad

- La fuente de verdad del **catálogo público** es el Core (dashboard/Postgres): `marketplace_listings` (o extensión de `projects` + snapshots) con versiones y estados.
- `pandoras-edge-api` deja de ser catálogo paralelo: se convierte en **BFF/adapter de Telegram** (gamificación/legacy de la TMA) o proxy a Core; su tabla `Protocol` se sincroniza desde Core o se marca legacy.
- La TMA y la app nativa llaman a la **misma Marketplace API**; los datos privados de cada app de tenant (Forge/Rabbitty/ARK/S'Narai) viven en sus sistemas, no se copian al marketplace.

### 2.3 Identidad

- **Consumidor**: passkey/email (web/nativo) o Telegram (TMA) o wallet (opcional). Sesiones separadas; vinculación explícita, revocable y auditada (`TelegramUser ↔ canonical user`, wallet ↔ cuenta).
- **Operador/tenant**: `/portal/login` + roles (`owner/admin`); no puede aprobar su propio listing.
- **Curador Pandora's**: admin/superadmin; aprueba, publica, suspende; todo en `nexus_audit_events`/ledger.

---

## 3. Apps nativas: análisis de conversión

### 3.1 Opciones para la app de Telegram

| Opción | Pros | Contras | Veredicto |
|---|---|---|---|
| **Capacitor** envolviendo el frontend Vite actual | Rápido (días), reutiliza 100% UI | App Store 4.2 (wrapper web), UX no nativa, `three.js`/WebView, push/biometría limitadas; sigue acoplada a `@twa-dev/sdk` | Sólo como prototipo interno/TestFlight rápido; no recomendado como app pública |
| **Expo / React Native** (`apps/marketplace-mobile`) | App nativa real, push/APNs/FCM, passkeys/biometría, deep links/universal links, App Store friendly, reutiliza contratos/lógica TypeScript | Requiere reconstruir UI (MUI/Tailwind → RN/NativeWind), `three.js` con `expo-gl`/r3f-native o degradar 3D | **Recomendado** |
| PWA | Sin tienda, mismo código web | Sin push iOS confiable, sin presencia en App Store | Complemento, no sustituto |

### 3.2 Qué se reutiliza de `pandoras_tgApp`

- **Contratos y lógica**: `CatalogItem`/`EdgeProtocolDTO` → mover a `packages/marketplace-contracts`; servicios de API; stores zustand; gamificación/misiones como módulo opcional de participación.
- **Pantallas base**: Explorar, detalle, Perfil, Actividad, Logros/Ranking, Misiones, FAQ/Privacidad.
- **No reutilizar directo**: MUI components, Tailwind DOM, `@twa-dev/sdk`, `react-router-dom` (usar Expo Router), thirdweb web (usar thirdweb RN/WalletConnect o dejar wallet para fase posterior), `Artifact3D` (evaluar `expo-gl` o imagen/video).
- **Auth**: Telegram initData sigue siendo identidad de canal; en nativo: passkey/email + Apple/Google + deep link de vinculación con la cuenta existente. No importar sesiones de Telegram a web/nativo sin link explícito.
- **Backend**: no bifurcar. La app nativa consume Marketplace API + endpoints de participación; el Edge API se mantiene sólo donde aporte (gamificación/Telegram) o se reemplaza por endpoints Core.

### 3.3 Alcance MVP nativo (primera release)

1. Onboarding + login (passkey/email/Apple-Google) y modo invitado.
2. Explorar catálogo (misma API), filtros por categoría/vertical, búsqueda.
3. Detalle de listing con botón contextual (Abrir app / Instalar / Ver proyecto / Solicitar acceso).
4. Favoritos/Mi espacio + historial de clics/leads.
5. Push notifications (novedades de tenants que el usuario sigue; opt-in).
6. Deep links/universal links hacia listings y apps de tenants.
7. Hermes contextual sobre catálogo público (opcional MVP; sólo lectura curada).
8. Analítica de eventos (view, click, install, lead) + consentimiento.

Fuera del MVP: pagos on-chain, wallet custodia, DAO completo, 3D artifacts, marketplace de “comprar” sin oferta aprobada.

---

## 4. Los 4 tenants del marketplace

| Tenant | Vertical principal | App/estado | Qué publicar en marketplace | Qué conecta con Pandora's |
|---|---|---|---|---|
| **S'Narai** | RWA inmobiliario | Portal/dashboard + web | Ficha RWA: expediente, avance, acceso a revisión (sin promesas de rendimiento) | Ya es tenant live; RWA intake → Growth CRM; contenido propio |
| **Forge** | Fitness / operación | App iOS aprobada | Ficha de app: propuesta de valor, plataformas, App Store link, CTA instalar; caso de uso | Lead “quiero Forge para mi negocio” → CRM; puede mostrar “Powered by Pandora's” |
| **Rabbitty** | Restaurantes / ordering | App iOS aprobada | Ficha de app + vertical foodtech; App Store link | Leads de restaurantes → Growth CRM; contenido cruzado |
| **ARK** | Impacto / comunidad (validar categoría exacta) | App iOS aprobada | Ficha de app; categoría y evidencia reales | Leads/alianzas → CRM; contenido cruzado |

**Regla de oro por tenant:** el marketplace **no inventa** usuarios, ratings, ingresos ni tracción. Cada ficha tiene: descripción real, plataformas, link de tienda verificado, responsable, versión aprobada y fecha de revisión. Si falta dato → no se muestra.

### Contrato de colaboración con cada app socia

1. **Listing aprobado** en Pandora's Marketplace (curado por Pandora's).
2. **Cross-promo**: cada app socia puede incluir un espacio “Descubre el ecosistema Pandora's” con deep link/UTM; Pandora's promueve las 4 apps en catálogo + redes.
3. **Atribución**: cada clic/instalación/lead entra con `utm_source=pandoras_marketplace`, `utm_content=<listing>`, código de referido; métrica compartida sin compartir bases de datos.
4. **Datos**: cada app mantiene su DB y cuentas; sólo se comparte el evento agregado/lead consentido; nada de PII cruzada sin contrato y consentimiento.
5. **Soporte/incidentes**: responsable por tenant y contacto técnico; SLA básico de enlace roto.

---

## 5. Plan de ejecución por fases (12 semanas, ajustable)

### Fase 0 · Auditoría y limpieza (semana 1)
- Congelar alcance MVP; revisar branch/estado de `feat/catalog-v1-api` (NO-GO previo) y seguridad de `/api/v1/catalog`/auth.
- Excluir `demo-*`, `test-*`, `pandoras` del catálogo público (Pandora's no es listing; es plataforma).
- Decidir naming: `app.pandoras.finance` = Marketplace web; `tma.pandoras.finance` = canal Telegram; app nativa = “Pandora's Marketplace” (bundle IDs).
- Ficha técnica de cada tenant (Forge/Rabbitty/ARK/S'Narai): links, iconos, screenshots, categoría, contacto, consentimiento.
- Entregable: `MarketplaceListingDto` v1 + tabla/versión + lista de 4 listings en `DRAFT`.

### Fase 1 · Marketplace web + catálogo curado (semanas 2–4)
- Backend: `GET /api/v1/marketplace/listings` (DTO curado, sólo `published`), `GET /api/v1/marketplace/listings/:slug`; admin de curación (submit/approve/publish/suspend) con auditoría.
- Frontend `app.pandoras.finance`: sacar Consumer Home del gate admin-only por host/ruta (sin debilitar `/admin`), unificar `/project/[slug]` → `/projects/[slug]` o ruta nueva, limpiar enlaces; añadir campos de app (badges, platforms, links).
- Auth consumidor: entrada clara (passkey/email; wallet opcional) separada de `/portal/login`.
- Mover DNS `app.pandoras.finance` de Railway a Vercel dashboard; retirar/pausar App B2C de Railway; TLS/redirect/noindex revisados; rollback documentado.
- Publicar los 4 tenants. Medir: visitas, listing views, clics, leads.

### Fase 2 · Contenido y adquisición (en paralelo, semanas 2–8)
- Nueva línea de contenido “Marketplace” con el motor existente: historias de los 3 fundadores/apps + S'Narai RWA; 8 reels/stories/carrusel; keywords propias (`MARKETPLACE`/por-app) con entregable real (guía “cómo publicar tu app/proyecto” + PDF/landing).
- Cada pieza CTA a `app.pandoras.finance` con UTM; dos rutas: “Explorar apps” (consumidor) y “Publicar mi proyecto / Probar Hermes+Growth” (tenant lead).
- Reutilizar X/LinkedIn/HN/Discord/alerts ya cableados; correos/newsletter a consents existentes.
- Medir por pieza: clic a marketplace, listing view, lead, tenant trial.

### Fase 3 · App nativa Expo (semanas 4–10)
- Crear `apps/marketplace-mobile` (Expo/React Native + TypeScript + Expo Router) dentro del monorepo `saaspandoras`; `packages/marketplace-contracts` compartido con web/TMA.
- MVP §3.3; APNs/FCM push; deep links/universal links; passkeys/biometría; analítica/consentimiento.
- Backend: misma Marketplace API; no copiar DB; TMA/Edge como adapter.
- TestFlight/Internal testing; luego App Store; Android después.

### Fase 4 · Unificación TMA + Edge (semanas 6–10)
- `pandoras-edge-api` deja de duplicar catálogo: proxy/adaptador a Core (protocolos/artefactos/DAO pueden quedarse como features de participación); una sola fuente de listings.
- TMA consume Marketplace API; se conserva como canal Telegram con lo que funciona (gamificación/misiones) y sin romper usuarios existentes.
- Auditoría de identidad: link Telegram ↔ Core, wallet ↔ cuenta, sin mezclar sesiones.

### Fase 5 · Participación y monetización (semanas 8–12)
- Leads/“solicitar acceso”/“publicar mi app” → `marketing_leads` + consentimiento + UTM → Growth CRM del tenant correspondiente; notificaciones y seguimiento (`growth-followups`, `content-preflight`, Discord/Telegram).
- Planes SaaS de Hermes+Growth para tenants nuevos (prueba 72h existente); marketplace como canal de adquisición; no abrir checkout/rendimientos sin aprobación legal/curation.
- Métricas y alertas del marketplace; revisión semanal con el mismo embudo del contenido.

---

## 6. Flujo de captación con el marketplace

```text
Redes/Contenido (IG/FB/X/LinkedIn/HN/Discord/blog/newsletter)
  → keyword/DM o link UTM
  → app.pandoras.finance (catálogo 4 tenants + “Publica tu app/proyecto”)
      ├─ Consumidor → listing → Abrir/Instalar app / Ver proyecto / Solicitar acceso
      │                → evento atribuido + lead consentido al tenant
      └─ Dueño de app/proyecto → “Publicar en Pandora's” / “Probar Hermes+Growth”
                       → lead en Growth CRM (Pandora's) → onboarding tenant
                       → provisioning Hermes+Growth → listing curado en marketplace
```

**Dos embudos, un sistema de medición:** consumidor (visita → listing → clic/instalación → participación) y tenant (lead → sesión/revisión → tenant activo → listing publicado). Todo lead con consentimiento, origen y siguiente paso.

---

## 7. Métricas y guardrails

### Métricas marketplace
- Visitas únicas por canal/UTM; listing views por tenant; CTR a app store/web/deep link; instalaciones atribuidas (si el tenant comparte postback/UTM); leads consentidos; tasa de conversión a lead; tiempo hasta primer lead.
- Tenant: leads de marketplace → sesión → trial → tenant activo; costo/tiempo de onboarding; listings publicados vs pendientes; enlaces rotos (preflight).

### Guardrails
- Sin demo/test en público; sin métricas inventadas; sin promesas de rendimiento/liquidez; badges sólo con evidencia.
- Aislamiento de datos: cada tenant mantiene su DB; marketplace sólo DTO público + eventos/leads consentidos.
- Auth: consumidor ≠ operador ≠ curador; ningún cliente decide tenant/rol.
- App Store: evitar wrapper web; Expo nativo; privacidad y permisos explícitos.
- Curación: ningún tenant publica/modifica su listing sin aprobación; suspensión rápida y auditoría.

---

## 8. Decisiones que necesito de Marco

1. **Orden**: ¿Fase 1 web + 4 listings primero y Expo después (recomendado), o intentar Expo desde ya?
2. **Naming/bundle**: nombre de la app nativa y si `app.pandoras.finance` será “Pandora's Marketplace” visible con marca propia.
3. **Datos de cada tenant**: URLs de App Store/web/deep link, iconos, screenshots, categoría y contacto responsable de Forge, Rabbitty, ARK, S'Narai.
4. **Modelo de colaboración**: cross-promo sin dinero / referidos / fee por lead / plan SaaS; qué se promete a cada app socia.
5. **Categoría exacta de ARK** y si se publica como app independiente o bajo Harmony.
6. **Qué features de la TMA actual** (DAO, misiones, gamificación, faucet, PBOX) pasan al MVP nativo y cuáles quedan sólo en Telegram.
7. **Quién cura** listings (Marco/Sofia/admin) y política de cambios/versiones.
