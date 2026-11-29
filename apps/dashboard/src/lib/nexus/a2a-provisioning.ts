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
import { db, eq, and, desc, gte, inArray, sql } from '@saasfly/db-core';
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
import {
  createAgent,
  decryptSecret,
  encryptSecret,
  evaluateA2AAutoApproval,
  A2A_AUTO_EXPIRY_DAYS,
  A2A_REVOCATION_COOLDOWN_DAYS,
  type A2APolicyResult,
} from '@saasfly/hermes-core';
import { createHash, randomBytes } from 'node:crypto';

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
  /** Caducidad del agente (90 días desde su alta). */
  expiresAt: Date | null;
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
  const [collaborator] = await db
    .select({
      verifiedWalletAddress: nexusCollaborators.verifiedWalletAddress,
      walletVerifiedAt: nexusCollaborators.walletVerifiedAt,
      agentQuota: nexusCollaborators.agentQuota,
    })
    .from(nexusCollaborators)
    .where(eq(nexusCollaborators.id, collaboratorId))
    .limit(1);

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
        expiresAt: hermesAgents.expiresAt,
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
        expiresAt: agent.expiresAt,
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

  return {
    requests,
    agents,
    wallet: {
      verifiedAddress: collaborator?.verifiedWalletAddress ?? null,
      verifiedAt: collaborator?.walletVerifiedAt ?? null,
    },
    quota: Number(collaborator?.agentQuota ?? 2),
  };
}

export interface CreateA2ARequestInput {
  collaborator: { id: number; email: string | null; name: string | null; role: string | null; canonicalOrgId: string | null };
  agentId: unknown;
  name: unknown;
  walletAddress: unknown;
  capabilities: unknown;
  /** EXPANSION = pide más agentes o más días (siempre pasa por un humano). */
  kind?: 'AGENT' | 'EXPANSION';
  escalation?: Record<string, unknown> | null;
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

  // Cupo de agentes activos (base 2). Las ampliaciones aprobadas lo suben.
  if ((input.kind ?? 'AGENT') === 'AGENT') {
    const context = await getAutoApprovalContext(input.collaborator.id);
    const [quotaRow] = await db
      .select({ quota: nexusCollaborators.agentQuota })
      .from(nexusCollaborators)
      .where(eq(nexusCollaborators.id, input.collaborator.id))
      .limit(1);
    const quota = Number(quotaRow?.quota ?? 2);
    if (context.activeAgents >= quota) {
      return { ok: false as const, error: 'AGENT_QUOTA_REACHED', quota, activeAgents: context.activeAgents };
    }
  }

  // Un agentId no puede reutilizarse ni pisar un agente vivo.
  const [existingAgent] = await db
    .select({ agentId: hermesAgents.agentId, isActive: hermesAgents.isActive, canonicalOrgId: hermesAgents.canonicalOrgId })
    .from(hermesAgents)
    .where(eq(hermesAgents.agentId, agentId))
    .limit(1);

  // Sólo un agente ACTIVO ocupa el nombre: un agente revocado lo libera.
  if (existingAgent?.isActive) {
    return { ok: false as const, error: 'AGENT_ID_TAKEN' };
  }

  const [created] = await db
    .insert(agentA2aRequests)
    .values({
      kind: input.kind ?? 'AGENT',
      escalation: (input.escalation ?? null) as any,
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
    /**
     * Si quedó una fila INACTIVA con ese `agentId` (revocada antes de este
     * cambio), se renombra para liberar el índice único. Sin esto, aprobar la
     * nueva solicitud del mismo nombre fallaría en la base.
     */
    const [stale] = await db
      .select({ agentId: hermesAgents.agentId, isActive: hermesAgents.isActive })
      .from(hermesAgents)
      .where(eq(hermesAgents.agentId, request.agentId))
      .limit(1);

    if (stale && !stale.isActive) {
      await db
        .update(hermesAgents)
        .set({ agentId: `${stale.agentId}__revoked_${Date.now().toString(36)}`.slice(0, 255) })
        .where(and(eq(hermesAgents.agentId, stale.agentId), eq(hermesAgents.isActive, false)));
    }

    const created = await createAgent({
      agentId: request.agentId,
      name: request.name,
      walletAddress: request.walletAddress,
      capabilities: request.capabilities,
      canonicalOrgId: request.canonicalOrgId,
      // Todo agente nace con caducidad: una credencial de máquina no es eterna.
      expiresAt: new Date(Date.now() + A2A_AUTO_EXPIRY_DAYS * 24 * 60 * 60 * 1000),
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
  /**
   * Al revocar, el `agentId` se libera: la fila se renombra con un sufijo y queda
   * inactiva. Antes el nombre quedaba tomado para siempre (el índice único de
   * `hermes_agents.agent_id`), así que quien revocaba por error no podía volver a
   * crear el mismo agente: "Ese agentId ya existe".
   */
  const freedId = `${input.agentId}__revoked_${Date.now().toString(36)}`.slice(0, 255);

  const [updated] = await db
    .update(hermesAgents)
    .set({ isActive: false, agentId: freedId, updatedAt: new Date() })
    .where(and(eq(hermesAgents.agentId, input.agentId), eq(hermesAgents.isActive, true)))
    .returning({ agentId: hermesAgents.agentId });

  if (!updated) return { ok: false as const, error: 'NOT_FOUND' };

  await db
    .update(a2aAgentLimits)
    .set({ suspendedAt: new Date(), suspendReason: input.reason?.slice(0, 300) ?? null, updatedAt: new Date() })
    .where(eq(a2aAgentLimits.agentId, input.agentId));

  // Marca la solicitud: es la señal que usa la política para el enfriamiento
  // (la fila del agente ya está renombrada, así que no sirve para buscar).
  await db
    .update(agentA2aRequests)
    .set({ status: 'REVOKED', updatedAt: new Date() })
    .where(and(eq(agentA2aRequests.agentId, input.agentId), eq(agentA2aRequests.status, 'APPROVED')));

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

/**
 * Rota el secreto HMAC de un agente ACTIVO y lo devuelve UNA vez.
 *
 * Existe porque el secreto se muestra una sola vez al aprobar: si el admin no lo
 * copió (o se perdió), la única salida era revocar y rehacer todo — perdiendo el
 * historial y bloqueando el `agentId`. Esto lo resuelve sin destruir nada.
 */
export async function rotateA2AAgentSecret(input: { agentId: string }) {
  const plainSecret = randomBytes(32).toString('hex');
  const hash = createHash('sha256').update(plainSecret).digest('hex');

  const [updated] = await db
    .update(hermesAgents)
    .set({
      hmacSecretHash: hash,
      hmacSecretEncrypted: encryptSecret(plainSecret),
      updatedAt: new Date(),
    })
    .where(and(eq(hermesAgents.agentId, input.agentId), eq(hermesAgents.isActive, true)))
    .returning({ agentId: hermesAgents.agentId });

  if (!updated) return { ok: false as const, error: 'AGENT_NOT_FOUND_OR_REVOKED' };
  return { ok: true as const, agentId: updated.agentId, secret: plainSecret };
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

/**
 * 🧮 Contexto que necesita la política de auto-aprobación.
 *
 * Tres consultas acotadas: agentes activos, revocaciones recientes y
 * auto-aprobaciones de hoy. Todo por colaborador; nada global.
 */
export async function getAutoApprovalContext(collaboratorId: number) {
  const since = new Date(Date.now() - A2A_REVOCATION_COOLDOWN_DAYS * 24 * 60 * 60 * 1000);
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const approved = await db
    .select({ agentId: agentA2aRequests.agentId })
    .from(agentA2aRequests)
    .where(and(eq(agentA2aRequests.collaboratorId, collaboratorId), eq(agentA2aRequests.status, 'APPROVED')));

  const agentIds = approved.map((row) => row.agentId);
  let activeAgents = 0;
  if (agentIds.length > 0) {
    const rows = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(hermesAgents)
      .where(and(inArray(hermesAgents.agentId, agentIds), eq(hermesAgents.isActive, true)));
    activeAgents = Number(rows[0]?.n ?? 0);
  }

  const [revoked] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(agentA2aRequests)
    .where(
      and(
        eq(agentA2aRequests.collaboratorId, collaboratorId),
        inArray(agentA2aRequests.status, ['REJECTED', 'REVOKED']),
        gte(agentA2aRequests.updatedAt, since),
      ),
    );

  const [auto] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(agentA2aRequests)
    .where(
      and(
        eq(agentA2aRequests.collaboratorId, collaboratorId),
        eq(agentA2aRequests.status, 'APPROVED'),
        gte(agentA2aRequests.decidedAt, startOfDay),
        sql`${agentA2aRequests.policyVersion} IS NOT NULL`,
      ),
    );

  return {
    activeAgents,
    revokedRecently: Number(revoked?.n ?? 0) > 0,
    autoApprovalsToday: Number(auto?.n ?? 0),
  };
}

/**
 * Evalúa la política y, si concede, aprueba por el MISMO camino que un humano
 * (mismos efectos, mismos límites), dejando `decidedBy = 'policy:a2a-v1'`.
 */
export async function maybeAutoApprove(input: {
  requestId: string;
  collaboratorId: number;
  role: string | null;
  walletAddress: string;
  capabilities: string[];
}): Promise<A2APolicyResult | null> {
  const [collaborator] = await db
    .select({
      status: nexusCollaborators.status,
      role: nexusCollaborators.role,
      permissions: nexusCollaborators.permissions,
      verifiedWalletAddress: nexusCollaborators.verifiedWalletAddress,
      walletVerifiedAt: nexusCollaborators.walletVerifiedAt,
    })
    .from(nexusCollaborators)
    .where(eq(nexusCollaborators.id, input.collaboratorId))
    .limit(1);

  if (!collaborator) return null;

  const role = String(collaborator.role ?? '').toUpperCase();
  const perms = (collaborator.permissions ?? {}) as Record<string, boolean>;
  const context = await getAutoApprovalContext(input.collaboratorId);

  const decision = evaluateA2AAutoApproval({
    collaborator: {
      status: collaborator.status,
      role: collaborator.role,
      canDevelop: role === 'ADMIN' || role === 'SUPER_ADMIN' || perms.developer === true,
      verifiedWalletAddress: collaborator.verifiedWalletAddress,
      walletVerifiedAt: collaborator.walletVerifiedAt,
    },
    request: { kind: 'AGENT', walletAddress: input.walletAddress, capabilities: input.capabilities },
    context,
  });

  if (!decision.allow) return decision;

  const approved = await approveA2ARequest({
    requestId: input.requestId,
    decidedBy: `policy:${decision.policyVersion}`,
    limitsRole: input.role,
  });

  if (!approved.ok) return { ...decision, allow: false, code: 'NOT_AN_AGENT_REQUEST', reason: approved.error };

  // Se marca la solicitud con la versión de la política que la aprobó.
  await db
    .update(agentA2aRequests)
    .set({ policyVersion: decision.policyVersion })
    .where(eq(agentA2aRequests.id, input.requestId));

  return { ...decision, approved: approved as any } as any;
}

/** Guarda la prueba de control de la wallet (firma del desafío). */
export async function recordWalletVerification(input: {
  collaboratorId: number;
  walletAddress: string;
}) {
  const [row] = await db
    .update(nexusCollaborators)
    .set({
      verifiedWalletAddress: input.walletAddress.toLowerCase(),
      walletVerifiedAt: new Date(),
    })
    .where(eq(nexusCollaborators.id, input.collaboratorId))
    .returning({ id: nexusCollaborators.id, walletAddress: nexusCollaborators.verifiedWalletAddress });

  return row ?? null;
}

/**
 * ⬆️ Ampliación: más agentes o más días. Siempre la decide una persona.
 *
 * No reutiliza `createA2ARequest` porque una ampliación no crea un agente (no
 * tiene capacidades ni wallet nueva): sólo pide subir el cupo o extender la
 * caducidad. Se guarda con `kind = 'EXPANSION'` y `escalation` describiendo qué se
 * pidió, para que el aprobador sepa exactamente qué aplica.
 */
export async function createEscalation(input: {
  collaborator: { id: number; email: string | null; name: string | null; role: string | null; canonicalOrgId: string | null };
  moreAgents: number;
  extraDays: number;
  reason: string;
  agentId: string | null;
}) {
  const tenant = input.collaborator.canonicalOrgId;
  if (!tenant) return { ok: false as const, error: 'TENANT_UNRESOLVED' };

  const [created] = await db
    .insert(agentA2aRequests)
    .values({
      kind: 'EXPANSION',
      collaboratorId: input.collaborator.id,
      canonicalOrgId: tenant,
      // El agentId es NOT NULL: se guarda el agente afectado o un marcador.
      agentId: (input.agentId ?? `expansion-${input.collaborator.id}`).slice(0, 255),
      name: `Ampliación · ${input.collaborator.name ?? input.collaborator.email ?? 'colaborador'}`.slice(0, 255),
      walletAddress: '0x0000000000000000000000000000000000000000',
      capabilities: [],
      escalation: {
        moreAgents: input.moreAgents,
        extraDays: input.extraDays,
        reason: input.reason,
        agentId: input.agentId,
      },
      status: 'PENDING',
      requestedBy: input.collaborator.email ?? `collaborator:${input.collaborator.id}`,
    })
    .onConflictDoNothing()
    .returning();

  if (!created) return { ok: false as const, error: 'REQUEST_ALREADY_PENDING' };
  return { ok: true as const, request: created };
}

/**
 * Aplica una ampliación aprobada: sube el cupo de agentes y/o extiende la
 * caducidad del agente indicado. Nunca toca capacidades.
 */
export async function applyEscalation(requestId: string) {
  const [request] = await db
    .select({
      collaboratorId: agentA2aRequests.collaboratorId,
      escalation: agentA2aRequests.escalation,
    })
    .from(agentA2aRequests)
    .where(eq(agentA2aRequests.id, requestId))
    .limit(1);

  if (!request) return { ok: false as const, error: 'NOT_FOUND' };

  const escalation = (request.escalation ?? {}) as { moreAgents?: number; extraDays?: number; agentId?: string | null };
  const applied: string[] = [];

  if (Number(escalation.moreAgents) > 0) {
    await db
      .update(nexusCollaborators)
      .set({ agentQuota: sql`${nexusCollaborators.agentQuota} + ${Number(escalation.moreAgents)}` })
      .where(eq(nexusCollaborators.id, request.collaboratorId));
    applied.push(`+${Number(escalation.moreAgents)} agentes`);
  }

  if (Number(escalation.extraDays) > 0 && escalation.agentId) {
    await db
      .update(hermesAgents)
      .set({
        expiresAt: sql`COALESCE(${hermesAgents.expiresAt}, now()) + (${Number(escalation.extraDays)} * interval '1 day')`,
        updatedAt: new Date(),
      })
      .where(eq(hermesAgents.agentId, String(escalation.agentId)));
    applied.push(`+${Number(escalation.extraDays)} días a ${escalation.agentId}`);
  }

  return { ok: true as const, applied };
}
