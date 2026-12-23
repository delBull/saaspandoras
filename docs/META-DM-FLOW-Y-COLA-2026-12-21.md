# Flujo Meta (IG + FB), cola X y reels Pandora's — cierre 21 dic 2026

**Estado:** `IMPLEMENTED + WIRED + DEPLOYADO` en dashboard `dpl_Az6poNmyMiNnMBz6hrxUkYxjKo5f` (21 dic 2026). No se publicó ningún reel ni se envió DM real a un usuario; se probó el recorrido con webhooks firmados y comentarios de prueba inexistentes (Meta respondió 400 y se limpió `social_dm_log`).

## 1. Flujo keyword → DM (Instagram y Facebook Page)

- **Configuración del proyecto `pandoras` (`projects.extra_config.community`):**
  - `igUserId` / `webhookIgUserId` / `instagramBusinessId`: `17841451292642980` (`@pandorasfinance`).
  - `igApiBase`: `https://graph.facebook.com/v21.0` (Facebook Login / Página vinculada).
  - `fbPageId`: `1423913487481809` (`Pandora's`).
  - `keywords`: `SISTEMA`, `FILTRO`, `GROWTH`, `RWA` → mismo código de entregable.
  - `deliverables`: URLs a `/es/hermes`, `/es/growth#como-opera`, `/es/growth`, `/es/rwa/aplicar` con UTM `utm_source=meta_dm`.
  - `dmTemplatesByKeyword`: plantilla por palabra clave con `cta: "none"` y `{{deliverableUrl}}`; sin WhatsApp obligatorio.
  - `captureUrl`: `https://dash.pandoras.finance/c/pandoras` (200); `commentReply` configurado.
- **Código:**
  - `apps/dashboard/src/lib/social/instagram.ts`: resuelve credenciales derivadas de `PANDORAS_META_SYSTEM_ACCESS_TOKEN` + `PANDORAS_META_PAGE_ID` cuando no hay token explícito; secreto de app busca `META_IG_APP_SECRET_PANDORAS` / `PANDORAS_META_APP_SECRET`; fallback de keyword `SNARAI` sólo aplica a `snarai`; helpers exportados para compartir config con Facebook.
  - `apps/dashboard/src/lib/social/facebook.ts`: nuevo puente de Página: parsea comentarios (`feed`/`comment`/`add`) y mensajes; misma config de keywords/entregables; DM por `POST /{comment_id}/private_replies` (comentarios) o `POST /{page_id}/messages` (mensajes); dedupe en `social_dm_log` red `facebook`.
  - `apps/dashboard/src/app/api/v1/external/facebook/webhook/route.ts`: GET challenge + POST con firma HMAC fail-closed.
- **Variables en Vercel `pandoras-dashboard` production:** `PANDORAS_META_SYSTEM_ACCESS_TOKEN`, `PANDORAS_META_PAGE_ID`, `PANDORAS_META_APP_SECRET`, `META_IG_APP_SECRET_PANDORAS`, `INSTAGRAM_WEBHOOK_VERIFY_TOKEN`, `META_WEBHOOK_VERIFY_TOKEN` (token de verificación conocido para suscripción).
- **Meta app suscripciones activas (verificado con Graph API):**
  - `object=instagram` → `https://dash.pandoras.finance/api/v1/external/instagram/webhook`, campos `comments,messages`.
  - `object=page` → `https://dash.pandoras.finance/api/v1/external/facebook/webhook`, campos `feed,messages`.
  - Página `1423913487481809` suscrita a la app con campos `feed,messages`.
- **Pruebas:** `facebook.test.ts` + `instagram.test.ts` + webhook IG + credenciales → **49 passed**. Webhook firmado real contra producción: IG y FB resolvieron tenant `pandoras`, llegaron a Graph API y fallaron únicamente porque el `comment_id` de prueba no existe (`FAILED`); filas de prueba eliminadas de `social_dm_log`. GET challenge IG y FB → 200.

## 2. X (`x_posts`)

- 13 piezas encoladas en `x_posts` de `pandoras` (X01–X13):
  - X01–X03 (`APPROVED` en `content_calendar_items`): `approved=true`, publican según horario; X01 hoy 21 dic 18:00 CDMX, X02 23 dic 09:00, X03 25 dic 09:00.
  - X04–X13 (`DRAFT`): encoladas con `approved=false`; requieren aprobación en `/admin/content` antes de que el cron las publique.
- Formato: hilos armados desde hook + beats + link de atribución; fechas del calendario a las 09:00 CDMX (X01 18:00 CDMX).
- **No verificado:** refresh real de X en producción; el cron `publish-x` lo intentará al vencer X01 y alerta si falla.

## 3. Reels Pandora's (`content_publications`)

- Marco actualizó los 24 presets y re-renderizó los MP4 (16:20–16:27). Auditoría de copy: sin cifras, `$`, `%`, `ROI`, `CPL`, `Notarizado`, `IPFS`, `Qm…`, `Fase Fundadora`, `24/7` ni CTA `Comenta`.
- CTAs de los videos apuntan a landings verificadas 200: `/es/hermes`, `/es/growth`, `/es/rwa/aplicar`; formularios de captura ya probados E2E (`/api/verticals/lead`).
- **Pausa por audio (revisión posterior):** las locuciones de los 24 MP3 conservan claims/CTA anteriores (p. ej. “notarizan con respaldo criptográfico”, “Comenta la palabra sistema…”). R01–R04 quedaron subidos a Blob pero **`approved=false`** con `error=AUDIO_STALE`; no se publican hasta regenerar audio y re-renderizar. Ver `docs/REELS-AUDIO-REVISION-2026-12-21.md`.
- 4 slots R01–R04 subidos a Blob y encolados en `content_publications` con caption, keyword y landing:
  - R01 27 dic 19:00 CDMX · `SISTEMA` · `pandoras-drawer-v3.mp4` → `https://tijmominzejmm3h6.public.blob.vercel-storage.com/pandoras/reels/2026-12/r01-sistema-EJ5iRgnfjOUzjTRlyTj2knRij0DPp7.mp4`
  - R02 3 ene 19:00 CDMX · `GROWTH` · `pandoras-growth-v4.mp4` → `.../r02-growth-AfePm9jFL061WsRg2XD2qa7TQP0XyR.mp4`
  - R03 10 ene 19:00 CDMX · `RWA` · `pandoras-rwa-v3.mp4` → `.../r03-rwa-LZtk6glhKum44Wtdrw2gaPHpePEmzc.mp4`
  - R04 17 ene 19:00 CDMX · `FILTRO` · `pandoras-filtro-v2.mp4` → `.../r04-filtro-mlvp9q0gRKyPzKquGKAyOTwBE8nhVP.mp4`
- Cada caption incluye link a landing + “Comenta `<KEYWORD>` y te lo envío por DM”, cableado a `projects.extra_config.community` y al webhook IG/FB.
- Las otras 20 variantes están limpias/renderizadas pero no encoladas; se pueden programar si Marco quiere más cadencia. FB reels sigue sin publicador automático (se publica manual; el auto-DM de comentarios de FB ya está activo).

## 4. Edu

- `nexus_collaborators` id `154`: `kukaramakara.dsgn@gmail.com`, nombre “Eduardo Herrera (Edu)”, rol `VIEWER`, status `ACTIVE`, org `pandoras`; `project_collaborators` `pandoras`/`154`/`VIEWER`; vence 2027-01-20. Invitación enviada por correo (`emailSent: true`, Resend). Conocimiento de Edu actualizado con rol VIEWER.

## 5. LinkedIn / HN movidos a martes 22 dic

- P01 → martes 22 dic 09:00 CDMX.
- HN → martes 22 dic 07:00 CDMX (08:00 ET); checklist actualizado.
- Post 01 EN de LinkedIn: payload completado con copy en inglés, acción, target y checklist (antes sólo tenía checklist).
- Eventos de mañana martes: HN 07:00, P01 09:00, post 01 EN 09:30, invitación 01 10:00; todos con `copy`, `action`, `target`, `checklist` (P01 además `media`).
- Aviso T-24h de P01/HN ya no aplica por el cambio de fecha; el cron enviará el aviso T-1h (y el de vencido si no se marca). `launch-events dry` verificado para HN y P01 con copy completo.
