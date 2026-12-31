import { db, hermesActionLedger } from '@saasfly/db-core';
import { and, desc, eq, inArray } from '@saasfly/db-core';

/**
 * Ledger unificado de acciones gobernadas.
 *
 * Regla: toda acción sensible se clasifica en servidor (fail-closed para tipos
 * desconocidos), se registra su propuesta, la autorización humana y el
 * resultado real (2xx/permalink/id). No sustituye a los gates existentes
 * (`approved=true`, `nexus_approvals`, `HermesX402Client`): los complementa con
 * un rastro único consultable.
 */

export type GovernedActionType =
  | 'content.publish.instagram'
  | 'content.publish.facebook'
  | 'content.publish.x'
  | 'content.publish.blog'
  | 'content.publish.community'
  | 'messaging.newsletter.send'
  | 'messaging.mass_send'
  | 'payment.execute'
  | 'contract.send'
  | 'state.change'
  | 'approval.resolve'
  | 'keyword.deliver'
  | 'marketplace.listing.transition'
  | 'pbox.claim.requeue';

export interface ActionPolicy {
  sensitive: boolean;
  requiresApproval: boolean;
  capability: string;
  description: string;
}

const POLICIES: Record<string, ActionPolicy> = {
  'content.publish.instagram': { sensitive: true, requiresApproval: true, capability: 'content.publish', description: 'Publicar en Instagram' },
  'content.publish.facebook': { sensitive: true, requiresApproval: true, capability: 'content.publish', description: 'Publicar en Facebook' },
  'content.publish.x': { sensitive: true, requiresApproval: true, capability: 'content.publish', description: 'Publicar en X' },
  'content.publish.blog': { sensitive: true, requiresApproval: true, capability: 'content.publish', description: 'Publicar en el blog' },
  'content.publish.community': { sensitive: true, requiresApproval: true, capability: 'community.publish_post', description: 'Publicar propuesta de comunidad' },
  'messaging.newsletter.send': { sensitive: true, requiresApproval: true, capability: 'messaging.send', description: 'Enviar newsletter' },
  'messaging.mass_send': { sensitive: true, requiresApproval: true, capability: 'messaging.mass_send', description: 'Envío masivo (email/WhatsApp/DM)' },
  'payment.execute': { sensitive: true, requiresApproval: true, capability: 'payments.execute', description: 'Ejecutar pago' },
  'contract.send': { sensitive: true, requiresApproval: true, capability: 'contracts.send', description: 'Enviar contrato / evento de firma' },
  'state.change': { sensitive: true, requiresApproval: true, capability: 'state.change', description: 'Cambio de estado sensible' },
  'approval.resolve': { sensitive: true, requiresApproval: true, capability: 'governance.approve', description: 'Resolver aprobación humana' },
  'keyword.deliver': { sensitive: true, requiresApproval: false, capability: 'community.dm', description: 'Entregar material de valor por DM de keyword' },
  'marketplace.listing.transition': { sensitive: true, requiresApproval: true, capability: 'marketplace.curate', description: 'Curar/publicar ficha del Marketplace Agora' },
  'pbox.claim.requeue': { sensitive: true, requiresApproval: true, capability: 'pbox.operate', description: 'Reconciliar/reintentar un claim PBOX en el outbox' },
};

/** Tipos desconocidos se tratan como sensibles (fail-closed). */
export function classifyAction(actionType: string): ActionPolicy {
  return (
    POLICIES[actionType] ?? {
      sensitive: true,
      requiresApproval: true,
      capability: 'unknown',
      description: 'Acción no clasificada (fail-closed)',
    }
  );
}

export function isSensitiveAction(actionType: string): boolean {
  return classifyAction(actionType).sensitive;
}

/** Umbral a partir del cual un envío se considera masivo y exige aprobación. */
export const MASS_SEND_THRESHOLD = Math.max(
  1,
  Number(process.env.HERMES_MASS_SEND_THRESHOLD ?? 25) || 25,
);

export type LedgerStatus = 'PROPOSED' | 'APPROVED' | 'REJECTED' | 'EXECUTED' | 'FAILED' | 'SKIPPED';

export interface RecordActionInput {
  orgId: string;
  actionType: GovernedActionType | string;
  status: LedgerStatus;
  resourceScope?: string | null;
  proposedBy?: string | null;
  proposal?: Record<string, unknown>;
  approvedBy?: string | null;
  result?: Record<string, unknown> | null;
  correlationId?: string | null;
}

/**
 * Inserta un evento en el ledger. Nunca lanza: si la DB falla se registra en
 * consola y la operación que ya ocurrió (p. ej. un publish 2xx) no se revierte.
 */
export async function recordActionEvent(input: RecordActionInput): Promise<string | null> {
  try {
    const policy = classifyAction(String(input.actionType));
    const now = new Date();
    const [row] = await db
      .insert(hermesActionLedger)
      .values({
        canonicalOrgId: input.orgId,
        actionType: String(input.actionType),
        capability: policy.capability,
        resourceScope: input.resourceScope ?? null,
        proposedBy: input.proposedBy ?? null,
        proposal: input.proposal ?? {},
        status: input.status,
        approvedBy: input.approvedBy ?? null,
        approvedAt: input.approvedBy ? now : null,
        executedAt: input.status === 'EXECUTED' || input.status === 'FAILED' ? now : null,
        result: input.result ?? null,
        correlationId: input.correlationId ?? null,
        updatedAt: now,
      })
      .returning({ id: hermesActionLedger.id });
    return row?.id ?? null;
  } catch (error) {
    console.warn(
      '[action-ledger] no se pudo registrar evento:',
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}

/** ¿Existe una autorización humana vigente para esta acción en esta org/scope? */
export async function hasApprovedAction(input: {
  orgId: string;
  actionType: GovernedActionType | string;
  resourceScope?: string | null;
}): Promise<boolean> {
  try {
    const rows = await db
      .select({ id: hermesActionLedger.id })
      .from(hermesActionLedger)
      .where(
        and(
          eq(hermesActionLedger.canonicalOrgId, input.orgId),
          eq(hermesActionLedger.actionType, String(input.actionType)),
          inArray(hermesActionLedger.status, ['APPROVED', 'EXECUTED']),
          input.resourceScope ? eq(hermesActionLedger.resourceScope, input.resourceScope) : undefined,
        ),
      )
      .orderBy(desc(hermesActionLedger.createdAt))
      .limit(1);
    return rows.length > 0;
  } catch (error) {
    console.warn(
      '[action-ledger] no se pudo verificar aprobación:',
      error instanceof Error ? error.message : error,
    );
    return false; // fail-closed
  }
}

export async function resolveActionEvent(
  id: string,
  status: Extract<LedgerStatus, 'APPROVED' | 'REJECTED'>,
  approvedBy: string | null,
  result?: Record<string, unknown> | null,
): Promise<void> {
  try {
    await db
      .update(hermesActionLedger)
      .set({
        status,
        approvedBy,
        approvedAt: new Date(),
        ...(result ? { result } : {}),
        updatedAt: new Date(),
      })
      .where(eq(hermesActionLedger.id, id));
  } catch (error) {
    console.warn(
      '[action-ledger] no se pudo resolver evento:',
      error instanceof Error ? error.message : error,
    );
  }
}
