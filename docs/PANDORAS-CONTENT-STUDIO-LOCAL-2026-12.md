# Pandora's Content Studio — dashboard local (Mac) y migración a Hermes online

Fecha: 2026-12-18 · actualizado 2026-12-22 (v4: SEO/AEO por tenant, copy brief de conciencia, media local de LinkedIn y demo de diseño). **Sólo local.** Sirve para ver etapas, campañas, series, piezas, calendario, cola, producción, keywords, SEO/AEO y pendientes **por proyecto**, con previsualización de video, imagen y PDF.

## 1. Qué es
- App web local en `http://127.0.0.1:4179` (bind sólo loopback).
- Servidor Bun en `~/Library/Application Support/PandoraContentStudio/` (fuera de Documents por TCC de macOS).
- Código fuente versionable en el repo: `scripts/local/content-studio/` (`server.ts`, `public/index.html`, `data/planner.json`, `data/pending.json`).
- Junta tres fuentes:
  1. **DB en lectura** (`DATABASE_URL`): `content_publications` (IG Pandora's/S'Narai), `x_posts` (X), `launch_events` (LinkedIn manual), `content_calendar_items` (calendario planificado y `is_produced`), `content_metrics` y `x_metrics` (última ventana por pieza), y `projects.w2e_config->phases` + `extra_config->community` de S'Narai (etapas, keywords y entregables D1–D9).
  2. **Planner local** (`data/planner.json`): piezas planeadas de LinkedIn página, X umbrella/tenant, IG/FB, YouTube, WhatsApp/Newsletter y AEO; estado, notas y fecha editables desde el drawer.
  3. **Pendientes** (`data/pending.json`): tareas operativas que requieren acción humana, con estado editable.

### Vistas (modelo tipo Forge)
| Vista | Qué muestra |
|---|---|
| **Resumen** | KPIs, cobertura por canal (rango real de la cola), próximas 12 publicaciones, alertas/holds y etapas activas. |
| **Mapa de etapas** | Etapas oficiales (`projects.w2e_config->phases`), caminos de producción (verde/Marto, azul/femenina, base) y reparto por etapa. |
| **Campañas** | Agrupación por campaña con series, fechas, conteos y miniaturas. |
| **Series** | F01–F05, FS, FX, PA01–PA08, PB01–PB08 y base, con piezas, fechas y estado. |
| **Pipeline** | Columnas programado → publicado → borrador → aprobado → falló. |
| **Calendario** | Mes con navegación; cada evento abre el drawer. |
| **Piezas** | Tabla con miniatura, fecha, plataforma, serie, estado, keyword y fuente. |
| **Cola y producción** | `content_calendar_items` contra la cola real: producido / por producir / en cola / hold, con barra por calendario. |
| **Keywords** | Keyword → entregable D1–D9, landing, piezas que la usan y planificadas. |
| **SEO / AEO** | Último snapshot de `seo_visibility_snapshots` por `organization_slug` (`summary` + `results`): salud, críticos, GEO, páginas, schema, FAQ y recomendaciones; política del tenant leída de `tenant-policy.ts` (precios, schemas, términos sensibles, entidades, triples). |
| **Pendientes** | Tareas operativas con estado editable (incluye piloto manual Trial Reel). |

- **Drawer de pieza:** video reproducible (`<video controls>`), galería de imágenes/PDF, copy completo, brief de copy con nivel de conciencia cuando existe, ficha (campaña, serie, etapa, camino, formato, plataforma, fechas, keyword, entregable, media, fuente), datos de lanzamiento (target/checklist/primer comentario), métricas de la última ventana y notas.
- **Drawer de calendario:** hook, mecánica, beats, brief de copy (`publish_config.copy_brief` / `awareness_level`) y pasos de publicación por canal, más enlace a la pieza en cola cuando existe.
- **Media local (v4):** `GET /api/media?path=...` sirve archivos locales sólo dentro de `~/orca/workspaces/saaspandoras/dulse` y `~/Studio/ReelsStudio/out/pandoras` (valida `realpath`, rechaza traversal, soporta Range para video y PDF/imagen). `launch_events` usa `payload.media` con `{path}` y expande directorios de carrusel (PDF + slides). El demo `evidence-demo.mp4` aparece como pieza de Diseño.
- **SEO por tenant (v4):** `GET /api/seo?project=<id>` lee sólo snapshots de ese `organization_slug` y expone la política vigente de `tenant-policy.ts`; si la política no se puede leer, lo reporta sin inventar valores.
- **Filtros:** búsqueda libre, plataforma, campaña y estado.
- **Selector de proyecto (v3):** botones `Pandora's` / `S'Narai` en la barra lateral; la selección se guarda en `localStorage` (`cs-project`) y se puede forzar con `/?project=pandoras` o `/?project=snarai`. Cada proyecto llama a `GET /api/content?project=<id>` y ve sólo su lado.
- **Separación por proyecto (v3/v4):** cada proyecto consulta su propio `slug` en `projects` (etapas `w2e_config.phases` y `extra_config.community`), sus filas por `canonical_org_id` / `organization_id` y sus pendientes (`data/pending.json` con campo `project`). `launch_events` se filtran por `canonical_org_id = project` (hoy 36 son de Pandora's: página, founder, posts, comentarios, DM y HN), conservando `sourceOrg`; el ítem del planner con `lane: "tenant"` (`plan-x-tenant-01`) va a S'Narai y el resto a Pandora's. El carril `map` (Mapa de etapas) sólo se muestra cuando el proyecto tiene etapas propias (S'Narai hoy).
- **Deep links:** `/?view=seo`, `/?view=series`, `/?piece=pub:<id>`, `/?cal=cal:<id>`, `/?project=snarai&view=keywords`.
- **Auto-actualización:** cada **20 s** (pausada con la pestaña oculta, refresca al volver a foco). La DB se lee en cada request, sin caché.

## 2. Cómo se abre
- **App de Mac:** `/Applications/Pandora's Content Studio.app` (bundle propio con icono; arranca el servicio si está caído y abre el dashboard en ventana tipo app de Chrome, con fallback al navegador).
- **Auto-arranque de la ventana al iniciar sesión:** LaunchAgent `~/Library/LaunchAgents/com.pandoras.content-studio-window.plist` (`RunAtLoad=true`). Para desactivarlo: `launchctl bootout gui/$(id -u)/com.pandoras.content-studio-window`.
- **CLI:** `pandora-content` (en `/usr/local/bin/pandora-content`).
  - `pandora-content` → asegura servicio y abre dashboard.
  - `pandora-content --status` → health JSON.
  - `pandora-content --url` → imprime URL.
  - `pandora-content --stop` → detiene el agente (se reinicia al login).
- **Servicio:** LaunchAgent `~/Library/LaunchAgents/com.pandoras.content-studio.plist` (`RunAtLoad=true`, `KeepAlive=true`) → disponible siempre que la Mac esté prendida con sesión iniciada.
- Logs: `~/Library/Logs/PandoraContentStudio.log` y `~/Library/Logs/PandoraContentStudioWindow.log`.

## 3. Actualizar planner / código
- Editar `scripts/local/content-studio/data/planner.json` en el repo y copiarlo a `~/Library/Application Support/PandoraContentStudio/data/planner.json`; o usar el drawer (escribe directo en la copia runtime).
- Cambios de código (`server.ts`, `public/index.html`): editar en repo, copiar al runtime y `launchctl kickstart -k gui/$(id -u)/com.pandoras.content-studio`.
- El runtime tiene un `.env` local con `DATABASE_URL` (chmod 600); el token nunca se expone al navegador.
- La DB es **sólo lectura** desde el dashboard: aprobar, reencolar o publicar se hace en el panel/crons de `apps/dashboard`.

## 4. Migración futura a Hermes online (panel para tenants)
1. **Modelo de datos:** mover `planner` a tablas Postgres (`content_items` con `canonical_org_id`, `lane`, `platform`, `account`, `season`, `pillar`, `status`, `scheduled_at`, `published_at`, `url`, `copy`, `notes`, `source`) y unificar/relacionar con `content_publications`/`x_posts`/`launch_events` vía adapters; no romper tablas actuales.
2. **Autoridad:** reusar el modelo `Identity → Context → Capability → Policy → Resource Scope → Execution`; el tenant sólo ve `canonical_org_id` propio; el panel global de Pandora's ve umbrella + tenants con permiso; nunca confiar en `tenantId` del cliente.
3. **UI en `apps/dashboard`:** ruta `/portal/[slug]/content-studio` (tenant) y `/admin/content-studio` (Pandora's) reutilizando el mismo frontend (componentes React) y endpoints con `portalSessionFromCookieHeader`/`getNexusAuthContext`.
4. **Aprobaciones:** estados `idea→draft→approved→scheduled→published`; publicar sólo tras aprobación humana (regla ya vigente); los crons actuales de IG/X siguen siendo los publicadores.
5. **Aislamiento de canales:** cada tenant con sus propias cuentas/tokens; no compartir webhooks ni credenciales; Discord/Telegram por organización.
6. **Métricas:** enlazar `content_metrics`/`x_metrics` al item y mostrar fuente/fecha; `N/D` si falta.
7. **Empaquetado:** el add-on/plantilla "Content Studio" puede venderse como módulo del portal; documentar feature flag por `projects.tenantRuntimeConfig`. Catálogo y matriz comercial en `docs/PANDORAS-TECNICAS-PROPIETARIAS.md`.
8. **Checklist de promoción:** migración aditiva → seed desde planner → feature flag por tenant → QA con un tenant de prueba → retirar LaunchAgent local cuando el panel online sea la fuente de verdad.

## 5. Estado (2026-12-19)
- `IMPLEMENTED + WIRED` local: servidor v3 con separación por proyecto, selector en la UI de dos proyectos, app de Mac en `/Applications`, LaunchAgent del servicio y de la ventana, planner, pendientes y lectura DB.
- Verificación v3 (servidor real en `http://127.0.0.1:4179`, copia runtime sincronizada con el repo):
  - `GET /api/health` → 200, `version: 3`, `projects: ["pandoras","snarai"]`.
  - `GET /api/content?project=pandoras` → `dbConnected: true`, **20 piezas** (todas planner), **60 filas** de calendario (`pandoras-2026-12`), **0 etapas**, **0 keywords**, **0 entregables**, pendientes `meta-pixel-capi` y `watchlist-captura`; `orgs` de las piezas = `{pandoras}`. No aparecen filas de S'Narai ni sus keywords/etapas.
  - `GET /api/content?project=snarai` → `dbConnected: true`, **224 piezas** (públicaciones, X, launch_events, planner tenant), **89 filas** de calendario (3 calendarios S'Narai), **3 etapas**, **12 keywords**, **9 entregables**, pendientes `gsc-oauth`; `orgs` = `{snarai}`.
  - `GET /api/content?project=bogus` → 400 `UNKNOWN_PROJECT`.
  - `GET /api/pending?project=pandoras|snarai` filtra por proyecto.
  - HTML servido (200) incluye selector `data-project="pandoras"` / `data-project="snarai"`; script inline validado con `node --check`.
  - `GET /` 200; el script inline pasa `node --check`.
- `IMPLEMENTED + WIRED` en el repo y copia runtime (`~/Library/Application Support/PandoraContentStudio/`), servicio reiniciado con `launchctl kickstart -k gui/$(id -u)/com.pandoras.content-studio`. Respaldo previo en `$TMPDIR/cs-app-backup/`.
- **Dato pendiente de configurar (no inventado):** Pandora's todavía no tiene `keywords` ni `deliverables` en `projects.extra_config.community` (sólo URLs), por lo que su vista Keywords muestra el estado vacío honesto. S'Narai conserva sus 10 keywords de comunidad + 2 detectadas en piezas y sus 9 entregables D1–D9.
- `IMPLEMENTED — NOT WIRED` para tenants: esquema/migración y ruta portal quedan documentados, no construidos.

## 6. Límites conocidos
- El dashboard **no aprueba ni publica**: `content_publications` y `x_posts` se muestran en sólo lectura; aprobar/reencolar se hace en `apps/dashboard`.
- `content_calendar_items` marca planeación (`DRAFT`/`APPROVED`, `is_produced`); la cola real vive en `content_publications`. El dashboard muestra ambas y no las mezcla.
- Las métricas son la última ventana capturada por los crons (`content_metrics`, `x_metrics`); si un cron no corrió, la pieza muestra "sin métricas capturadas" (no se inventa `0`).
