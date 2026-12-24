/**
 * 🛰️ Control Plane API Boundary — Overview Service
 * /api/v1/control-plane/overview
 */

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@saasfly/db';
import { projects, installedProducts, operationalIntents } from '@saasfly/db/schema';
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

    const [pendingRes] = await db
      .select({ val: count() })
      .from(operationalIntents)
      .where(
        and(
          or(
            eq(operationalIntents.organizationId, orgParam),
            eq(operationalIntents.organizationId, `org_${cleanSlug}`),
            eq(operationalIntents.organizationId, cleanSlug)
          ),
          eq(operationalIntents.status, 'proposed')
        )
      );

    const response: ControlPlaneOverviewDTO = {
      id: `org_${project.slug}`,
      name: project.title || project.slug,
      slug: project.slug,
      hasHermes: Boolean(hermesInstall),
      stats: {
        totalInteractions: 0,
        activeJourneys: 0,
        governanceScore: 100,
        knowledgeSourcesCount: 0,
      },
      metrics: {
        activeMissionsCount: 1,
        pendingIntentsCount: pendingRes?.val ?? 0,
        completedMissionsCount: 0,
        riskScore: 0,
      },
    };

    return NextResponse.json(response);
  } catch (error: any) {
    console.error('[ControlPlane API: overview GET] Error:', error);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}
