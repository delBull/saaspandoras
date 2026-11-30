/**
 * 🛠️ Operaciones de agente (ADR-021 fase 5)
 *
 * Handlers A2A de escritura acotada para agentes externos:
 *
 *   tasks.query     · hermes.tasks.read    — listar tareas del tenant
 *   tasks.create    · hermes.tasks.write   — crear tarea (asignable)
 *   tasks.update    · hermes.tasks.write   — asignar, editar, cerrar, reabrir
 *   deals.create    · hermes.deals.create  — abrir sala en **DRAFT**
 *   dealPods.create · hermes.dealPods.create — crear pod en **DRAFT**
 *
 * Reglas que no se negocian:
 *  - el tenant sale del AGENTE (`hermes_agents.canonical_org_id`), nunca del body;
 *  - el agente actúa como su dueño humano (quien lo registró), no como un
 *    superusuario: `createdBy` y el asignado por defecto son ese colaborador;
 *  - sólo se puede asignar a colaboradores ACTIVOS del mismo tenant;
 *  - deals y pods se crean en DRAFT: compartir, invitar o firmar sigue siendo
 *    una decisión humana;
 *  - toda escritura deja evento de auditoría.
 */
import { db } from '@saasfly/db-core';
import { nexusTasks, nexusCollaborators, nexusDealPods, inArray } from '@saasfly/db-core';
import { agentA2aRequests } from '@saasfly/db-core';
import { eq, and, desc } from '@saasfly/db-core';
import type { A2AMessage, A2AProcessingResult } from './contracts';
import { SecurityAuditLogger } from '../runtime/security-audit-logger';

const TASK_STATUSES = ['OPEN', 'IN_PROGRESS', 'DONE', 'CANCELLED'] as const;
const TASK_PRIORITIES = ['LOW', 'NORMAL', 'HIGH', 'URGENT'] as const;
const TASK_CATEGORIES = ['GENERAL', 'MARKETING', 'SALES', 'PRODUCT', 'OPS', 'FINANCE'] as const;
const DEAL_KINDS = ['PROPOSAL', 'AGREEMENT', 'CONTRACT', 'AMENDMENT', 'CHARTER'] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Error de contrato: devuelve `success:false` con un código estable. */
function fail(
  message: A2AMessage<any>,
  code: string,
  text: string,
  type?: string,
): A2AProcessingResult {
  return {
    success: false,
    messageId: message.messageId,
    correlationId: message.correlationId,
    type: (type ?? message.type) as A2AProcessingResult['type'],
    error: { code, message: text },
  };
}

/** Una tarea del tenant con el nombre del responsable resuelto. */
const TASK_COLUMNS = {
  id: nexusTasks.id,
  title: nexusTasks.title,
  description: nexusTasks.description,
  status: nexusTasks.status,
  priority: nexusTasks.priority,
  category: nexusTasks.category,
  assigneeCollaboratorId: nexusTasks.assigneeCollaboratorId,
  assigneeName: nexusCollaborators.name,
  assigneeEmail: nexusCollaborators.email,
  dueDate: nexusTasks.dueDate,
  sourceRef: nexusTasks.sourceRef,
  createdAt: nexusTasks.createdAt,
  updatedAt: nexusTasks.updatedAt,
  completedAt: nexusTasks.completedAt,
};

/**
 * Humano dueño del agente: quien lo registró y cuya solicitud quedó APPROVED.
 * Es la identidad con la que actúa el agente (asignado por defecto, `createdBy`,
 * anfitrión de reuniones).
 */
export async function resolveAgentOwner(agentId: string): Promise<number | null> {
  const [owner] = await db
    .select({ collaboratorId: agentA2aRequests.collaboratorId })
    .from(agentA2aRequests)
    .where(and(eq(agentA2aRequests.agentId, agentId), eq(agentA2aRequests.status, 'APPROVED')))
    .orderBy(desc(agentA2aRequests.decidedAt))
    .limit(1);
  return owner?.collaboratorId ?? null;
}

/**
 * `assignee` acepta `"me"`, un `collaboratorId` o un email. Siempre se valida
 * contra el tenant del agente y contra `status = ACTIVE`: un id de otro tenant no
 * es una propuesta válida, es un intento de fuga.
 */
export async function resolveAssignee(
  tenantId: string,
  raw: unknown,
  fallback: number,
): Promise<{ ok: true; collaboratorId: number } | { ok: false; code: string; message: string }> {
  if (raw === undefined || raw === null || raw === '' || raw === 'me') {
    return { ok: true, collaboratorId: fallback };
  }

  const asObject = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
  const numericId =
    typeof raw === 'number'
      ? Math.trunc(raw)
      : typeof raw === 'string' && /^\d+@?$/.test(raw.trim())
        ? Number(raw.trim())
        : typeof asObject?.collaboratorId === 'number'
          ? Math.trunc(asObject.collaboratorId as number)
          : null;

  const email =
    typeof raw === 'string' && raw.includes('@')
      ? raw.trim().toLowerCase()
      : typeof asObject?.email === 'string'
        ? String(asObject.email).trim().toLowerCase()
        : null;

  if (numericId === null && !email) {
    return {
      ok: false,
      code: 'INVALID_ASSIGNEE',
      message: 'assignee must be "me", a numeric collaboratorId or an email.',
    };
  }

  const where = email
    ? and(eq(nexusCollaborators.email, email), eq(nexusCollaborators.canonicalOrgId, tenantId))
    : and(eq(nexusCollaborators.id, numericId as number), eq(nexusCollaborators.canonicalOrgId, tenantId));

  const [row] = await db
    .select({ id: nexusCollaborators.id, status: nexusCollaborators.status })
    .from(nexusCollaborators)
    .where(where)
    .limit(1);

  if (!row) {
    return {
      ok: false,
      code: 'ASSIGNEE_NOT_IN_TENANT',
      message: `No collaborator matches ${email ?? numericId} in tenant '${tenantId}'.`,
    };
  }
  if (String(row.status ?? '').toUpperCase() !== 'ACTIVE') {
    return {
      ok: false,
      code: 'ASSIGNEE_INACTIVE',
      message: `Collaborator ${row.id} is not ACTIVE.`,
    };
  }
  return { ok: true, collaboratorId: row.id };
}

function normalizeList(value: unknown, allowed?: readonly string[]): string[] | null {
  const list = Array.isArray(value)
    ? value.map((v) => String(v ?? '').trim().toUpperCase()).filter(Boolean)
    : typeof value === 'string' && value.trim()
      ? value.split(',').map((v) => v.trim().toUpperCase()).filter(Boolean)
      : [];
  if (list.length === 0) return [];
  if (allowed) {
    const invalid = list.find((v) => !allowed.includes(v));
    if (invalid) return null;
  }
  return Array.from(new Set(list));
}

function parseDueDate(value: unknown): { ok: true; date: Date | null } | { ok: false } {
  if (value === undefined || value === null || value === '') return { ok: true, date: null };
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return { ok: false };
  return { ok: true, date };
}

// ─── tasks.query ─────────────────────────────────────────────────────────────

export async function handleTasksQuery(message: A2AMessage<any>): Promise<A2AProcessingResult> {
  const payload = (message.payload || {}) as Record<string, any>;
  const tenantId = typeof payload.tenantId === 'string' ? payload.tenantId.trim() : '';
  if (!tenantId) return fail(message, 'TENANT_REQUIRED', 'Tasks require a tenant-bound agent.');

  const owner = await resolveAgentOwner(message.from);
  if (!owner) {
    return fail(
      message,
      'AGENT_OWNER_UNRESOLVED',
      `Agent '${message.from}' has no approved owner.`,
    );
  }

  const assignee = await resolveAssignee(tenantId, payload.assignee, owner);
  if (!assignee.ok) return fail(message, assignee.code, assignee.message);

  const statuses = normalizeList(payload.status, TASK_STATUSES);
  if (statuses === null) {
    return fail(message, 'INVALID_STATUS', `status must be one of: ${TASK_STATUSES.join(', ')}.`);
  }
  const priorities = normalizeList(payload.priority, TASK_PRIORITIES);
  if (priorities === null) {
    return fail(message, 'INVALID_PRIORITY', `priority must be one of: ${TASK_PRIORITIES.join(', ')}.`);
  }
  const categories = normalizeList(payload.category, TASK_CATEGORIES);
  if (categories === null) {
    return fail(message, 'INVALID_CATEGORY', `category must be one of: ${TASK_CATEGORIES.join(', ')}.`);
  }

  const limit = Math.min(Math.max(Number(payload.limit ?? 50) || 50, 1), 100);

  // `deal` / `pod` filtran por referencia: las tareas creadas desde una sala
  // guardan `sourceRef = "deal:<publicId>"` (o `pod:<CODE>`).
  const dealRef = typeof payload.deal === 'string' ? payload.deal.trim() : '';
  const podRef = typeof payload.pod === 'string' ? payload.pod.trim() : '';

  const rows = await db
    .select(TASK_COLUMNS)
    .from(nexusTasks)
    .leftJoin(nexusCollaborators, eq(nexusTasks.assigneeCollaboratorId, nexusCollaborators.id))
    .where(
      and(
        eq(nexusTasks.canonicalOrgId, tenantId),
        eq(nexusTasks.assigneeCollaboratorId, assignee.collaboratorId),
        statuses.length ? inArray(nexusTasks.status, statuses) : undefined,
        priorities.length ? inArray(nexusTasks.priority, priorities) : undefined,
        categories.length ? inArray(nexusTasks.category, categories) : undefined,
        dealRef ? eq(nexusTasks.sourceRef, `deal:${dealRef}`) : undefined,
        podRef ? eq(nexusTasks.sourceRef, `pod:${podRef}`) : undefined,
      ),
    )
    .orderBy(desc(nexusTasks.createdAt))
    .limit(limit);

  await SecurityAuditLogger.logEvent({
    organizationId: tenantId,
    actorId: `a2a:${message.from}`,
    eventType: 'A2A_MESSAGE_RECEIVED',
    severity: 'INFO',
    policyDecision: 'ALLOW',
    correlationId: message.messageId,
    metadata: { scope: 'tasks.query', assignee: assignee.collaboratorId, returned: rows.length },
  }).catch(() => {});

  return {
    success: true,
    messageId: `resp_${crypto.randomUUID()}`,
    correlationId: message.messageId,
    type: 'tasks.response' as any,
    payload: {
      status: 'TASKS_SHARED',
      tenantId,
      assignee: { collaboratorId: assignee.collaboratorId },
      filters: {
        status: statuses,
        priority: priorities,
        category: categories,
        deal: dealRef || null,
        pod: podRef || null,
        limit,
      },
      count: rows.length,
      tasks: rows,
    },
  };
}

// ─── tasks.create ───────────────────────────────────────────────────────────

export async function handleTaskCreate(message: A2AMessage<any>): Promise<A2AProcessingResult> {
  const payload = (message.payload || {}) as Record<string, any>;
  const tenantId = typeof payload.tenantId === 'string' ? payload.tenantId.trim() : '';
  if (!tenantId) return fail(message, 'TENANT_REQUIRED', 'Tasks require a tenant-bound agent.');

  const owner = await resolveAgentOwner(message.from);
  if (!owner) {
    return fail(message, 'AGENT_OWNER_UNRESOLVED', `Agent '${message.from}' has no approved owner.`);
  }

  const title = typeof payload.title === 'string' ? payload.title.trim().slice(0, 200) : '';
  if (!title) return fail(message, 'INVALID_TITLE', 'title is required (max 200 chars).');

  const description =
    typeof payload.description === 'string' && payload.description.trim()
      ? payload.description.trim().slice(0, 5000)
      : null;

  const priority = String(payload.priority ?? 'NORMAL').toUpperCase();
  if (!TASK_PRIORITIES.includes(priority as any)) {
    return fail(message, 'INVALID_PRIORITY', `priority must be one of: ${TASK_PRIORITIES.join(', ')}.`);
  }

  const category = String(payload.category ?? 'GENERAL').toUpperCase();
  if (!TASK_CATEGORIES.includes(category as any)) {
    return fail(message, 'INVALID_CATEGORY', `category must be one of: ${TASK_CATEGORIES.join(', ')}.`);
  }

  const dueDate = parseDueDate(payload.dueDate);
  if (!dueDate.ok) return fail(message, 'INVALID_DUE_DATE', 'dueDate must be a valid ISO date.');

  const assignee = await resolveAssignee(tenantId, payload.assignee, owner);
  if (!assignee.ok) return fail(message, assignee.code, assignee.message);

  const sourceRef =
    typeof payload.sourceRef === 'string' && payload.sourceRef.trim()
      ? payload.sourceRef.trim().slice(0, 200)
      : `a2a:${message.from}`;

  const [task] = await db
    .insert(nexusTasks)
    .values({
      canonicalOrgId: tenantId,
      title,
      description,
      priority,
      category,
      assigneeCollaboratorId: assignee.collaboratorId,
      createdBy: owner,
      dueDate: dueDate.date,
      sourceRef,
      visibility: 'TEAM_VISIBLE',
    })
    .returning({
      id: nexusTasks.id,
      title: nexusTasks.title,
      status: nexusTasks.status,
      priority: nexusTasks.priority,
      category: nexusTasks.category,
      assigneeCollaboratorId: nexusTasks.assigneeCollaboratorId,
      dueDate: nexusTasks.dueDate,
      sourceRef: nexusTasks.sourceRef,
      createdAt: nexusTasks.createdAt,
    });

  await SecurityAuditLogger.logEvent({
    organizationId: tenantId,
    actorId: `a2a:${message.from}`,
    eventType: 'TASK_CREATED_VIA_A2A',
    severity: 'INFO',
    policyDecision: 'ALLOW',
    correlationId: message.messageId,
    metadata: {
      taskId: task?.id,
      assignee: assignee.collaboratorId,
      owner,
      category,
      priority,
      capability: 'hermes.tasks.write',
    },
  }).catch(() => {});

  return {
    success: true,
    messageId: `resp_${crypto.randomUUID()}`,
    correlationId: message.messageId,
    type: 'tasks.response' as any,
    payload: { status: 'TASK_CREATED', tenantId, task },
  };
}

// ─── tasks.update ───────────────────────────────────────────────────────────

export async function handleTaskUpdate(message: A2AMessage<any>): Promise<A2AProcessingResult> {
  const payload = (message.payload || {}) as Record<string, any>;
  const tenantId = typeof payload.tenantId === 'string' ? payload.tenantId.trim() : '';
  if (!tenantId) return fail(message, 'TENANT_REQUIRED', 'Tasks require a tenant-bound agent.');

  const id = String(payload.id ?? payload.taskId ?? '').trim();
  if (!UUID.test(id)) return fail(message, 'INVALID_TASK_ID', 'id must be a task UUID.');

  const action = String(payload.action ?? '').toUpperCase();
  const allowed = ['ASSIGN', 'EDIT', 'COMPLETE', 'REOPEN', 'CANCEL'];
  if (!allowed.includes(action)) {
    return fail(message, 'INVALID_ACTION', `action must be one of: ${allowed.join(', ')}.`);
  }

  const [existing] = await db
    .select({ id: nexusTasks.id, status: nexusTasks.status })
    .from(nexusTasks)
    .where(and(eq(nexusTasks.id, id), eq(nexusTasks.canonicalOrgId, tenantId)))
    .limit(1);

  if (!existing) {
    return fail(message, 'TASK_NOT_FOUND', `Task ${id} does not exist in tenant '${tenantId}'.`);
  }

  const now = new Date();
  const patch: Record<string, unknown> = { updatedAt: now };

  if (action === 'ASSIGN') {
    const owner = await resolveAgentOwner(message.from);
    if (!owner) {
      return fail(message, 'AGENT_OWNER_UNRESOLVED', `Agent '${message.from}' has no approved owner.`);
    }
    const assignee = await resolveAssignee(tenantId, payload.assignee, owner);
    if (!assignee.ok) return fail(message, assignee.code, assignee.message);
    patch.assigneeCollaboratorId = assignee.collaboratorId;
  }

  if (action === 'EDIT') {
    if (typeof payload.title === 'string' && payload.title.trim()) {
      patch.title = payload.title.trim().slice(0, 200);
    }
    if (typeof payload.description === 'string') {
      patch.description = payload.description.trim().slice(0, 5000) || null;
    }
    if (payload.priority !== undefined) {
      const priority = String(payload.priority).toUpperCase();
      if (!TASK_PRIORITIES.includes(priority as any)) {
        return fail(message, 'INVALID_PRIORITY', `priority must be one of: ${TASK_PRIORITIES.join(', ')}.`);
      }
      patch.priority = priority;
    }
    if (payload.category !== undefined) {
      const category = String(payload.category).toUpperCase();
      if (!TASK_CATEGORIES.includes(category as any)) {
        return fail(message, 'INVALID_CATEGORY', `category must be one of: ${TASK_CATEGORIES.join(', ')}.`);
      }
      patch.category = category;
    }
    if (payload.dueDate !== undefined) {
      const dueDate = parseDueDate(payload.dueDate);
      if (!dueDate.ok) return fail(message, 'INVALID_DUE_DATE', 'dueDate must be a valid ISO date.');
      patch.dueDate = dueDate.date;
    }
  }

  if (action === 'COMPLETE') {
    patch.status = 'DONE';
    patch.completedAt = now;
  }
  if (action === 'REOPEN') {
    patch.status = 'OPEN';
    patch.completedAt = null;
  }
  if (action === 'CANCEL') {
    patch.status = 'CANCELLED';
    patch.cancelledAt = now;
  }

  const [task] = await db
    .update(nexusTasks)
    .set(patch)
    .where(and(eq(nexusTasks.id, id), eq(nexusTasks.canonicalOrgId, tenantId)))
    .returning({
      id: nexusTasks.id,
      title: nexusTasks.title,
      status: nexusTasks.status,
      priority: nexusTasks.priority,
      category: nexusTasks.category,
      assigneeCollaboratorId: nexusTasks.assigneeCollaboratorId,
      dueDate: nexusTasks.dueDate,
      completedAt: nexusTasks.completedAt,
      updatedAt: nexusTasks.updatedAt,
    });

  await SecurityAuditLogger.logEvent({
    organizationId: tenantId,
    actorId: `a2a:${message.from}`,
    eventType: 'TASK_UPDATED_VIA_A2A',
    severity: 'INFO',
    policyDecision: 'ALLOW',
    correlationId: message.messageId,
    metadata: { taskId: id, action, fields: Object.keys(patch), capability: 'hermes.tasks.write' },
  }).catch(() => {});

  return {
    success: true,
    messageId: `resp_${crypto.randomUUID()}`,
    correlationId: message.messageId,
    type: 'tasks.response' as any,
    payload: { status: 'TASK_UPDATED', action, tenantId, task },
  };
}

// ─── deals.create ───────────────────────────────────────────────────────────

export async function handleDealCreate(message: A2AMessage<any>): Promise<A2AProcessingResult> {
  const payload = (message.payload || {}) as Record<string, any>;
  const tenantId = typeof payload.tenantId === 'string' ? payload.tenantId.trim() : '';

  if (tenantId !== 'pandoras') {
    return fail(
      message,
      'DEALS_SCOPE_PANDORAS_ONLY',
      `Deal rooms are scoped to 'pandoras'; agent tenant is '${tenantId || 'none'}'.`,
    );
  }

  const kind = String(payload.kind ?? 'PROPOSAL').toUpperCase();
  if (!DEAL_KINDS.includes(kind as any)) {
    return fail(message, 'INVALID_DEAL_KIND', `kind must be one of: ${DEAL_KINDS.join(', ')}.`);
  }

  const counterparty = typeof payload.counterparty === 'string' ? payload.counterparty.trim().slice(0, 200) : '';
  if (!counterparty) {
    return fail(message, 'INVALID_COUNTERPARTY', 'counterparty is required.');
  }

  // Documento de lectura sólo si es una propuesta; un contrato siempre se firma.
  const signatureRequired = payload.signatureRequired !== false;
  if (!signatureRequired && kind !== 'PROPOSAL') {
    return fail(
      message,
      'SIGNATURE_REQUIRED_KIND',
      'Only a PROPOSAL can be a read-only document.',
    );
  }

  const title = typeof payload.title === 'string' ? payload.title.trim().slice(0, 200) : '';
  const summary = typeof payload.summary === 'string' ? payload.summary.trim().slice(0, 2000) : '';
  const company = typeof payload.company === 'string' && payload.company.trim() ? payload.company.trim() : "Pandora's";

  const signers = Array.isArray(payload.signers)
    ? payload.signers
        .map((entry: any) => String(entry?.email ?? entry ?? '').trim().toLowerCase())
        .filter((email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        .slice(0, 20)
        .map((email: string) => ({ email }))
    : [];

  const { createRoom } = await import('@saasfly/nexus-deals-sdk');
  const created = await createRoom({
    kind: kind as any,
    counterparty,
    title: title || undefined,
    summary: summary || undefined,
    company,
    // NDA activo por defecto: el contenido no se sirve sin firma.
    ndaEnabled: payload.ndaEnabled !== false,
    signatureRequired,
    pofEnabled: payload.pofEnabled === true,
    signers,
    // El agente firma sus actos: quién abrió la sala queda en `created_by`.
    actor: `agent:${message.from}`,
  });
  if (!created) throw new Error('createRoom returned no room');
  const room = created;

  await SecurityAuditLogger.logEvent({
    organizationId: tenantId,
    actorId: `a2a:${message.from}`,
    eventType: 'DEAL_ROOM_CREATED_VIA_A2A',
    severity: 'INFO',
    policyDecision: 'ALLOW',
    correlationId: message.messageId,
    metadata: { publicId: room.publicId, kind, ndaEnabled: payload.ndaEnabled !== false },
  }).catch(() => {});

  return {
    success: true,
    messageId: `resp_${crypto.randomUUID()}`,
    correlationId: message.messageId,
    type: 'deals.response' as any,
    payload: {
      status: 'DEAL_DRAFT_CREATED',
      tenantId,
      publicId: room.publicId,
      kind,
      roomStatus: room.status,
      ndaEnabled: room.ndaEnabled,
      // Recordatorio explícito: el agente no comparte ni firma.
      note: 'La sala queda en DRAFT. Compartir el enlace, invitar firmantes y firmar son actos humanos en Nexus.',
    },
  };
}

// ─── dealPods.create ────────────────────────────────────────────────────────

export async function handleDealPodCreate(message: A2AMessage<any>): Promise<A2AProcessingResult> {
  const payload = (message.payload || {}) as Record<string, any>;
  const tenantId = typeof payload.tenantId === 'string' ? payload.tenantId.trim() : '';

  if (tenantId !== 'pandoras') {
    return fail(
      message,
      'PODS_SCOPE_PANDORAS_ONLY',
      `Deal pods are scoped to 'pandoras'; agent tenant is '${tenantId || 'none'}'.`,
    );
  }

  const code = typeof payload.code === 'string' ? payload.code.trim().toUpperCase() : '';
  if (!/^[A-Z0-9][A-Z0-9-]{2,63}$/.test(code)) {
    return fail(message, 'INVALID_POD_CODE', 'code must be 3–64 chars: A–Z, 0–9 and dashes.');
  }

  const displayName =
    typeof payload.displayName === 'string' ? payload.displayName.trim().slice(0, 255) : '';
  if (!displayName) return fail(message, 'INVALID_POD_NAME', 'displayName is required.');

  const confidentiality = String(payload.confidentiality ?? 'OFF_MARKET').toUpperCase();
  if (!['PUBLIC', 'PRIVATE', 'OFF_MARKET'].includes(confidentiality)) {
    return fail(message, 'INVALID_CONFIDENTIALITY', 'confidentiality must be PUBLIC, PRIVATE or OFF_MARKET.');
  }

  try {
    const [pod] = await db
      .insert(nexusDealPods)
      .values({
        code,
        displayName,
        // PAUSED: existe en el vocabulario del pod y no está operando. `DRAFT`
        // no es un estado válido para pods (la consola no lo conoce).
        status: 'PAUSED',
        confidentiality,
        canonicalOrgId: tenantId,
        createdBy: `agent:${message.from}`,
        config: {},
      })
      .returning({
        code: nexusDealPods.code,
        displayName: nexusDealPods.displayName,
        status: nexusDealPods.status,
        confidentiality: nexusDealPods.confidentiality,
        createdAt: nexusDealPods.createdAt,
      });

    await SecurityAuditLogger.logEvent({
      organizationId: tenantId,
      actorId: `a2a:${message.from}`,
      eventType: 'DEAL_POD_CREATED_VIA_A2A',
      severity: 'INFO',
      policyDecision: 'ALLOW',
      correlationId: message.messageId,
      metadata: { code, confidentiality },
    }).catch(() => {});

    return {
      success: true,
      messageId: `resp_${crypto.randomUUID()}`,
      correlationId: message.messageId,
      type: 'deals.response' as any,
      payload: {
        status: 'DEAL_POD_DRAFT_CREATED',
        tenantId,
        pod,
        note: 'El pod queda en PAUSA: activar, cargar contactos o abrir accesos es acto humano.',
      },
    };
  } catch (err: any) {
    const detail = String(err?.message ?? '');
    if (/duplicate key|unique constraint/i.test(detail)) {
      return fail(message, 'POD_CODE_TAKEN', `Pod code '${code}' already exists.`);
    }
    throw err;
  }
}
