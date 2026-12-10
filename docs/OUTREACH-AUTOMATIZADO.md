# Contacto automatizado con aprobación de un clic

Estado: **IMPLEMENTED + WIRED en el repositorio, NOT DEPLOYED.** Nada se ha
enviado, nada se ha desplegado. La tabla existe en la base; hoy está vacía a
propósito (ver §8).

Fecha: 10 dic 2026 · Ámbito: `apps/dashboard` · Fuente de las plantillas:
`docs/PROSPECCION-PRIMER-CONTACTO.md`.

---

## 0. Qué cambia

Antes: la bandeja de prospectos se llenaba sola y el primer contacto era manual,
uno por uno, copiando el mensaje de un documento.

Ahora: el sistema **prepara** la propuesta de cada prospecto (mensaje, asunto,
calidad) y un humano la aprueba en **un clic**. Ese clic envía. No hay envío sin
clic, ni seguimiento automático, ni segundo correo.

```text
nexus_prospects (NEW/APPROVED)
        │
        │  cron diario · POST /api/cron/outreach-proposals
        ▼
lib/outreach/composer.ts
  · plantilla por puerta (o neutra)
  · hecho verificado sólo con columnas de la fila
  · quality_score 0–100
        │  insert (draft) · unique (org, prospecto, canal)
        ▼
outreach_proposals  ──────────────►  /admin/outreach
        │                              (cuerpo editable,
        │                               calidad, Aprobar/Rechazar)
        │  un clic · POST /api/v1/admin/outreach/[id]
        ▼
claim transaccional  draft → approved   (sólo uno gana)
        │
        ├── sendEmail(from = emailIdentity del tenant)
        │        ├── 2xx  → status='sent', sent_at, provider_id
        │        └── error → status='failed', error
        │
        └── marketing_lead_events tipo OUTREACH_SENT (si hay lead con ese correo)
```

---

## 1. Piezas

| Pieza | Archivo | Qué hace |
| --- | --- | --- |
| Plantillas + composer + calidad | `apps/dashboard/src/lib/outreach/composer.ts` | Arma asunto y cuerpo desde las plantillas del documento; calcula `quality_score`; **no envía** |
| Repositorio y esquema | `apps/dashboard/src/lib/outreach/repo.ts` | `create table if not exists`, candidatos, insert idempotente, claim, marcar enviada/fallida, conteos |
| Cron de propuestas | `apps/dashboard/src/app/api/cron/outreach-proposals/route.ts` | Crea `draft` para `NEW`/`APPROVED` sin propuesta. Nunca envía. `sent: 0` explícito en la respuesta |
| Aprobación de un clic | `apps/dashboard/src/app/api/v1/admin/outreach/[id]/route.ts` | Identidad + `marketing.manage`, claim transaccional, `sendEmail`, evento de lead |
| Pantalla | `apps/dashboard/src/app/admin/outreach/page.tsx` + `OutreachClient.tsx` | Cuerpo editable, calidad, un botón por propuesta |
| Cabecera del portal | `apps/dashboard/src/app/portal/[organizationSlug]/prospects/page.tsx` | total, con correo, calidad media, por puerta, enviados/aprobados/pendientes |
| Cron registrado | `apps/dashboard/vercel.json` | `45 14 * * *` UTC, después de `/api/cron/prospects` (14:30) |
| Verificación en seco | `apps/dashboard/scripts/verify-outreach-dry-run.ts` | Compone + inserta + aprueba dentro de una transacción que se revierte |

### Tabla `outreach_proposals`

Aditiva, `create table if not exists`. No toca `nexus_prospects` ni ninguna otra
tabla. `prospect_id` es **referencia lógica** (sin FK): si la bandeja limpia
filas, la propuesta sobrevive como registro de lo que se propuso y quién lo
aprobó.

```text
id uuid pk · canonical_org_id text · prospect_id uuid
channel text ('email'|'whatsapp') · to_email · subject · body
status text ('draft'|'approved'|'sent'|'rejected'|'failed')
approved_by · approved_at · sent_at · provider_id · error
quality_score int · created_at timestamptz
unique (canonical_org_id, prospect_id, channel)
```

---

## 2. `quality_score` (0–100)

Lo que hace enviable un mensaje, no lo que hace probable una compra.

| Señal | Puntos | De dónde sale |
| --- | ---: | --- |
| Correo verificado | +30 | `nexus_prospects.email_status = 'verified'` |
| Persona con cargo | +20 | `person_name` **y** `role` |
| Empresa con fuente citable | +20 | `company` + `source_url` + (`source_title` o `publisher`) |
| Puerta asignada | +15 | `door` en `CONSOLIDATOR · BROKER · PATIENT_CAPITAL · SOVEREIGN · MX_FAMILY` |
| Confianza del extractor | 0–15 | `round(confidence × 15 / 100)`, acotado |

Totales por señal en la respuesta del composer (`quality.signals`) y los huecos
en `quality.gaps` («correo sin verificar», «sin puerta asignada», …). La pantalla
pinta el número; no lo recalcula.

Nota honesta sobre la base actual: los dos únicos prospectos con correo están en
`email_status = 'unverified'`, así que **no** reciben los 30 puntos aunque el
documento verifique el buzón a mano. Corregir `email_status` es un cambio de
dato del operador, no de código; mientras no se haga, la calidad lo refleja.

---

## 3. Reglas duras

1. **Sin correo no hay propuesta.** El composer devuelve `MISSING_EMAIL`
   (o `INVALID_EMAIL` si el buzón no tiene forma válida) y el cron lo cuenta
   aparte. No se escribe a un buzón supuesto: quema el dominio y el contacto.
2. **Un mensaje por prospecto y canal.** Lo garantiza
   `unique (canonical_org_id, prospect_id, channel)`, no la UI. Además el cron
   excluye prospectos cuya **empresa** ya tiene propuesta en la organización,
   porque la bandeja real trae la misma persona en dos listas.
3. **Un mensaje por empresa.** La exclusión anterior es la que lo cumple para las
   filas existentes. Si dos filas de la misma empresa entran en la misma corrida,
   la deduplicación es por consulta: el `unique` no cubre la empresa.
4. **Sin seguimiento automático.** No hay secuencia, ni reenvío, ni «segundo
   toque». Una propuesta, una decisión.
5. **Baja visible.** Todo cuerpo lleva la línea del documento («responda "baja"…
   / reply "baja"»). Quien pide baja se marca `REJECTED` a mano en
   `nexus_prospects`: **no hay automatización de la baja** (§8).
6. **Sin adjuntos y sin cifras.** Las plantillas no adjuntan nada y no prometen
   importe, plazo, estructura ni terceros. Si el operador edita el cuerpo, esa
   responsabilidad es suya y queda con su nombre en `approved_by`.
7. **Un clic = un envío, irreversible.** `draft → approved` es un
   `update … where status = 'draft' returning` dentro de una transacción. Dos
   clics simultáneos no pueden ganar los dos; el segundo recibe `409` con el
   estado real.
8. **Sin identidad no hay aprobación.** `approved_by` es el actor resuelto en
   servidor (`auth.email` o wallet), nunca un campo del cuerpo. Sin identidad o
   sin `marketing.manage`, `401/403`.
9. **Un fallo no se disfraza.** Error del proveedor → `failed` + `error`
   visible. Proceso que muere entre `approved` y el envío → fila `approved` con
   `sent_at` NULL, visible como «aprobada · sin envío confirmado». No se
   reintenta sola (evita duplicados) y hoy **no** hay botón de reintento.
10. **Fin de semana, cerrado.** Sábado y domingo (en `America/Mexico_City`) el
    cron no prepara propuestas —responde `{ ok: true, skipped: 'WEEKEND' }`— y
    aprobar no envía: el endpoint responde `409 WEEKEND_HOLD` («se enviará el
    lunes») y la propuesta sigue en `draft`. Un correo institucional en domingo
    delata automatización. Se abre por tenant en
    `projects.tenantRuntimeConfig.outreach.allowWeekend` (default `false`:
    no configurar nunca autoriza). Rechazar no se bloquea: no escribe a nadie.

---

## 4. Qué automatiza y qué no

| Etapa | Automático | Nota |
| --- | --- | --- |
| Recolectar prospectos | Sí (existente) | `/api/cron/prospects` |
| Asignar puerta | **No** | La decide el operador; sin puerta se usa la plantilla neutra y se pierden 15 puntos |
| Verificar correo | **No** | `email_status` lo escribe el operador tras verificar en la fuente |
| Redactar propuesta + calidad | Sí | `lib/outreach/composer.ts` |
| Decidir | **No** | Un clic humano en `/admin/outreach` |
| Enviar | Sí, tras el clic | `sendEmail` con `emailIdentity` del tenant |
| Registrar el evento de lead | Sí, best-effort reportado | `marketing_lead_events` tipo `OUTREACH_SENT` |
| Seguimiento / recordatorio | **No** | Regla dura §3.4 |
| Baja / rebote | **No** | Falta webhook de rebotes y bandeja de respuestas (§8) |
| Cambiar `nexus_prospects.status` a `CONTACTED` | **No** | Hoy la propuesta vive en su tabla; el estado del prospecto no se toca |

---

## 5. Clasificación de la entrega

| Elemento | Clase |
| --- | --- |
| Tabla `outreach_proposals` + esquema aditivo | ✅ IMPLEMENTED + WIRED (creada en la base, verificada con `\d`) |
| Composer + `quality_score` | ✅ IMPLEMENTED + WIRED (21 pruebas) |
| Cron de propuestas | ✅ IMPLEMENTED + WIRED (registrado en `vercel.json`; **sin desplegar**) |
| Aprobación + envío de un clic | ✅ IMPLEMENTED + WIRED en código; el envío real **no se ha ejercitado** (§8) |
| Pantalla `/admin/outreach` | ✅ IMPLEMENTED + WIRED (no abierta en navegador en esta sesión) |
| Cabecera de calidad y alcance en el portal | ✅ IMPLEMENTED + WIRED (no abierta en navegador en esta sesión) |
| Canal WhatsApp | 🔵 SPECIFICATION ONLY — columna `channel` existe; no hay emisor conectado; el composer lo rechaza |
| Reintento de una propuesta `failed`/`approved` huérfana | 🔵 SPECIFICATION ONLY |
| Cuotas por organización | 🔵 SPECIFICATION ONLY (§6.4) |
| Reintento manual, rebotes, baja automática | ❌ BLOCKED — dependen de webhook del proveedor |

---

## 6. Herencia a tenants

Un tenant nuevo hereda el ciclo completo sin escribir código, **si** tiene la
configuración mínima. Lo que no configure no se inventa.

### 6.1 Configuración

| Punto | Fuente | Estado |
| --- | --- | --- |
| Remitente | `projects.tenantRuntimeConfig.emailIdentity` (`fromName`, `fromLocal`, `domain`, `replyTo`) | **Heredado**: lo resuelve `resolveEmailIdentity` en el momento del envío; dominio no autorizado cae a plataforma con `NOT_CONFIGURED` |
| Firma del mensaje | `composeOutreach(prospect, { signature })` | **Heredado y cableado**: el cron resuelve `resolveEmailIdentity(org)` y pasa `fromName`; si el tenant no lo tiene, cierra con la firma del documento |
| Plantillas por tenant | — | **Falta**: las cinco plantillas son del documento. Un tenant que venda otra cosa necesita su propio banco; el lugar natural es `projects.tenantRuntimeConfig.outreach.templates` (mismo patrón que `messages`) |
| Fin de semana | `projects.tenantRuntimeConfig.outreach.allowWeekend` | **Heredado y cableado**: `resolveOutreachWeekendPolicy(org)` lo lee en el cron y en el envío. Ausente o inválido ⇒ `false` (`source: 'default'`); no se abre solo |
| Organización de la fila | `nexus_prospects.canonical_org_id` | **Heredado**: el cron recorre `select distinct canonical_org_id` y cada propuesta se guarda con el de su prospecto |

Regla de ausencia: sin `emailIdentity`, el envío sale con el remitente de
plataforma y la respuesta del endpoint lo dice (`emailIdentity: 'NOT_CONFIGURED'`).
Sin plantilla propia, se usa la del documento; **no** se inventa copy por tenant.

### 6.2 Permisos

| Acción | Capability | Dónde se exige |
| --- | --- | --- |
| Ver la bandeja | rol de marketing de plataforma o `marketing.manage` | `page.tsx` (presentación) |
| Aprobar / rechazar (y enviar) | `marketing.manage` o rol `SUPER_ADMIN/ADMIN/ADMIN_OPERATIONS/ADMIN_MARKETING/MARKETING` | `route.ts` (autoridad real) |
| Generar propuestas | `CRON_SECRET` / `X_BOOTSTRAP_KEY` | `route.ts` del cron |

Scope: un rol de plataforma elige organización (`?org=`); un actor que sólo tiene
`marketing.manage` ve y decide **sólo** la organización de su `canonicalOrgId`. Si
no la declara, se le niega la pantalla y el endpoint responde `403`. La pantalla
no autoriza: el endpoint revalida identidad, capability y organización de la fila.

La brecha principal para que un tenant opere su propio ciclo es que **no existe
puente `portal session → marketing.manage`**: hoy quien aprueba es un rol de
plataforma (§6.5).

### 6.3 Correo

El envío usa `resolveEmailIdentity(canonical_org_id)`, nunca un remitente del
cuerpo. Un tenant sin `emailIdentity` sale con el remitente de plataforma; uno
con dominio no autorizado se degrada y la respuesta lo reporta. No hay envío
«como si» estuviera verificado.

### 6.4 Cuotas por organización

**Hoy no existe cuota.** El cron crea como máximo `limit` (25 por defecto) por
organización y corrida, y el envío depende de clics humanos, así que el volumen
está acotado por la persona, no por el sistema. Para heredarlo de verdad falta:

1. columnas o config `tenantRuntimeConfig.outreach.maxPerDay` /
   `maxPerDomainPerDay` (el documento pide 5/día y nunca dos de la misma puerta
   seguidos);
2. la comprobación en el endpoint **antes** del claim, contando
   `outreach_proposals` con `sent_at::date = current_date`;
3. una respuesta explícita (`429` con `Retry-After`) cuando se agote.

No se implementó porque sin esa comprobación probada, un límite a medias da
falsa sensación de control. Queda como deuda declarada, no como hecho.

### 6.5 Qué falta para que un tenant lo use solo

| Falta | Por qué importa |
| --- | --- |
| `portal session → marketing.manage` | Sin esto, sólo un admin de plataforma puede aprobar: el tenant no opera su ciclo |
| Plantillas por tenant | El mensaje del documento vende un activo hotelero concreto |
| Cuotas por organización | Freno de volumen verificable, no por confianza |
| Webhook de rebotes / baja | Un rebote no baja el prospecto ni bloquea el dominio |
| Asignación de puerta en pantalla | Sin puerta, la plantilla neutra baja la calidad 15 puntos y el operador no puede corregirla desde la UI |
| Reintento explícito | Una propuesta `failed` o `approved` huérfana se queda ahí para siempre |

---

## 7. Verificación reproducible

```bash
# 1. Tipos (sólo los archivos de esta entrega)
cd apps/dashboard
bun x tsc --noEmit -p tsconfig.json 2>&1 | grep -E "outreach|prospects/page"

# 2. Pruebas: composer (17) + idempotencia del approve contra la base real (4)
DATABASE_URL=... bun x vitest run src/lib/outreach

# 3. Ciclo completo en seco: compone, inserta, aprueba y revierte
DATABASE_URL=... bun run scripts/verify-outreach-dry-run.ts

# 4. La tabla
psql "$DATABASE_URL" -c "\d outreach_proposals"
```

Resultados reales de esta sesión: ver §9.

---

## 8. Lo que no se hizo (y por qué)

- **No se envió ningún correo.** El dry-run usa `claimProposal` y **no** llama a
  `sendEmail`. El envío real queda sin ejercitar hasta que exista una propuesta
  legítima aprobada por una persona.
- **No se dejaron propuestas de prueba.** La bandeja real sólo tiene dos
  prospectos con correo (`Comstock`, `Braemar`), y el documento los descarta por
  ser REITs cotizados. Dejar sus propuestas en `draft` habría metido basura en
  la operación, así que la verificación se hizo en transacciones revertidas.
- **No se ejecutó el cron por HTTP.** El camino que ejecuta (candidatos →
  composer → insert) sí se ejecutó con el script de §7.3 contra la base real.
- **No se desplegó ni se registró el cron en producción.** `vercel.json` está
  modificado en el repo; tomará efecto en el próximo deploy, que no se hizo.

---

## 9. Evidencia

| Afirmación | Evidencia | Sello | Estado |
| --- | --- | --- | --- |
| Tabla creada con las columnas del contrato | `\d outreach_proposals` → 15 columnas, `unique (canonical_org_id, prospect_id, channel)`, checks de `channel`/`status` | [NUEVO] | Verificado 10 dic 2026 |
| Sin correo no hay propuesta | `composer.test.ts` → 3 casos `MISSING_EMAIL`/`INVALID_EMAIL` en verde | [NUEVO] | Verificado |
| Calidad con y sin correo | `qualityBreakdown` → 94 con correo verificado, −30 exactos sin él | [NUEVO] | Verificado |
| Un solo claim gana | `approve.test.ts` → `winner.status='approved'`, `loser=null` (transacción revertida) | [NUEVO] | Verificado |
| Una propuesta enviada no se re-reclama | `approve.test.ts` → `afterSend=null`, `statusAfter='sent'` | [NUEVO] | Verificado |
| El cron no duplica | `approve.test.ts` → segundo `insertDraft` devuelve `null` por el `unique` | [NUEVO] | Verificado |
| Composición real sobre la base | `verify-outreach-dry-run.ts` → `calidad 31/100`, asunto y cuerpo del documento, `estado=approved`, `filas persistidas: 0` | [NUEVO] | Verificado |
| Compuesta + aprobada en psql sin envío | `begin; insert…; update…; select…; rollback;` → `status=approved`, `sent_at` NULL, `provider_id` NULL, `filas_persistidas 0` | [NUEVO] | Verificado |
| 0 errores de tipos en los archivos de la entrega | `bun x tsc --noEmit` filtrado por `outreach` y `prospects/page` | [NUEVO] | Verificado |
| 0 errores de lint en los archivos nuevos | `bun x eslint src/lib/outreach src/app/api/cron/outreach-proposals src/app/api/v1/admin/outreach src/app/admin/outreach` | [NUEVO] | Verificado |
| 21 pruebas en verde | `bun x vitest run src/lib/outreach` → `2 passed (2)`, `21 passed (21)` | [NUEVO] | Verificado |
| Scope por organización en la pantalla y el endpoint | revisión de código: `page.tsx` fuerza la org del actor sin rol de plataforma; el endpoint compara `canonical_org_id` antes del claim. Sin prueba automatizada | [NUEVO] | IMPLEMENTED — NOT VERIFIED por prueba |
| El envío real funciona con Resend | no ejecutado: no se llamó a `sendEmail` | — | **NOT VERIFIED** |
| La pantalla `/admin/outreach` abre y envía | no abierta en navegador en esta sesión | — | **NOT VERIFIED** |
