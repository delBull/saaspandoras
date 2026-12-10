# Guía del motor: qué hay, cómo se opera, qué falla

Actualizada el 8 dic 2026. Referencia única para no perdernos entre documentos.

---

## 1. El mapa en una pantalla

```text
PRODUCIR ──► APROBAR ──► PUBLICAR ──► MEDIR ──► DECIDIR
   │            │           │           │          │
banco de      /admin/     crons de    métricas   resumen
temas +       content     Vercel      IG/X/WA    de los lunes
generador
```

Y en paralelo, el embudo de personas:

```text
reel → DM → WhatsApp → correo (/c/<tenant>) → secuencia → cierre humano
```

## 2. Endpoints, con parámetros

| Endpoint | Cadencia | Parámetros útiles |
|---|---|---|
| `/api/cron/publish-content` | 10 min (19–22 CDMX) + horaria | — |
| `/api/cron/publish-x` | horaria | — |
| `/api/cron/content-draft` | diaria 08:00 CDMX | `org`, `count` (1–10), `dry=1` |
| `/api/cron/lead-sla` | 30 min | `hours` (1–168), `limit`, `minutes`, `dry=1` |
| `/api/cron/email-sequence` | horaria (ventana 9–19) | `org`, `dry=1`, `force=1` |
| `/api/cron/ig-metrics` | cada hora 19:00–00:00 CDMX (UTC `0 1-6`) + diaria 00:10 CDMX por las ventanas de 72/168 h | — |
| `/api/cron/x-metrics` | diaria 00:00 CDMX (UTC `0 6`) | — |
| `/api/cron/weekly-digest` | lunes 08:00 | `org`, `dry=1` |

Todos con `Authorization: Bearer $CRON_SECRET` o `?key=$X_BOOTSTRAP_KEY`.

## 3. Pantallas

| Ruta | Para qué |
|---|---|
| `/admin/content` | aprobar el lote (IG y X) con `approved_by` y auditoría |
| `/admin/approvals` | propuestas de agentes, depósitos, action requests |
| `/growth-os/organizations/<slug>/governance` | autonomía del tenant (preset) |
| `/portal/<slug>/messages` | plantillas de mensaje con sugerencias |
| `/portal/<slug>/conversations` | hilo de WhatsApp (sólo lectura) |
| `/portal/<slug>/settings` | datos del tenant + autonomía y remitente |
| `/c/<slug>` | captura pública de correo con consentimiento |

## 4. Rutina

**Diario (5 min)**: alertas de Telegram → si hay lead sin respuesta, contestar.

**Lunes (20 min)**:
1. Leer el resumen.
2. `/admin/content` → aprobar el lote de la semana.
3. Si X tiene menos de 14 días de cola: `/api/cron/content-draft` y aprobar.
4. Revisar `/portal/<slug>/conversations` para ver qué quedó sin responder.

## 5. Estado de cada pieza

| Pieza | Estado | Nota |
|---|---|---|
| Publicación IG / X | **funciona** | IG requiere `approved = true`; X también, desde hoy |
| Aprobación por lote | **funciona** | escribe `approved_by` y audita |
| Generador de borradores | **funciona** | 18 temas, vetos, `approved = false` |
| Alerta de lead sin respuesta | **funciona** | dedupe por `semantic_hash` |
| Runner de email | **funciona** | requiere consentimiento y secreto de baja |
| Captura de correo | **funciona** | escribe `email_consents` |
| Métricas IG / X | **funciona** | 1 y 2 filas capturadas |
| Métricas de WhatsApp | **nueva** | mediana de primera respuesta, conversaciones esperando |
| Conversaciones (bandeja) | **nueva, sólo lectura** | responder sigue en el dispatcher |
| Resumen con recomendaciones | **nuevo** | reglas deterministas, no opinión |
| Web3 / credencial | **parcial** | ver `CANALES-WEB3-ESTADO.md` |

## 6. Lo que puede fallar y cómo se ve

| Síntoma | Causa probable | Dónde mirar |
|---|---|---|
| El resumen dice "sin métricas" | las piezas no cumplen 24 h o el cron de métricas falló | `/api/cron/ig-metrics` |
| Nada se publica | piezas en `approved = false` | `/admin/content` |
| X deja de publicar | cola vacía o saldo de API | `x_posts`, respuesta 402 |
| No salen correos | 0 consentimientos o fuera de ventana | `email_consents`, `email_sends.status` |
| Baja no funciona | falta `EMAIL_UNSUBSCRIBE_SECRET` | variable en Vercel |
| Lead sin alerta | `last_action` poblado o ya alertado | `marketing_lead_events` con `sla:` |

## 7. Reglas que no se rompen

- Nada se publica sin `approved_by`.
- El generador no publica ni decide el tema.
- El correo sale sólo con consentimiento y siempre con baja.
- El agente propone; aprobar no ejecuta.
- La bandeja presenta; responder pasa por el dispatcher.
- Sin dato se dice `UNKNOWN` / `NOT_CONFIGURED`; nunca un cero falso.

## 8. Antes del deploy

```text
[ ] EMAIL_UNSUBSCRIBE_SECRET en Vercel (hecho)
[ ] content-draft, lead-sla, email-sequence en vercel.json (hecho)
[ ] compuerta de X (approved) aplicada a la base (hecho)
[ ] dry-run de content-draft
[ ] dry-run de email-sequence
[ ] lead-sla con hours=168 para el backlog
```
