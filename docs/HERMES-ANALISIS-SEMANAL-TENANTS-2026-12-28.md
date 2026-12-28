# Hermes · análisis semanal heredado a tenants (propuesta, 2026-12-28)

**Estado:** propuesta de arquitectura. No implementado.

## Objetivo

Que cada tenant reciba cada lunes el mismo tipo de análisis que hoy se hace a mano
para Pandora's/S'Narai: qué pasó en sus canales, qué funcionó, qué se quedó corto
y qué conviene hacer, **sin mezclar tenants** y sintiéndose parte de Hermes, no
un tablero externo.

## Principio de autoridad

```
Identidad de sesión/tenant → canonicalOrgId → datos propios → análisis → propuesta
```

- El tenant nunca recibe datos de otro tenant; el `canonicalOrgId` sale de
  `resolvePortalContext` o del Developer Hub autenticado, nunca del body.
- Hermes **propone**; las acciones sensibles (publicar, cambiar calendario,
  aprobar, pagar) siguen pasando por los gates existentes.
- Sin datos suficientes: `UNAVAILABLE`/`sin datos aún`, nunca 0 inventado.

## Datos que ya existen y se reutilizan

| Bloque | Fuente actual | Uso semanal |
|---|---|---|
| Embudo IG → landing → captura | `marketing_funnel_events` + `collectFunnelReport` | DMs, apertura de landing, lectura, PDF, CTA y captura por keyword/entregable |
| Contenido IG/FB/X | `content_publications`, `facebook_posts`, `x_posts`, `content_metrics`, `fb_metrics`, `x_metrics` | Publicado/programado/fallido, alcance, guardados, comentarios, retención |
| Contenido planificado | `content_calendar_items` (Content Hub) | Huecos de calendario, hooks, piezas aprobadas vs producidas |
| CRM/leads | `marketing_leads`, `hermes_whatsapp_followups`, `email_consents` | Leads nuevos, origen, seguimientos esperando respuesta |
| Newsletter | `email_sends`, `email_consents`, canal `newsletter` | Consentimientos, envíos y entregas |
| SEO/AEO/GEO | `seo_visibility_snapshots` | Salud, críticas, términos sensibles y recomendaciones |
| Canales | `tenant_social_integrations` | Estado de canales (CONNECTED/NEEDS_REAUTH) sin exponer secretos |

## Dos puertas de entrada, un solo motor

### A. In-app: conversación con Hermes en el portal

Ruta natural dentro de `/portal/<slug>` (o Developer Hub para tenants API):

- Hermes recibe un comando/pregunta determinista, por ejemplo:
  - «analiza mi semana»
  - «¿qué pasó con los DMs de EXPEDIENTE?»
  - «¿qué reel tuvo más alcance y por qué?»
- El motor no inventa: consulta el proveedor de análisis del tenant (mismos
  queries del resumen semanal), arma un **resumen estructurado** y lo presenta
  como respuesta conversacional con citas a las fuentes (`tabla · ventana`).
- Cada recomendación trae un enlace profundo al portal:
  - `/portal/<slug>/calendar` para editar/aprobar contenido
  - `/portal/<slug>/reportes?tab=embudo` para el embudo
  - `/portal/<slug>/media` para assets
- Si la pregunta requiere una acción, Hermes crea una **propuesta** y el
  usuario confirma; no ejecuta por sí solo.

### B. WhatsApp: notificación con plantilla que abre el portal

El problema de hoy: fuera de la ventana de 24 h Meta rechaza mensajes libres.
Para recordatorios y resumen semanal:

1. Plantilla aprobada (utility) con variables cortas y sin datos sensibles:
   `{{1}}` nombre del tenant, `{{2}}` estado del resumen (p. ej. «listo»),
   `{{3}}` enlace `https://dash.pandoras.finance/portal/<slug>/reportes`.
2. El botón/enlace abre el portal autenticado; el detalle vive in-app.
3. Si el tenant respondió en las últimas 24 h, se puede enviar además un
   resumen libre más rico; si no, siempre plantilla → portal.
4. Preferencias por tenant (`projects.tenantRuntimeConfig`): canal
   (`whatsapp`, `nexus`, `email`, `none`), hora local, idioma y si el resumen
   incluye embudo/SEO/contenido.

## Flujo semanal propuesto

```
lunes 06:00 CDMX
  → job por tenant activo (no por tenant en draft/suspendido)
  → genera snapshot semanal determinista (tenant-scoped)
  → si hay cambios relevantes: notifica por WhatsApp template / in-app notification
  → tenant abre portal → Hermes muestra resumen + propuestas + enlaces
  → decisiones quedan auditadas en el tenant
```

No se envía nada a un tenant sin al menos un dato medido; si no hay datos, el
estado es `sin datos esta semana` (no un resumen vacío con ceros).

## Qué debe incluir el resumen de cada tenant

1. **Estado de la semana:** piezas publicadas/programadas/fallidas por canal.
2. **Lo que funcionó:** 3 piezas con mejor señal (alcance, guardados, comentarios, retención).
3. **Dónde se cae:** embudo por entregable/keyword (DMs → landings → PDF → CTA → captura).
4. **Leads y seguimiento:** nuevos, con/sin origen, conversaciones esperando respuesta.
5. **SEO/AEO/GEO:** salud y alertas reales (sin falsos positivos).
6. **Tres propuestas concretas:** mejorar gancho, ajustar CTA, responder leads,
   publicar una pieza que falta; con enlace directo a la acción en el portal.

## Por qué no un dashboard nuevo

El tenant ya tiene Content Hub, reportes y embudo en `dash.pandoras.finance`. El
resumen semanal debe ser una **capa de lectura y conversación** encima de esos
datos, no otra pantalla con métricas duplicadas.

## Fases sugeridas

| Fase | Entregable | Dependencia |
|---|---|---|
| 0 | Contrato de snapshot semanal tenant-scoped + proveedor de datos | `resolvePortalContext` y queries actuales |
| 1 | Respuesta de Hermes in-app con enlaces profundos | Portal Hermes / Nexus |
| 2 | Plantilla WhatsApp aprobada + envío con botón al portal | Meta Business y `WHATSAPP_REMINDER_TEMPLATE_NAME` |
| 3 | Job lunes por tenant + preferencias y feature flag | `vercel.json` + portal settings |
| 4 | Developer Hub: mismo snapshot por API key con scope del tenant | `authorizeContentClient`/capabilities |

## Decisiones pendientes

- Plantilla WhatsApp que se aprobará en Meta (nombre, idioma, 3 variables).
- Si el resumen será sólo in-app o también WhatsApp por defecto para cada plan.
- Qué tenants entran primero (S'Narai y Pandora's ya tienen datos; `coffree`/`eld`
  aún no tienen contenido).
