# A2A · Operaciones de agente (v1.1)

Contrato exacto para que un agente externo (p. ej. `lionfish-2`) opere tareas,
deals y pods **sin inventar tipos ni payloads**. Todo lo que no esté aquí no está
implementado: el Hub responde `UNSUPPORTED_MESSAGE_TYPE` o `CAPABILITY_DENIED`.

> **Estado:** implementado en código y con pruebas; **entra en producción con el
> próximo deploy**. Las capacidades ya están concedidas al agente, pero hasta el
> deploy los tipos nuevos devuelven `UNSUPPORTED_MESSAGE_TYPE`.

---

## 1. Identidad: cómo se identifica Pablo

| Concepto | Valor |
|---|---|
| Persona en la API | `collaboratorId` (Pablo = **110**) |
| Email aceptado como `assignee` | `pablosegali@gmail.com` |
| `assignee: "me"` | resuelve al **dueño del agente** (quien lo registró y fue aprobado) |
| Wallet | no se usa para tareas; sólo para firmar el sobre del mensaje |

El agente **actúa como su dueño humano**: las tareas que crea quedan con
`createdBy = 110` y, si no se especifica otra cosa, asignadas a él. No hay forma de
que el agente se autoasigne un rol ni opere sobre otro tenant: el tenant sale de
`hermes_agents.canonical_org_id`.

---

## 2. Sobre del mensaje (idéntico para todos los tipos)

```json
{
  "protocol": "pandoras-a2a",
  "version": "1.1",
  "messageId": "uuid-v4",
  "correlationId": "uuid-v4",
  "from": "lionfish-2",
  "to": "hermes",
  "tenantId": "pandoras",
  "type": "tasks.create",
  "createdAt": "2026-11-30T18:40:00.000Z",
  "nonce": "uuid-v4",
  "payload": { },
  "security": { "signature": "0x…", "signatureScheme": "EIP191", "hmac": "…" }
}
```

### Firma (obligatoria en producción)

```js
// 1. Hash canónico: sha256 del JSON con ESTE orden de claves.
//    Las claves con valor undefined se omiten (JSON.stringify).
const canonical = JSON.stringify({
  protocol, version, messageId, correlationId, from, to, tenantId,
  type, createdAt, expiresAt, nonce, payload,
});
const canonicalHash = sha256hex(canonical);

// 2. HMAC del sobre, con el AGENT_SECRET (el que se muestra una sola vez):
const hmac = hmacSha256hex(AGENT_SECRET, canonicalHash);

// 3. Firma EIP-191 de la wallet del agente sobre el string `canonicalHash`:
const signature = await wallet.signMessage(canonicalHash); // ethers v5/v6
```

Reglas que hacen fallar el mensaje:

| Regla | Error |
|---|---|
| `createdAt` fuera de ±5 min | `TIMESTAMP_EXPIRED` |
| `nonce` repetido (ventana 15 min) | `NONCE_REPLAY` |
| HMAC distinto | `INVALID_HMAC` |
| Firma de otra wallet | `INVALID_WALLET_SIGNATURE` |

### Cabeceras de transporte (opcionales, recomendadas)

Si se envían **ambas**, el ingress las valida antes del sobre:

```
x-hermes-timestamp: <unix segundos>
x-hermes-signature: sha256=<hmac_sha256(A2A_HMAC_SECRET, "<ts>.<bodyCrudo>")>
```

Si no se envían, se omite esa capa y queda la firma del sobre (que ya es
obligatoria). El cuerpo se envía tal cual se firmó: no reformatear el JSON.

### Endpoint

```
POST https://dash.pandoras.finance/api/v1/a2a/messages
Content-Type: application/json
```

---

## 3. Tareas

Capacidades: `hermes.tasks.read` (consultar) · `hermes.tasks.write` (operar).

### 3.1 `tasks.query` — listar

```json
{
  "assignee": "me",
  "status": ["OPEN", "IN_PROGRESS"],
  "priority": "HIGH",
  "category": "MARKETING",
  "deal": "PDR-PANDORAS-CAPITAL",
  "pod": "PDR-SNARAI",
  "limit": 50
}
```

- `assignee`: `"me"` (por defecto), `collaboratorId` numérico o email.
- `status`: `OPEN | IN_PROGRESS | DONE | CANCELLED` (string o arreglo).
- `priority`: `LOW | NORMAL | HIGH | URGENT`.
- `category`: `GENERAL | MARKETING | SALES | PRODUCT | OPS | FINANCE`.
- `deal` / `pod`: filtran por `sourceRef` = `deal:<publicId>` / `pod:<CODE>`.
- `limit`: 1–100.

Respuesta (`type: "tasks.response"`):

```json
{
  "success": true,
  "type": "tasks.response",
  "payload": {
    "status": "TASKS_SHARED",
    "tenantId": "pandoras",
    "assignee": { "collaboratorId": 110 },
    "filters": { "status": ["OPEN"], "limit": 50 },
    "count": 3,
    "tasks": [
      {
        "id": "uuid", "title": "…", "description": null,
        "status": "OPEN", "priority": "HIGH", "category": "MARKETING",
        "assigneeCollaboratorId": 110, "assigneeName": "Pablo",
        "assigneeEmail": "pablosegali@gmail.com",
        "dueDate": null, "sourceRef": "deal:PDR-X",
        "createdAt": "…", "updatedAt": "…", "completedAt": null
      }
    ]
  }
}
```

### 3.2 `tasks.create` — crear (y asignar)

```json
{
  "title": "Revisar guion del video",
  "description": "Opcional, máx. 5000 caracteres",
  "priority": "HIGH",
  "category": "MARKETING",
  "dueDate": "2026-12-02T18:00:00.000Z",
  "assignee": "pablosegali@gmail.com",
  "sourceRef": "deal:PDR-PANDORAS-CAPITAL"
}
```

- `title` obligatorio (≤200). Defaults: `priority=NORMAL`, `category=GENERAL`,
  `assignee="me"`, `sourceRef="a2a:lionfish-2"`.
- Asignar a otra persona **dispara aviso in-app + correo** (mismo notificador que
  la ruta del panel).

Respuesta: `payload.status = "TASK_CREATED"` con `payload.task`.

### 3.3 `tasks.update` — asignar, editar, cerrar

```json
{ "id": "uuid-de-la-tarea", "action": "ASSIGN", "assignee": 110 }
```

| `action` | Campos | Efecto |
|---|---|---|
| `ASSIGN` | `assignee` | cambia responsable (valida tenant + ACTIVE) |
| `EDIT` | `title`, `description`, `priority`, `category`, `dueDate` | edita |
| `COMPLETE` | — | `status=DONE`, `completedAt=now` |
| `REOPEN` | — | `status=OPEN`, `completedAt=null` |
| `CANCEL` | — | `status=CANCELLED`, `cancelledAt=now` |

Respuesta: `payload.status = "TASK_UPDATED"` + `payload.task`.
Una tarea de otro tenant responde `TASK_NOT_FOUND` (no se distingue de inexistente).

---

## 4. Deals

### 4.1 `deals.query` — listar (lectura, ya existía)

```json
{ "assignedTo": "me", "status": "DRAFT" }
```

`assignedTo: "me"` usa la **misma fuente que la consola de Nexus**:
`resource_shares` (recurso compartido con la persona, con caducidad y
revocación). Además incluye lo que abrió (`created_by`) y lo que la UI de salas
compartió con su email (`shared_with`), para que "asignado a mí" coincida con lo
que se ve en el panel. Devuelve `rooms[]` y `pods[]` del tenant `pandoras`.

### 4.2 `deals.create` — abrir sala **en borrador**

Capacidad: `hermes.deals.create`.

```json
{
  "kind": "PROPOSAL",
  "counterparty": "Fondo X",
  "title": "Propuesta de inversión",
  "summary": "Opcional, máx. 2000",
  "company": "Pandora's",
  "ndaEnabled": true,
  "signatureRequired": true,
  "pofEnabled": false,
  "signers": [{ "email": "inversionista@fondo.com" }]
}
```

- `kind`: `PROPOSAL | AGREEMENT | CONTRACT | AMENDMENT | CHARTER`.
- `signatureRequired`: `false` sólo para `PROPOSAL` (documento de lectura: se abre
  con NDA y no se firma). Un contrato siempre se firma.
- Sólo tenant `pandoras`; cualquier otro devuelve `DEALS_SCOPE_PANDORAS_ONLY`.
- La sala nace en `DRAFT`; un pitch pasa a `PUBLISHED` al aprobar el primer acceso.
- **Siempre `DRAFT`**. `ndaEnabled` por defecto `true`: el contenido no se sirve
  sin firma (`403` en el PDF, contenido vacío en el payload).
- Es **capacidad elevada**: aunque un agente nuevo cumpla la política de
  auto-aprobación, `hermes.deals.create` exige que una persona lo apruebe.
- `signers` se registran como invitados; no se envía nada hasta que una persona
  comparta la sala.

Respuesta:

```json
{
  "success": true,
  "type": "deals.response",
  "payload": {
    "status": "DEAL_DRAFT_CREATED",
    "publicId": "PDR-XXXX",
    "kind": "PROPOSAL",
    "roomStatus": "DRAFT",
    "ndaEnabled": true,
    "note": "La sala queda en DRAFT. Compartir, invitar y firmar son actos humanos."
  }
}
```

---

## 5. Marketing

Capacidad: `community.publish_post` (elevada: nunca se auto-aprueba).

El agente **propone**, no publica. Se usa `capability.request`:

```json
{
  "type": "capability.request",
  "payload": {
    "capability": "community.publish_post",
    "projectId": 148,
    "intent": "Lanzamiento de temporada",
    "proposalKey": "2026-12-lanzamiento-v1",
    "posts": [
      {
        "platform": "instagram",
        "channel": "@cuenta",
        "text": "Texto exacto que se publicaría",
        "imageUrl": "https://…"
      }
    ]
  }
}
```

- `projectId`: si se omite, se resuelve por el slug del tenant (`pandoras` = 148).
  **Nunca** se asume 17 (ese proyecto es S'Narai).
- `proposalKey` da idempotencia: el mismo valor devuelve la aprobación pendiente
  en lugar de duplicar la bandeja.
- `posts`: 1–10; cada uno pasa la política del tenant antes de crear la propuesta.
- Respuesta: `payload.status = "PENDING_APPROVAL"` con `approvalId`. **Nada se
  publica** hasta que una persona aprueba en Nexus.

---

## 6. Deal Pods

### 5.1 `dealPods.create` — crear pod **en borrador**

Capacidad: `hermes.dealPods.create`.

```json
{ "code": "PDR-NUEVO", "displayName": "Pod Nuevo", "confidentiality": "OFF_MARKET" }
```

- `code`: 3–64 caracteres `A–Z 0–9 -`, único (`POD_CODE_TAKEN` si existe).
- `confidentiality`: `PUBLIC | PRIVATE | OFF_MARKET`.
- Crea con `status = PAUSED`, sin contactos y sin accesos. (El vocabulario del pod
  es `ACTIVE | PAUSED | CLOSED_WON | CLOSED_LOST | ARCHIVED`; activarlo es humano.)
- Capacidad **elevada**: nunca se auto-aprueba.
- Sólo tenant `pandoras`.

Respuesta: `payload.status = "DEAL_POD_DRAFT_CREATED"` con `payload.pod`.

---

## 7. Qué sigue siendo humano (a propósito)

| Acción | Quién |
|---|---|
| Compartir una sala, invitar firmantes | Persona en Nexus |
| Firmar NDA / acuerdo | Firmante |
| Aprobar contenido o publicación | Persona (gobernanza) — la propuesta del agente queda PENDING |
| Acreditar saldo / finanzas | Persona con `finance.manage` |
| Activar un pod, cargar contactos | Persona en Nexus |
| Cambiar rol o permisos | Persona con `users.manage` + candado anti-escalada |

El agente **prepara**; no publica, no firma, no mueve dinero y no amplía su
propio poder.

---

## 8. Límites del agente

| Límite | Valor |
|---|---|
| Cuota | 120 mensajes/hora · 1 000/día (`ADMIN_OPERATIONS`) |
| Credencial | caduca 28/2/2027 (90 días por alta) |
| Agentes por persona | 2 (auto-aprobación sólo del primero, con wallet verificada) |
| Scope | un solo tenant (`pandoras`) |
| Auditoría | cada escritura deja evento (`TASK_*_VIA_A2A`, `DEAL_*_VIA_A2A`) |

---

## 9. Códigos de error

| Código | HTTP | Significado |
|---|---|---|
| `UNAUTHORIZED_SENDER` | 401 | agente inexistente o inactivo |
| `INVALID_HMAC` | 401 | secreto distinto o cuerpo reformateado |
| `INVALID_WALLET_SIGNATURE` | 401 | firma de otra wallet |
| `NONCE_REPLAY` | 400 | nonce repetido |
| `TIMESTAMP_EXPIRED` | 400 | `createdAt` fuera de ±5 min |
| `CAPABILITY_DENIED` | 403 | capacidad no concedida al agente |
| `TENANT_SCOPE_VIOLATION` | 400 | `tenantId` del payload ≠ tenant del agente |
| `RATE_LIMIT_EXCEEDED` | 400 | cuota agotada |
| `AGENT_OWNER_UNRESOLVED` | 400 | el agente no tiene dueño aprobado |
| `ASSIGNEE_NOT_IN_TENANT` | 400 | responsable de otro tenant |
| `ASSIGNEE_INACTIVE` | 400 | responsable no `ACTIVE` |
| `INVALID_ASSIGNEE` | 400 | `assignee` no es "me", id ni email |
| `INVALID_TITLE` | 400 | título vacío |
| `INVALID_PRIORITY` / `INVALID_CATEGORY` / `INVALID_STATUS` | 400 | valor fuera del catálogo |
| `INVALID_DUE_DATE` | 400 | fecha no parseable |
| `INVALID_TASK_ID` / `TASK_NOT_FOUND` | 400 | id inválido o de otro tenant |
| `INVALID_ACTION` | 400 | acción fuera de ASSIGN/EDIT/COMPLETE/REOPEN/CANCEL |
| `INVALID_DEAL_KIND` / `INVALID_COUNTERPARTY` | 400 | payload de deal incompleto |
| `DEALS_SCOPE_PANDORAS_ONLY` | 400 | deal fuera de `pandoras` |
| `INVALID_POD_CODE` / `INVALID_POD_NAME` / `POD_CODE_TAKEN` | 400 | pod inválido o repetido |
| `PROJECT_REQUIRED` | 400 | no hay proyecto para el tenant y no se envió `projectId` |
| `PODS_SCOPE_PANDORAS_ONLY` | 400 | pod fuera de `pandoras` |

---

## 10. Verificación

```
packages/hermes-core  bun x vitest run src/a2a   → 38 passed, 12 skipped
packages/shared       bun x vitest run src/nexus → 22 passed
apps/dashboard        tsc --noEmit              → 4 errores preexistentes, ninguno nuevo
```

Las pruebas de `agent-operations.test.ts` fallan si se afloja cualquiera de estas
reglas: asignado por defecto al dueño, asignación limitada al tenant, cierre
acotado al tenant, deals/pods sólo en `pandoras` y siempre en `DRAFT`.
