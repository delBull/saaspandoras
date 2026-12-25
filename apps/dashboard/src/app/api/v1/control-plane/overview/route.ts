/**
 * 🛰️ Control Plane API Boundary — Overview Service
 * /api/v1/control-plane/overview
 */

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@saasfly/db';
import {
  projects,
  installedProducts,
  operationalIntents,
  hermesJourneys,
  hermesConversationMessages,
  knowledgeSources,
} from '@saasfly/db/schema';
import { eq, and, or, count } from "@saasfly/db-core";
import { installedProductIn } from '@/lib/platform/product-matching';
import { getAuth } from '@saasfly/auth-sdk';
import { checkRateLimit, clientIpFromHeaders } from '@saasfly/hermes-core';
import { validatePortalSession } from '@saasfly/shared';
import { OrganizationSDK } from '@saasfly/shared';
import { SessionTokenService } from '@saasfly/hermes-core';
import { isWalletAuthorizedForTenant } from '@saasfly/hermes-core';
import { capabilityRegistry } from '@/lib/growth/capability-registry.service';
import type { ControlPlaneOverviewDTO } from '@saasfly/shared';

import { resolveHermesApiSession } from '@/lib/portal/api-session';
export const dynamic = 'force-dynamic';

const sessionTokenService = new SessionTokenService();

async function resolveControlPlaneTenant(req: NextRequest, requestedOrg?: string | null) {
  const session = await resolveHermesApiSession(req, requestedOrg);
  if (!session) return null;
  return {
    organizationId: session.canonicalTenant.canonicalOrgId,
    organizationSlug: session.canonicalTenant.projectSlug,
    projectId: session.canonicalTenant.projectId as number | undefined,
    permissions: session.permissions,
    portalRole: session.portalRole,
  };
}

export async function GET(req: NextRequest) {
  try {
    const ip = clientIpFromHeaders(req.headers);
    const rl = checkRateLimit(`cp-overview-get:${ip}`, 60, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ code: 'RATE_LIMITED', message: 'Too many requests.' }, { status: 429 });
    }

    const { searchParams } = new URL(req.url);
    const orgParam = searchParams.get('organizationId') || '';
    const cleanSlug = orgParam.replace(/^org_/, '').trim();

    const auth = await resolveControlPlaneTenant(req, orgParam);
    if (!auth) {
      return NextResponse.json({ code: 'UNAUTHENTICATED', message: 'Session or wallet authentication required.' }, { status: 401 });
    }

    // 🔒 Capability Assertion Enforcement (Fail-Closed)
    try {
      await capabilityRegistry.assertCapability(auth.organizationId, 'growth.governance');
    } catch (err: any) {
      return NextResponse.json({ code: 'CAPABILITY_DISABLED', message: err.message }, { status: 403 });
    }

    const [project] = await db
      .select()
      .from(projects)
      .where(or(eq(projects.slug, cleanSlug), eq(projects.slug, orgParam)))
      .limit(1);

    if (!project) {
      return NextResponse.json({ code: 'NOT_FOUND', message: 'Organization not found' }, { status: 404 });
    }

    const hermesInstall = await db.query.installedProducts.findFirst({
      where: and(
        eq(installedProducts.projectId, project.id),
        installedProductIn('HERMES')
      ),
    });

    // Los registros de dominio usan alias distintos (UUID canónico, slug, org_slug).
    const orgAliases = Array.from(
      new Set(
        [orgParam, auth.organizationId, project.organizationId, cleanSlug, `org_${cleanSlug}`].filter(
          (value): value is string => typeof value === 'string' && value.length > 0
        )
      )
    );

    const [pendingRes, activeMissionsRes, completedMissionsRes, interactionsRes, journeysRes, knowledgeRes] =
      await Promise.all([
        db
          .select({ val: count() })
          .from(operationalIntents)
          .where(
            and(
              or(...orgAliases.map((alias) => eq(operationalIntents.organizationId, alias))),
              eq(operationalIntents.status, 'proposed')
            )
          ),
        db
          .select({ val: count() })
          .from(operationalIntents)
          .where(
            and(
              or(...orgAliases.map((alias) => eq(operationalIntents.organizationId, alias))),
              or(
                eq(operationalIntents.status, 'proposed'),
                eq(operationalIntents.status, 'approved')
              )
            )
          ),
        db
          .select({ val: count() })
          .from(operationalIntents)
          .where(
            and(
              or(...orgAliases.map((alias) => eq(operationalIntents.organizationId, alias))),
              eq(operationalIntents.status, 'executed')
            )
          ),
        db
          .select({ val: count() })
          .from(hermesConversationMessages)
          .where(
            or(...orgAliases.map((alias) => eq(hermesConversationMessages.organizationId, alias)))
          ),
        db
          .select({ val: count() })
          .from(hermesJourneys)
          .where(
            and(
              or(...orgAliases.map((alias) => eq(hermesJourneys.organizationId, alias))),
              eq(hermesJourneys.status, 'ACTIVE')
            )
          ),
        db
          .select({ val: count() })
          .from(knowledgeSources)
          .where(or(...orgAliases.map((alias) => eq(knowledgeSources.tenantId, alias)))),
      ]);

    const response: ControlPlaneOverviewDTO = {
      id: `org_${project.slug}`,
      name: project.title || project.slug,
      slug: project.slug,
      hasHermes: Boolean(hermesInstall),
      stats: {
        totalInteractions: Number(interactionsRes?.[0]?.val ?? 0),
        activeJourneys: Number(journeysRes?.[0]?.val ?? 0),
        governanceScore: 100,
        knowledgeSourcesCount: Number(knowledgeRes?.[0]?.val ?? 0),
      },
      metrics: {
        activeMissionsCount: Number(activeMissionsRes?.[0]?.val ?? 0),
        pendingIntentsCount: Number(pendingRes?.[0]?.val ?? 0),
        completedMissionsCount: Number(completedMissionsRes?.[0]?.val ?? 0),
        riskScore: 0,
      },
    };

    return NextResponse.json(response);
  } catch (error: any) {
    console.error('[ControlPlane API: overview GET] Error:', error);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}
