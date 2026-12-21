# LinkedIn: estrategia manual y asistida

Actualizado 21 dic 2026. Cubre `launch_events`, `lib/marketing/launches.ts`,
`lib/marketing/linkedin-calendar.ts`, `scripts/launch-events.ts` y la agenda del
portal. **Deploy del dashboard:** `dpl_FzMWmKrYX3qT7L1v771EP2SsNs9F` (prebuilt,
21 dic 2026).

---

## 0. Resumen

| Qué | Estado | Evidencia |
|---|---|---|
| `kind` nuevos: `linkedin_post`, `linkedin_comment`, `linkedin_dm` | **IMPLEMENTED** | `pg_get_constraintdef` sobre `launch_events_kind_check` |
| 8 eventos dic 2026 – ene 2027 con `copy`, `action`, `target`, `checklist` | **IMPLEMENTED** | `select … from launch_events where kind like 'linkedin%'` (8 filas) |
| Aviso del cron con la **acción y el copy**, no sólo el título | **IMPLEMENTED** | `bun scripts/launch-events.ts dry 2026-12-15T14:30:00Z` |
| Resumen automático si el copy no cabe en Telegram | **IMPLEMENTED** | `fitLaunchNotice` → 347 caracteres, `summarized: true` |
| Aviso con `description` y `media` (enlace http(s) o ruta local) | **IMPLEMENTED** | `buildLaunchNotice` / `launchMedia`; `vitest` LN-01..LN-07 |
| Discord en partes ≤ 1990 con fallback a Telegram | **IMPLEMENTED** | `splitDiscordText` + `notifyTenant`; `vitest` LN-05..LN-07 |
| Agenda de sólo lectura en el portal con botón «copiar» | **IMPLEMENTED — NOT VERIFIED IN BROWSER** | `tsc` 0 errores; no se abrió una sesión de portal |
| Publicar en LinkedIn automáticamente | **NO EXISTE, POR DISEÑO** | §1 |

El sistema hace tres cosas: recuerda, entrega el copy y dice qué hacer. La cuarta
—publicar— la hace una persona desde su perfil personal.

---

## 1. Por qué manual

LinkedIn es el único canal del stack donde la automatización **no** es una
decisión de ingeniería, es una decisión de riesgo:

1. **No hay una vía estable para publicar como una persona desde fuera.** Lo que
   existe es para páginas de empresa o requiere aprobación de partner. Construir
   sobre eso es construir sobre un permiso que te pueden retirar.
2. **Automatizar comentarios e invitaciones va contra su acuerdo de usuario.** El
   canal no distingue «un cron con buen copy» de spam; la consecuencia es la
   cuenta.
3. **El activo es el perfil, no la cuenta de marca.** Un perfil personal con
   historia no se recompra. Una cuenta restringida, tampoco se recupera rápido.
4. **La firma es de una persona.** Un post escrito por un sistema y firmado por
   alguien es exactamente el género que los lectores de ese canal detectan y
   castigan.

La tentación de automatizar no era técnica: era de volumen. Se resolvió bajando
la cadencia (§3), no subiendo la automatización.

Lo que sí se automatiza, y no toca el canal:

```text
calendario (base de datos)
   ↓
cron horario  →  aviso T-24 h / T-1 h con acción + copy
   ↓
portal        →  copy con botón «copiar»
   ↓
persona publica desde su perfil  (acto humano, sin API)
   ↓
marca publicado con CLI o SQL     (acto humano, con URL)
```

---

## 2. Qué se publica

Cuatro publicaciones, dos comentarios y dos invitaciones en el primer mes. Cada
pieza se apoya en algo **ya construido y medido**; no hay contenido de
posicionamiento sin dato detrás.

### 2.1 Las cuatro publicaciones

| # | Título interno | Se apoya en | Dato que la sostiene |
|---|---|---|---|
| 01 | 79 horas de build por una bandera | el caso del costo de build | 202 deployments, **261 min** de build en pared y **79 h** de Build CPU facturadas; `--concurrency=1` en un monorepo de 26 paquetes (`docs/HN-POST-FINAL.md` §3) |
| 02 | El formulario de un campo | el embudo que captura sin fricción | `/l/<code>` → cookie de origen → `/c/<slug>` → `POST /api/v1/public/email-consent` → `email_consents`; la secuencia no duplica por `unique (consent_id, sequence, step)`; **37 de 76** leads sin origen en una base vieja |
| 03 | No automatizar LinkedIn | este mismo mecanismo | el calendario, el cron y la pantalla existen; la publicación no |
| 04 | Medir a mano y decirlo | la medición honesta | impresiones y visitas al perfil leídas a mano; sin píxel ni atribución inventada |

### 2.2 Los dos comentarios

Un comentario es más barato que un post y más difícil de hacer bien: sólo sirve
si añade algo. Por eso el evento lleva **criterio de selección** en
`payload.target`, no una URL:

- publicación de los últimos 7 días de un family office, multi-family office o
  gestor de patrimonio de EE. UU. (comentario 01) o de un fondo/administrador de
  activos (comentario 02);
- autor persona, no página de marca;
- conversación real, no sólo reacciones;
- hay algo que se puede añadir o discutir con un dato propio.

Si en 10 minutos de búsqueda no aparece una publicación que cumpla el criterio,
**el evento se salta**. Comentar por cumplir es peor que no comentar.

### 2.3 Las dos invitaciones

Nota de invitación de conexión, ≤ 200 caracteres (el límite real depende del tipo
de cuenta; 200 entran en todos los casos). Sin adjuntos, sin propuesta, sin
precio. Si la cuenta no ofrece nota, se envía sin nota.

- 01: persona con responsabilidad de inversión u operación en un family office
  con registro ADV vigente.
- 02: persona que **opera** activos (operaciones, administración de proyecto,
  reporteo), no que capta capital.

Una sola invitación por persona y por semestre. Si no acepta, no se repite.

### 2.4 Reglas del copy

No negociables, y presentes en el `checklist` de cada evento:

- Primera persona, tono sobrio, **sin vender**.
- Nada de precios, rendimientos, plusvalía, fraccionada, fideicomiso, NOM-151,
  noches ni renta.
- Nada de tracción, promesas ni superlativos.
- Sin enlaces en el cuerpo: si hace falta uno, va en el primer comentario y sólo
  si alguien lo pide.
- Si el copy no se sostiene con un dato propio, se reescribe; no se publica con
  una afirmación que no se pueda defender en los comentarios.

---

## 3. Cadencia

| Fecha (CDMX) | `kind` | Pieza | Acción |
|---|---|---|---|
| mié 16 dic 2026, 08:30 | `linkedin_post` | 01 · 79 horas de build | publicar |
| jue 17 dic 2026, 09:30 | `linkedin_comment` | 01 · reporteo multi-activo | comentar |
| mar 22 dic 2026, 10:00 | `linkedin_dm` | 01 · principal de family office | invitar |
| mié 30 dic 2026, 08:30 | `linkedin_post` | 02 · el formulario de un campo | publicar |
| mié 13 ene 2027, 08:30 | `linkedin_post` | 03 · no automatizar LinkedIn | publicar |
| jue 14 ene 2027, 09:30 | `linkedin_comment` | 02 · cambio de administrador | comentar |
| mié 20 ene 2027, 10:00 | `linkedin_dm` | 02 · operador de activos | invitar |
| mié 27 ene 2027, 08:30 | `linkedin_post` | 04 · medir a mano y decirlo | publicar |

Reglas que sostienen la cadencia:

- **Dos publicaciones al mes**, una por quincena. No tres: la tercera se nota y
  baja la calidad de las otras dos.
- **Máximo dos acciones por semana** y **nunca dos el mismo día**. El calendario
  lo hace visible; no lo impide.
- **Ventana**: martes a jueves, 08:30–10:00 CDMX. Fuera de esa ventana sólo si
  hay una razón, y la razón se escribe en `notes`.
- **Comentario antes que post** cuando el mes arranca: comentar primero da
  contexto a quien después lee.
- Si un evento se salta, **no se mueve al día siguiente**: se reagenda a la
  quincena siguiente con otro ángulo, o se descarta.

---

## 4. Cómo se mide

La medición es **manual y semanal**: diez minutos, una hoja, la misma hora.

| Métrica | De dónde sale | Frecuencia | Qué decide |
|---|---|---|---|
| Impresiones por publicación | LinkedIn, en la pieza | semanal | qué tema repetir |
| Visitas al perfil | LinkedIn, en el perfil | semanal | si el copy lleva a mirar quién escribe |
| Comentarios con sustancia | lectura del hilo | semanal | si el tema tiene conversación |
| Conversaciones que empiezan con una pregunta concreta | bandeja de LinkedIn | semanal | si el contenido atrae al perfil correcto |
| Altas con fuente identificable | tabla de leads del tenant | semanal | si el canal aporta o sólo suena |

Lo que **no** se mide, y se dice en voz alta:

- **Alcance como métrica de decisión.** No se puede verificar desde fuera y no se
  quiere defender un número que no se sostiene.
- **Leads atribuidos a LinkedIn por un píxel.** No existe ese píxel en el
  producto. Se puede medir «cuántas altas llegaron con una fuente
  identificable», no «cuántas vinieron de LinkedIn».
- **Impresiones por encima del detalle.** No hay informes de audiencia
  automatizados: la captura manual es la evidencia.

Regla de reporte, la misma del resto del sistema: **si un número no tiene una
consulta o una captura fechada detrás, no entra**. Preferimos un reporte con
huecos declarados que uno completo y falso.

`UNKNOWN` es una respuesta válida. «Subió el engagement» sin fecha ni captura,
no.

---

## 5. Qué NO se hace

- **No se publica por API ni por automatización de navegador.** Ni posts, ni
  comentarios, ni invitaciones, ni mensajes.
- **No se compran conexiones ni seguidores.** Tampoco herramientas de extracción
  masiva de perfiles.
- **No se envían mensajes en frío a cambio de una conexión.** La nota de
  invitación no es un canal de venta.
- **No se etiqueta a personas para ganar alcance**, ni se comenta en publicaciones
  ajenas sin criterio.
- **No se publica dos veces el mismo copy** ni se recicla el de otra red sin
  reescribirlo.
- **No se usa el perfil de una persona para hablar por otra.** Un perfil, una
  persona.
- **No se marca `published` sin URL.** Un evento sin `payload.published_url` es un
  evento sin evidencia de que salió.
- **No se inventan métricas del canal.** Si LinkedIn no lo dice, no está en el
  reporte.
- **No se dice nada de precios, rendimientos, plusvalía, fraccionada,
  fideicomiso, NOM-151, noches ni renta.**

---

## 6. Herencia a tenants

Regla de producto, antes que de código: **un perfil por tenant, nunca
compartido**. El perfil personal pertenece a una persona y esa persona pertenece
a una organización; dos tenants no publican desde la misma cuenta.

### 6.1 Lo que ya es multi-tenant

- `launch_events.canonical_org_id`: cada evento pertenece a una organización.
- El cron avisa con `notifyTenant(orgId, texto)`: para `pandoras` usa el webhook
  `DISCORD_WEBHOOK_PANDORAS_ALERTS` (o `DISCORD_WEBHOOK_URL` si falta) y cae a
  Telegram si Discord falla; para otros tenants usa `DISCORD_WEBHOOK_URL` y el
  mismo fallback. Filtra por organización: un evento de Pandora's no aparece en
  el canal de otro tenant.
- `markPublished` devuelve `null` si el evento no es de esa organización.
- La agenda del portal resuelve el tenant con `tryResolvePortalContext` y usa el
  `slug` del **contexto resuelto**, no el de la URL.

### 6.2 Lo que falta para que un tenant lo use sin que escribamos código

Nada de esto está implementado:

```jsonc
// projects.tenantRuntimeConfig.launches  (propuesto, no existe)
{
  "enabled": false,                  // ausencia = apagado
  "kinds": ["linkedin_post"],        // kinds que el tenant puede agendar
  "cadence": { "postsPerMonth": 2, "commentsPerMonth": 1, "invitesPerMonth": 1 },
  "timezone": "America/Mexico_City",
  "channel": "telegram",
  "profile": { "ownerId": null, "verifiedAt": null }   // quién publica
}
```

Lo que ese bloque resolvería: la cadencia (hoy depende del seed), el `orgId` por
defecto, y **la verificación de que el perfil que publica pertenece al tenant**.
Hoy `payload` no tiene ningún campo de perfil: la relación «esta cuenta es de esta
persona de esta organización» existe sólo en la cabeza del dueño.

### 6.3 Lo que no se hereda

- El **perfil del dueño**: un tenant no publica desde la cuenta de Pandora's. El
  tenant conecta su propia persona; el sistema entrega el copy a su canal
  configurado (Discord o Telegram).
- El **copy**: cada tenant escribe el suyo. El copy de este repositorio habla de
  builds y de este stack; para otro tenant no significa nada.
- Las **métricas**: no hay lectura de LinkedIn por tenant. Cada dueño lee las
  suyas.

### 6.4 Permisos

| Acción | Capacidad natural | Estado |
|---|---|---|
| Ver la agenda del tenant | sesión de portal (`organization.read`) | implementado (la pantalla filtra por contexto) |
| Crear / editar eventos | `marketing.manage` | no aplicado |
| Marcar publicado / saltado | `calendar.manage` | no aplicado: hoy es CLI/SQL |

El `canonical_org_id` se resuelve en servidor. El slug de la URL es contexto de
ruteo, nunca autoridad.

---

## 7. Cómo se opera

```bash
# cargar los 8 eventos (idempotente: la clave es (org, kind, title))
bun scripts/launch-events.ts seed-linkedin

# ver lo que viene
bun scripts/launch-events.ts list 90

# ensayar el aviso de una fecha sin enviar ni marcar nada
bun scripts/launch-events.ts dry 2026-12-15T14:30:00Z

# marcar publicado (con URL) o saltado (con motivo)
bun scripts/launch-events.ts publish "LinkedIn post 01 · 79 horas de build por una bandera" "https://www.linkedin.com/posts/…"
bun scripts/launch-events.ts skip    "LinkedIn comentario 01 · reporteo multi-activo" "sin publicación que cumpla criterio"
```

Consulta de control:

```sql
select kind,
       to_char(scheduled_at at time zone 'America/Mexico_City', 'Dy DD Mon HH24:MI') as cdmx,
       status,
       length(payload ->> 'copy') as copy_len,
       payload ->> 'action' as action
from launch_events
where canonical_org_id = 'pandoras'
order by scheduled_at;
```

### 7.1 La pantalla

`/portal/<slug>/calendar` ya existía como **calendario editorial**
(`content_calendar_items`, lo que publica la API desde la cuenta de marca). En
lugar de reemplazarla, se añadió la **agenda externa** como sección de sólo
lectura debajo, con el mismo encabezado y su propia guardia
(`tryResolvePortalContext`):

```text
/portal/<slug>/calendar
  ├── Calendario editorial        (content_calendar_items · API · cuenta de marca)
  └── Agenda externa (nueva)      (launch_events · persona · canal de terceros)
        fecha · canal · título · acción · para · copy + «copiar» · checklist
```

No se añadió entrada de navegación nueva: el ítem **Calendario** del sidebar ya
apunta a `/calendar` y se muestra con `HERMES` o `GROWTH_OS` instalado
(`PortalSidebar.tsx`). Los eventos externos no se mezclan con el calendario
editorial en una tabla ni en un cron.

---

## 8. Estado de la entrega

Corrida del 10 dic 2026.

| Claim | Evidencia | Sello | Estado |
|---|---|---|---|
| `check` de `kind` acepta los tres `kind` nuevos, sin recrear la tabla | `pg_get_constraintdef(launch_events_kind_check)` → `ARRAY['hn',…,'linkedin_post','linkedin_comment','linkedin_dm','custom']`; migración idempotente (`do $$` que sólo actúa si falta) | [NUEVO] | IMPLEMENTED |
| 8 eventos de LinkedIn cargados con `copy`, `action`, `target`, `checklist` | `select kind, cdmx, title, length(payload->>'copy')…` → 8 filas, `copy_len` 163–1176, `checklist` 7–9 | [NUEVO] | IMPLEMENTED |
| El aviso incluye acción, «para» y copy completo dentro de `<pre>` | `bun scripts/launch-events.ts dry 2026-12-15T14:30:00Z` → aviso de `linkedin_post` 01 con las cuatro secciones | [NUEVO] | IMPLEMENTED |
| Si el copy no cabe, el aviso se degrada a resumen con la ruta del portal | `fitLaunchNotice` con copy de 5 000 caracteres → 347 caracteres, `summarized: true`, conserva acción y `/portal/pandoras/calendar` | [NUEVO] | IMPLEMENTED |
| `dry` no envía ni marca | la corrida devuelve `0 enviados · 0 marcados`; `payload.notified_at` sin escribir | [NUEVO] | IMPLEMENTED |
| Agenda de sólo lectura en el portal | `LaunchAgenda` + `CopyButton`, `tsc -p apps/dashboard` sin errores en los archivos del cambio | [NUEVO] | IMPLEMENTED — NOT VERIFIED IN BROWSER (no se abrió sesión de portal) |
| Envío real por Discord/Telegram del aviso de LinkedIn | — | — | ❌ NOT VERIFIED (no se envió; `dry` sólo redacta) |
| Aviso con descripción y media; Discord parte el texto sin truncar | `bunx vitest run src/lib/marketing/__tests__/launches-notice.test.ts src/lib/marketing/__tests__/launches-window.test.ts` → 13 tests | [NUEVO] | IMPLEMENTED |
| Herencia por tenant (config, cadencia, perfil verificado, permisos) | §6.2–6.4 | [INSPECCIÓN] | SPECIFICATION ONLY |
| Publicación en LinkedIn automatizada | no existe, por diseño | — | ❌ NO EXISTE |
