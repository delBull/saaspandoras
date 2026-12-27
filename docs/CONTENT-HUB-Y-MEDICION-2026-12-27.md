# Content Hub, medición y separación admin/tenant (2026-12-27)

**Estado:** implementado en código y validado localmente; migración 0147 aplicada en la
base de producción y planner migrado. **Pendiente de deploy** del dashboard.

## Decisión de arquitectura

Un solo dashboard (`apps/dashboard`) con dos planos y una sola fuente de verdad:

- **Tenant (`dash.pandoras.finance` → `/portal/[slug]/*`):** cada organización administra
  lo suyo (contenido, aprobaciones, medición, media, canales).
- **Admin (`admin.pandoras.finance` → `/admin/*`):** Pandora's mide y administra la
  plataforma y supervisa tenants; no aprueba ni edita el contenido interno de otros
  tenants.
- **Mac local (`Pandora's Content Studio.app`):** consola local para media/preview y
  archivos locales; ya no es fuente de verdad del planner online.

## Content Hub del tenant

Ruta única: `/portal/[organizationSlug]/calendar` (se conserva la URL y la redirección de
Growth OS). Pestañas por `?view=`:

| Vista | Contenido |
|---|---|
| `calendar` (default) | `CalendarBoard` (todos los calendarios + planner migrado), `ApprovalList` IG, cola X, agenda manual |
| `pipeline` | Piezas de calendario, cola IG, cola X y lanzamientos agrupadas por estado |
| `production` | KPIs de planificado/producido/en cola/publicado/fallido + cola real de publicación |
| `campaigns` | Agrupación por `season`/`pillar` con canales, fechas y estados |
| `keywords` | Keywords y entregables de `projects.extra_config.community` + piezas relacionadas |
| `seo` | Últimos snapshots de `seo_visibility_snapshots` + historial |

Autoridad: `resolvePortalContext` resuelve la organización desde la sesión; la ruta sólo
se usa para verificar pertenencia.

## Planner como fuente única

Migración aditiva `apps/dashboard/drizzle/0147_content_calendar_planner.sql`:

- columnas nuevas en `content_calendar_items`: `account`, `lane`, `pillar`, `season`,
  `copy`, `url`, `notes`, `media`, `source`, `external_id`;
- `scheduled_for` nullable (piezas sin fecha);
- índice único `(organization_id, external_id)` para upsert idempotente.

Seed: `apps/dashboard/scripts/seed-planner-to-calendar.ts` (lee
`scripts/local/content-studio/data/planner.json` y hace upsert). Ejecutado en producción:
30 piezas (29 Pandora's, 1 S'Narai).

## Aprobación de contenido

- **Tenant:** `POST /api/v1/portal/[organizationSlug]/content/approve` con
  `resolvePortalContext`, permiso `growth.content` y `approved_by = portal:<actorId>`.
  `ApprovalList` ya llama a esta ruta. El `orgId` no se acepta desde el body.
- **Admin (`/admin/content`):** selector dinámico de organizaciones (`projects`).
  - `pandoras`: aprobación por lote (`ContentApprovalClient`).
  - otros tenants: **sólo lectura** + enlace a su Content Hub.
- Rutas admin `approve` y `approve-batch` rechazan organizaciones distintas de `pandoras`
  (`ADMIN_SCOPE_ONLY_PANDORAS`).

## Medición

- **Admin:** `/admin/marketing/funnel` añadido al menú lateral (`Embudo & medición`),
  selector dinámico de organizaciones y tabla compartida `FunnelReportView`.
- **Tenant:** `/portal/[slug]/reportes` ahora tiene pestañas «Reporte semanal» y
  «Embudo IG → landing → captura»; el embudo consulta sólo la organización de la sesión y
  no expone `landing_events` (Pandora's) a otros tenants. Añadido al sidebar del portal.
- Sin cookies ni PII; límites honestos ya documentados en
  `docs/SNARAI-PANDORAS-IG-FUNNEL-2026-12-27.md`.

## Auditoría y endurecimiento (2026-12-27)

Cambios posteriores a la primera entrega:

- **Embudo:** normalización de keyword igual que Instagram (`AÑO` → `ANO`) para unir
  `dm_sent` y `page_view` en la misma fila; resumen por canal (`channels`) en el
  reporte; poda del mapa de rate limit en `/api/marketing/track`.
- **Newsletter plataforma:** `channel-health` ya no reconecta canales Newsletter
  revocados por el tenant; aísla errores por tenant; `connect/rotate` exigen
  `tenantSlug` para `platform_resend`; `verifyTenantChannel` revalida que el
  `emailIdentity` actual siga verificado y coincida con el `fromEmail` guardado
  antes de dar el canal por sano (si cambió, pasa a `NEEDS_REAUTH`).
- **Admin:** enlace al Content Hub del tenant con URL absoluta de
  `dash.pandoras.finance`; `landing_events` solo se muestra en vista global o
  `pandoras`; `approve`/`approve-batch` tienen prueba de ámbito
  (`ADMIN_SCOPE_ONLY_PANDORAS`).
- **Content Hub:** `ApprovalList` recibe todas las piezas pendientes/fallidas (no
  solo 10); `ContentKeywordsView` cuenta por keyword de atribución de
  `publish_config` cuando existe.
- **Schema:** las sentencias de la migración 0147 también están en
  `/api/v1/admin/schema/ensure` para entornos que no corran la migración a mano.
- **Deuda pendiente:** revisada en `Deuda Técnica Aceptada/README.md` (auditoría
  2026-12-27): 006 resuelta; 001–005, 007 y 008 siguen abiertas por trigger.

## Verificación

- `bunx vitest run` (22 suites tocadas): 152 passed / 0 failed.
- `bunx tsc --noEmit` dashboard: 0 errores nuevos; 20 preexistentes ajenos.
- `bunx vercel build --prod`: EXIT 0, 12/12 tareas.
- Migración 0147 + seed planner aplicados en la base de producción (30 piezas).
