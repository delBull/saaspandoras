# Marketplace Pandora's — inventario real y plan de activación (2026-12-21)

**INTERNO.** Documento de inventario y preparación. No se activó `app.pandoras.finance`, no se tocó DNS/Railway/Vercel settings. El marketplace **no se abre** hasta después del contenido y de cumplir los criterios go/no-go.

## 1. Qué existe hoy (con evidencia de código/DB)

| Pieza | Dónde | Qué hace | Estado |
|---|---|---|---|
| **Consumer Home** | `apps/dashboard/src/app/()/page.tsx` → `src/components/consumer-home/ConsumerHomePage.tsx` | Home de consumo con pestañas **Explorar / Vault / Partners**: catálogo (`GET /api/v1/catalog`), destacados, `CatalogCard`, filtros (`CatalogFilterBar`), `PartnersDirectory`, `UserSpaceVault`, `HermesConciergeDrawer`, `LeadCaptureModal`, notificaciones. Sin proyectos sintéticos (FC-011). | `IMPLEMENTED — NOT WIRED` al público: `()/layout.tsx` restringe el grupo `()` a admin/superadmin y redirige a `pandoras.finance` a cualquier otro. |
| **Catálogo** | `apps/dashboard/src/app/api/v1/catalog/route.ts` | Lee `projects` reales con `status in ('live','approved','completed')`; mapea `CatalogItemDto` (vertical, productNature, pricing, integration, verificationFlags, evidence). Fail-closed 503 sin fallback inventado. | `IMPLEMENTED + WIRED` (GET). |
| **Entrada de acceso** | `apps/dashboard/src/app/accessv2/page.tsx` | Entry de acceso con wallet/thirdweb + `NFTGate`; `PROJECT_META` sólo tiene S'Narai; pensado para `?project=`. | `IMPLEMENTED — PARTIAL`: sólo S'Narai; validar proyecto/redirects. |
| **Detalle de proyecto** | `apps/dashboard/src/app/()/projects/[slug]/page.tsx` + componentes `components/projects/*` | Ficha de proyecto (hero, video, tabs, sidebar, detalles, recomendados, DAO). `normalizeV1Project` para campos legacy. | `IMPLEMENTED — NOT WIRED` al público por el gate de `()/layout.tsx`. |
| **Portal de tenant** | `apps/dashboard/src/app/portal/[organizationSlug]/...` | Portal del tenant (magic link/token) con vistas de operación; login en `/portal/login`. | `IMPLEMENTED + WIRED` (tenants aprovisionados). |
| **Auth** | `apps/dashboard/src/app/portal/login/page.tsx` (magic link + wallet fallback) y `apps/dashboard/src/app/auth/page.tsx` (wallet thirdweb). `/login` ahora redirige a `/portal/login`. | Login de plataforma/tenant y auth de wallet. | `IMPLEMENTED + WIRED` (200). |
| **API pública de catálogo** | `GET /api/v1/catalog` | Catálogo público con proyectos reales. | `IMPLEMENTED + WIRED`. |
| **TMA Telegram** | Repo aparte `delBull/pandoras_miniapp` (`pandoras_tgApp`): `pandoras-telegram-app` + `pandoras-edge-api` + `pandoras-telegram-bot`; Vercel `pandoras-miniapp` → `https://tma.pandoras.finance`. | App móvil nativa de Telegram. | `IMPLEMENTED + WIRED` (separado del monorepo `saaspandoras`). |
| **Nexus TMA / Hermes TMA** | `apps/nexus-tma` (Vercel `nexus-tma` → `team.pandoras.finance`), `apps/hermes-tma` | TMA de equipo/operación y TMA de Hermes para tenants. | `nexus-tma` desplegada; `hermes-tma` en repo sin proyecto Vercel verificado. |
| **`app.pandoras.finance`** | Railway “App B2C” (`server: railway-hikari`) | Landing vieja (`Work-to-Earn Ecosystem`), no el marketplace. | **Residual pendiente por instrucción de Marco.** |

## 2. Brechas para activar el marketplace

1. **Gate de `()/layout.tsx`:** hoy bloquea el Consumer Home a no-admins. Para abrir `app.pandoras.finance` hay que sacar la vista consumer del grupo admin-only o resolver permiso por host/ruta sin debilitar `/admin`.
2. **Rutas inconsistentes:** `ConsumerHomePage` enlaza `/project/[slug]` pero el detalle existente está en `/projects/[slug]`; `accessv2` sólo conoce `snarai` en `PROJECT_META`; revisar `pricing`/`integration` CTA del catálogo (`/project/[slug]` vs `/projects/[slug]`).
3. **Dos/tres puertas de auth:** `/portal/login` (tenant), `/auth` (wallet thirdweb), `/accessv2` (NFTGate). Definir una entrada única para consumidor/inversionista y otra para tenant/operador, sin mezclar sesiones ni authority.
4. **Oferta insuficiente y demo visible:** `GET /api/v1/catalog` devuelve hoy **4** items e incluye `demo-celeste` (tenant de demostración, `status: live`). Antes de abrir hay que excluir demos/test del catálogo público y tener 3–5 activos/tenants verificados (umbral propuesto).
5. **Residual Railway:** retirar el landing viejo de `app.pandoras.finance` y pausar App B2C cuando se active el pre/marketplace.
6. **TMA/app nativa:** TMA en repo aparte y desplegada; app iOS/Android no existe aún. No bifurcar lógica: mismo API/identidad.
7. **Datos/métricas:** `content_metrics` de Pandora's = 0 (no hay piezas publicadas aún); el marketplace necesitará métricas propias (visitas, leads, conversiones, actividad por tenant) y alertas.

## 3. Flujos objetivo

```text
Inversionista / participante
  → /es/pre o /es/redes/invertir (captura + consentimiento)
  → access request + CRM (tenant pandoras)
  → aprobación / acceso
  → app.pandoras.finance: catálogo → detalle → solicitud/contacto → seguimiento

Proyecto / empresa
  → /es/redes/proyectos o /es/pre (Hermes/Growth/RWA)
  → lead + consentimiento → CRM
  → onboarding de tenant (portal/[slug])
  → publicación de proyecto en catálogo (status live/approved) → aparece en app

Tenant / operador
  → dash.pandoras.finance/portal/login (magic link/wallet)
  → portal del tenant → gestión de leads, pipeline, contenido, Deal Rooms

Edu / aliado (WhatsApp máster)
  → Hermes lo reconoce por ficha `nexus_pod_contacts` (teléfono 523221836658)
  → bienvenida determinista + contexto Kukaramakara/Marketing
```

## 4. Playbook de activación (orden recomendado, no ejecutado)

### Fase 0 — ya listo / pendiente de deploy
- Pre-acceso `/[lang]/pre` (captura segmentada, `noindex`).
- Landings `/es/redes*`, verticales, CRM, consentimiento, secuencias `pandoras_saas`, `pandoras_rwa`, `pandoras_invest`.
- Hermes knowledge actualizado con enlaces/flujos nuevos y ficha de Edu.

### Fase 1 — contenido y demanda (ahora)
1. Cerrar calendario de contenido de Pandora's (producir piezas faltantes; publicar y medir).
2. Usar `/es/pre` en campañas con UTM (`kw=PRE-APP`) y medir leads por segmento.
3. Definir oferta verificada (proyectos/tenants) y responsables.

### Fase 2 — preparar marketplace (cuando haya oferta y contenido)
1. Resolver gate de `()/layout.tsx` / ruta consumer y unificar enlaces `/project` vs `/projects`.
2. Revisar `Catalog` y `accessv2`: `PROJECT_META` dinámico desde catálogo, no hardcode de S'Narai.
3. Definir auth única de consumidor y de tenant; revisar sesiones y permisos (Resource Scope/tenant isolation).
4. Onboarding de tenants y flujo de publicación (status live/approved) al catálogo.
5. Observabilidad: métricas de catálogo/leads, alertas de fallos y leads sin atender.

### Fase 3 — activar dominio
1. Retirar landing viejo de `app.pandoras.finance` y pausar Railway App B2C.
2. Apuntar `app.pandoras.finance` al marketplace (o primero al pre) y verificar TLS/redirects.
3. Quitar `noindex` del pre si aplica y actualizar sitemap/campañas.
4. Rollback: restaurar DNS/alias anterior o redirigir a `pandoras.finance/v3`.

### Fase 4 — app nativa iOS/Android
- Después del marketplace web estable: app espejo de la TMA (misma API/dominio de consumo), no fork; mantener `tma.pandoras.finance` operando en Telegram.

## 5. Criterios go/no-go (propuestos)

- 4 semanas de contenido publicado con calendario y medición básica.
- 3–5 activos/tenants verificados con documentación y responsable (umbral a definir con Marco).
- Lista segmentada con consentimiento y UTM; leads reales por canal.
- Auth/roles y consumer home revisados; sin `projectId: 1` ni landings viejas.
- Alertas y métricas del marketplace definidas y probadas.
