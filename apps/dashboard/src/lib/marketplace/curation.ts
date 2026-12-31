/**
 * Agora Marketplace · máquina de estados de curación.
 * Ningún tenant publica su propia ficha: DRAFT → IN_REVIEW → APPROVED →
 * PUBLISHED, con aprobación humana explícita antes de PUBLISHED.
 */

export type MarketplaceListingStatus =
  | 'DRAFT'
  | 'IN_REVIEW'
  | 'CHANGES_REQUESTED'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'REJECTED'
  | 'SUSPENDED'
  | 'ARCHIVED';

export type CurationAction =
  | 'SUBMIT'
  | 'APPROVE'
  | 'REQUEST_CHANGES'
  | 'REJECT'
  | 'PUBLISH'
  | 'SUSPEND'
  | 'ARCHIVE';

const TRANSITIONS: Record<CurationAction, { from: MarketplaceListingStatus[]; to: MarketplaceListingStatus }> = {
  SUBMIT: { from: ['DRAFT', 'CHANGES_REQUESTED'], to: 'IN_REVIEW' },
  APPROVE: { from: ['IN_REVIEW'], to: 'APPROVED' },
  REQUEST_CHANGES: { from: ['IN_REVIEW'], to: 'CHANGES_REQUESTED' },
  REJECT: { from: ['IN_REVIEW'], to: 'REJECTED' },
  PUBLISH: { from: ['APPROVED'], to: 'PUBLISHED' },
  SUSPEND: { from: ['PUBLISHED'], to: 'SUSPENDED' },
  ARCHIVE: {
    from: ['DRAFT', 'CHANGES_REQUESTED', 'REJECTED', 'APPROVED', 'SUSPENDED'],
    to: 'ARCHIVED',
  },
};

export function canCurateTransition(
  currentStatus: string,
  action: CurationAction,
): { allowed: boolean; next?: MarketplaceListingStatus; reason?: string } {
  const rule = TRANSITIONS[action];
  if (!rule) return { allowed: false, reason: 'INVALID_ACTION' };
  const current = String(currentStatus ?? '').toUpperCase() as MarketplaceListingStatus;
  if (!rule.from.includes(current)) {
    return { allowed: false, reason: `TRANSITION_NOT_ALLOWED:${current}->${action}` };
  }
  return { allowed: true, next: rule.to };
}

export interface PublishPreconditions {
  status: string;
  slug: string;
  tenantSlug: string;
  approvedBy: string | null;
  approvedAt: Date | string | null;
  tenantProjectExists: boolean;
  tenantProjectDeleted?: boolean;
}

export function evaluatePublishPreconditions(input: PublishPreconditions): {
  ok: boolean;
  reasons: string[];
} {
  const reasons: string[] = [];
  if (String(input.status).toUpperCase() !== 'APPROVED') reasons.push('STATUS_NOT_APPROVED');
  if (!input.approvedBy || !input.approvedAt) reasons.push('HUMAN_APPROVAL_REQUIRED');
  if (!input.tenantProjectExists) reasons.push('TENANT_PROJECT_NOT_FOUND');
  if (input.tenantProjectDeleted) reasons.push('TENANT_PROJECT_DELETED');
  if (isBlockedSlug(input.slug) || isBlockedSlug(input.tenantSlug)) reasons.push('RESERVED_OR_TEST_SLUG');
  return { ok: reasons.length === 0, reasons };
}

function isBlockedSlug(value: string): boolean {
  const slug = String(value ?? '').trim().toLowerCase();
  if (!slug) return true;
  if (slug === 'pandoras') return true;
  return /(^|[-_.])(demo|test|sandbox|staging)([-_.]|$)/i.test(slug);
}

export function allowedActionsFor(status: string): CurationAction[] {
  const current = String(status ?? '').toUpperCase();
  return (Object.keys(TRANSITIONS) as CurationAction[]).filter((action) =>
    TRANSITIONS[action].from.includes(current as MarketplaceListingStatus),
  );
}
