# Cola de pendientes — Developer Hub y calidad (2026-12-26)

Estado: documentado para ejecutar cuando estén las personas/decisiones requeridas.
Commits de referencia: `43bb544a`, `34bb78b7`, `610eb2ea`.

> **Actualización 2026-12-27 (pendiente de deploy):**
> - **Embudo de marketing (#tracking):** implementado `marketing_funnel_events`
>   (eventos anónimos por sesión, sin cookies ni PII), `POST /api/marketing/track`,
>   `FunnelTracker` en `/r/[tenant]/[deliverable]` y `/c/[slug]`, instrumentación
>   de `CaptureForm`, UTM + `src=ig_<keyword>` + `dm_sent` en el webhook de
>   Instagram y tablero `/admin/marketing/funnel` (con enlace desde
>   `/admin/content`). DMs de Pandora's que apuntaban a PDF directo ahora enrutan
>   a `/r/pandoras/<code>`. Ver `docs/SNARAI-PANDORAS-IG-FUNNEL-2026-12-27.md`.
> - **Newsletter de plataforma:** nuevo proveedor `platform_resend` (Resend de
>   plataforma + `emailIdentity` verificado del tenant, sin guardar llave del
>   tenant) en publisher, TenantChannelService, Developer Hub y
>   autoprovisión en `/api/cron/channel-health` para S'Narai y Pandora's.
>   Pendiente de deploy + trigger del cron para conectar los canales en prod.
> - **Deuda 006 RESUELTA:** suite completa `packages/hermes-core` 775 passed /
>   347 skipped / 0 failed. Las deudas 001–005, 007 y 008 siguen abiertas por
>   sus triggers/decisiones.
> - **Blog (#8):** insertados en prod DB 3 traducciones ES draft de posts EN,
>   4 drafts nuevos de Pandora's, 2 posts publicados de S'Narai como material
>   de newsletter y 2 drafts de S'Narai. Radar sin alertas (`pandoras`
>   newsletter=unknown por 0 suscriptores; `snarai` ok).
> - **Enterprise (#3):** propuesta documentada en
>   `docs/ENTERPRISE-SELF-SERVE-PROPUESTA.md` (Enterprise asistido con intake
>   self-serve + activación canónica tras pago/contrato). No implementada.
> - **Content Hub + medición (2026-12-27):** Content Studio consolidado en
>   `/portal/[slug]/calendar` (calendario, pipeline, producción, campañas,
>   keywords, SEO); planner migrado a `content_calendar_items` (migración 0147 +
>   seed de 30 piezas en prod DB); aprobación tenant-scoped en
>   `/api/v1/portal/[slug]/content/approve`; admin limita aprobación a
>   `pandoras` y deja otros tenants en supervisión de solo lectura; embudo y
>   selector dinámico de organizaciones en admin y en `/portal/[slug]/reportes`.
>   Ver `docs/CONTENT-HUB-Y-MEDICION-2026-12-27.md`.
>
> **Actualización 2026-12-26 (lote de deploy `dpl_4tUy1NC8qxhLS2kGGYHTwBAwCYay`):**
> - Se desplegaron también `53e3a7e6` (fixes portal/Growth), `51e73634` (secuencia
>   automática de seguimientos del cerrador por WhatsApp + tablero `/closer`) y
>   `3efa75f9` (Fase C de canales sociales).
> - **2.1 Fase C implementada:** rotación atómica (nueva credencial cifrada +
>   `REVOKED` con destrucción criptográfica de la anterior + auditoría), estado
>   `NEEDS_REAUTH` (verificación manual, cron `/api/cron/channel-health` cada 6 h,
>   publisher y webhook de Instagram con error explícito), verificación de
>   Newsletter contra Resend (`GET /domains`) antes de guardar, y conectar de
>   nuevo un canal reemplaza atómicamente al activo anterior. **Sigue pendiente:**
>   X (requiere app OAuth/scopes; deshabilitado en el Hub) y credenciales SMTP
>   directas (el publisher actual sólo habla Resend).
> - **3.3 Limpieza ejecutada:** las dos `pk_` activas con permiso `deploy`
>   (`Client: S'Narai (Public)` y `test-client`) quedaron con `permissions =
>   ["read"]` (se removió `deploy`; `integrationGuard` sigue rechazando `pk_` en
>   rutas server-side). `test-verification-client` (staging, `test-print`) no era
>   `pk_` y no se tocó.
> - **3.1 Smoke post-deploy (2026-12-26 17:00 CST):** health Hermes 200,
>   `/portal/login` 200, `/portal/snarai/closer` y `/portal/snarai/developers`
>   307 → login; `/api/cron/whatsapp-followups` sin auth 401 y ejecutado por
>   Vercel Cron a las 17:00:35 con 200 (creó en producción
>   `hermes_whatsapp_closer_leads` y `hermes_whatsapp_followups`, 0 filas);
>   webhook WhatsApp GET verify 200 con token correcto y 403 con incorrecto;
>   POST sin firma 401. El smoke autenticado del Developer Hub (sesión owner)
>   sigue `NOT VERIFIED` porque requiere sesión real del usuario.
> - **3.2 Discord** sigue programado para verificación el lunes 28 dic 2026.
> - **1.1–1.4, 2.2, 2.3** sin cambios (requieren pilotos, decisión de negocio o
>   triggers no cumplidos; voz sigue en Whisper).
> - **S'Narai producción (preparación 2026-12-26):** se provisionó
>   `installed_products` `DEV_ACCESS` plan `enterprise` `active` (billingExempt,
>   capabilities de `pandoras`) para `project_id=17`; con esto el Developer Hub
>   de S'Narai queda operativo. El código `f1461a4b` migra automáticamente la
>   fila legada `tsi_snarai_instagram` desde `META_IG_ACCESS_TOKEN_SNARAI` al
>   vault (canal cifrado con el `HERMES_KMS_KEK` de producción) dentro de
>   `/api/cron/channel-health`, previa verificación contra Instagram; queda
>   **pendiente de deploy** y de disparar el cron para ejecutarla en producción.

---

## 1. Calidad / producto pendiente (requiere usuarios o decisión)

### 1.1 Agent testers — Fase 2 (piloto con personas)

Fuente: `docs/PLAN-AGENT-TESTERS-STAGING-2026-12-24.md`.

- **Requisito:** 3 personas piloto con perfiles definidos (`nadia` desktop Chrome,
  `ines` Firefox español, `tom` iPhone SE o `arjun` Android alto contraste) sobre
  Hermes, Growth, RWA y Developer Hub en staging local.
- **Trabajo:** leer reportes, triage manual, corregir bugs reales y repetir smoke.
- **Por qué espera:** requiere disponibilidad de los usuarios piloto y tu aprobación
  explícita para pasar de Fase 1 (completada) a Fase 2.
- **Siguiente paso:** confirmar fecha y volumen de piezas (Hermes, Growth, RWA, Developer Hub).

### 1.2 Agent testers — Fase 3 (replay Playwright/CI)

- **Requisito:** Fase 2 cerrada; opcional workflow de CI contra preview.
- **Trabajo:** compilar caminos (`wat save`) y replay local con `@playwright/test`.
- **Por qué espera:** depende de los caminos validados en Fase 2.

### 1.3 Agent testers — Fase 4 (matriz móvil opcional)

- Solo si se decide crear repo público desde `mobile-agent-testers` y correr
  `web_personas` contra URL de staging pública (túnel temporal o preview aislado).
- No usar secretos de producción.

### 1.4 Deuda técnica aceptada 001–008

Fuente: `apps/dashboard/DOCUMENTACIÓN/Deuda Técnica Aceptada/README.md`.
Ninguna tiene trigger cumplido; no se tocan hasta que ocurra:

| # | Deuda | Trigger / persona requerida |
|---|---|---|
| 001 | Extraer `db/schema.ts` a `packages/db` | Cuando exista un 3er consumer del schema |
| 002 | Mobility/Fisio Coach | Decisión de producto del usuario |
| 003 | Audio Ceremony → Audio Coach Plugin (Fase 5c) | Fase 5c del kernel (Audio Coach Plugin) |
| 004 | UX Audit H11: WARS for BOX | Fase 6 kernel (`.forge` format + CLI) |
| 005 | UX Audit H15: Multi-gym | Migración de schema multi-gym |
| 006 | 6 tests `hermes-core` en rojo preexistentes | Tocar provenance, PromptBuilder, SIWE o esas suites |
| 007 | Provisioning duplicado y colisión de familias | Tercer flujo de alta / rediseño del hub |
| 008 | 7 artefactos Hermes con sobre anidado | Próxima migración de conocimiento |

---

## 2. Developer Hub — fases siguientes (cuando haya decisión/credenciales)

### 2.1 Canales sociales — Fase C

Ya implementado en `610eb2ea` (Fase B inicial): listar, conectar con verificación
Telegram (`getMe`) / Instagram (Graph + fallback Instagram API) / Newsletter (formato
API key), cifrado en vault AES-256-GCM con AAD del tenant y revocación con
destrucción criptográfica.

Estado tras el lote `3efa75f9`:
- **Rotación atómica de credenciales y `NEEDS_REAUTH`:** implementado (`rotateChannel`,
  botón Rotar en el Hub con verificación previa, verificación manual + cron
  `/api/cron/channel-health`, y estados explícitos en publisher y webhook IG).
- **Verificación de Newsletter contra proveedor:** implementado contra Resend
  (`GET https://api.resend.com/domains`, fail-closed) **y SMTP** (handshake
  real + TLS/STARTTLS + AUTH PLAIN/LOGIN; verificación, conexión, rotación y
  envío individual). Ver `docs/NEWSLETTER-SMTP-Y-BLOG-2026-12-26.md`.
- **Capa newsletter + blog:** audiencia sólo desde `email_consents` activos,
  baja firmada por destinatario, registro en `newsletter_campaigns`, captura
  pública `POST /api/newsletter/subscribe` y botón «Enviar como newsletter» en
  `/admin/blog` para posts publicados. Pendiente de deploy del dashboard y de
  `apps/blog`; requiere que el tenant conecte su canal Newsletter (Resend o
  SMTP) y DNS si usa dominio propio.
- **Lista de pendientes no-code para seguimiento de prospectos:**
  `docs/PENDIENTES-PROSPECTOS-TENANTS-2026-12-26.md`.
- **Radar de agotamiento de contenido (código local, pendiente deploy):**
  `/api/cron/content-runway` 2×/día (08:00 y 14:00 CDMX), alertas a Telegram
  del equipo con fallback Discord, tarjeta en `/admin/content`,
  `/admin/blog` y `/portal/[slug]/media`, y digest semanal por correo lunes
  08:00. Dedupe/cooldown en `content_runway_alerts`. Ver
  `docs/CONTENT-RUNWAY-RADAR-2026-12-26.md`.
- **X (Twitter)**: sigue pendiente; requiere app OAuth de X y decisión de scopes;
  deshabilitado en el Hub (no se ofrece conexión).
- **Fase A (migrar fila manual de S'Narai):** el Hub ya permite rotar la fila
  legada `tsi_snarai_instagram` para migrarla al vault; la rotación real la debe
  ejecutar el owner con el token vigente (no se inventó credencial).

### 2.2 Voz — en pausa explícita

- **Decisión vigente:** la voz se queda como está (Whisper). No se abre superficie de
  credenciales ElevenLabs por tenant ni tablas `tenant_voice_credentials`/`tenant_voice_usage`.
- Retomar solo si negocio decide activar voz propia por tenant (ver
  `docs/HERMES-VOICE-TENANTS.md`, hoy especificación).

### 2.3 DEV_ACCESS Enterprise

- Starter y Growth ya tienen checkout self-serve sobre facturación mensual.
- **Enterprise** sigue siendo venta asistida (precio custom); no hay checkout self-serve.
- **Pendiente de negocio:** definir proceso/contrato para upgrade a Enterprise.

---

## 3. Verificación pendiente (requiere usuario o fecha)

### 3.1 Smoke autenticado de producción (Developer Hub)

- **Requisito:** sesión real de owner en producción (magic link o wallet) para recorrer
  `/portal/<slug>/developers`.
- **Qué verificar tras deploy de `43bb544a` + `34bb78b7` + `610eb2ea`:**
  - pestaña Llaves (crear/revocar/public key),
  - pestaña Webhooks (guardar/rotar/ping),
  - pestaña Canales (conectar/revocar),
  - pestaña Conectar → A2A (crear/rotar/revocar agente, Enterprise),
  - plan self-serve Starter/Growth → banner pendiente → pago en `/billing` → plan activo.
- **Estado actual:** `NOT VERIFIED` en producción; smoke local autenticado previo validó
  llaves/modales/tabs; build y tests cubren lo nuevo.

### 3.2 Verificación real de botones de Discord (contenido manual)

- **Fecha:** lunes 28 dic 2026, ~06:00 CDMX (aviso T-1h de HN).
- **Qué verificar:** el mensaje real de Discord incluye botones **Abrir en Admin** y
  **Abrir canal**; el deep link abre `/admin/launch-events?event=...` con login de wallet.
- **También el lunes 28:** P04 (09:00), comentario 01 (09:30), P01 (11:00) e invitación 01
  (11:30) ya reprogramados y con `notified_at` limpio.

### 3.3 Limpieza pendiente de llaves públicas legacy

- En DB de producción hay 2 `pk_` activas con permisos heredados:
  `Client: S'Narai (Public)` (`["read","deploy"]`) y `test-client` (`["deploy","read"]`).
- `integrationGuard` ya rechaza toda `pk_` en rutas server-side; queda degradar permisos
  en la próxima limpieza de DB (requiere ventana de mantenimiento/OK).
