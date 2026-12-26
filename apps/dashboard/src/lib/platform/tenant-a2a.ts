import crypto from 'crypto';
import { db } from '@saasfly/db-core';
import { and, desc, eq, inArray } from '@saasfly/db-core';
import { a2aAgentLimits, hermesAgents } from '@saasfly/db-core/schema';
import {
  A2A_CAPABILITIES,
  a2aLimitsForRole,
  isValidAgentId,
} from '@saasfly/shared';
import { createAgent, encryptSecret } from '@saasfly/hermes-core';

/**
 * Identidad A2A para tenants (self-serve, auto-aprobada por el owner).
 *
 * Reglas:
 * - Reutiliza `hermes_agents` + `a2a_agent_limits` y el cifrado del vault de
 *   agentes de hermes-core; no crea un modelo paralelo ni toca Nexus.
 * - El `canonicalOrgId` del agente sale del proyecto autenticado (slug), nunca
 *   del cliente; el ingress `/api/v1/a2a/messages` fuerza el tenant del agente.
 * - Capacidades: catálogo tenant-scoped (operación del propio tenant). Se
 *   excluye la capacidad elevada `hermes.knowledge.grant` (compartir
 *   conocimiento entre agentes); no hay capacidades de admin de plataforma.
 * - El secreto HMAC se devuelve UNA vez; rotarlo reemplaza hash+cifrado.
 */

export const TENANT_A2A_ALLOWED_CAPABILITY_IDS: string[] = A2A_CAPABILITIES
  .map((capability) => capability.id)
  .filter((id) => id !== 'hermes.knowledge.grant');

export const TENANT_A2A_CATALOG = A2A_CAPABILITIES.filter((capability) =>
  TENANT_A2A_ALLOWED_CAPABILITY_IDS.includes(capability.id),
);

const TENANT_ROLE_LIMITS = a2aLimitsForRole('TENANT_ADMIN');
export const TENANT_A2A_LIMITS = {
  perHour: TENANT_ROLE_LIMITS.perHour,
  perDay: TENANT_ROLE_LIMITS.perDay,
  maxDays: TENANT_ROLE_LIMITS.maxDays,
  maxAgents: 3,
};

export interface TenantA2AAgent {
  agentId: string;
  name: string;
  walletAddress: string | null;
  capabilities: string[];
  isActive: boolean;
  createdAt: string;
  expiresAt: string | null;
  limits: {
    perHour: number;
    perDay: number;
    usedThisHour: number;
    usedToday: number;
    suspendedAt: string | null;
  } | null;
}

export function filterTenantA2ACapabilities(requested: unknown): {
  accepted: string[];
  denied: string[];
  unknown: string[];
} {
  const allowed = new Set(TENANT_A2A_ALLOWED_CAPABILITY_IDS);
  const known = new Set(A2A_CAPABILITIES.map((capability) => capability.id));
  const list = Array.isArray(requested)
    ? Array.from(new Set(requested.map((value) => String(value).trim()).filter(Boolean)))
    : [];
  const accepted: string[] = [];
  const denied: string[] = [];
  const unknown: string[] = [];
  for (const capability of list) {
    if (!known.has(capability)) unknown.push(capability);
    else if (!allowed.has(capability)) denied.push(capability);
    else accepted.push(capability);
  }
  return { accepted, denied, unknown };
}

function toIso(value: unknown): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export async function listTenantA2AAgents(canonicalOrgId: string): Promise<TenantA2AAgent[]> {
  const rows = await db
    .select({
      agentId: hermesAgents.agentId,
      name: hermesAgents.name,
      walletAddress: hermesAgents.walletAddress,
      capabilities: hermesAgents.capabilities,
      isActive: hermesAgents.isActive,
      createdAt: hermesAgents.createdAt,
      expiresAt: hermesAgents.expiresAt,
    })
    .from(hermesAgents)
    .where(
      and(
        eq(hermesAgents.canonicalOrgId, canonicalOrgId),
        eq(hermesAgents.isActive, true),
      ),
    )
    .orderBy(desc(hermesAgents.createdAt))
    .limit(TENANT_A2A_LIMITS.maxAgents + 2);

  if (rows.length === 0) return [];
  const agentIds = rows.map((row) => row.agentId);
  const limitsRows = await db
    .select()
    .from(a2aAgentLimits)
    .where(inArray(a2aAgentLimits.agentId, agentIds));
  const limitsById = new Map(limitsRows.map((limit) => [limit.agentId, limit]));

  return rows.map((row) => {
    const limit = limitsById.get(row.agentId);
    return {
      agentId: row.agentId,
      name: row.name,
      walletAddress: row.walletAddress,
      capabilities: Array.isArray(row.capabilities) ? (row.capabilities as string[]) : [],
      isActive: Boolean(row.isActive),
      createdAt: toIso(row.createdAt) ?? new Date(0).toISOString(),
      expiresAt: toIso(row.expiresAt),
      limits: limit
        ? {
            perHour: limit.maxMessagesPerHour,
            perDay: limit.maxMessagesPerDay,
            usedThisHour: limit.usedThisHour,
            usedToday: limit.usedToday,
            suspendedAt: toIso(limit.suspendedAt),
          }
        : null,
    };
  });
}

export async function createTenantA2AAgent(input: {
  canonicalOrgId: string;
  agentId: unknown;
  name: unknown;
  walletAddress: unknown;
  capabilities: unknown;
  days?: unknown;
}): Promise<{
  agent: TenantA2AAgent;
  secret: string;
  limits: typeof TENANT_A2A_LIMITS;
}> {
  const agentId = typeof input.agentId === 'string' ? input.agentId.trim().toLowerCase() : '';
  if (!isValidAgentId(agentId)) {
    throw new Error(
      'VALIDATION_ERROR: agentId inválido (3–64 chars, letras/números/._-; reservados: sofia, hermes, community, pandoras).',
    );
  }
  const name = typeof input.name === 'string' ? input.name.trim().slice(0, 120) : '';
  if (name.length < 2) throw new Error('VALIDATION_ERROR: El nombre del agente es obligatorio.');

  const walletAddress = typeof input.walletAddress === 'string' ? input.walletAddress.trim() : '';
  if (!/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
    throw new Error('VALIDATION_ERROR: walletAddress inválida (0x + 40 hex).');
  }

  const daysRaw = input.days === undefined || input.days === null ? TENANT_A2A_LIMITS.maxDays : Number(input.days);
  if (!Number.isFinite(daysRaw) || daysRaw < 1 || daysRaw > TENANT_A2A_LIMITS.maxDays) {
    throw new Error(`VALIDATION_ERROR: days debe estar entre 1 y ${TENANT_A2A_LIMITS.maxDays}.`);
  }
  const days = Math.floor(daysRaw);

  const { accepted, denied, unknown } = filterTenantA2ACapabilities(input.capabilities);
  if (denied.length > 0 || unknown.length > 0) {
    throw new Error(
      `CAPABILITIES_NOT_ALLOWED: ${[...denied, ...unknown].join(', ')} no está disponible para agentes de tenant.`,
    );
  }
  if (accepted.length === 0) {
    throw new Error('VALIDATION_ERROR: El agente necesita al menos una capacidad.');
  }

  const active = await listTenantA2AAgents(input.canonicalOrgId);
  if (active.length >= TENANT_A2A_LIMITS.maxAgents) {
    throw new Error(
      `AGENT_QUOTA_REACHED: Máximo ${TENANT_A2A_LIMITS.maxAgents} agentes activos por tenant. Revoca uno antes de crear otro.`,
    );
  }

  const [existing] = await db
    .select({
      id: hermesAgents.id,
      agentId: hermesAgents.agentId,
      isActive: hermesAgents.isActive,
      canonicalOrgId: hermesAgents.canonicalOrgId,
    })
    .from(hermesAgents)
    .where(eq(hermesAgents.agentId, agentId))
    .limit(1);

  if (existing?.isActive) {
    throw new Error('AGENT_ID_TAKEN: Ese agentId ya está en uso.');
  }
  if (existing && !existing.isActive) {
    // Libera el índice único igual que el flujo de Nexus.
    await db
      .update(hermesAgents)
      .set({ agentId: `${agentId}__revoked_${Date.now().toString(36)}`.slice(0, 255) })
      .where(eq(hermesAgents.id, existing.id));
  }

  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const created = await createAgent({
    agentId,
    name,
    walletAddress: walletAddress.toLowerCase(),
    capabilities: accepted,
    canonicalOrgId: input.canonicalOrgId,
    expiresAt,
  });
  const agentRow = created?.agent;
  if (!agentRow) throw new Error('AGENT_CREATE_FAILED');

  await db
    .insert(a2aAgentLimits)
    .values({
      agentId,
      maxMessagesPerHour: TENANT_A2A_LIMITS.perHour,
      maxMessagesPerDay: TENANT_A2A_LIMITS.perDay,
    })
    .onConflictDoNothing();

  return {
    agent: {
      agentId: agentRow.agentId,
      name: agentRow.name,
      walletAddress: agentRow.walletAddress,
      capabilities: accepted,
      isActive: true,
      createdAt: toIso(agentRow.createdAt) ?? new Date().toISOString(),
      expiresAt: toIso(agentRow.expiresAt),
      limits: {
        perHour: TENANT_A2A_LIMITS.perHour,
        perDay: TENANT_A2A_LIMITS.perDay,
        usedThisHour: 0,
        usedToday: 0,
        suspendedAt: null,
      },
    },
    secret: created.plainSecret,
    limits: TENANT_A2A_LIMITS,
  };
}

export async function rotateTenantA2AAgentSecret(input: {
  canonicalOrgId: string;
  agentId: string;
}): Promise<{ agentId: string; secret: string }> {
  const agentId = String(input.agentId ?? '').trim().toLowerCase();
  if (!agentId) throw new Error('VALIDATION_ERROR: agentId requerido.');
  const [agent] = await db
    .select({ id: hermesAgents.id, agentId: hermesAgents.agentId })
    .from(hermesAgents)
    .where(
      and(
        eq(hermesAgents.agentId, agentId),
        eq(hermesAgents.canonicalOrgId, input.canonicalOrgId),
        eq(hermesAgents.isActive, true),
      ),
    )
    .limit(1);
  if (!agent) throw new Error('AGENT_NOT_FOUND: El agente no existe o está revocado en esta organización.');

  const plainSecret = crypto.randomBytes(32).toString('hex');
  const hash = crypto.createHash('sha256').update(plainSecret).digest('hex');
  const [updated] = await db
    .update(hermesAgents)
    .set({
      hmacSecretHash: hash,
      hmacSecretEncrypted: encryptSecret(plainSecret),
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(hermesAgents.id, agent.id),
        eq(hermesAgents.canonicalOrgId, input.canonicalOrgId),
        eq(hermesAgents.isActive, true),
      ),
    )
    .returning({ agentId: hermesAgents.agentId });
  if (!updated) throw new Error('AGENT_NOT_FOUND: No se pudo rotar el secreto.');
  return { agentId: updated.agentId, secret: plainSecret };
}

export async function revokeTenantA2AAgent(input: {
  canonicalOrgId: string;
  agentId: string;
  reason?: string | null;
}): Promise<{ agentId: string }> {
  const agentId = String(input.agentId ?? '').trim().toLowerCase();
  if (!agentId) throw new Error('VALIDATION_ERROR: agentId requerido.');
  const [agent] = await db
    .select({ id: hermesAgents.id })
    .from(hermesAgents)
    .where(
      and(
        eq(hermesAgents.agentId, agentId),
        eq(hermesAgents.canonicalOrgId, input.canonicalOrgId),
        eq(hermesAgents.isActive, true),
      ),
    )
    .limit(1);
  if (!agent) throw new Error('AGENT_NOT_FOUND: El agente no existe o ya está revocado.');

  const freedId = `${agentId}__revoked_${Date.now().toString(36)}`.slice(0, 255);
  await db
    .update(hermesAgents)
    .set({ isActive: false, agentId: freedId, updatedAt: new Date() })
    .where(
      and(
        eq(hermesAgents.id, agent.id),
        eq(hermesAgents.canonicalOrgId, input.canonicalOrgId),
      ),
    );
  await db
    .update(a2aAgentLimits)
    .set({
      suspendedAt: new Date(),
      suspendReason: input.reason?.slice(0, 300) ?? 'Revocado desde Developer Hub del tenant',
      updatedAt: new Date(),
    })
    .where(eq(a2aAgentLimits.agentId, agentId));
  return { agentId };
}
