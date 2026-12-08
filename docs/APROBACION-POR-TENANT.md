# Aprobación por tenant: el agente propone, tú apruebas

Preparado el 8 dic 2026. Responde a: *"el agente con mi visto bueno, y que esa
elección la haga el tenant en el portal; por ahora el agente aprovisionado y yo
apruebo"*. Sin deploy.

---

## 1. La buena noticia: la cadena ya existe y está bien hecha

| Pieza | Qué hace | Evidencia |
|---|---|---|
| `agent_keys` | credencial del agente por colaborador y organización | `lib/nexus/agent-store.ts` |
| `agent_delegations` | qué capacidades y qué recursos puede tocar | idem |
| `agent_limits` | `maxMutationsPerHour`, `requireApprovalFor`, `autoSuspendOnAnomaly` | idem |
| `resolveAgentContext` | compuerta única, **fail-closed**: si algo no cuadra devuelve `null` | idem |
| `POST /api/agent/actions` | registra una **propuesta** y responde `202`; no ejecuta nada | `app/api/agent/actions/route.ts` |
| `POST /api/nexus/agent/actions/[id]` | un humano decide `APPROVE` / `REJECT` | `app/api/nexus/agent/actions/[id]/route.ts` |
| Pantallas de aprobación | `/admin/approvals` y `/growth-os/organizations/[slug]/approvals` | páginas existentes |

Y el detalle más importante, que está escrito en el código:

> **Aprobar no ejecuta nada por sí solo: la mutación se aplica por el flujo
> normal del recurso. Así el agente nunca es un camino de ejecución paralelo.**

Eso es exactamente "Hermes propone, gobernanza autoriza, operación ejecuta". No
hay que inventarlo: hay que usarlo.

## 2. Lo que falta para que "yo apruebo" sea cómodo y por tenant

### 2.1 El interruptor del tenant no existe

Hoy `requireApprovalFor` es una lista de patrones por agente, y no hay pantalla
para cambiarla ni un valor por tenant. Un tenant nuevo nace sin criterio
explícito.

Diseño propuesto (aditivo, una llave nueva en el contrato existente):

```jsonc
// projects.tenantRuntimeConfig.autonomy
{
  "preset": "strict",           // strict | balanced | auto_low_risk
  "updatedBy": "marco@…",
  "updatedAt": "2026-12-08T…"
}
```

- Si la llave **no existe**, se asume `strict`. Ausencia nunca concede autonomía.
- Se lee en tres sitios, siempre con la misma función `resolveAutonomy(orgId)`:
  1. al emitir una clave de agente (siembra `agent_limits.requireApprovalFor`),
  2. en el despachador proactivo de Hermes,
  3. en el portal, para mostrar el estado real.

### 2.2 Los presets, en acciones concretas

| Preset | El agente puede sin preguntar | Requiere tu visto bueno |
|---|---|---|
| `strict` (por ahora) | leer, resumir, proponer, redactar borradores | **todo lo que salga hacia fuera**: correo, WhatsApp, publicación, gasto, cambio de dominio |
| `balanced` | lo anterior + notas internas y tareas | comunicación externa y todo lo irreversible |
| `auto_low_risk` | lo anterior + publicar contenido ya aprobado | pagos, dominios, altas/bajas de identidad, borrados |

El preset no es una promesa: se traduce en la lista `requireApprovalFor` que la
compuerta ya evalúa (`requiresHumanApproval`, con comodines `accion.*`).

### 2.3 El hueco que sí es un riesgo hoy

```text
packages/hermes-core/src/proactive/proactive-policy.ts
DEFAULT_PROACTIVE_POLICY.requireApproval = false   // "For testing"
```

Con el valor por defecto, el **despachador proactivo** de Hermes puede actuar sin
pedir permiso. Para "por ahora yo apruebo", ese valor debe ser `true` en el
tenant, no `false` por omisión. Es la única pieza donde hoy el sistema no hace lo
que pediste.

## 3. Cómo lo elige el tenant en el portal

```text
Growth OS → Organización → Autonomía
  ┌────────────────────────────────────────────┐
  │  ( ) Estricto      todo requiere aprobación │  ← por defecto
  │  ( ) Equilibrado   sólo lo externo          │
  │  ( ) Bajo riesgo   sólo lo irreversible     │
  └────────────────────────────────────────────┘
        quién puede cambiarlo: SUPER_ADMIN
        quién puede pedirlo:   OWNER del tenant
```

- Cada cambio escribe en `hermes_governance_audit` con actor, antes y después.
- Bajarlo de `strict` a otro preset **no** es algo que el propio agente pueda
  proponer: es una mutación de gobernanza, no de operación.
- Herencia: al aprovisionar un tenant nuevo, el preset se siembra en `strict`
  desde `provisioning-engine.ts`; nadie tiene que recordarlo.

## 4. Aprovisionamiento "para todo", con estado real

| Pieza | Estado | Nota |
|---|---|---|
| Conocimiento del tenant | **25 filas** en `hermes_knowledge` (`organization_id='snarai'`) | suficiente para lo básico; hay que cargar dossier, legales y preguntas frecuentes |
| Conversaciones | 567 (`snarai`) | el canal ya se usa |
| WhatsApp | credenciales en producción; falta verificar en Meta | ver `WHATSAPP-SNARAI-APROVISIONAMIENTO.md` |
| Clave de agente | **no emitida** para el agente de S'Narai | se emite desde el portal; el valor se muestra **una sola vez** y no se imprime en logs |
| Límite de aprobación | por defecto del sistema | falta el preset |
| Aviso a Marco cuando hay propuesta | **no existe** | hoy hay que entrar a `/admin/approvals` a mirar |
| Pantalla de aprobaciones | existe | `/admin/approvals` |

El punto flojo es el aviso: si el agente propone y nadie lo sabe, la propuesta
muere. La corrección es una línea en la creación de la propuesta:

```text
proposal creada → sendTelegramTeamMessage(chat de Marco, resumen + enlace)
```

Con eso el flujo real queda:

```text
agente propone → Telegram a Marco → Marco abre /admin/approvals
→ aprueba o rechaza → la operación se ejecuta por su flujo normal → auditoría
```

## 5. Orden de implementación

| # | Cambio | Riesgo | Tiempo | Estado |
|---|---|---|---|---|
| 1 | Aviso por Telegram al crear una propuesta | bajo (sólo notifica) | 1 h | **hecho** |
| 2 | `autonomy.preset` + `resolveAutonomy` con default `strict` | medio | 3 h | **hecho** |
| 3 | `proactive.requireApproval` fail-closed | **alto**: cambia comportamiento de Hermes | 2 h | **hecho** |
| 4 | Interruptor en el portal + auditoría | medio | 4 h | pendiente |
| 5 | Siembra en `provisioning-engine` para tenants nuevos | bajo | 1 h | pendiente |

### Qué se escribió

```text
apps/dashboard/src/lib/governance/autonomy.ts        presets + resolveAutonomy (default strict)
apps/dashboard/src/lib/nexus/agent-store.ts          la clave nace con los patrones del preset
apps/dashboard/src/app/api/agent/actions/route.ts    aviso a SUPER_ADMIN al crear la propuesta
packages/hermes-core/src/proactive/proactive-policy  requireApproval: true (fail-closed)
projects.tenantRuntimeConfig.autonomy.preset         S'Narai = "strict"
```

### Dos honestidades

1. **El pipeline proactivo no tiene caller en producción.** `ProactiveContextBuilder`
   y `ProactiveGovernanceGate` sólo se usan en `test-proactive-matrix.ts`. Es
   `IMPLEMENTED — NOT WIRED`. El cambio a `true` cierra la puerta antes de que
   alguien la conecte; no cambia nada que hoy esté corriendo.
2. **El interruptor del portal no existe todavía.** Hoy el preset se cambia con
   una escritura en `tenantRuntimeConfig.autonomy.preset`. El paso 4 le pone
   pantalla y auditoría.

## 6. Lo que no se toca

`agent_keys`, `agent_delegations`, `resolveAgentContext` y la regla de que
**aprobar no ejecuta**. Todo eso es contrato congelado y ya funciona. El preset
entra *alrededor*, no dentro: sólo decide qué se siembra en `agent_limits` y en
la política proactiva.
