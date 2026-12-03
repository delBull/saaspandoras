# Portales, rutas y flujo — Hermes OS vs Growth OS

Documento para no confundir dónde vive cada cosa. **Hoy hay dos consolas** que
comparten base de datos pero no responsabilidades.

---

## 1. Hermes OS — `/portal/<org>/…`

Consola del tenant. Es la puerta operativa: qué tiene, qué se conectó, qué se
publica.

| Ruta | Qué es | Fuente |
|---|---|---|
| `/portal/<org>` | Overview | control-plane |
| `/portal/<org>/demand` | campaña activa, canales, resultados | `/api/v1/hermes/demand` |
| `/portal/<org>/calendar` | **calendario editorial** (nuevo) | `content_calendar_items` |
| `/portal/<org>/media` | media studio / artefactos | `tenant_media_assets` |
| `/portal/<org>/crm` | tablero de oportunidades | `/api/v1/crm/opportunities` |
| `/portal/<org>/knowledge` | base de conocimiento | knowledge packs |
| `/portal/<org>/audience` | audiencias | identity |

## 2. Growth OS — `/growth-os/organizations/<org>/…`

Consola de go-to-market. Aquí viven campañas, misiones, pipeline y
aprobaciones. **No es otro tenant**: es la misma organización vista desde el
motor de crecimiento.

| Ruta | Qué es |
|---|---|
| `/growth-os/…/approvals` | aprobaciones pendientes (hoy: 1 real) |
| `/growth-os/…/pipeline` | pipeline comercial |
| `/growth-os/…/growth/*` | estrategia, contenido, market attack |
| `/growth-os/…/missions` | misiones del agente |
| `/growth-os/…/email` | email marketing |

## 3. Qué comparten y qué no

| Dato | Vive en | Lo ven |
|---|---|---|
| Oportunidades CRM | `crm_opportunities` | Hermes (`/crm`) y Growth (`/pipeline`) |
| Campañas | `campaigns`, `campaign_assets` | Growth (crea) · Hermes/Demand (muestra) |
| Canales conectados | `tenant_social_integrations` | Hermes (`/demand`, `/media`) |
| Calendario | `content_calendar_items` | Hermes (`/calendar`) |
| Aprobaciones | `nexus_approvals` | Growth |
| Leads | `marketing_leads` | Growth/CRM |

## 4. Flujo real (de lead a publicación)

```
IG / web
  → marketing_leads (entra el lead)
  → CRM: oportunidad (manual hoy)
  → Growth: campaña + piezas
  → Aprobaciones: humano autoriza
  → Publicación: hoy manual; API cuando el flujo esté probado
  → Medición: comentarios → DM → WhatsApp → lead
```

## 5. Estado verificado hoy (3 dic 2026)

| Punto | Estado |
|---|---|
| Integración IG registrada | `tsi_snarai_instagram` · `CONNECTED` · `@snaraibucerias` |
| Permiso de publicación IG | grant `media.publish.channel:instagram` (ACTIVE) |
| Matriz de canales | ahora lee `tenant_social_integrations` (antes era una lista fija y por eso IG salía inactivo) |
| Aprobaciones pendientes | **1** (no es un bug: sólo hay una) |
| Assets de campaña | **0** → el preview no muestra imagen porque no se generó el render; el copy sí existe |
| CRM S'Narai | **0 oportunidades**: las 12 existentes pertenecen a otra organización (`ec08b0b6…`, proyecto 186) |
| CRM error de carga | faltaba detalle en el mensaje; ahora muestra `código · motivo` para diagnosticar |

## 6. Pendientes

1. Revisar por qué `/api/v1/crm/opportunities` falla para S'Narai (con el nuevo mensaje se verá el código exacto).
2. Decidir si las 12 oportunidades de la otra organización deben migrarse o quedarse.
3. Generar assets reales de campaña (hoy el preview es un placeholder honesto).
4. Publicación por API de IG cuando haya app aprobada.

## 7. Webhook de Instagram (comentario → DM)

Diagnóstico del 3 dic 2026: el DM no llegaba porque la app **no estaba suscrita**
a la cuenta (`subscribed_apps` vacío). Se suscribió con `comments,messages`.

Pendiente de esta corrida: el token de verificación del webhook se alineó a
`INSTAGRAM_WEBHOOK_VERIFY_TOKEN`; el mismo valor debe estar en el panel de Meta
(Instagram → Webhooks) para que la verificación pase y los eventos lleguen.
