# Flujo de leads y alertas

Auditoría del ciclo completo: **entrada → fila en DB → notificación**. Objetivo: que cada lead
produzca **exactamente una** notificación accionable, sin duplicados y sin puntos ciegos.

- Repo: `/Users/Marco/orca/workspaces/saaspandoras/dulse`
- Fecha: 2026-12-12
- Método: lectura del código real (no de memoria) + verificación contra la DB de producción
  (`DATABASE_URL` de `.env.local` externo). Sin commit, sin push, sin deploy.
- No se modificó código. No se ejecutó `tsc` porque no hay archivos TS tocados (ver §9).

---

## 1. Resumen ejecutivo

Medido en producción (2026-12-12):

| Métrica | Valor |
| --- | --- |
| Leads en `marketing_leads` | **81** (81 activos, 0 borrados) |
| Leads con **alguna** evidencia de alerta (`SLA_ALERT` o `NOTIFY_TEAM`) | **7 (8.6 %)** |
| Filas `SLA_ALERT` | 5 (5 leads distintos, 0 duplicados) |
| Ejecuciones `NOTIFY_TEAM` en `growth_actions_log` | 2 |
| Avisos in-app `hermes_tenant_notifications` de tipo `LEAD` | 1 |
| Eventos `webhook_events` de tipo `lead.new` / `lead.returning` | **0** |

**Conclusión:** el problema principal hoy **no es el duplicado, es la pérdida**. 74 de 81 leads
nunca generaron alerta registrada. El único mecanismo que hoy avisa de forma consistente es el cron
`lead-sla`, y solo dentro de una ventana de 48 h.

Existe **un** duplicado real de datos (dos filas idénticas de lead) y **varias** rutas donde el
mismo lead puede producir 2–3 mensajes en canales distintos.

---

## 2. Mapa de entradas

Leyenda: `LEAD` = inserta/upserta en `marketing_leads`; `CONSENT` = inserta en `email_consents`;
`ALERTA` = notifica a una persona.

| # | Entrada | Archivo (línea) | LEAD | CONSENT | ALERTA | Tipo / destino |
|---|---|---|---|---|---|---|
| 1 | DM/comentario Instagram con palabra clave | `lib/social/instagram.ts:734` | ❌ | ❌ | ❌ | Solo responde al usuario. No hay lead ni aviso al equipo. El lead nace después, si la persona escribe por WhatsApp. |
| 2 | Captura `/c/[slug]` (form de correo) | `app/c/[slug]/CaptureForm.tsx:17` → `api/v1/public/email-consent/route.ts:107` | ❌ | ✅ | ❌ | **Cero visibilidad para el dueño.** El correo entra a la secuencia, nadie del equipo se entera. |
| 3 | Bot de Telegram del tenant | `api/v1/tenant/[tenantSlug]/telegram/webhook/route.ts:187` → `lib/telegram/tenant-bot.ts:422` | ❌ | ✅ (vía HTTP a email-consent) | ❌ | Igual que #2. |
| 4 | WhatsApp entrante (webhook simple) | `api/whatsapp/simple/route.ts:71` → `lib/whatsapp/dispatcher.ts:296` → `packages/hermes-core/src/identity/interlocutor-resolver.ts:692` | ✅ (`source='hermes_<canal>'`) | ❌ | ⚠️ parcial | Sin alerta de lead. Solo si el router baja de confianza → `HumanHandoffProtocol.triggerHandoff` (Discord del tenant). El handoff comercial (`notifySalesTeam`) **nunca se envía** (§4.6). |
| 5 | `/api/v1/public/leads/register` | `app/api/v1/public/leads/register/route.ts:139` | ✅ (upsert por email/wallet/fingerprint) | ❌ | ❌ | API key pública. Silencioso por diseño; nadie se entera. |
| 6 | `/api/v1/marketing/leads/register` | `.../marketing/leads/register/route.ts:421` | ✅ (upsert) | ❌ | ✅✅✅ | La ruta más completa y la más ruidosa: `NOTIFY_TEAM` (Discord del proyecto) + `notifyLeadCaptured` (in-app + webhook `leads` del tenant) + alerta plataforma Discord si es B2B/simulador + `lead.new` a webhooks. Ver §4.1. |
| 7 | `/api/newsletter-subscribe` | `app/api/newsletter-subscribe/route.ts:64` | ❌ (va a `newsletter_subscribers`) | ❌ | ✅ | `notifyNewsletterSubscription` → `DISCORD_WEBHOOK_WHATSAPP_LEADS`. Se repite en cada reenvío del formulario. |
| 8 | Formulario de acceso | `app/api/access-requests/route.ts:126` | ✅ (project Genesis) | ❌ | ❌ efectivo | Llama `processGrowthEvent('WAITLIST_JOIN')` (`:150`), pero `resolveGrowthAction` **no tiene rama para `WAITLIST_JOIN`** (`engine.ts:252-317`) → `actions = []` → ni email ni aviso. Documentado como “esto dispara la secuencia” (`:149`) y no la dispara. |
| 9 | Utility application (B2B) | `app/api/projects/utility-application/route.ts:215` (lead, en `after()`) y `:298` (`notifyNewApplication`) | ✅ | ❌ | ✅ | Discord `DISCORD_APPLY_WEBHOOK_URL` + webhooks `project.application_submitted`. El aviso puede salir aunque el lead falle (se crea en background). |
| 10 | Booking / agenda | `lib/scheduling/syncBookingPipeline.ts:172` | ✅ (upsert por `project_id,identity_hash`) | ❌ | ✅✅✅ | Email al lead + Telegram (tenant o founder/ops) + Discord del proyecto + SMS opcional. Es el flujo mejor cubierto. |
| 11 | Fast-lane / checkout | `api/v1/external-commerce/[projectId]/fast-lane/route.ts:88` | ✅ | ❌ | ✅ | `processGrowthEvent('LEAD_CAPTURED'\|'FAST_LANE_CHECKOUT')` → `NOTIFY_TEAM`. **Duplicado por pérdida del guard** (§4.4). |
| 12 | Portal / revenue closer | `app/api/v1/portal/leads/route.ts:79` | ✅ (insert ciego) | ❌ | ❌ | Sin dedupe y sin alerta. Reenviar el formulario con el mismo correo choca con el índice único (§5.2). |
| 13 | Hermes chat público | `app/api/v1/public/hermes/chat/route.ts:141` | ✅ (busca por fingerprint/email en 50 filas) | ❌ | ❌ | Silencioso. El `find` sobre 50 filas no escala y puede crear duplicado. |
| 14 | Portal invite (identity) | `app/api/v1/hermes/identity/route.ts:180` | ✅ (insert ciego) | ❌ | ❌ | Reinvitar al mismo correo choca con el índice único (§5.2). |
| 15 | Universal webhook / intake | `app/api/v1/hermes/intake/webhook/route.ts:124` | ✅ (con dedupe por `identityHash`) | ❌ | ❌ | Notifica al **lead** por WhatsApp (`HermesOutboundDispatcher.handleNewLeadIntake`), no al equipo. |
| 16 | Nexus KYC inject | `app/api/v1/internal/nexus/leads/inject/route.ts:141` | ✅ (409 si existe por email/phone) | ❌ | ❌ | Operación interna; sin aviso. |
| 17 | Growth OS pipeline (alta manual) | `app/api/v1/growth/pipeline/route.ts:199` | ✅ (insert ciego) | ❌ | ❌ | Lo crea un operador: la ausencia de aviso es aceptable. |
| 18 | Verificación Discord | `lib/growth/discord-lead.ts:71` | ✅ (upsert por identidad) | ❌ | ❌ | Silencioso. |
| 19 | Telemetría / widget `accessv2` | `lib/domain/telemetry-domain-service.ts:137` | ✅ (`source='unknown'`) | ❌ | ❌ | **Es el origen de los leads más recientes** (5 de 5). Ninguna alerta. |
| 20 | `syncLeadAsClient` (helper) | `actions/leads.ts:112` | ✅ solo si recibe `projectId` | ❌ | ✅ | `notifyNewLead` a Discord **aunque no cree lead** (§4.5). |
| 21 | Formulario protocolo (`/api/leads/process`) | `app/api/leads/process/route.ts:121` | ✅ (proyecto nuevo) + `clients` | ❌ | ✅ | `notifyNewLead` **dos veces**: una en la ruta (`:188`) y otra dentro de `syncLeadAsClient` (`actions/leads.ts:140`) (§4.3). |
| 22 | Sesión anónima Hermes | `packages/hermes-core/src/runtimes/session-manager.ts:15` | ✅ (`leadType='anonymous'`) | ❌ | ❌ | Un lead anónimo por sesión sin dedupe. |

---

## 3. Emisores de notificación

| Emisor | Archivo | Disparador | Destino | ¿Repetible? |
|---|---|---|---|---|
| `sendTelegramTeamMessage` | `lib/nexus/telegram-notify.ts:9` | primitiva | chat concreto, bot `TELEGRAM_TEAM_BOT_TOKEN` | sí, sin estado |
| `notifyTeamTelegram` | `:46` | varios | colaboradores `ACTIVE` con `telegram_user_id` (hoy **1**: 798431743, `SUPER_ADMIN`, org `pandoras`) | sí, sin estado |
| `notifyTenantTelegram` | `:81` | **solo `lib/marketing/launches.ts:621`** | colaboradores del `canonical_org_id` | sí — **no se usa en leads** |
| `notifyLeadCaptured` | `packages/hermes-core/src/notifications/lead-notifier.ts:60` | `marketing/leads/register:631` | in-app `hermes_tenant_notifications` (dedupe `lead:<leadId>`) + webhook `tenant_notification_channels.kind='leads'` | in-app **no** (índice único); webhook sí se salta si el in-app ya existía |
| `notificationService.notifyGrowthLead` (Discord) | `lib/notifications.ts:71` vía acción `NOTIFY_TEAM` | `LEAD_CAPTURED`, `WALLET_CONNECTED`, `BOOKING_CREATED`, `PURCHASED`, `INTENT_CONFIRMED`, `FAST_LANE_CHECKOUT` | `projects.discord_webhook_url` (o webhook global) | guard por `metadata.growth.executedActions['NOTIFY_TEAM']` + ventana 60 s en `growth_actions_log` |
| `notifyNewLead` | `lib/discord.ts:59` | `leads/process:188` y `syncLeadAsClient:140` | `DISCORD_WEBHOOK_WHATSAPP_LEADS` | **sin dedupe** |
| `notifyNewsletterSubscription` | `lib/discord.ts:164` | `newsletter-subscribe:118` | `DISCORD_WEBHOOK_WHATSAPP_LEADS` | **sin dedupe**, incluso si la fila era duplicada |
| `notifyNewApplication` | `lib/notifications.ts:51` | `utility-application:298` | `DISCORD_APPLY_WEBHOOK_URL` | sin dedupe |
| Alerta plataforma | `marketing/leads/register:646-688` | lead B2B o simulador | `DISCORD_WEBHOOK_PANDORAS_ALERTS` | **sin dedupe**, también para leads que regresan |
| `WebhookService.queueEvent('system','lead.new')` | `marketing/leads/register:602` | alta de lead | `integration_clients.callback_url` (Bull's Lab) | idempotencia no garantizada; ver §4.7 |
| Cron `lead-sla` | `app/api/cron/lead-sla/route.ts:143` | lead sin `last_action` a los N min | Telegram `SUPER_ADMIN`,`ADMIN_OPERATIONS` | **no**: `semantic_hash='sla:<leadId>'` único (verificado en DB) |
| Cron `growth-followups` | `app/api/cron/growth-followups/route.ts:67,71` | `next_step_due_at <= now()` | chat del `owner_collaborator_id` o `notifyTeamTelegram` | **sí, diario** (§4.2) |
| Cron `weekly-digest` | `app/api/cron/weekly-digest/route.ts:303` | lunes 14:00 | Telegram 4 roles + `DISCORD_WEBHOOK_NARAI_BUCERIAS` | semanal, agregado (no por lead) |
| `HumanHandoffProtocol.triggerHandoff` | `packages/hermes-core/src/human-handoff.ts:65` | confianza < 70 o petición explícita | `tenantRuntimeConfig.handoffAlertConfig` | pausa 24 h por chat (Redis o memoria) |
| `CommercialCloserService.notifySalesTeam` | `packages/hermes-core/src/revenue-closer/commercial-closer-service.ts:262` | handoff ejecutivo | **nada** (§4.6) | — |
| `sendSchedulerTelegramAlert` / `sendSchedulerNotification` | `lib/scheduling/*` | booking | tenant o founder/ops + Discord del proyecto | sin dedupe por booking (el booking sí es idempotente) |

---

## 4. Duplicados y pérdidas detectadas

### 4.1 Un lead “completo” puede generar 4 mensajes en 3 canales — **duplicado semántico**

`POST /api/v1/marketing/leads/register` con un lead B2B ejecuta, todos para el mismo `leadId`:

1. acción `NOTIFY_TEAM` → Discord `projects.discord_webhook_url` (`growth-engine/actions.ts:378`),
2. `notifyLeadCaptured` → in-app + Discord `tenant_notification_channels(kind='leads')` (`:631`),
3. alerta plataforma → `DISCORD_WEBHOOK_PANDORAS_ALERTS` (`:646`),
4. `lead.new` al webhook de integración (`:602`).

En `snarai` están configurados **los dos** canales (proyecto + tenant `leads`, URLs distintas —
verificado: `same_as_project_webhook = false`), así que un lead que entra por esta ruta para ese
tenant aterriza en **dos Discords diferentes**. Para un lead que **regresa**
(`alreadyRegistered = true`), el aviso 1 se suprime por `executedActions` pero el 3 **vuelve a
salir**.

**Arreglo propuesto (decisión, no aplicar todavía):** declarar `NOTIFY_TEAM` como *el* aviso de
lead y degradar `notifyLeadCaptured` a in-app solamente cuando el proyecto ya tenga
`discord_webhook_url`. Una línea de condición en `marketing/leads/register:630`. Requiere decisión
porque cambia a qué canal llega el aviso de tenants sin webhook propio.

### 4.2 El cron `growth-followups` avisa **todos los días** del mismo paso vencido

`growth-followups` selecciona leads con `next_step_due_at <= now()` y no escribe ningún marcador
(`route.ts:27-52`). Un lead con `next_step_due_at` en el pasado y `crm_stage` abierto recibe
Telegram **cada día a las 15:00** hasta que alguien edite el campo.

**Arreglo propuesto:** evento `marketing_lead_events` con
`semantic_hash = 'nextstep:' || lead_id || ':' || to_char(next_step_due_at,'YYYYMMDDHH24MI')`
antes de enviar, igual que `lead-sla`. Es el mismo mecanismo canónico, no uno nuevo.

### 4.3 `/api/leads/process` notifica **dos veces** el mismo formulario

La ruta llama `notifyNewLead` (`:188`) y después `syncLeadAsClient` (`:242`), que vuelve a llamar
`notifyNewLead` (`actions/leads.ts:140`) cuando no existe fila en `clients`. Mismo lead, dos
mensajes en el mismo canal Discord, con distinto nivel de detalle.

**Arreglo propuesto:** mover el aviso de `syncLeadAsClient` a un flag
(`notify?: boolean`, default `true`) y pasar `notify:false` desde `leads/process`. Cambia firma de
un helper compartido → se documenta para decisión.

### 4.4 Fast-lane **borra** el guard de idempotencia de notificaciones

`fast-lane/route.ts:77-84`, en la rama de lead existente:

```ts
.set({
  ...
  metadata: insertValues.metadata,   // ← reemplaza, no mezcla
  updatedAt: new Date()
})
```

Eso destruye `metadata.growth.executedActions`, que es el único dedupe de `NOTIFY_TEAM`
(`growth-engine/actions.ts:370`). Resultado: el siguiente evento del mismo lead **vuelve a
notificar**. Es el caso clásico “el mismo lead notificado por el webhook y por el digest”.

**Arreglo propuesto:** `metadata: { ...(existingLead.metadata as any), ...insertValues.metadata }`
y preservar `growth` explícitamente (como ya hace `marketing/leads/register:372-380`). No es una
línea trivial: hay que decidir qué campos de metadata sí se reemplazan.

### 4.5 Notificación **sin lead**: `notifyNewLead` desde `syncLeadAsClient`

`syncLeadAsClient` avisa a Discord cuando crea una fila en `clients` (`actions/leads.ts:137-150`),
independientemente de que exista o no un `marketing_leads` (solo crea lead `if (projectId)`).
Hoy `leads/process:242` y `marketing/leads/register:508` lo llaman **sin** `projectId`.

**Arreglo propuesto:** condicionar el aviso a “se creó/actualizó un lead de marketing”, no a
“se creó un cliente”.

### 4.6 `notifySalesTeam` es código muerto

```ts
// commercial-closer-service.ts:266-273
const alertChatId = process.env.HERMES_BROKER_ALERT_CHAT_ID || ...
if (alertChatId && sender?.sendTelegramAlert) { ... }
```

El único caller (`lib/whatsapp/dispatcher.ts:440`) invoca sin `sender` → la condición siempre es
falsa. **Un lead de WhatsApp con handoff ejecutivo no avisa a nadie.** Clasificación:
`IMPLEMENTED — NOT WIRED`.

### 4.7 Los webhooks de lead (`lead.new`) nunca han salido

`webhook_events` en producción: **0** filas de `lead.new` / `lead.returning` (solo 47
`gamification.event`, 24 en `failed`). Además, los crons que los procesarían
(`api/cron/dispatch-webhooks`, `api/cron/process-webhooks`) **no están en `apps/dashboard/vercel.json`**:
solo se procesan en el “fast path” de 5 eventos disparado al registrar un lead.

**Consecuencia:** el canal “Bull's Lab” no es hoy un canal de notificación de leads. Si mañana se
activa, hereda el mismo riesgo de reintento sin clave de idempotencia por `leadId`.

### 4.8 Duplicado **real de datos**: dos filas para el mismo WhatsApp

```
id 09c893cc… | project 148 | 5215…7766 | hermes_whatsapp | 2026-10-08 06:00:08.203
id 595dd0ee… | project 148 | 5215…7766 | hermes_whatsapp | 2026-10-08 06:00:08.218
```

15 ms de diferencia: el chequeo “¿ya existe?” de `interlocutor-resolver.ts:651-673` es
**check-then-insert sin transacción** y `onConflictDoNothing()` (`:707`) no tiene constraint que lo
respalde: el índice único es `(project_id, identity_hash)` y estas filas tienen `identity_hash NULL`
(NULL no colisiona en un índice único).

Dos webhooks concurrentes de Meta (dos instancias serverless) pasan el chequeo a la vez.

**Arreglo propuesto:** `identity_hash` obligatorio para capturas con teléfono
(`IdentityService.getIdentityHash(null,null,null,phone)`), o un índice único parcial
`(project_id, phone_number) WHERE phone_number IS NOT NULL AND identity_hash IS NULL`.
Es migración + backfill → **no se toca aquí**.

---

## 5. Riesgos de regresión

### 5.1 ¿Un fallo de notificación tumba la creación del lead? — **No, en general**

Revisado emisor por emisor:

| Ruta | Riesgo | Estado |
|---|---|---|
| `marketing/leads/register` | todo va dentro de `try/catch` y `notifyLeadCaptured` con `.catch()` | ✅ seguro |
| `leads/process` | `notifyNewLead` sin `await` + `try/catch` | ✅ seguro (pero ver 5.4) |
| `access-requests` / `utility-application` | `processGrowthEvent` en `try/catch` | ✅ seguro |
| `fast-lane` | `processGrowthEvent` en `try/catch` | ✅ seguro |
| booking | `Promise.allSettled` | ✅ seguro |
| `instagram.ts` | `finishEvent` con `catch` vacío; la respuesta a Meta nunca falla por la DB | ✅ seguro |
| `lead-sla` | el evento se escribe **antes** de enviar; si el envío falla, se devuelve 200 con `alerted++` igual | ⚠️ seguro para el lead, **pero pierde la alerta** (§5.3) |
| `newsletter-subscribe` | notificación en `try/catch`; DB primero | ✅ seguro |
| `tenant-bot.ts` | si `email-consent` no responde 2xx no dice “listo” | ✅ correcto |

### 5.2 Insert ciego contra índices únicos = 500 al usuario

En producción existen índices que **no están en el schema de Drizzle** (comentados en
`packages/db-core/src/schema.ts:2455-2458`):

- `marketing_leads_project_email_idx` UNIQUE `(project_id, email)`
- `leads_project_identity_idx` UNIQUE `(project_id, identity_hash)`
- `marketing_lead_events_semantic_hash_key` UNIQUE `(semantic_hash)`

Rutas que insertan sin `onConflict` ni pre-chequeo: `portal/leads:79`, `hermes/identity:180`,
`growth/pipeline:199`. Un segundo envío con el mismo correo en el mismo proyecto devuelve **500**
(“Failed to capture lead”) y el lead **no** se registra. Es una consecuencia determinista del
índice + el insert plano, **no reproducida en runtime** (no se hicieron escrituras de prueba).
Riesgo: **alto** (pérdida silenciosa para el usuario, ruido para el operador).

Además, el drift es peligroso en sí: un entorno nuevo sin esos índices haría que
`syncBookingPipeline` (`:190 onConflictDoUpdate`) falle con
*"no unique or exclusion constraint matching the ON CONFLICT specification"* — error capturado y
**solo logueado**, con lo que la cita quedaría sin lead.

**Acción propuesta:** mover esos índices al schema de Drizzle + migración aditiva (documentar, no
ejecutar en esta auditoría).

### 5.3 El cron `lead-sla` marca antes de enviar y nunca reintenta

`route.ts:81-95` inserta el evento; después envía (`:143`). Si Telegram falla (token caducado, 429,
timeout) el resultado se ignora y el evento ya existe → **esa alerta no se vuelve a intentar jamás**.
Hoy solo hay **1** destinatario (`SUPER_ADMIN`), así que si esa persona está fuera, el aviso
desaparece.

Segundo agujero de la misma ruta: la ventana `hours` (default 48, máximo 168) significa que un
lead que supere ese rango **sin** `last_action` nunca será alertado. Con 81 leads y 4 en las
últimas 48 h, esto ya está dejando fuera a la mayoría del histórico.

### 5.4 Dedupe en memoria del proceso (se pierde al reiniciar)

| Lugar | Qué se pierde |
|---|---|
| `lib/whatsapp/dispatcher.ts:77-94` (`processedMessageIds`) | reinicio/otra instancia ⇒ un reintento de Meta se procesa de nuevo (el `NonceStore` de la sesión cubre parte, no el camino completo) |
| `lib/telegram/tenant-bot.ts:328-358` (`chatBuckets`) | rate limit por proceso: en serverless no limita nada entre instancias |
| `packages/hermes-core/src/human-handoff.ts` (`inMemoryPauseStore` sin Redis) | la pausa de 24 h se cae al reiniciar ⇒ el bot puede volver a responder y volver a alertar |
| `lib/integrations/webhook-processor.ts` (reintentos) | el reintento depende de `next_retry_at` en DB — correcto — pero sin cron no se ejecuta |

Correcto por diseño (no usar como excusa): `lead-sla` (hash en DB), `notifyLeadCaptured` (índice
único), `growth_actions_log` (ventana 60 s + `metadata.growth`), `interlocutor-resolver`
(`outreachStatus` en DB).

### 5.5 Avisos que hoy no llegan a un teléfono

`notifyTenantTelegram` —que sí filtraría por tenant— **no se usa para leads**. Un tenant cuyo
operador vive en Telegram (caso `snarai`) solo recibe leads por el Discord del tenant o in-app.
Medido: `nexus_collaborators` con `telegram_user_id` = **1** (org `pandoras`), por lo que
`notifyTenantTelegram('snarai', …)` enviaría a **0** destinatarios. Aviso: la función devuelve `0`
sin error, no hay señal de que nadie lo recibió.

---

## 6. Evidencia de producción (comandos y resultado real)

`DATABASE_URL` leída del `.env.local` indicado; nunca se imprimió su valor.

```sql
-- Totales
select count(*) from marketing_leads;                                  -- 81
select count(*) from marketing_lead_events;                            -- 49
select count(*) from marketing_lead_events where type='SLA_ALERT';     -- 5
select count(distinct lead_id) from marketing_lead_events where type='SLA_ALERT'; -- 5
select count(*) from marketing_lead_events where semantic_hash like 'sla:%';      -- 5

-- Duplicados de notificación (deben salir 0 filas)
select semantic_hash, count(*) from marketing_lead_events
 where semantic_hash is not null group by 1 having count(*)>1;         -- 0 filas ✅
select lead_id, type, count(*) from marketing_lead_events
 group by 1,2 having count(*)>1;                                       -- 1 fila (VIEW_ACCESSV2, no es alerta)

-- Cobertura de alertas
with alertados as (
  select lead_id from marketing_lead_events where type='SLA_ALERT'
  union select lead_id from growth_actions_log where action_type='NOTIFY_TEAM')
select (select count(*) from marketing_leads where is_deleted=false),
       (select count(distinct lead_id) from alertados);                 -- 81 | 7

-- Duplicado real de lead
select phone_number, count(*) from marketing_leads
 where phone_number is not null group by 1 having count(*)>1;           -- 1 número | 2 filas

-- Canales
select count(*) from nexus_collaborators
 where status='ACTIVE' and telegram_user_id is not null;                -- 1
select kind, count(*) from hermes_tenant_notifications group by 1;      -- APPROVAL 6, LEAD 1
select action_type, status, count(*) from growth_actions_log group by 1,2; -- NOTIFY_TEAM/completed 2, …
select event, status, count(*) from webhook_events group by 1,2;        -- gamification.event failed 24 / pending 23; 0 de lead.*
```

Restricciones verificadas con `\d marketing_lead_events` y `pg_indexes`:
`marketing_lead_events_semantic_hash_key` UNIQUE existe → el `ON CONFLICT` de `lead-sla` es válido.

**No verificado (`NOT VERIFIED`):** variables de entorno de producción (Vercel/Railway). No hay log
de entrega de Telegram (`sendMessage` 2xx) persistido, así que “salió 1 mensaje” no es demostrable;
solo se puede demostrar “se intentó 1 vez y el evento quedó marcado”.

---

## 7. Qué falta para que el dueño esté tranquilo

1. **Un solo aviso canónico por lead.** Definir `NOTIFY_TEAM` como el aviso de lead y que
   `notifyLeadCaptured` sea in-app + canal del tenant **solo si el proyecto no tiene webhook**.
   Hoy `snarai` recibe dos Discords por el mismo evento.
2. **Que TODAS las entradas avisen.** Prioridad por volumen real:
   telemetría/widget (`telemetry-domain-service.ts:137`, origen de los 5 leads más recientes),
   WhatsApp entrante (`interlocutor-resolver.ts:692`), `/c/[slug]` y Telegram (hoy ni siquiera
   crean lead), `public/leads/register`, `portal/leads`, `hermes/chat`, `discord-lead`.
   Mínimo: un único helper `notifyLeadCaptured(...)` invocado justo después de cada insert.
3. **Enlace al lead en cada mensaje.** `NOTIFY_TEAM` manda
   `/admin/dashboard?tab=marketing&subtab=growth-os` (sin `leadId`); `lead-sla` manda
   `https://dash.pandoras.finance/nexus` (sin `leadId`). Debe ser
   `/growth-os?...&lead=<id>` o equivalente real, y verificar que esa ruta abra el lead.
4. **Sin spam.** `growth-followups` (diario sobre el mismo paso vencido) es el spam más probable;
   segundo, la alerta plataforma en leads que regresan.
5. **Nada de avisos sin lead.** `syncLeadAsClient` hoy puede avisar sin `marketing_leads`.
6. **Un destinatario de respaldo.** `notifyTeamTelegram` con 1 solo colaborador y `lead-sla` sin
   reintento: si esa persona está fuera, el lead se enfría en silencio.
7. **Decidir la ventana del SLA.** 48 h deja fuera al histórico; si el dueño quiere “nunca se
   pierde un lead”, hace falta backfill/ventana mayor y un `limit` por corrida mayor a 5.
8. **Índices en el schema, no solo en la DB.** Sin eso, el próximo entorno pierde el dedupe y la
   idempotencia del booking.

---

## 8. Estado por afirmación

| Claim | Evidencia | Sello | Estado |
|---|---|---|---|
| 22 entradas mapeadas en código | rutas y líneas de §2 | [INSPECCIÓN] | ✅ documentado |
| `marketing/leads/register` notifica por 3 canales | `route.ts:602,631,646` + `actions.ts:378` | [INSPECCIÓN] | ✅ `IMPLEMENTED + WIRED` |
| `notifySalesTeam` nunca envía | `commercial-closer-service.ts:267` + `dispatcher.ts:440` | [INSPECCIÓN] | 🟡 `IMPLEMENTED — NOT WIRED` |
| `WAITLIST_JOIN` no dispara acciones | `engine.ts:252-317` sin rama; `types.ts:33` define el evento | [INSPECCIÓN] | 🟡 `IMPLEMENTED — NOT WIRED` |
| SLA sin duplicados | 5 eventos / 5 leads / 0 hash repetido | [INSPECCIÓN] | ✅ verificado en DB |
| 2 leads duplicados por WhatsApp | 2 filas, 15 ms, `identity_hash NULL` | [INSPECCIÓN] | ❌ defecto real |
| Fast-lane borra `metadata.growth` | `fast-lane/route.ts:82` | [INSPECCIÓN] | ❌ defecto real (no reproducido en runtime) |
| `lead.new` nunca salió | `webhook_events` = 0 | [INSPECCIÓN] | ⚠️ canal inactivo |
| Dedupe en memoria (WhatsApp/Telegram/handoff) | `dispatcher.ts:77`, `tenant-bot.ts:328`, `human-handoff.ts:86` | [INSPECCIÓN] | ⚠️ riesgo aceptado, documentado |
| Entrega efectiva de Telegram | sin log de 2xx | — | `NOT VERIFIED` |

---

## 9. Cambios aplicados

**Ninguno.** No se encontró un duplicado de arreglo trivial de una línea que no cambiara semántica:

- §4.2 exige escribir un marcador nuevo (no una línea).
- §4.3/4.4/4.5 cambian firmas o semántica de metadata.
- §4.8 exige migración + backfill.

Todo queda documentado para decisión. No se tocó ningún archivo `.ts`, por lo que `bun x tsc
--noEmit` **no aplica** a esta entrega; el único archivo creado es este documento (`.md`).

Si se aprueba el orden, la secuencia de menor riesgo es: **§4.2 → §4.4 → §7.3 (enlace con leadId)
→ §7.2 (cobertura de entradas) → §5.2 (índices al schema) → §4.8**.

---

## 10. Arreglos de la pérdida de alertas (2026-12-12, misma sesión)

Objetivo: **que la alerta no se pierda**. Un cambio a la vez, con test que falla si el arreglo
desaparece. Sin commit, sin push, sin deploy, sin escribir en la DB de producción.

### 10.1 Estado por punto

| # | Punto | Estado | Evidencia |
|---|---|---|---|
| 1 | `lead-sla` marcar después de enviar | ✅ **hecho** | `apps/dashboard/src/app/api/cron/lead-sla/route.ts:137-169` + `.../lead-sla/__tests__/route.test.ts` (2 tests) |
| 2 | `WAITLIST_JOIN` con rama en el motor | ✅ **hecho** (motor) / ❌ **bloqueado** el extremo a extremo | `.../growth-engine/engine.ts:253-268` + `.../growth-engine/__tests__/waitlist-join.test.ts` (3 tests) · bloqueo en §10.3 |
| 3 | `notifySalesTeam` sin `sender` | ✅ **cableado** (no eliminado) | `apps/dashboard/src/lib/nexus/broker-alert.ts` + `dispatcher.ts:440` + `.../nexus/__tests__/broker-alert.test.ts` (3 tests) |
| 4 | `fast-lane` reemplazaba `metadata` | ✅ **hecho** | `.../external-commerce/[projectId]/fast-lane/route.ts:78-105` + `__tests__/route.test.ts` |
| 5 | `growth-followups` avisaba a diario | ✅ **hecho** | `.../cron/growth-followups/route.ts` + `lib/marketing/followup-marker.ts` + `__tests__/route.test.ts` (7 tests) |
| 6 | `register` con 4 mensajes | ✅ **hecho** (1 aviso al equipo) | `.../marketing/leads/register/route.ts:631-676` + `__tests__/team-notice.test.ts` (3 tests) + `packages/hermes-core/src/notifications/lead-notifier.ts` |
| 7 | `snarai` con dos Discords | ✅ **hecho en código** / ⚠️ fila de config redundante | §10.6 |
| 8 | Índices únicos al schema de Drizzle | ✅ **hecho en schema** / ⏳ migración aditiva no generada | `packages/db-core/src/schema.ts` (§10.7) |

### 10.2 Orden de las operaciones (punto 1)

`lead-sla` escribía `SLA_ALERT` y **después** enviaba; el resultado del envío se ignoraba. Ahora:

1. `notifyTeamTelegram(...)` → devuelve cuántos mensajes salieron con **2xx real**.
2. Si `delivered <= 0`: se incrementa `failed`, **no se escribe el evento** y el lead sigue siendo
   candidato (se reintenta en la corrida siguiente).
3. Si `delivered > 0`: se inserta `marketing_lead_events` con `semantic_hash = 'sla:<leadId>'` y
   `on conflict do nothing`.

Respuesta del cron: `{ ok, candidates, alerted, skipped, failed, minutes, hours }`.

Coste asumido y documentado en el código: dos corridas **simultáneas** pueden enviar dos veces
(ventana entre envío e insert). Se prefiere un duplicado ocasional a perder el aviso, que es el
fallo que hoy deja 74 de 81 leads sin evidencia.

Los tests fallan si se vuelve al orden antiguo: con envío fallido exigen que **no** exista el
`insert into marketing_lead_events`, y con envío exitoso exigen el orden `['send','insert']`.

### 10.3 `WAITLIST_JOIN` — rama añadida y bloqueo real de la entrada

Rama nueva en `resolveGrowthAction` (`engine.ts`, antes del `switch` de embudo):

```
case 'WAITLIST_JOIN': nextState = 'AWARE'; actions = ['NOTIFY_TEAM'];
```

Reutiliza el aviso canónico (`NOTIFY_TEAM` → `growth_actions_log` + `metadata.growth.executedActions`),
no crea un segundo camino y **no** enciende la secuencia de correo (el comentario de
`access-requests:149` decía que la disparaba; nunca lo hizo y este cambio no lo simula).
Un lead ya `HOT` no se degrada (lo valida `ALLOWED_TRANSITIONS`).

Además, `notifyGrowthLead` (`lib/notifications.ts:79-95`) ahora incluye `🆔 Lead: <id>` en el
mensaje: sin eso el aviso no identificaba el registro. Test: `src/lib/__tests__/notifications.test.ts`.

**Bloqueo (no arreglado a propósito):** `/api/access-requests` crea el lead con
`GENESIS_PROJECT_ID = 1` (`route.ts:16`) y **el proyecto 1 no existe en la base**:

```sql
select count(*), min(id), max(id) from projects;   -- 7 | 17 | 186
select id, slug from projects where id in (1,17);  -- sólo 17 snarai
```

El insert de `marketing_leads` viola la FK `project_id → projects.id`, lo lanza, y el `try/catch`
“no bloqueante” de la ruta (`:162-164`) lo deja en el log: el formulario de acceso **no crea lead**
ni con la rama nueva. Elegir qué proyecto es “Genesis” es una decisión de tenancy: **no se inventa**
aquí. Cuando se decida, la rama nueva ya avisará sin más cambios.

### 10.4 `notifySalesTeam` — cableado, no eliminado (punto 3)

Evidencia de que era código muerto: sus dos únicos callers lo invocaban sin `sender`
(`lib/whatsapp/dispatcher.ts:440`, `packages/shared/src/marketing/bot-engine.ts:143`) y la función
sólo envía si `sender?.sendTelegramAlert` existe.

`packages/shared` → `generateBotResponse` **no tiene callers** en el monorepo (`grep` vacío): ese
caller es código muerto y no se tocó. El camino real es el intake de WhatsApp del dashboard, y ahí
sí se cableó:

- `apps/dashboard/src/lib/nexus/broker-alert.ts` inyecta `sendTelegramTeamMessage` (primitivo ya
  existente, que devuelve el 2xx real).
- `dispatcher.ts` llama `notifyBrokerHandoff(...)`.

Clasificación: **IMPLEMENTED + WIRED**, destino **`NOT_CONFIGURED`** hasta que exista
`HERMES_BROKER_ALERT_CHAT_ID` o `TELEGRAM_ADMIN_CHAT_ID` (no están en el `.env.local` disponible;
las variables de Vercel no son verificables desde aquí → `NOT VERIFIED`). Sin chat configurado no
se inventa destinatario: no envía.

Tests: envía con chat configurado; **no** envía sin `sender` (control negativo del defecto); no
inventa destinatario sin configuración.

### 10.5 `fast-lane` — merge de metadata (punto 4)

`metadata: insertValues.metadata` (reemplazo) → merge con la metadata previa y `growth` preservado
explícitamente. El test captura el `.set()` real de la ruta y exige que
`metadata.growth.executedActions.NOTIFY_TEAM` sobreviva, que el patch de fast-lane se aplique
(`fastLane`, `amountTarget`) y que las claves ajenas no se pierdan.

### 10.6 Un solo aviso al equipo (puntos 6 y 7)

Regla aplicada en `/api/v1/marketing/leads/register` (la ruta más ruidosa):

| Emisor | Antes | Ahora |
|---|---|---|
| `NOTIFY_TEAM` (Growth Engine → `projects.discord_webhook_url`, fallback global) | 1 mensaje | **se conserva: es *el* aviso de lead** |
| `notifyLeadCaptured` → in-app `hermes_tenant_notifications` | 1 fila | **se conserva** (registro/evidencia, no es un mensaje) |
| `notifyLeadCaptured` → canal `tenant_notification_channels(kind='leads')` | 1 mensaje | **se retira cuando el proyecto ya tiene webhook propio** (`notifyChannelWebhook: false`). Sin webhook de proyecto se mantiene: es el único aviso |
| Alerta plataforma `DISCORD_WEBHOOK_PANDORAS_ALERTS` | para B2B/simulador | **se conserva sólo si el lead es del simulador o si el proyecto no tiene webhook** (si no, era el tercer mensaje del mismo lead) |
| `WebhookService.queueEvent('lead.new')` (Bull's Lab) | 1 evento | **intacto**: es integración de otro flujo, no un aviso al equipo |

Implementación: `LeadCapturedNoticeInput.notifyChannelWebhook?: boolean` (default `true`, así los
callers y tests existentes no cambian).

**`snarai` (punto 7).** Configuración real (verificada en `tenant_notification_channels` y
`projects`):

| Destino | URL (prefijo) | Uso |
|---|---|---|
| `projects.discord_webhook_url` (proyecto 17) | `…/1441506486898393170/…` | **el que se conserva** |
| `tenant_notification_channels(canonical_org_id='snarai', kind='leads')` | `…/1485190121455091734/…` | **deja de recibir leads** (queda como dato redundante) |
| `tenant_notification_channels(kind='approvals')` | `…/1485190121455091734/…` | **intacto** (otro flujo: aprobaciones) |

Se conserva el webhook del proyecto porque es el canal que ya usa el aviso canónico
(`NOTIFY_TEAM`) y el único que conoce el proyecto; el canal del tenant queda in-app. El cambio es
**código**, no datos: no se ejecutó ningún `update`. Si se prefiere el canal del tenant, la
alternativa reversible es desactivar esa fila (no ejecutado):

```sql
-- opcional, no ejecutado
update tenant_notification_channels set enabled = false
 where canonical_org_id = 'snarai' and kind = 'leads';
```

### 10.7 `growth-followups` — un aviso por lead y día (punto 5)

`marketing_lead_events` con `semantic_hash = 'followup:<leadId>:<YYYY-MM-DD>'` (día UTC, 56
caracteres < `varchar(64)`), reutilizando el índice único que ya existe. Flujo: consultar vencidos →
consultar marcadores del día → enviar → **escribir el marcador sólo si hubo entrega** → `on conflict
do nothing` (si otra corrida ganó, cuenta como `skipped`).

Efecto: el mismo paso vencido avisa **una vez al día**, no en cada corrida; y si no hay entrega se
reintenta en la siguiente del mismo día. Helpers en `apps/dashboard/src/lib/marketing/followup-marker.ts`.

### 10.8 Índices únicos al schema de Drizzle (punto 8)

Verificado en producción (`pg_indexes`):

```
marketing_leads_project_email_idx      UNIQUE (project_id, email)
leads_project_identity_idx             UNIQUE (project_id, identity_hash)   -- ¡el comentario decía otro nombre!
marketing_leads_is_deleted_idx         INDEX  (is_deleted)
marketing_lead_events_semantic_hash_key UNIQUE CONSTRAINT (semantic_hash)
```

Añadidos a `packages/db-core/src/schema.ts` con **los nombres reales** (`marketingLeads` extras y
`semanticHash.unique("marketing_lead_events_semantic_hash_key")`). El bloque comentado usaba
`marketing_leads_project_identity_idx`, que **no** es el nombre de la base: descomentarlo habría
creado un índice duplicado con otro nombre.

No se generó ni aplicó migración (el journal de `apps/dashboard/drizzle` está desalineado: termina
en `idx 94` y existen archivos hasta `0139`; generar ahora produciría un diff enorme y destructivo).
SQL aditivo e idempotente para un entorno nuevo, **no ejecutado**:

```sql
create unique index if not exists marketing_leads_project_email_idx on marketing_leads (project_id, email);
create unique index if not exists leads_project_identity_idx on marketing_leads (project_id, identity_hash);
create index if not exists marketing_leads_is_deleted_idx on marketing_leads (is_deleted);
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'marketing_lead_events_semantic_hash_key') then
    alter table marketing_lead_events
      add constraint marketing_lead_events_semantic_hash_key unique (semantic_hash);
  end if;
end $$;
```

Antes de aplicarlo en un entorno con datos hay que comprobar duplicados (hoy: 0 en producción).

### 10.9 Verificación ejecutada

```text
bun x tsc --noEmit -p apps/dashboard/tsconfig.json
  → 21 errores, todos preexistentes (NexusLoginGate, CustomSwap, TokenRoutes,
    packages/shared/dist, .next/types, scripts/upload-tenant-media.ts).
    21 errores también con los cambios en stash ⇒ 0 errores nuevos.

bunx vitest run (apps/dashboard, suites tocadas: lead-sla, growth-followups, fast-lane,
register, growth-engine, broker-alert, notifications)
  → 7 archivos, 20 tests, 0 fallos.

bunx vitest run src/notifications (packages/hermes-core)
  → 3 archivos, 18 tests, 0 fallos.

bunx vitest run src/app/api/cron src/app/api/v1/marketing src/app/api/v1/external-commerce \
  src/lib/marketing src/lib/nexus
  → 24/25 archivos OK; falla nexus-rbac-academy (2 tests) también con los cambios en stash
    ⇒ preexistente, no relacionado.
```

Estado de `marketing_lead_events` (producción, sólo lectura):

```
type                | filas      total 49 · sla 5 · followup 0 · hashes duplicados 0
leads 81 · con evidencia de alerta 7
```

Sin cambios antes/después: esta sesión **no escribió** en la base (los crons no se ejecutaron contra
producción; correrlos enviaría mensajes reales de Telegram).

### 10.10 Qué queda fuera (documentado, no ejecutado)

1. **Project Genesis** (§10.3): decidir el proyecto real del formulario de acceso. Sin eso,
   `WAITLIST_JOIN` no llega ni a la rama nueva.
2. **Ventana del SLA** (`hours` 48, `limit` 5): deja fuera el histórico; backfill es decisión.
3. **`notifyTenantTelegram`** sigue sin usarse en leads (1 colaborador con Telegram hoy).
4. **`lead.new` / `lead.returning`**: los crons de webhooks no están en `vercel.json`.
5. **Duplicado real de WhatsApp** (§4.8): migración + backfill de `identity_hash`.
6. **`/api/leads/process`** notifica dos veces (§4.3): cambia firma de `syncLeadAsClient`.
7. **`packages/shared/src/marketing/bot-engine.ts`**: código muerto (`generateBotResponse` sin
   callers); su llamada a `notifySalesTeam` también quedó sin `sender`.

