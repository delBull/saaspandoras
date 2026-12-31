# Agora — By Pandora's · Fase 0 (decisiones y ejecución) — 2026-12-31

**Estado:** Fase 0 iniciada y ejecutada en lo que respecta a catálogo/contrato base. Sin deploy todavía.
**Contexto:** `docs/PANDORAS-MARKETPLACE-APPS-NATIVAS-PLAN-2026-12-31.md`.

---

## 0. Decisiones tomadas

### 0.1 Nombre y marca
- **Nombre:** **Agora — By Pandora's**.
- **Superficies:**
  - Web: `app.pandoras.finance` (Agora web / iPad responsive).
  - Telegram: `tma.pandoras.finance` (canal Telegram existente).
  - Nativo iOS/Android: **Agora** (nombre de tienda: `Agora — By Pandora's`).
- **Bundles propuestos (pendiente verificar disponibilidad en Apple/Google):**
  - iOS: `finance.pandoras.agora`
  - Android: `finance.pandoras.agora`
- **Regla:** la landing legacy de Railway (`Work-to-Earn Ecosystem`) se **depreca** cuando `app.pandoras.finance` apunte a Vercel/dashboard.

### 0.2 Mobile-first y reutilización de la TMA
- El diseño/catálogo de la TMA actual (`pandoras-telegram-app`) es la **base visual y funcional** para Agora: móvil primero, luego tablet/iPad y desktop web con los mismos componentes/contratos.
- **No se rehace** lo que ya funciona: blockchain, smart contracts, DAOs, misiones, gamificación, PBOX, faucet, edge-api y flujos existentes **se conservan**. El trabajo es de **diseño/visual/UX y unificación de catálogo/identidad**, no reescribir la capa blockchain.
- Se elimina acoplamiento a Telegram en la capa de presentación (no `@twa-dev/sdk` en pantallas compartidas; el adaptador Telegram queda aislado).

### 0.3 Expo / React Native y monorepo
**Decisión:** la app nativa será **Expo + React Native + TypeScript** dentro del monorepo `saaspandoras`, consumiendo los mismos contratos/API que web y TMA. **No** se usa Capacitor como app pública (riesgo App Store 4.2 y UX no nativa).

**Lo que se mueve al monorepo (fases):**
```text
saaspandoras/
  apps/
    agora-mobile/          # Expo/RN (iOS + Android + tablet) — Fase 3
    agora-tma/             # (Fase 4) frontend TMA migrado, mismo contrato
    dashboard/             # Agora web en app.pandoras.finance + backoffice/portal
  packages/
    agora-contracts/       # DTOs/validaciones compartidas (hoy: shared/src/marketplace)
    agora-api-client/      # cliente HTTP tipado (web/TMA/native)
    agora-design-tokens/   # tokens de diseño mobile-first (color, spacing, tipografía)
```
**Lo que NO se mueve todavía (para no romper producción):**
- `pandoras-edge-api` (NestJS + Prisma) y `pandoras-telegram-bot` siguen desplegados donde están; se convierten en **adaptador/BFF** del catálogo/identidad Telegram y mantienen blockchain/DAO/PBOX/gamificación.
- `pandoras-telegram-app` sigue operando como TMA en Telegram hasta Fase 4; su UI/UX es la referencia de diseño. No se duplica lógica: se extraen contratos/cliente a paquetes compartidos y se migra por pantallas.
- El backend de Agora (catálogo, curación, identidad consumidor, listings) vive en el **Core** (dashboard/Postgres) y es la fuente de verdad.

### 0.4 Tenants del marketplace (limpieza)
- **Único listing público de Fase 0: S'Narai** (`RWA_REAL_ESTATE`).
- **Fuera del marketplace:** `pandoras` (tenant privado de la plataforma), `demo-celeste`, `coffree` (simulación/demo) y cualquier `test/sandbox/staging`. No se borran filas de `projects`; se excluyen por el modelo de listings curados + defensa en profundidad en el código.
- **Forge, Rabbitty, ARK** se integran después (al recibir rutas locales), cada uno en su repo y como tenant independiente vía **Developer Hub** (como si cada uno se conectara con su propia cuenta de desarrollador; Marco es el developer pero la estructura es la de un tenant externo):
  - **Forge** → categoría `FITNESS`
  - **Rabbitty** → categoría `LIFESTYLE_REWARDS`
  - **ARK** → categoría `ANIMAL_RESCUE_FAUNA`
  - **S'Narai** → categoría `RWA_REAL_ESTATE`

### 0.5 Features de la TMA
- **Todas pasan** a Agora: descubrir/catálogo, detalle, perfil, actividad, logros/ranking, misiones, DAO, evidencia/claims, roadmap, FAQ/privacidad, gamificación.
- **No prioritario** en nativo: wallet nativa de Telegram / thirdweb embebido de Telegram. En Agora se usará identidad propia (passkey/email/Apple/Google) y wallet se conecta cuando aporte; nada de fricción de wallet para explorar.
- PBOX: ver `docs/AGORA-PBOX-PLAN-2026-12-31.md`.

---

## 1. Fase 0 ejecutada (código/DB)

| Cambio | Archivo | Estado |
|---|---|---|
| Contrato público `MarketplaceListingDto` v1 (categorías, plataformas, links, CTA, badges) | `packages/shared/src/marketplace/listing.ts` + export en `packages/shared/src/index.ts` | `IMPLEMENTED` |
| Tabla curada `marketplace_listings` (estados DRAFT→IN_REVIEW→APPROVED→PUBLISHED→SUSPENDED; versión, aprobador, fechas) | `packages/db-core/src/schema.ts`, `apps/dashboard/drizzle/0153_marketplace_listings.sql` (aplicada en DB) | `IMPLEMENTED + WIRED` |
| Seed único listing público **S'Narai** (`PUBLISHED`, aprobado por instrucción de Marco) | migración 0153 | `WIRED` |
| Helper de contrato/seguridad: `isPublicListing` (excluye privados/demos/tests), sanitización de links/https/App Store/Play, categorías, CTA | `apps/dashboard/src/lib/marketplace/listings.ts` | `IMPLEMENTED` + tests |
| `GET /api/v1/marketplace/listings` y `GET /api/v1/marketplace/listings/[slug]` | `apps/dashboard/src/app/api/v1/marketplace/listings/**` | `IMPLEMENTED` |
| `/api/v1/catalog` ahora lee **sólo** `marketplace_listings` `PUBLISHED` + proyecto real; ya no lee `projects` crudo (fuera demos/tests/pandoras) | `apps/dashboard/src/app/api/v1/catalog/route.ts` | `IMPLEMENTED` |
| `/api/bootstrap` (featured/access/artifacts) filtra por slugs con listing publicado y bump de cache key | `apps/dashboard/src/app/api/bootstrap/route.ts` | `IMPLEMENTED` |

**No se borraron tenants ni datos.** Los demos/test/pandoras quedaron fuera del marketplace por ausencia de listing `PUBLISHED` + deny-list en código. Reversible y auditable.

---

## 1.b Fase 1 ejecutada (31 dic 2026 · local + DB; sin deploy todavía)

| Cambio | Archivo | Estado |
|---|---|---|
| Transiciones de curación (`DRAFT→IN_REVIEW→APPROVED/CHANGES_REQUESTED/REJECTED→PUBLISHED→SUSPENDED/ARCHIVED`) y precondiciones de publicación (aprobador humano, proyecto real, slug no reservado/test) | `apps/dashboard/src/lib/marketplace/curation.ts` | `IMPLEMENTED` + tests |
| API de curación `GET/POST/PATCH /api/v1/nexus/marketplace/listings` (autoridad Nexus o admin; valida proyecto/tenant real, flags de simulación, links https; auditoría en `hermes_action_ledger` con nuevo tipo `marketplace.listing.transition`) | `apps/dashboard/src/app/api/v1/nexus/marketplace/listings/route.ts` | `IMPLEMENTED + WIRED` |
| UI admin mínima de Marketplace Agora (`?tab=marketplace`): listar fichas, crear DRAFT, enviar a revisión, aprobar, pedir cambios, rechazar, publicar, suspender, archivar | `apps/dashboard/src/components/admin/views/AdminMarketplaceView.tsx`, nav en `PlatformAdminShell.tsx`, branch en `admin/page.tsx` | `IMPLEMENTED + WIRED` |
| ConsumerHome mobile-first consume `GET /api/v1/marketplace/listings` (DTO v1): búsqueda, filtros por categoría, destacado, grid 1/2/3 columnas (móvil/iPad/desktop), estados loading/error/empty honestos | `apps/dashboard/src/components/consumer-home/ConsumerHomePage.tsx`, `components/agora/MarketplaceListingCard.tsx` | `IMPLEMENTED + WIRED` |
| Rutas públicas de detalle `/marketplace/[slug]` (sin gate; metadata OG; links verificados; sin datos inventados) y `/marketplace` | `apps/dashboard/src/app/marketplace/[slug]/page.tsx`, `apps/dashboard/src/app/marketplace/page.tsx` | `IMPLEMENTED` |
| Gate legacy de `()/layout.tsx` retirado (ya no redirige no-admins a `pandoras.finance`); `app.pandoras.finance` raíz siempre muestra Agora (slug explícito → portal); `/agora` legacy redirige a `/marketplace` | `apps/dashboard/src/app/()/layout.tsx`, `()/page.tsx`, `()/agora/page.tsx` | `IMPLEMENTED` |
| Componentes viejos de ConsumerHome sin uso eliminados (`CatalogCard`, `CatalogFilterBar`, `PartnersDirectory`, `HermesConciergeDrawer`, `UserSpaceVault`, `ConsumerSkeletons`) | `apps/dashboard/src/components/consumer-home/` | eliminados |
| `marketplace_listings.project_id` ahora `NOT NULL` (toda ficha pertenece a un proyecto real) | schema + migración 0154 (aplicada) | `WIRED` |

### Fase 1.b · Embudos de captación cableados (31 dic 2026)

| Cambio | Archivo | Estado |
|---|---|---|
| Captura de lead consentido desde ficha pública (`POST /api/v1/marketplace/leads`): resuelve tenant/proyecto desde el listing PUBLISHED (nunca del body), reutiliza `/api/v1/public/email-consent` (consentimiento + lead idempotente) y enriquece `marketing_leads` + `marketing_lead_events` del tenant con listing/categoría/mensaje/UTM | `apps/dashboard/src/app/api/v1/marketplace/leads/route.ts` | `IMPLEMENTED + WIRED` |
| Formulario “Solicitar información” en detalle de listing (nombre, correo, WhatsApp, mensaje, consentimiento explícito, honeypot, UTM de URL) | `components/agora/MarketplaceLeadForm.tsx`, `app/marketplace/[slug]/page.tsx` | `IMPLEMENTED + WIRED` |
| Cookie de atribución `pd_attr` también en `/marketplace*` (UTM/gclid de campaña) | `apps/dashboard/src/middleware.ts` | `IMPLEMENTED + WIRED` |
| CTA de captación de tenants en Agora → embudos reales con UTM + `origen`: `pandoras.finance/es/redes/proyectos` (Hermes+Growth), `pandoras.finance/es/rwa/aplicar` (due diligence; `/apply` redirige ahí) | `lib/marketplace/funnel-links.ts`, `ConsumerHomePage` | `IMPLEMENTED + WIRED` |
| Cross-link del sitio de marketing hacia Agora con UTM (`utm_source=pandoras_redes`, `pandoras_rwa_apply`, `pandoras_marketing`) | `apps/nextjs/src/app/[lang]/redes/page.tsx`, `RwaApplicationPage.tsx` | `IMPLEMENTED` |
| Cliente HTTP tipado compartido (listings/listado/lead) para web/TMA/futura app nativa | `packages/shared/src/marketplace/client.ts` | `IMPLEMENTED` + tests |

**Pendiente de esta línea**
- Deploy de este bloque (cuando Marco lo autorice) y verificación en vivo: `/api/v1/marketplace/listings` (total 1, sólo `snarai`), `/marketplace/snarai`, `/api/v1/marketplace/leads`, `/r/pandoras/marketplace`, `/admin?tab=marketplace`.
- ~~DNS `app.pandoras.finance` pendiente~~: **cutover hecho (31 dic 2026)**. Namecheap apunta `A app → 76.76.21.21`; Vercel (`pandoras-dashboard`) responde 200 con `server: Vercel`; dominio retirado de Railway `App B2C` (`railway domain list` vacío). El contenido nuevo de Agora saldrá al hacer el deploy de `pandoras-dashboard`.
- Developer Hub self-service para que Forge/Rabbitty/ARK envíen su ficha a `IN_REVIEW` (el admin ya puede crearla/curarla).

### Fase 2 · Contenido y adquisición (31 dic 2026 · borradores)

- Keyword/deliverable `MARKETPLACE` configurado en `projects.extra_config.community` (pandoras): guía `docs/content/AGORA-GUIA-PUBLICAR-APP.md`, PDF `apps/dashboard/public/guides/agora-guia-publicar-app.pdf`, landing `/r/pandoras/marketplace` (resuelve por `readDeliverables/findDeliverable`), plantilla DM `dmTemplatesByKeyword.MARKETPLACE`.
- Tanda Marketplace: 8 piezas `MK01–MK08` en `content_calendar_items` (`calendar_key=pandoras-marketplace-agora-2027`) en estado **DRAFT** (aprobación humana pendiente), con copy y UTM por pieza hacia `/marketplace` y hacia `/es/redes/proyectos` / `/es/rwa/aplicar`. Detalle en `docs/content/TANDA-MARKETPLACE-AGORA.md`.
- Cliente compartido `@saasfly/shared` (`fetchMarketplaceListings`, `fetchMarketplaceListing`, `submitMarketplaceLead`) usado ya por el frontend web.

### Fase 3 · Scaffold app nativa Expo (31 dic 2026)

- `apps/agora-mobile/` (Expo SDK `~58.1.5` + Expo Router `~58.1.2` + React `19.3.0` + RN `0.88.2`, TypeScript estricto; `app.json` con nombre `Agora — By Pandora's`, scheme `agora`, bundle propuesto `finance.pandoras.agora`, `supportsTablet: true`).
  - `app/_layout.tsx`: Stack oscuro + SafeAreaProvider.
  - `app/index.tsx`: home marketplace mobile-first (fetch a Core `/api/v1/marketplace/listings`, búsqueda, chips por categoría, pull-to-refresh, cards, CTA a embudos `tenantAcquisitionUrl`/`rwaApplicationUrl`).
  - `app/listing/[slug].tsx`: detalle público + links verificados + formulario de lead consentido (`submitMarketplaceLead`) con UTM de params.
  - `src/config.ts`: `EXPO_PUBLIC_AGORA_API_URL` (default `https://app.pandoras.finance`) — misma API v1 que web/TMA, sin DB local.
- Subpath liviano `@saasfly/shared/marketplace` (`packages/shared/src/marketplace/index.ts` → `dist/marketplace/index.mjs`): DTO + cliente + funnel-links sin arrastrar dependencias de servidor (apto para Metro/RN). Web y mobile consumen la misma fuente.
- `bun install` agregó el workspace; `tsc --noEmit` de `apps/agora-mobile`: 0 errores. Runtime Expo/Simulador/TestFlight: **NOT VERIFIED** (requiere dispositivo/build nativo y credenciales de tiendas; bundle ID pendiente de verificar disponibilidad).

---

## 2. PBOX (resumen; detalle en `docs/AGORA-PBOX-PLAN-2026-12-31.md`)

- **Hallazgos:** PBOX se calcula en `pbox_balances` (Core) y en `PboxBalance` (Prisma Edge); el claim actual `/pbox/claim` en Edge usa wallet vinculada + `ADMIN_PRIVATE_KEY` + `PBOX_CONTRACT_ADDRESS` en Base Sepolia por defecto y **cae a una simulación (`simulated_tx_hash`) si faltan llaves**. Eso no puede ir a producción así.
- **Plan:** Core es la única fuente de verdad del ledger PBOX (earned/reserved/claimed + claims + auditoría); el mint on-chain corre en **background** (outbox/cola + worker idempotente + reintentos + confirmación), nunca en la request del usuario; sin simulación en producción; topes/riesgo/anti-sybil; reclamo agrupado y sin fricción desde Agora (web/nativo/TMA); llaves en vault/KMS con límites y aprobación humana para montos altos.
- **UX objetivo:** PBOX se acumula automáticamente por participar/aprender/usar la red; el usuario ve su saldo en Agora y puede reclamar/destinar cuando quiera; estado visible (`pendiente`, `reservado`, `reclamado`, `tx`), sin pedir wallet al inicio.

---

## 3. Curación de listings y aprovisionamiento de tenants (Hermes + reglas Pandora's)

### 3.1 Regla
- **Ningún tenant publica su propia ficha.** Flujo: `DRAFT → IN_REVIEW → APPROVED/CHANGES_REQUESTED → PUBLISHED → SUSPENDED/ARCHIVED`.
- **Aprobación final humana** siempre (Marco / rol curador). Hermes prepara, valida reglas y arma el paquete; no aprueba.
- Cada listing guarda `submitted_by`, `approved_by`, `approved_at`, versión y auditoría.

### 3.2 Fuentes existentes a reutilizar
- `docs/TENANT-ONBOARDING.md` (paquete completo de alta: identidad, brand kit, canales, captación, contenido, agenda, verificación).
- `docs/TENANT-DEVELOPER-HUB.md` (API keys, webhooks, canales, rotación, sin fallback a llave de la casa).
- `docs/HERMES-ESTRATEGIAS-HEREDABLES-TENANTS-2026-12-23.md` (SEO/AEO/GEO, keywords/DM, blog).
- `docs/HERMES-PORTAL-TENANTS-AUTONOMIA.md` (autonomía strict por defecto, auditoría).
- `docs/APROBACION-POR-TENANT.md` (aprobaciones por tenant).
- `docs/AUDITORIA-COPY-TANDA5-2026-12-30.md` (reglas de copy sin promesas).
- `docs/HERENCIA-CAMINOS-TENANTS.md` (caminos, tareas, runway).

### 3.3 Checklist que Hermes debe aprovisionar/verificar en cada tenant nuevo (propio o externo vía Developer Hub)

1. **Identidad y tenant:** proyecto en `projects` (slug único), `organization_id`, estado, owner/developer; **nunca** clave de otro tenant.
2. **Plan y entitlement:** `installed_products` (HERMES + GROWTH_OS; RWA/DEV_ACCESS según aplique), trial/contrato definido por negocio; no inventar precios.
3. **Developer Hub:** API keys `sk_live_`/`pk_live_` emitidas al developer del tenant, webhooks, permisos mínimos, rotación; secretos sólo cifrados en vault.
4. **Autonomía y governance:** preset `strict` por defecto (`resolveAutonomy`), políticas de aprobación humana, límites de tools, auditoría en `nexus_audit_events`/ledger.
5. **Canales:** `tenant_social_integrations` por tenant (IG/FB/WhatsApp/Telegram/Newsletter) con credenciales propias; sin fallback a Pandora's.
6. **Hermes soul/knowledge:** `HermesSoulRegistry`/soul del tenant, knowledge autorizado, reglas de claims y escalamiento; `brandConfig`.
7. **Growth:** CRM, consentimiento (email/WhatsApp), attribution/UTM, pipeline, followups, contenido (calendario/keywords con entregables propios PDF+landing 200).
8. **RWA (si aplica):** expediente estructurado (`rwa_expedientes`), due diligence, Deal Room, sin promesas de rendimiento/liquidez.
9. **Marketplace listing:** ficha con categoría correcta (S'Narai `RWA_REAL_ESTATE`, Forge `FITNESS`, Rabbitty `LIFESTYLE_REWARDS`, ARK `ANIMAL_RESCUE_FAUNA`), plataformas, links verificados (https/App Store/Play/deep link), icono, screenshots, CTA, badges con evidencia real; estado `IN_REVIEW`.
10. **Verificación pre-publicación:** links 200/validados, sin demo/test, sin datos privados en el DTO, sin métricas inventadas, copy aprobado; **aprobación humana final** y publicación `PUBLISHED`.
11. **Alertas y seguimiento:** avisos del tenant a su canal; leads del marketplace al Growth CRM con consentimiento/UTM; tareas de runway y revisión periódica.

### 3.4 Brechas a cerrar en Fase 1
- API/UI de curación de listings (hoy sólo tabla/seed + lectura pública).
- Wizard de onboarding de tenant/desarrollador que ejecute el checklist y deje tareas de Hermes (algunas piezas ya existen; faltan juntarlas en un flujo).
- Revisión de documentación: consolidar checklist en una sola página operativa y validar que cada tenant nuevo reciba todo (sin herencia de credenciales/datos).
