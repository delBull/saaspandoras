# Calendario de lanzamientos y publicaciones externas

Actualizado el 21 dic 2026. Cubre `launch_events`, `lib/marketing/launches.ts` y
el cron `/api/cron/launches`. **Deploy del dashboard:** `dpl_FzMWmKrYX3qT7L1v771EP2SsNs9F`
(prebuilt, 21 dic 2026).

---

## 0. Qué es y qué no es

`content_publications` / `x_posts` publican **por API** en Instagram y X: el
cron toma la pieza y la sube. Ese pipeline no sirve aquí, porque en Hacker News,
Product Hunt, un directorio o una nota de prensa publica **una persona**, a mano,
en un formulario de terceros.

```text
content_publications · x_posts   →  API propia, cron publica solo
launch_events                    →  canal externo, una persona publica
                                    y el sistema solo AVISA
```

El calendario no publica nada y no marca nada como publicado por su cuenta. Su
único output es un aviso a tiempo con el checklist delante, y una pregunta al
día siguiente si nadie marcó el evento.

---

## 1. Tipos de lanzamiento y ventana

`kind` es cerrado (`check` en la tabla). La ventana es la hora de **publicar**,
no de preparar: preparar es el trabajo de los días anteriores.

| `kind` | Canal | Ventana óptima (CDMX) | Antelación de preparación | Quién publica |
|---|---|---|---|---|
| `hn` | Hacker News (text post / Show HN) | Mar–mié **06:00–08:00** (08:00–10:00 ET) | 3–7 días: cuerpo, primer comentario, 90 min libres | Cuenta **personal**, nunca marca |
| `product_hunt` | Product Hunt | **00:01** del día elegido (el día PH empieza a medianoche PT) | 2–4 semanas: hunter, assets, primer comentario, cazadores avisados | Cuenta de maker |
| `directory` | Directorios y listados (alternativeto, awesome-*, catálogos Web3) | Cualquier día laborable, **09:00–12:00** | 1 día: ficha, logo, descripción corta | Cualquiera del equipo |
| `pr` | Prensa / boletines de industria | **Mar–jue 09:00–11:00** (antes del cierre de la mañana) | 1–2 semanas: nota, portada, dato único | Operador con nombre y teléfono |
| `newsletter` | Newsletter propio o de tercero | **Mar o jue 08:00–10:00** | 1 semana: asunto, preview text, un solo CTA | Quien tenga el remitente |
| `community` | Discord / foro / subreddit | **Lun–jue 10:00–14:00** (cuando la comunidad está despierta) | 2–3 días: leer reglas, preguntar a un moderador | Miembro real de la comunidad |
| `linkedin_post` | LinkedIn · perfil personal | **Mar–jue 08:30–10:00** | 3–7 días: copy cerrado, sin enlaces | La persona dueña del perfil |
| `linkedin_comment` | LinkedIn · comentario en publicación de tercero | **Mar–jue 09:00–11:00** | 1 día: encontrar la publicación que cumpla el criterio | La persona dueña del perfil |
| `linkedin_dm` | LinkedIn · nota de invitación (≤ 200 caracteres) | **Mar–jue 10:00** | 1 día: verificar que el perfil encaja con el criterio | La persona dueña del perfil |
| `custom` | Cualquier otro canal | La que defina el evento | — | — |

Los tres `kind` de LinkedIn son **manuales por diseño**: el sistema entrega el
copy y la acción, la persona publica. Ver
`docs/LINKEDIN-ESTRATEGIA-MANUAL.md`.

Reglas que aplican a todos:

- **Una publicación por canal y por día.** Dos lanzamientos el mismo día se
  restan atención; el calendario lo hace visible, no lo impide.
- **Nada el viernes ni el fin de semana** salvo `community`, donde el fin de
  semana sí tiene tráfico.
- **Nunca el mismo día que un anuncio grande** del sector: si se detecta, el
  evento se mueve, no se solapa.

---

## 2. Modelo de datos

Tabla aditiva, creada con `create table if not exists` (sin migración de
drizzle, igual que `x_posts`):

| Columna | Tipo | Notas |
|---|---|---|
| `id` | uuid | PK, `gen_random_uuid()` |
| `canonical_org_id` | text | organización dueña del evento; **nunca** el slug que manda el cliente |
| `kind` | text | `hn`, `product_hunt`, `directory`, `pr`, `newsletter`, `community`, `linkedin_post`, `linkedin_comment`, `linkedin_dm`, `custom` |
| `title` | text | el título exacto que se va a publicar |
| `channel` | text | superficie concreta («Hacker News · text post») |
| `url` | text | URL de envío o del canal |
| `scheduled_at` | timestamptz | hora de publicación; se escribe con offset y se guarda en UTC |
| `status` | text | `planned`, `ready`, `published`, `skipped`, `failed` |
| `owner_collaborator_id` | int | referencia blanda a `nexus_collaborators(id)`, sin FK: el calendario debe poder cargarse antes que los colaboradores |
| `notes` | text | contexto para quien publica |
| `payload` | jsonb | `checklist[]`, `copy`, `action`, `target`, `description`, `media[]` / `media_url`, `portal_path`, `notified_at{}`, `published_at`, `published_url`, `source_doc` |
| `created_at` / `updated_at` | timestamptz | |

`unique (canonical_org_id, kind, title)`: la clave natural es el título exacto,
así el mismo título no puede agendarse dos veces en el mismo canal. Cargar un
seed dos veces no duplica.

```sql
select kind, status, to_char(scheduled_at at time zone 'America/Mexico_City',
       'Dy DD Mon HH24:MI') as cdmx, title
from launch_events
where canonical_org_id = 'pandoras'
order by scheduled_at;
```

---

## 3. Flujo de avisos

Cron de Vercel **cada hora**: `/api/cron/launches`, protegido con
`CRON_SECRET` (`Authorization: Bearer` o `?key=`).

```text
cada hora
  ├── T-24 h   status ∈ {planned, ready} y aún sin aviso "24h"
  ├── T-1 h    status ∈ {planned, ready} y aún sin aviso "1h"
  └── pasado   scheduled_at < ahora, sin marcar, ventana de 7 días
               → «¿Se publicó?» (re-pregunta como máximo 1 vez al día)
                    ↓
          Discord (webhook) · fallback Telegram del equipo de esa organización
                    ↓
          marcar payload.notified_at[clave] = ISO   (solo si salió)
```

Detalles que importan:

- **Canal**: para `pandoras` se usa `DISCORD_WEBHOOK_PANDORAS_ALERTS` y, si no
  está, `DISCORD_WEBHOOK_URL`; para otros tenants, `DISCORD_WEBHOOK_URL`. Si
  Discord falla o no está configurado, cae a Telegram. El aviso incluye
  `description` y `media` (enlace si es URL http(s); ruta si sólo hay archivo
  local) además de acción, «para», copy, checklist y URL del canal.
- **Límite de Discord**: el texto se convierte a markdown y se parte en
  mensajes de ≤ 1990 caracteres (`splitDiscordText`) para no cortar secciones.
  Telegram usa `fitLaunchNotice` (presupuesto 3900) y degrada el copy a resumen
  si no cabe.
- **Ventana del aviso**: `(hoursBefore / 2, hoursBefore]`. Con un cron horario
  el aviso sale exactamente una vez, y un evento cargado con 6 horas de
  antelación no dispara de golpe el aviso de 24 h.
- **Deduplicación**: `payload.notified_at` es un mapa
  `{ "24h": "...", "1h": "...", "overdue": "..." }`. Un aviso ya escrito no se
  repite aunque el cron corra las veces que haga falta. La marca se reclama de
  forma atómica **antes** de enviar (`claimNotice`); si ningún canal entrega, se
  libera (`releaseNotice`) para que el siguiente tick reintente.
- **El destinatario se filtra por organización** (`notifyTenant`), así que un
  evento de Pandora's no aparece en el canal de otro tenant.
- **Un aviso no cambia el estado.** Avisar no es publicar: `status` sigue en
  `planned` hasta que una persona lo marca.
- Si el evento ya pasó y no se marcó en 7 días, deja de preguntar. Queda en la
  tabla como `planned` con la fecha vieja: es deuda visible, no se borra.

### Ensayo en seco

```bash
curl -s "$BASE/api/cron/launches?key=$CRON_SECRET&dry=1" | jq -r '.notices[].text'
# ensayar otra fecha (solo con dry=1; en una corrida real se ignora)
curl -s "$BASE/api/cron/launches?key=$CRON_SECRET&dry=1&at=2026-12-14T13:00:00Z" | jq -r '.notices[].text'
```

`dry=1` redacta los textos y **no** envía ni marca. `at=` solo se acepta con
`dry=1`.

---

## 4. Cómo se marca publicado

Es una decisión humana; no hay automatismo. Cuatro vías, todas con
`canonical_org_id` resuelto en servidor:

**Admin (recomendada desde Discord/Telegram):** cada aviso incluye un enlace
`Abrir en Admin` a `/admin/launch-events?event=<uuid>` (botón de enlace en
Discord, link en Telegram). Abre el navegador externo del operador (Chrome si
es el predeterminado), exige sesión de wallet con permiso `marketing.manage`,
muestra copy/checklist y permite **Confirmar publicado** (con URL opcional) o
**Saltar** con una nota. Los botones de Discord son `style: 5` (link): no usan
interacciones ni autorizan por sí mismos; la autoridad se re-verifica en la
Server Action con `getNexusAuthContext` + `resolveEffectivePermissions`.

```bash
# CLI (útil para scripts y emergencias)
bun scripts/launch-events.ts publish "<uuid o título exacto>" "https://news.ycombinator.com/item?id=..."
bun scripts/launch-events.ts skip    "<uuid o título exacto>" "se movió a enero"

# listar lo que viene
bun scripts/launch-events.ts list 90
```

```ts
// API, para el día que exista la pantalla
import { markPublished } from "@/lib/marketing/launches";
await markPublished(orgId, eventId, { url: permalink });
```

```sql
-- emergencia, desde psql
update launch_events
   set status = 'published',
       payload = payload || jsonb_build_object('published_at', now(), 'published_url', '…'),
       updated_at = now()
 where canonical_org_id = 'pandoras'
   and title = 'We spent 79 CPU-hours in a week because one build flag was a workaround';
```

`markPublished` devuelve `null` si el id no pertenece a esa organización: un id
de otro tenant no actualiza nada.

---

## 5. Primer evento real

| Campo | Valor |
|---|---|
| `kind` | `hn` |
| `title` | `We spent 79 CPU-hours in a week because one build flag was a workaround` |
| `scheduled_at` | mar **15 dic 2026, 07:00 CDMX** (`2026-12-15T13:00:00Z`), centro de la ventana 06:00–08:00 CDMX |
| `channel` | Hacker News · Ask HN-style text post, campo URL vacío |
| `url` | `https://news.ycombinator.com/submit` |
| `payload.checklist` | 10 pasos de `docs/HN-POST-FINAL.md` §5 |
| `payload.source_doc` | `docs/HN-POST-FINAL.md` |

Carga: `bun scripts/launch-events.ts seed-hn` (idempotente por título).

---

## 6. Herencia a tenants

**Estado hoy: el evento vive en la organización `pandoras`, y el mecanismo ya es
multi-tenant en la lectura** —`canonical_org_id` en la tabla y `notifyTenant`
filtrando por organización—. Falta lo que hace falta para
que un tenant lo use sin que escribamos código por él. **Nada de esto está
implementado.**

### 6.1 Configuración por tenant

```jsonc
// projects.tenantRuntimeConfig.launches  (propuesto, no existe)
{
  "enabled": false,                 // ausencia = apagado
  "kinds": ["directory", "pr"],     // tipos que el tenant puede agendar
  "reminderHours": [24, 1],         // ventanas de aviso
  "timezone": "America/Mexico_City",
  "channel": "telegram",            // telegram | email | ambos
  "digestWeekday": 1                // resumen semanal (0=domingo)
}
```

Regla de herencia, la misma del resto del motor: **ausencia de configuración =
comportamiento seguro por defecto** (sin avisos, sin canales, sin eventos). No
se rellena por optimismo. Un tenant sin `launches` configurado no recibe ni un
mensaje.

Lo que hoy está cableado en código y pasaría a leerse de ahí: `REMINDER_HOURS`
(`[24, 1]`) y el `orgId` por defecto (`"pandoras"`, en el cron y en el CLI).

### 6.2 Permisos

Nada de esto está aplicado todavía; el cron usa `CRON_SECRET` y el CLI usa la
base directamente.

| Acción | Capacidad natural | Estado |
|---|---|---|
| Ver el calendario | sesión de portal del tenant | no existe pantalla |
| Crear / editar eventos | `marketing.manage` (canónica) | no aplicado |
| Reagendar y mover la ventana | `calendar.manage` (nexus-rbac) | no aplicado |
| Marcar publicado / saltado | `calendar.manage` | no aplicado |

La org del evento se resuelve en servidor (`canonicalOrgId` de la sesión), nunca
del body: el id que manda el cliente es una propuesta.

### 6.3 Entrega

- **Telegram: ya sirve.** `notifyTenantTelegram(orgSlug, text)` filtra por
  `canonical_org_id` y rol. Es lo que usa el cron. Falta decidir roles por tipo
  de evento (hoy va a todo colaborador activo con Telegram vinculado).
- **Correo: no existe.** El canal natural es `sendEmail` con
  `emailIdentity` del tenant (ver `docs/HERENCIA-A-TENANTS.md` §3). El aviso de
  24 h no debería depender de que alguien tenga el TMA abierto: un digest de
  «esto sale esta semana» los lunes 08:00 con los eventos de los próximos 7
  días es el mínimo, y usa la misma consulta que `listUpcoming`.

### 6.4 Enganche con la agenda soberana

`docs/AGENDA-SOBERANA-MULTITENANT-ROADMAP.md` define la agenda del tenant
(reuniones y bloques). Un lanzamiento externo es, para quien lo ejecuta, un
bloque de tiempo: 90 minutos de HN no son una reunión, pero ocupan la mañana.

Lo que faltaría, sin construir una agenda paralela:

```text
launch_events ──(vista de lectura)──►  agenda del tenant /nexus/agenda
                                       bloque "de preparación", no reunión
```

- Un **provider de lectura** que devuelva los `launch_events` del tenant como
  bloques de solo lectura, sin tocar `meetings` ni el calendario de reuniones.
- Nunca al revés: la agenda no escribe en `launch_events` ni cambia `status`.
- El aviso al operador sigue siendo Telegram/correo, no una notificación de
  reunión: un lanzamiento no tiene invitados ni sala.

### 6.5 Lo que no se hereda

- `content_publications` (Instagram) y `launch_events` son calendarios
  distintos: no se mezclan en una sola tabla ni comparten cron.
- Un evento de un tenant no lo ve otro, ni siquiera como «próximo lanzamiento
  del ecosistema». La vista agregada de plataforma, si algún día existe, es
  explícitamente de solo lectura y con opt-in del tenant.

---

## 7. Estado de la entrega

Corrida de verificación del 10 dic 2026 (`bun x tsc --noEmit -p apps/dashboard/tsconfig.json`:
0 errores en los archivos de este cambio; los 21 errores restantes son
preexistentes y de otros archivos).

| Claim | Evidencia | Sello | Estado |
|---|---|---|---|
| Tabla `launch_events` creada con las columnas y restricciones de §2 | `information_schema.columns` + `pg_constraint` sobre `neondb`: 13 columnas, `unique (canonical_org_id, kind, title)`, `check` de `kind` y `status` | [NUEVO] | IMPLEMENTED |
| Evento de HN cargado el 15 dic 2026 a las 07:00 CDMX (`2026-12-15 13:00:00+00`) | `select … from launch_events` | [NUEVO] | IMPLEMENTED |
| `ensureLaunchSchema`, `dueForReminder`, `markPublished`, `listUpcoming` | `lib/marketing/launches.ts` + `tsc` | [NUEVO] | IMPLEMENTED |
| Cron horario con T-24 h, T-1 h y «¿se publicó?» | `app/api/cron/launches/route.ts` ejecutado con `?dry=1` en tres fechas: un aviso por fecha, con checklist y enlace; `sent: 0` en las tres | [NUEVO] | IMPLEMENTED + WIRED (`vercel.json`, `0 * * * *`) |
| Sin credencial devuelve 401 | misma corrida sin `key` | [NUEVO] | IMPLEMENTED |
| Deduplicación por `payload.notified_at` | con `notified_at.24h` escrito, la corrida devuelve `evaluated: 0`; sin él, 1 | [NUEVO] | IMPLEMENTED |
| Aislamiento por organización | `markPublished("snarai", <id de pandoras>)` → `null`, sin escritura | [NUEVO] | IMPLEMENTED |
| Herencia a tenants (config, permisos, correo, agenda) | este documento §6 | [INSPECCIÓN] | SPECIFICATION ONLY |
| Pantalla de calendario en `/nexus` | — | — | ❌ no existe |
| Agenda externa de sólo lectura en `/portal/<slug>/calendar` | `components/marketing/LaunchAgenda.tsx` en la ruta existente; `tsc` sin errores; no verificada en navegador | [NUEVO] | IMPLEMENTED — NOT VERIFIED IN BROWSER |
