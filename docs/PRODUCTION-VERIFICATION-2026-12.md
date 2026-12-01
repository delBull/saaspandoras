# Verificación en producción — lote dic 2026

> Para cotejar contra `dash.pandoras.finance` y `nexus.pandoras.finance` **después**
> del deploy. Cada punto dice qué probar, cómo y qué debe salir.
> Estado: código en `main` local, **sin publicar**.

## 0. Antes de desplegar

Variables que deben existir en Vercel (producción):

| Variable | Para qué | Si falta |
|---|---|---|
| `TELEGRAM_TEAM_BOT_TOKEN` | TMA auth + envío de avisos | TMA no autentica y ningún aviso sale |
| `NEXT_PUBLIC_NEXUS_TELEGRAM_BOT_USERNAME` | enlace de vinculación (`t.me/<bot>?start=…`) | se usa `nexusPandoras_bot` por defecto |
| `NEXT_PUBLIC_APP_URL` | enlaces de sala y correos | si es `localhost`, el código cae a `dash.pandoras.finance` |
| `CRON_SECRET` | proteger `/api/cron/growth-followups` | sin él, la ruta queda abierta (revisar) |

Migraciones aplicadas en base (ya):

```
0136 signature_required
0137 estado PUBLISHED
0138 project_collaborators.role
0139 marketing_leads.owner_collaborator_id / next_step / next_step_due_at
```

Datos ya cargados:

```
project_collaborators: Pablo (110) → pandoras (ADMIN_OPERATIONS) · snarai (TENANT_ADMIN)
nexus_tasks: 3 tandas asignadas a 110
nexus_telegram_invites: 1 invitación para 110 (expira 24 h — regenerar al desplegar)
```

## 1. TMA (Telegram mini app)

| Prueba | Cómo | Esperado |
|---|---|---|
| Login | Abrir el TMA desde el bot con una cuenta vinculada | Carga Inbox; sin `TELEGRAM_NOT_LINKED` |
| Tareas | Pestaña Tasks | Lista las 3 tandas de Pablo |
| Completar | Botón en una tarea | Cambia a DONE y desaparece de abiertas |
| Pipeline | Pestaña Pipeline | Prospectos abiertos del tenant + contador "vencidos" |

## 2. Membresía por tenant

| Prueba | Cómo | Esperado |
|---|---|---|
| Sin tenant explícito | Sesión de Pablo en el panel | `canonicalOrgId` sigue resolviendo a `pandoras` (2 asignaciones → fail-closed) |
| Con tenant | request con `x-nexus-tenant: snarai` | resuelve `snarai` (slug) y las consultas filtran por ese tenant |
| Aislamiento | pedir `x-nexus-tenant: otro` | `null` → fallback, nunca acceso a un tenant no asignado |

## 3. Avisos por Telegram

| Evento | Disparador | Esperado |
|---|---|---|
| Tarea asignada | `POST /api/nexus/tasks` con `action: ASSIGN` | in-app + correo + Telegram al asignado |
| Aviso manual | Nexus → Ops → Avisos, toggle Telegram | Llega firmado "— Hermes · Nexus" |
| Solicitud de acceso | enviar el formulario de `/deal/PDR-SNARAI` | Telegram al equipo (SUPER/ADMIN/ADMIN_OPERATIONS) |
| NDA firmado | firmar con wallet en la sala | Telegram al equipo |
| Propuesta de publicación | `capability.request` con `community.publish_post` | Telegram "pendiente de aprobación" |

Si un aviso no llega: revisar `TELEGRAM_TEAM_BOT_TOKEN` y que el destinatario tenga
`nexus_collaborators.telegram_user_id`.

## 4. CRM / pipeline

| Prueba | Cómo | Esperado |
|---|---|---|
| Lectura honesta | `/growth-os/organizations/snarai/pipeline` | Etapas reales; sin "VIP/Inversor" ni fechas inventadas |
| Cambiar etapa | control "Seguimiento" → Etapa → Guardar | `crm_stage` cambia en base |
| Consentimiento | marcar y guardar | `consent = true` (habilita contacto legal) |
| Próximo paso | texto + fecha → Guardar | se guarda y aparece en la fila |
| Responsable | selector → Guardar | `owner_collaborator_id` |
| Mover a pod | elegir pod → "Mover a pod" | contacto creado en `nexus_pod_contacts` |
| Recordatorio | invocar cron (abajo) | Telegram al responsable o al equipo |

Cron manual:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" \
  https://dash.pandoras.finance/api/cron/growth-followups
# → { ok: true, due: N, telegramSent: M }
```

## 5. Sala y NDA

| Prueba | Esperado |
|---|---|
| Sala sin token | 200, títulos sí, contenido no |
| PDF sin token | 403 |
| NDA v2.2 PDF | `.../api/public/deals/PDR-SNARAI/nda/pdf` descarga |
| Firma | contenido se revela tras firmar |
| Registro | fila en `nexus_nda_acceptances` con wallet y firma |

## 6. Pack de Hermes (texto)

| Prueba | Esperado |
|---|---|
| Preguntar precios por Hermes | $500 / $2,500 / $25,000 / $100,000 y $50–$100 por título |
| Preguntar por "token" | responde "Título de Propiedad" |
| Preguntar rendimientos | no promete cifras |

## 7. Deuda conocida (no incluida)

| Tema | Estado |
|---|---|
| Analítica de sala (qué sección se leyó) | pendiente |
| Secuencias de email automáticas | API existe, sin uso |
| Selector de tenant en la UI | resolver listo, sin control visible |
| Ruta duplicada `/api/v1/nexus/broadcasts` | sin caller; no se tocó |
| Scoring real de leads | score se guarda, no se calcula |
| Portal de colaboradores (`P0_1_COLLABORATORS_ENABLED`) | apagado; la invitación a existentes ya funciona cuando se encienda |

## 8. Rollback

- Código: revertir el commit del lote y push.
- Base: las migraciones son aditivas; no hace falta revertirlas para volver atrás.
- Datos creados (membresías, tareas, invitación): se pueden borrar sin afectar el
  resto del sistema.

## 9. Multi-tenant (tenants externos)

Lo que se corrigió para que no sea sólo de la casa:

| Antes | Ahora |
|---|---|
| `canonicalOrgId` caía a `pandoras` cuando no había membresía | cae al **tenant propio del colaborador** (`nexus_collaborators.canonical_org_id`) |
| La página del pipeline traía **todos** los colaboradores y **todos** los pods | sólo los del tenant (organización o membresía explícita) |
| El contacto al mover a pod se creaba con `pandoras` fijo | usa la organización del pod |
| Se podía asignar un lead a alguien de otro tenant | `OWNER_NOT_IN_TENANT` |
| El cron avisaba al equipo de Pandora's de leads ajenos | avisa al equipo del tenant del lead; si no hay, no avisa |
| El pipeline TMA caía a `pandoras` sin tenant | fail-closed: sin tenant no devuelve nada |
| La página pedía por HTTP sin sesión → siempre vacía | consulta directa con la misma función que la API (`loadTenantPipeline`) |
| Sólo aceptaba sesión de wallet/portal | acepta también la sesión de Nexus (magic link) y el portal del tenant |

### Pruebas a ejecutar con un tenant externo

1. Entrar al portal del tenant → `/growth-os/organizations/<slug>/pipeline`.
2. Verificar que **sólo** aparecen sus leads.
3. Abrir "Seguimiento": el selector de responsable lista **sólo** gente de ese tenant.
4. "Mover a pod": lista vacía si el tenant no tiene pods (correcto).
5. Intentar asignar por API un colaborador de otro tenant → `OWNER_NOT_IN_TENANT`.
6. Invocar el cron con un lead de ese tenant sin responsable → no llega nada al equipo
   de Pandora's.
7. TMA: el pipeline muestra el tenant de la persona, no el de la casa.

### Límite conocido

Un tenant externo necesita al menos un colaborador con `nexus_collaborators.canonical_org_id = <su slug>`
o una fila en `project_collaborators`. Sin eso, el pipeline se ve vacío — que es el
comportamiento correcto, no una fuga.
