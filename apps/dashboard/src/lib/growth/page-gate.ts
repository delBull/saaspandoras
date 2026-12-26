import 'server-only';

import { db } from '@saasfly/db';
import { projects } from '@saasfly/db/schema';
import { eq } from '@saasfly/db-core';
import type { GrowthCapabilityKey } from '@saasfly/shared';
import { resolveGrowthActorFromRequest, type GrowthActor } from './tenant-actor';
import { capabilityRegistry } from './capability-registry.service';

export type GrowthPageGateResult =
  | { status: 'unauthorized' }
  | { status: 'not_found' }
  | {
      status: 'locked';
      organizationSlug: string;
      capability: GrowthCapabilityKey;
      capabilityLabel: string;
      planTier: string;
    }
  | {
      status: 'allowed';
      organizationSlug: string;
      organizationId: string;
      actor: GrowthActor;
    };

/**
 * Server-side capability gate for Growth OS pages.
 *
 * Authority:
 *  - Identity/session: resolveGrowthActorFromRequest (platform staff OR tenant portal session).
 *  - Resource scope: actor must belong to the requested organization slug.
 *  - Capability: same CapabilityRegistryService used by APIs and sidebar.
 *
 * Fail-closed: unresolved identity, mismatched organization, missing project or
 * disabled capability never loads page data.
 */
export async function checkGrowthPageAccess(
  organizationSlug: string,
  capability?: GrowthCapabilityKey,
): Promise<GrowthPageGateResult> {
  const slug = String(organizationSlug || '').trim();
  if (!slug) return { status: 'unauthorized' };

  const actor = await resolveGrowthActorFromRequest(slug).catch(() => null);
  if (!actor) return { status: 'unauthorized' };

  const actorInScope = actor.kind === 'staff'
    ? actor.orgSlug === slug || actor.canWrite
    : actor.orgSlug === slug;
  if (!actorInScope) return { status: 'unauthorized' };

  const [project] = await db
    .select({ id: projects.id, organizationId: projects.organizationId })
    .from(projects)
    .where(eq(projects.slug, slug))
    .limit(1);

  if (!project) return { status: 'not_found' };

  const organizationId = project.organizationId || slug;

  if (capability) {
    const profile = await capabilityRegistry.getTenantProfile(organizationId);
    const found = profile.capabilities.find((c) => c.key === capability);
    if (!found?.enabled) {
      return {
        status: 'locked',
        organizationSlug: slug,
        capability,
        capabilityLabel: found?.label || capability,
        planTier: profile.planTier || 'STARTER',
      };
    }
  }

  return { status: 'allowed', organizationSlug: slug, organizationId, actor };
}
