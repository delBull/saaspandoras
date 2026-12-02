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

## 9. Multi-tenant: cómo está modelado

Corrección importante del modelo (no mezclar capas):

| Pieza | Dónde vive | Qué es |
|---|---|---|
| **Tenant** | `dash` (Growth OS / portal) | organización con su instalación y su sesión de portal |
| **Colaborador** | `nexus` | persona del equipo **de Pandora's** (rol y permisos) |
| **Deal pod / sala** | `nexus` | operación de la casa |

Un tenant **no necesita** colaboradores propios: los colaboradores son de Pandora's y
operan el CRM de los tenants con `growth.manage`.

### Qué se corrigió

| Antes | Ahora |
|---|---|
| `canonicalOrgId` caía a `pandoras` si no había membresía | cae al tenant propio del colaborador (todos son `pandoras`, así que no cambia nada hoy y no filtraba a externos) |
| La página traía todos los colaboradores y todos los pods | responsables = equipo activo de Pandora's; pods = los de la organización del lead |
| “Mover a pod” creaba el contacto con `pandoras` fijo | usa la organización del pod |
| Se podía asignar un lead a cualquiera | sólo a un colaborador **ACTIVO** |
| El cron avisaba al equipo de Pandora's de leads ajenos | el CRM lo opera Pandora's: es correcto que avise al equipo |
| El pipeline del TMA caía a `pandoras` sin tenant | usa el tenant resuelto; sin tenant no devuelve nada |
| La página pedía el pipeline por HTTP sin sesión (siempre vacía) | consulta directa con `loadTenantPipeline`, con autorización de Nexus **o** del portal del tenant |
| Sólo se podía guardar con wallet | `resolveTenant` acepta sesión de Nexus, portal o wallet |

### Pruebas a ejecutar

**Equipo de Pandora's (Nexus):**
1. Entrar con un colaborador con `growth.manage` → ve el pipeline del tenant que abra.
2. Cambiar etapa, responsable, próximo paso y consentimiento → se guarda.
3. “Mover a pod” → contacto en el pod del tenant (si tiene) o lista vacía.

**Tenant (portal, sin Nexus):**
4. Entrar por el portal del tenant → `/growth-os/organizations/<slug>/pipeline`.
5. Intento de abrir el pipeline de **otro** tenant → “Sin acceso a esta organización”.
6. La API responde 401/403 si el slug no corresponde a su sesión.

**Aislamiento:**
7. Un lead de un tenant no aparece en el pipeline de otro.
8. El cron avisa sólo al responsable o al equipo de la casa, nunca al portal de un tercero.

### Nota

`project_collaborators` sigue existiendo, pero es una **asignación interna** de una
persona de Pandora's a un proyecto. No es requisito para que un tenant tenga CRM ni
sustituye a la sesión de portal.

## 10. Tenant externo operando solo (preparado)

El portal ya tiene **sesión por persona** (credencial de colaborador), no sólo la
sesión de instalación. Lo que se hizo para dejarlo listo:

| Pieza | Estado |
|---|---|
| Sesión personal (`pandoras_portal_session` con credencial de colaborador) | ya existía; el CRM ahora la acepta |
| Roles de portal (`owner / admin / operator / viewer`) | ya existían; `TENANT_ADMIN` ahora mapea a `admin` |
| Permiso de escritura | `owner/admin/operator` escriben; `viewer` sólo lee (`READ_ONLY_ROLE`) |
| Auditoría | cada cambio guarda `metadata.updatedBy` y fecha |
| Página del pipeline | acepta staff (Nexus), persona del tenant (portal) e instalación |
| Invitación a alguien que ya existe | adjunta al proyecto en vez de fallar |

### Onboarding de un tenant externo (cuando llegue)

1. Crear su `project` + instalación de producto (provisioning existente).
2. Encender `P0_1_COLLABORATORS_ENABLED` en Vercel.
3. Invitar a su gente desde `/portal/<slug>/colaboradores` (roles owner/admin/operator/viewer).
4. Cada persona canjea su enlace → cookie de sesión personal.
5. Abre `/growth-os/organizations/<slug>/pipeline` y opera sólo su tenant.
6. `viewer` ve; `operator` en adelante escribe. Todo queda con `updatedBy`.

Sin colaboradores, el tenant sigue funcionando con la sesión de instalación (una
sola sesión compartida): sirve para operar, no para auditar por persona.
