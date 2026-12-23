# Pandora's · Auditoría de keywords, DMs, comentarios, medición y seguimiento (2026-12-23)

Alcance: configuración en DB, webhooks/código, publicaciones recién hechas y crons. Sin inventar pruebas no ejecutadas.

## 1. Palabras clave y entregables

| Keyword | Config DB | Entregable actual | Landing | Estado |
|---|---|---|---|---|
| `SISTEMA` | `keywords.SISTEMA = SISTEMA`, plantilla DM | Hermes · acceso | `https://pandoras.finance/es/hermes` | Configurado |
| `FILTRO` | `keywords.FILTRO = FILTRO`, plantilla DM | Growth · cómo opera el filtro | `https://pandoras.finance/es/growth#como-opera` | Configurado |
| `GROWTH` | `keywords.GROWTH = GROWTH`, plantilla DM | Growth · enfoque | `https://pandoras.finance/es/growth` | Configurado |
| `RWA` | `keywords.RWA = RWA`, plantilla DM | RWA · aplicar a due diligence | `https://pandoras.finance/es/rwa/aplicar` | Configurado |

- `captureUrl`: `https://dash.pandoras.finance/c/pandoras`.
- `commentReply`: configurado en `extra_config.community` para acuse público de comentario.
- **Cobertura (actualizado 23 dic):** los 4 lead magnets ya están en PDF público en Vercel Blob y `deliverables` apunta al PDF + `landingUrl`; las plantillas DM mandan el PDF y el enlace a la landing. Archivos fuente en `content/keywords/`.

## 2. DMs automáticos

- **Instagram:** app `Pandora's Social` tiene suscripción activa `object=instagram`, `comments` y `messages` → `https://dash.pandoras.finance/api/v1/external/instagram/webhook`.
- **Facebook:** misma app suscrita `object=page`, `feed` y `messages` → `https://dash.pandoras.finance/api/v1/external/facebook/webhook`; página `1423913487481809` vinculada a IG `17841451292642980`.
- Flujo código: comentario/DM con keyword → `social_dm_log` (dedupe) → plantilla por keyword + URL del entregable → DM/private reply.
- Historial `social_dm_log`: `instagram/comment` **20 SENT, 1 FAILED**; aún no hay eventos `facebook` registrados (no se ha probado un comentario real en FB).
- **Comentarios:** IG responde en público (`/{commentId}/replies`) y manda DM; FB ahora también responde en público (`/{commentId}/comments`) además del `private_replies`.
- **Riesgo/estado:** las credenciales IG de Pandora's derivan del page token + página vinculada (probado al publicar R01–R03); falta una prueba real de comentario FB/IG posterior a los cambios.

## 3. Publicaciones IG/FB (primeras 3)

| Canal | Pieza | URL |
|---|---|---|
| Instagram | R01 | https://www.instagram.com/reel/DhTFuNOBr7Y/ |
| Instagram | R02 | https://www.instagram.com/reel/DhTFqSNugqr/ |
| Instagram | R03 | https://www.instagram.com/reel/DhTFkgcAx1i/ |
| Facebook | FB-R01 | https://www.facebook.com/reel/2294417727783250 |
| Facebook | FB-R02 | https://www.facebook.com/reel/1814874329809955 |
| Facebook | FB-R03 | https://www.facebook.com/reel/1527032816078593 |

R04 / FB-R04 siguen en cola futura (17 ene 2027).

## 4. Medición

- **Instagram:** existe `collectIgDue` + cron `/api/cron/ig-metrics` (ventanas 24/72/168 h) que escribe `content_metrics`; `content_metrics` tiene 37 filas históricas. Las recién publicadas R01–R03 se medirán en la próxima corrida.
- **X:** `x-metrics` existe con `x_metrics`.
- **Facebook (actualizado 23 dic):** implementado `fb-metrics.ts` + tabla `fb_metrics` + cron `/api/cron/fb-metrics` (24/72/168 h); usa `views`, `likes`, `comments`, `video_insights` (plays de Reel y extra). Requiere deploy para correr en producción.
- **Semanal:** `weekly-digest` existe; revisar que incluya Facebook cuando exista métrica.

## 5. Seguimiento

- **Landing/correo:** `/c/pandoras` captura email con consentimiento; cron `email-sequence` y `growth-followups`/`lead-sla` existen.
- **WhatsApp nuevos leads:** se agregó flujo determinista de bienvenida y calificación (OPERACIÓN / ACTIVO / SOLO_INFO → rol → necesidad/consentimiento) que guarda en `hermes_lead_qualifications`.
- **Puente CRM (23 dic):** al completar la calificación se llama `registerVerticalLead` (mecanismo canónico): crea/actualiza `marketing_leads`, guarda `crm_lead_id` y, si dio correo, registra consentimiento para la secuencia. Si el CRM falla, el perfil queda en `hermes_lead_qualifications` y se registra el error.
- **IG/FB DM:** el seguimiento depende de que la persona abra la landing o de la conversación DM; no hay secuencia automática de nurturing desde el DM.

## 6. Checklist para “todo listo”

- [x] Keywords y plantillas DM configuradas en DB
- [x] Suscripciones IG comments/messages y FB feed/messages activas
- [x] Publicador IG probado con R01–R03
- [x] Publicador FB Reels probado con FB-R01–R03
- [x] Acuse público en comentarios IG
- [x] Acuse público en comentarios FB (implementado)
- [x] PDFs de los 4 lead magnets publicados en Blob y `deliverables` actualizados
- [x] Colector de métricas FB (implementado, requiere deploy)
- [x] Puente `hermes_lead_qualifications` → `marketing_leads`/email sequence
- [ ] Deploy de cambios nuevos (`publish-facebook`, `fb-metrics`, `hermes-reminders`, welcome de leads, `launches.ts`)
