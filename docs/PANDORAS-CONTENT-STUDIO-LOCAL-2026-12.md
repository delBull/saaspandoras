# Pandora's Content Studio — dashboard local (Mac) y migración a Hermes online

Fecha: 2026-12-18. **Sólo local por ahora.** Sirve para visualizar mapa/carriles, calendario, pipeline y detalle (drawer) de todas las piezas de contenido de Pandora's, S'Narai/tenants y founder.

## 1. Qué es
- App web local en `http://127.0.0.1:4179` (bind sólo loopback).
- Servidor Bun en `~/Library/Application Support/PandoraContentStudio/` (fuera de Documents por TCC de macOS).
- Código fuente versionable en el repo: `scripts/local/content-studio/` (`server.ts`, `public/index.html`, `data/planner.json`).
- Junta dos fuentes:
  1. **Planner local** (`data/planner.json`): piezas planeadas de LinkedIn página, X umbrella/tenant, IG/FB (macros/micros), YouTube, WhatsApp/Newsletter y AEO; estados y notas editables desde el drawer.
  2. **DB en lectura** (`DATABASE_URL`): `launch_events` (LinkedIn manual), `content_publications` (IG Pandora's/S'Narai), `x_posts` (X Pandora's/S'Narai). Sólo lectura; los cambios de esas piezas se hacen en sus paneles/crons.
- Vistas: **Mapa estratégico** (KPIs + carriles umbrella/tenant/founder por plataforma), **Calendario** (mes, navegación, hoy), **Pipeline** (columnas idea→publicado), **Lista** (tabla con filtros).
- Filtros: búsqueda libre, plataforma, carril, estado. Drawer: estado (editable en planner), plataforma/cuenta/carril, temporada, pilar, fechas, URL, copy completo, notas y programación.

## 2. Cómo se abre
- **App de Mac:** `~/Applications/Pandora's Content Studio.app` (doble clic; llama al CLI y abre en ventana tipo app de Chrome con fallback al navegador).
- **CLI:** `pandora-content` (alias instalado en `/usr/local/bin/pandora-content`).
  - `pandora-content` → asegura servicio y abre dashboard.
  - `pandora-content --status` → health JSON.
  - `pandora-content --url` → imprime URL.
  - `pandora-content --stop` → detiene el agente (se reinicia al login).
- **Servicio:** LaunchAgent `~/Library/LaunchAgents/com.pandoras.content-studio.plist` (`RunAtLoad=true`, `KeepAlive=true`) → disponible siempre que la Mac esté prendida con sesión iniciada, sin levantar nada a mano.
- Logs: `~/Library/Logs/PandoraContentStudio.log`.

## 3. Actualizar planner / código
- Editar `scripts/local/content-studio/data/planner.json` en el repo y copiarlo a `~/Library/Application Support/PandoraContentStudio/data/planner.json`; o usar el drawer (escribe directo en la copia runtime).
- Cambios de código (`server.ts`, `public/index.html`): editar en repo y copiar al runtime; `launchctl kickstart -k gui/$(id -u)/com.pandoras.content-studio` (o `pandora-content` si estaba caído).
- El runtime tiene un `.env` local con `DATABASE_URL` (chmod 600) y su propio `node_modules`; nunca se expone el token al navegador.
- Backup: `data/planner.json` en runtime es la verdad editable local; copiar al repo si se quiere versionar.

## 4. Migración futura a Hermes online (panel para tenants)
1. **Modelo de datos:** mover `planner` a tablas Postgres (`content_items` con `canonical_org_id`, `lane`, `platform`, `account`, `season`, `pillar`, `status`, `scheduled_at`, `published_at`, `url`, `copy`, `notes`, `source`) y unificar/relacionar con `content_publications`/`x_posts`/`launch_events` vía adapters; no romper tablas actuales.
2. **Autoridad:** reusar el modelo `Identity → Context → Capability → Policy → Resource Scope → Execution`; el tenant sólo ve `canonical_org_id` propio; el panel global de Pandora's ve umbrella + tenants con permiso; nunca confiar en `tenantId` del cliente.
3. **UI en `apps/dashboard`:** ruta `/portal/[slug]/content-studio` (tenant) y `/admin/content-studio` (Pandora's) reutilizando el mismo frontend (componentes React) y endpoints con `portalSessionFromCookieHeader`/`getNexusAuthContext`.
4. **Aprobaciones:** estados `idea→draft→approved→scheduled→published`; publicar sólo tras aprobación humana (regla ya vigente); los crons actuales de IG/X siguen siendo los publicadores.
5. **Aislamiento de canales:** cada tenant con sus propias cuentas/tokens; no compartir webhooks ni credenciales; Discord/Telegram por organización.
6. **Métricas:** enlazar `content_metrics`/`x_metrics` al item y mostrar fuente/fecha; `N/D` si falta.
7. **Empaquetado:** el add-on/plantilla "Content Studio" puede venderse como módulo del portal; documentar feature flag por `projects.tenantRuntimeConfig`. Catálogo y matriz comercial en `docs/PANDORAS-TECNICAS-PROPIETARIAS.md`.
8. **Checklist de promoción:** migración aditiva → seed desde planner → feature flag por tenant → QA con un tenant de prueba → retirar LaunchAgent local cuando el panel online sea la fuente de verdad.

## 5. Estado
- `IMPLEMENTED + WIRED` local: servidor, launchd, CLI, app, planner y lectura DB (verificado: `/api/content` 202 items, `dbConnected: true`).
- `IMPLEMENTED — NOT WIRED` para tenants: esquema/migración y ruta portal quedan documentados, no construidos.

## 6. Auto-actualización y pendientes (2026-12-18)
- El dashboard refresca automáticamente cada **15 s** (pausado cuando la pestaña está oculta) y al volver a foco: refleja piezas nuevas de la DB y del planner sin recargar.
- Nueva pestaña **Pendientes**: lee `data/pending.json` (3 tareas abiertas: Meta Pixel/CAPI, GSC OAuth, Watchlist) y permite cambiar su estado; persiste en el runtime local. Documento espejo: `docs/PENDIENTES-OPERATIVOS-2026-12.md`.
- El planner local sigue siendo editable desde el drawer; los cambios se guardan en `data/planner.json` del runtime.
