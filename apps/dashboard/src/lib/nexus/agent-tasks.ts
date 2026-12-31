import { db } from '@saasfly/db';
import { eq } from '@saasfly/db-core';
import { nexusCollaborators } from '@saasfly/db/schema';
import { IntegrationKeyService } from '@/lib/integrations/auth';

export interface SofiaTaskPayload {
  title?: string;
  priority?: string;
  status?: string;
  assignee?: string;
  nextAction?: string;
  dueDate?: string;
  sourceRef?: string;
}

export interface FormattedSofiaTask {
  id: string;
  title: string;
  project: string;
  priority: string;
  status: 'pending' | 'doing' | 'blocked' | 'waiting' | 'done';
  assignee: string;
  nextAction: string | null;
  blocker: null;
  dueDate: string | null;
  sourceRef: string;
  updatedAt: string;
}

export interface NexusTaskRow {
  id: string;
  canonicalOrgId: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  visibility: string;
  assigneeCollaboratorId: number | null;
  createdBy: number;
  dueDate: Date | null;
  claimedAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  sourceRef: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Validate Agent Service Token from Authorization header:
 * Authorization: Bearer sk_live_...
 * Enforces tenant scope = 'pandoras'
 */
export async function authenticateAgent(req: Request) {
  const authHeader = req.headers.get('authorization') ?? '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();

  if (!token) {
    return { error: 'Missing Bearer service token', status: 401 };
  }

  const client = await IntegrationKeyService.validateKey(token);
  if (!client || !client.isActive || client.revokedAt) {
    return { error: 'Invalid or revoked service token', status: 401 };
  }

  // Enforce project/tenant scope for pandoras
  const canonicalOrgId = 'pandoras';

  // Find or fallback Sofia collaborator ID
  const [sofiaCollab] = await db
    .select({ id: nexusCollaborators.id })
    .from(nexusCollaborators)
    .where(eq(nexusCollaborators.canonicalOrgId, canonicalOrgId))
    .limit(1);

  return {
    client,
    canonicalOrgId,
    collaboratorId: sofiaCollab?.id ?? 140, // fallback to Marco if needed
  };
}

// Map Nexus internal status to Sofia specification status
export function toSofiaStatus(internalStatus: string): 'pending' | 'doing' | 'blocked' | 'waiting' | 'done' {
  switch (internalStatus) {
    case 'IN_PROGRESS':
      return 'doing';
    case 'DONE':
      return 'done';
    case 'BLOCKED':
      return 'blocked';
    case 'WAITING':
      return 'waiting';
    case 'OPEN':
    default:
      return 'pending';
  }
}

// Map Sofia status back to Nexus internal status
export function toNexusStatus(sofiaStatus?: string): string {
  switch (sofiaStatus) {
    case 'doing':
      return 'IN_PROGRESS';
    case 'done':
      return 'DONE';
    case 'blocked':
      return 'BLOCKED';
    case 'waiting':
      return 'WAITING';
    case 'pending':
    default:
      return 'OPEN';
  }
}

// Format Task to Sofia Specification format
export function formatSofiaTask(task: NexusTaskRow, assigneeName?: string | null): FormattedSofiaTask {
  return {
    id: task.id,
    title: task.title,
    project: task.canonicalOrgId,
    priority: task.priority ?? 'NORMAL',
    status: toSofiaStatus(task.status),
    assignee: assigneeName ?? 'sofia-agent',
    nextAction: task.description ?? null,
    blocker: null,
    dueDate: task.dueDate ? new Date(task.dueDate).toISOString().split('T')[0] ?? null : null,
    sourceRef: task.sourceRef ?? `nexus:${task.id}`,
    updatedAt: task.updatedAt ? new Date(task.updatedAt).toISOString() : new Date().toISOString(),
  };
}
