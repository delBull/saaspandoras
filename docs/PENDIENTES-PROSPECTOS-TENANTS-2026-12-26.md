# Seguimiento de nuevos prospectos de tenants — pendientes fuera de código

Preparado el 26 dic 2026 para retomarlo cuando empecemos el seguimiento de
nuevos prospectos de tenants. Recoge lo que **no se puede cerrar solo con
código** (requiere decisión de negocio, personas, credenciales externas, fecha o
autorización humana).

> **Ya resuelto en código (no repetir como pendiente):**
> - Newsletter por **Resend y SMTP** en el Developer Hub (validación real de
>   handshake+AUTH y envío con baja firmada por destinatario), capa de
>   newsletter con consentimiento (`email_consents`) y registro de campañas.
> - Puente **Blog → Newsletter**: botón «Enviar como newsletter» en posts
>   publicados de `/admin/blog` y formulario público de suscripción en el blog
>   (`POST /api/newsletter/subscribe` → `email_consents`, `source='web'`).
> - Canales: rotación atómica, `NEEDS_REAUTH`, verificación Telegram/Instagram/Resend/SMTP,
>   cron `/api/cron/channel-health` y migración automática del Instagram legado de S'Narai.
> - Limpieza de llaves públicas `pk_` con permiso `deploy`.
> - Provisionado `DEV_ACCESS enterprise` para S'Narai en producción.

---

## Pendientes que quedan y no se pueden cerrar solo con código

### 1. X (Twitter) para tenants — decisión de OAuth y scopes
- **Qué falta:** decidir si los tenants usan la app OAuth de X de la plataforma
  o una app propia, y aprobar los scopes (lectura/escritura/media/offline).
- **Estado:** X sigue deshabilitado en el Hub; no se ofrece conexión.
- **Quién decide:** Marco / negocio. Sin esa decisión no se implementa.

### 2. Newsletter / blog — operación y contenidos que requieren persona
- **DNS y dominio de envío:** para que el newsletter salga con dominio propio o
  subdominio del tenant hay que crear/verificar registros SPF, DKIM y DMARC
  (nivel B/C de `docs/DOMINIO-DE-ENVIO-TENANTS.md`). Nivel A (alias
  `snarai@pandoras.finance`) ya está configurado para S'Narai.
- **Credenciales del canal Newsletter:** el tenant debe conectar su API key de
  Resend o su servidor SMTP (host, puerto, TLS, usuario, contraseña y correo
  remitente) desde el Developer Hub. No se inventan ni se comparten llaves.
- **Deploy de `apps/blog`:** el formulario de suscripción y los cambios de copy
  del blog viven en `apps/blog`; requiere su deploy independiente (no lo hace
  el deploy del dashboard).
- **Revisión humana de traducciones ES** de los posts EN antes de publicarlos y
  de decidir cuándo enviar cada post como newsletter (el botón es manual).
- **Política editorial:** frecuencia de envíos, criterio de selección de posts
  y quién aprueba el envío. El sistema no envía solo al publicar.

### 3. Agent testers — Fase 2, 3 y 4
- **Fase 2:** requiere 3 personas piloto con perfiles definidos (`nadia`,
  `ines`, `tom`/`arjun`) sobre Hermes, Growth, RWA y Developer Hub en staging.
  Leer reportes, triage manual, corregir bugs reales y repetir smoke.
- **Fase 3:** replay Playwright/CI depende de cerrar Fase 2.
- **Fase 4:** matriz móvil opcional; decisión de repo público/túnel temporal.
- **Quién:** usuarios piloto y Marco. No se puede avanzar sin fechas y
  disponibilidad.

### 4. Enterprise self-serve (DEV_ACCESS)
- Starter y Growth tienen checkout self-serve; **Enterprise sigue siendo venta
  asistida** (precio/contrato custom). Falta definir proceso comercial/contrato
  y, si aplica, facturación/prorrateo. Decisión de negocio.

### 5. Voz — se queda como está (Whisper)
- Decisión vigente: no se abre superficie de credenciales ElevenLabs por tenant
  ni tablas de voz propia. Sólo se retoma si negocio decide activar voz propia
  por tenant (`docs/HERMES-VOICE-TENANTS.md`, hoy especificación).

### 6. Deuda técnica aceptada 001–008
- Viven en `apps/dashboard/DOCUMENTACIÓN/Deuda Técnica Aceptada/README.md`.
  Ninguna tiene trigger cumplido todavía; no se tocan hasta que ocurra
  (3er consumer del schema, decisión Mobility/Fisio, fase 5c Audio Coach,
  fase 6 `.forge`, migración multi-gym, tests rojos preexistentes de
  `hermes-core`, provisioning duplicado, artefactos Hermes con sobre anidado).

### 7. Verificaciones humanas pendientes
- **Discord (contenido manual):** lunes 28 dic 2026 ~06:00 CDMX, verificar que
  el mensaje real incluye los botones «Abrir en Admin» y «Abrir canal» y que el
  deep link abre `/admin/launch-events?event=...` con login de wallet. También
  revisar P04 (09:00), comentario 01 (09:30), P01 (11:00) e invitación 01
  (11:30) reprogramados.
- **Smoke autenticado del Developer Hub en producción:** requiere sesión real
  de owner para recorrer llaves, webhooks, canales (incluido SMTP/Newsletter),
  A2A y facturación. Los smokes automáticos y no autenticados ya están hechos.

### 8. Cierre de S'Narai en producción (cuando se autorice deploy del pendiente)
- El código de migración automática del canal legado `tsi_snarai_instagram` y
  el soporte SMTP/Newsletter están en commits locales pendientes de deploy.
  Tras desplegar hay que disparar `/api/cron/channel-health` y verificar que la
  fila quedó cifrada en el vault; si el token de entorno está vencido, el owner
  debe rotarlo desde el Hub con un token fresco.

---

## Cómo usarlo al iniciar seguimiento de prospectos

1. Revisar esta lista en la reunión de kickoff de nuevos tenants.
2. Separar lo que bloquea onboarding (credenciales, DNS, decisión de X,
   contrato Enterprise) de lo que sólo requiere un piloto humano.
3. Asignar responsable y fecha a cada punto; no convertirlo en tarea de código
   sin la decisión correspondiente.
