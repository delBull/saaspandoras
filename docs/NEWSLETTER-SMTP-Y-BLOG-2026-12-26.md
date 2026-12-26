# Newsletter por SMTP + capa de newsletter + puente con el blog (2026-12-26)

**Estado:** implementado en código y validado localmente; **pendiente de deploy**
del dashboard y de `apps/blog`.

---

## 1. Qué se construyó

### 1.1 Canal Newsletter con dos proveedores
En `/portal/<slug>/developers` → pestaña **Canales** → **Newsletter**:

- **Resend:** `apiKey` (se sigue verificando con `GET https://api.resend.com/domains`)
  y correo remitente `fromEmail` + nombre opcional.
- **SMTP:** `host`, `puerto`, seguridad (`TLS directo` 465 o `STARTTLS` 587/25),
  `usuario`, `contraseña`, `fromEmail` y nombre opcional.
  - La validación hace conexión real al SMTP, EHLO, STARTTLS/TLS y AUTH
    PLAIN/LOGIN antes de cifrar y guardar.
  - Bloqueo SSRF: rechaza hosts privados/internal (salvo opción explícita de
    pruebas locales, nunca usada por el portal); exige TLS en producción.
  - Las credenciales se guardan cifradas con `channelVaultAdapter` (AES-256-GCM
    con AAD del tenant), igual que el resto de canales.
  - Aplica también a **Verificar** y **Rotar** (rotación atómica ya existente).

### 1.2 Transporte SMTP
Archivo `packages/hermes-core/src/channels/publishers/smtp-transport.ts`:

- Sin dependencias externas (`node:net`, `node:tls`, `node:dns/promises`).
- `verifySmtpConnection`: conexión + TLS/STARTTLS + AUTH, sin enviar correo.
- `sendSmtpMessages`: envío individual por destinatario reutilizando una
  conexión autenticada; MIME `multipart/alternative` (texto + HTML), asunto
  UTF-8 codificado, neutralización de CRLF en cabeceras y dot-stuffing.
- Errores tipificados (`VALIDATION_ERROR`, `INVALID_CREDENTIALS`,
  `PROVIDER_UNAVAILABLE`, `SMTP_SECURITY_ERROR`, `PROVIDER_PAYLOAD_INVALID`).

### 1.3 Capa de newsletter (audiencia y consentimiento)
`packages/hermes-core/src/channels/publishers/newsletter-publisher.ts` y
`apps/dashboard/src/lib/newsletter/`:

- **Audiencia canónica:** sólo `email_consents` activos del tenant
  (`revoked_at is null`), sin caer a leads sin consentimiento registrado ni a
  listas de otros tenants.
- **Baja en un clic:** cada destinatario con consentimiento recibe su propio
  enlace firmado HMAC (`/api/email/unsubscribe?c=…&t=…`) y cabecera
  `List-Unsubscribe`. Si falta `EMAIL_UNSUBSCRIBE_SECRET`/`CRON_SECRET`, falla
  cerrado y no envía.
- **Envío individual** cuando hay consentimientos (un `To:` por persona, sin
  exponer la lista).
- **Registro de campañas:** tabla aditiva `newsletter_campaigns`
  (`create table if not exists` + advisory lock) con estado, proveedor,
  integración, conteos, id externo y error; idempotencia por
  `(canonical_org_id, source_key)`.

### 1.4 Puente Blog → Newsletter
- `apps/dashboard/src/lib/newsletter/blog-bridge.ts`:
  - Convierte un `blog_posts` publicado en edición de newsletter (limpia
    markdown, arma asunto, resumen/cuerpo, URL del post con UTM
    `utm_source=newsletter&utm_medium=email` y CTA «Leer el artículo completo» /
    «Read the full article»).
  - Sólo envía a suscriptores con consentimiento activo y por el canal
    Newsletter conectado del tenant; falla explícito con
    `PROVIDER_NOT_CONFIGURED` / `NO_AUDIENCE` / `ALREADY_SENT`.
  - Botón **«Enviar como newsletter»** en posts publicados de `/admin/blog`
    (server action con `resolveBlogScope`; organización fija `pandoras`).
- **Captura desde el blog:** `POST /api/newsletter/subscribe` registra la
  suscripción en `email_consents` (`source='web'`, IP y user-agent), con rate
  limit y re-suscripción explícita tras una baja. El blog (`apps/blog`) incluye
  ahora un formulario opt-in en portada y posts; el copy «sin newsletter» se
  actualizó a «newsletter sólo si tú lo pides».

## 2. Archivos principales

| Área | Archivo |
|---|---|
| Transporte SMTP | `packages/hermes-core/src/channels/publishers/smtp-transport.ts` |
| Publisher newsletter | `packages/hermes-core/src/channels/publishers/newsletter-publisher.ts` |
| Tipos de payload | `packages/hermes-core/src/channels/publishers/publisher.types.ts` |
| Validación/verificación Hub | `apps/dashboard/src/lib/platform/tenant-channels.ts` |
| UI Developer Hub | `apps/dashboard/src/app/portal/[organizationSlug]/developers/DevelopersClient.tsx` |
| Store newsletter | `apps/dashboard/src/lib/newsletter/store.ts` |
| Puente blog | `apps/dashboard/src/lib/newsletter/blog-bridge.ts` |
| Acción admin blog | `apps/dashboard/src/app/admin/blog/actions.ts` + `BlogAdminClient.tsx` |
| Suscripción pública | `apps/dashboard/src/app/api/newsletter/subscribe/route.ts` |
| Blog opt-in | `apps/blog/src/components/NewsletterForm.astro` + layouts/pages |
| API publish | `apps/dashboard/src/app/api/v1/hermes/channels/publish/route.ts` (`subject`, `ctaLabel`) |

## 3. Validación local

- `packages/hermes-core`: `smtp-transport.test.ts` (servidor SMTP falso local:
  verificación, AUTH, envío individual, anti-SSRF, TLS obligatorio, MIME) y
  `newsletter-publisher.test.ts` (baja firmada, fail-closed sin secreto,
  audiencia vacía).
- `apps/dashboard`: `tenant-channels.test.ts` (SMTP connect/verify, Resend,
  rotación, migración S'Narai), `blog-bridge.test.ts` (edición desde post,
  markdown, UTM), `api/newsletter/subscribe` (validación, rate limit, error DB).
- `tsc --noEmit` y `vercel build --prod` local: pendientes de registrar en el
  reporte de este lote.

## 4. Pendiente operativo / de deploy

- Desplegar dashboard (`apps/dashboard`) y **apps/blog** por separado.
- El tenant debe conectar su canal Newsletter (Resend o SMTP) desde Developer
  Hub; sin canal conectado el botón del blog devuelve `PROVIDER_NOT_CONFIGURED`.
- Para dominio propio/subdominio del newsletter faltan DNS/SPF/DKIM/DMARC
  (ver `docs/DOMINIO-DE-ENVIO-TENANTS.md` y
  `docs/PENDIENTES-PROSPECTOS-TENANTS-2026-12-26.md`).
- X (Twitter) sigue pendiente de decisión OAuth/scopes.
