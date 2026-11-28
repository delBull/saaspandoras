/**
 * 🔐 Alta de identidad A2A para agentes externos (ADR-021 fase 4)
 *
 * Separa dos credenciales que se confundían:
 *   - `nxk_…`  → delegación de la PERSONA en Nexus (`/api/agent/*`).
 *   - agente A2A → fila en `hermes_agents` (agent_id + wallet + secreto HMAC
 *     propio + capacidades) para hablar por `/api/v1/a2a/messages`.
 *
 * Flujo:
 *   1. el colaborador con `developer` pide su agente (agentId, wallet, capacidades);
 *   2. un ADMIN/SUPER_ADMIN aprueba (o el propio admin crea directo);
 *   3. al aprobar se crea `hermes_agents` con sus capacidades, su secreto y sus
 *      límites por rol, y el secreto se devuelve UNA vez.
 *
 * Reglas que no se mueven:
 *   - las capacidades se recortan contra el catálogo del rol (nunca del cliente);
 *   - el tenant sale del colaborador, no del body;
 *   - un agente revocado no vuelve a entrar (is_active = false + límites suspendidos).
 */
import { db, eq, and, desc, inArray } from '@saasfly/db-core';
import {
  agentA2aRequests,
  a2aAgentLimits,
  hermesAgents,
  nexusCollaborators,
} from '@saasfly/db/schema';
import {
  a2aCapabilitiesForRole,
  a2aLimitsForRole,
  filterRequestedCapabilities,
  isValidAgentId,
  A2A_CAPABILITIES,
} from '@saasfly/shared';
import { createAgent, decryptSecret } from '@saasfly/hermes-core';

export interface A2ARequestRow {
  id: string;
  agentId: string;
  name: string;
  walletAddress: string;
  capabilities: string[];
  status: string;
  requestedBy: string;
  decidedBy: string | null;
  decidedAt: Date | null;
  decisionNote: string | null;
  createdAt: Date;
  collaboratorId: number;
}

export interface A2AAgentRow {
  agentId: string;
  name: string;
  walletAddress: string | null;
  capabilities: string[];
  isActive: boolean;
  createdAt: Date;
  canonicalOrgId: string | null;
  lastUsedAt: Date | null;
  limits: {
    perHour: number;
    perDay: number;
    usedThisHour: number;
    usedToday: number;
    suspendedAt: Date | null;
  } | null;
}

/** Catálogo que puede pedir un colaborador, con etiquetas para la UI. */
export function catalogForRole(role: string | null | undefined) {
  const allowed = new Set(a2aCapabilitiesForRole(role));
  return A2A_CAPABILITIES.filter((capability) => allowed.has(capability.id));
}

export async function findCollaboratorById(id: number) {
  const [row] = await db
    .select({
      id: nexusCollaborators.id,
      name: nexusCollaborators.name,
      email: nexusCollaborators.email,
      role: nexusCollaborators.role,
      status: nexusCollaborators.status,
      permissions: nexusCollaborators.permissions,
      canonicalOrgId: nexusCollaborators.canonicalOrgId,
    })
    .from(nexusCollaborators)
    .where(eq(nexusCollaborators.id, id))
    .limit(1);
  return row ?? null;
}

/** Estado completo para la pestaña A2A del Developer Hub. */
export async function listA2AState(collaboratorId: number) {
  const requests = await db
    .select()
    .from(agentA2aRequests)
    .where(eq(agentA2aRequests.collaboratorId, collaboratorId))
    .orderBy(desc(agentA2aRequests.createdAt))
    .limit(20);

  const agentIds = requests.filter((r) => r.status === 'APPROVED').map((r) => r.agentId);
  let agents: A2AAgentRow[] = [];

  if (agentIds.length > 0) {
    const rows = await db
      .select({
        agentId: hermesAgents.agentId,
        name: hermesAgents.name,
        walletAddress: hermesAgents.walletAddress,
        capabilities: hermesAgents.capabilities,
        isActive: hermesAgents.isActive,
        createdAt: hermesAgents.createdAt,
        canonicalOrgId: hermesAgents.canonicalOrgId,
      })
      .from(hermesAgents)
      .where(inArray(hermesAgents.agentId, agentIds));

    const limitsRows = await db
      .select()
      .from(a2aAgentLimits)
      .where(inArray(a2aAgentLimits.agentId, agentIds));

    const limitsByAgent = new Map(limitsRows.map((limit) => [limit.agentId, limit]));

    agents = rows.map((agent) => {
      const limit = limitsByAgent.get(agent.agentId);
      return {
        agentId: agent.agentId,
        name: agent.name,
        walletAddress: agent.walletAddress,
        capabilities: (agent.capabilities as string[] | null) ?? [],
        isActive: agent.isActive,
        createdAt: agent.createdAt,
        canonicalOrgId: agent.canonicalOrgId,
        lastUsedAt: null,
        limits: limit
          ? {
              perHour: limit.maxMessagesPerHour,
              perDay: limit.maxMessagesPerDay,
              usedThisHour: limit.usedThisHour,
              usedToday: limit.usedToday,
              suspendedAt: limit.suspendedAt,
            }
          : null,
      };
    });
  }

  return { requests, agents };
}

export interface CreateA2ARequestInput {
  collaborator: { id: number; email: string | null; name: string | null; role: string | null; canonicalOrgId: string | null };
  agentId: unknown;
  name: unknown;
  walletAddress: unknown;
  capabilities: unknown;
}

/**
 * Crea la SOLICITUD (queda PENDING hasta que un admin la apruebe).
 * No escribe `hermes_agents`: eso ocurre al aprobar (o al crearla un admin).
 */
export async function createA2ARequest(input: CreateA2ARequestInput) {
  const agentId = typeof input.agentId === 'string' ? input.agentId.trim().toLowerCase() : '';
  if (!isValidAgentId(agentId)) {
    return { ok: false as const, error: 'INVALID_AGENT_ID' };
  }

  const name = typeof input.name === 'string' ? input.name.trim().slice(0, 120) : '';
  if (name.length < 2) return { ok: false as const, error: 'INVALID_NAME' };

  const walletAddress = typeof input.walletAddress === 'string' ? input.walletAddress.trim() : '';
  if (!/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
    return { ok: false as const, error: 'INVALID_WALLET' };
  }

  const { accepted, denied, unknown } = filterRequestedCapabilities(input.collaborator.role, input.capabilities);
  if (denied.length > 0 || unknown.length > 0) {
    return { ok: false as const, error: 'CAPABILITIES_NOT_ALLOWED', denied, unknown };
  }
  if (accepted.length === 0) {
    return { ok: false as const, error: 'NO_CAPABILITIES' };
  }

  const tenant = input.collaborator.canonicalOrgId;
  if (!tenant) return { ok: false as const, error: 'TENANT_UNRESOLVED' };

  // Un agentId no puede reutilizarse ni pisar un agente vivo.
  const [existingAgent] = await db
    .select({ agentId: hermesAgents.agentId, isActive: hermesAgents.isActive, canonicalOrgId: hermesAgents.canonicalOrgId })
    .from(hermesAgents)
    .where(eq(hermesAgents.agentId, agentId))
    .limit(1);

  if (existingAgent) {
    return { ok: false as const, error: 'AGENT_ID_TAKEN' };
  }

  const [created] = await db
    .insert(agentA2aRequests)
    .values({
      collaboratorId: input.collaborator.id,
      canonicalOrgId: tenant,
      agentId,
      name,
      walletAddress: walletAddress.toLowerCase(),
      capabilities: accepted,
      status: 'PENDING',
      requestedBy: input.collaborator.email ?? `collaborator:${input.collaborator.id}`,
    })
    .onConflictDoNothing()
    .returning();

  if (!created) {
    return { ok: false as const, error: 'REQUEST_ALREADY_PENDING' };
  }

  return { ok: true as const, request: created };
}

/**
 * Materializa el agente. Devuelve el secreto en claro UNA vez (no se almacena).
 * `limitsRole` es el rol del SOLICITANTE: sus límites, no los de quien aprueba.
 */
export async function approveA2ARequest(input: {
  requestId: string;
  decidedBy: string;
  limitsRole: string | null;
}) {
  const [request] = await db
    .select()
    .from(agentA2aRequests)
    .where(eq(agentA2aRequests.id, input.requestId))
    .limit(1);

  if (!request) return { ok: false as const, error: 'NOT_FOUND' };
  if (request.status !== 'PENDING') return { ok: false as const, error: 'ALREADY_DECIDED' };

  // El estado se reclama de forma atómica: dos admins aprobando a la vez no
  // pueden crear dos agentes con el mismo agentId.
  const [claimed] = await db
    .update(agentA2aRequests)
    .set({ status: 'APPROVING', decidedBy: input.decidedBy, decidedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(agentA2aRequests.id, request.id), eq(agentA2aRequests.status, 'PENDING')))
    .returning();

  if (!claimed) return { ok: false as const, error: 'ALREADY_DECIDED' };

  try {
    const created = await createAgent({
      agentId: request.agentId,
      name: request.name,
      walletAddress: request.walletAddress,
      capabilities: request.capabilities,
      canonicalOrgId: request.canonicalOrgId,
    });
    const agent = created?.agent;
    if (!agent) throw new Error('AGENT_INSERT_FAILED');
    const plainSecret = created.plainSecret;

    const limits = a2aLimitsForRole(input.limitsRole);
    await db
      .insert(a2aAgentLimits)
      .values({
        agentId: agent.agentId,
        maxMessagesPerHour: limits.perHour,
        maxMessagesPerDay: limits.perDay,
      })
      .onConflictDoNothing();

    await db
      .update(agentA2aRequests)
      .set({ status: 'APPROVED', updatedAt: new Date() })
      .where(eq(agentA2aRequests.id, request.id));

    return {
      ok: true as const,
      agent: {
        agentId: agent.agentId,
        name: agent.name,
        walletAddress: agent.walletAddress,
        capabilities: (agent.capabilities as string[] | null) ?? [],
      },
      // Única vez que se entrega.
      secret: plainSecret,
      limits,
    };
  } catch (err: any) {
    // Si el alta falla, la solicitud vuelve a PENDING (nada queda a medias).
    await db
      .update(agentA2aRequests)
      .set({ status: 'PENDING', decidedBy: null, decidedAt: null, updatedAt: new Date() })
      .where(eq(agentA2aRequests.id, request.id));
    console.error('[A2AProvisioning] No se pudo crear el agente:', err?.message || err);
    return { ok: false as const, error: 'AGENT_CREATE_FAILED' };
  }
}

export async function rejectA2ARequest(input: { requestId: string; decidedBy: string; note?: string | null }) {
  const [updated] = await db
    .update(agentA2aRequests)
    .set({
      status: 'REJECTED',
      decidedBy: input.decidedBy,
      decidedAt: new Date(),
      decisionNote: input.note?.slice(0, 500) ?? null,
      updatedAt: new Date(),
    })
    .where(and(eq(agentA2aRequests.id, input.requestId), eq(agentA2aRequests.status, 'PENDING')))
    .returning({ id: agentA2aRequests.id });

  return updated ? { ok: true as const } : { ok: false as const, error: 'NOT_FOUND_OR_DECIDED' };
}

/** Revoca un agente aprobado: corta el ingress y suspende su cuota. */
export async function revokeA2AAgent(input: { agentId: string; reason?: string | null }) {
  const [updated] = await db
    .update(hermesAgents)
    .set({ isActive: false, updatedAt: new Date() })
    .where(eq(hermesAgents.agentId, input.agentId))
    .returning({ agentId: hermesAgents.agentId });

  if (!updated) return { ok: false as const, error: 'NOT_FOUND' };

  await db
    .update(a2aAgentLimits)
    .set({ suspendedAt: new Date(), suspendReason: input.reason?.slice(0, 300) ?? null, updatedAt: new Date() })
    .where(eq(a2aAgentLimits.agentId, input.agentId));

  return { ok: true as const };
}

/** Secreto en claro del agente (sólo para la prueba de conexión server-side). */
export async function readAgentSecret(agentId: string): Promise<string | null> {
  const [row] = await db
    .select({ encrypted: hermesAgents.hmacSecretEncrypted, isActive: hermesAgents.isActive })
    .from(hermesAgents)
    .where(eq(hermesAgents.agentId, agentId))
    .limit(1);

  if (!row?.encrypted || !row.isActive) return null;
  try {
    return decryptSecret(row.encrypted);
  } catch (err: any) {
    console.error('[A2AProvisioning] No se pudo descifrar el secreto:', err?.message || err);
    return null;
  }
}

/** Solicitudes pendientes para la bandeja (sólo admin). */
export async function listPendingA2ARequests(limit = 50) {
  return db
    .select()
    .from(agentA2aRequests)
    .where(eq(agentA2aRequests.status, 'PENDING'))
    .orderBy(desc(agentA2aRequests.createdAt))
    .limit(limit);
}
