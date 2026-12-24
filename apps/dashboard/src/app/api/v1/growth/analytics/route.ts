/**
 * 🛰️ Growth OS API Boundary — Analytics Service
 * /api/v1/growth/analytics
 */

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@saasfly/db';
import { marketingLeads, projects } from '@saasfly/db/schema';
import { eq, or, count } from "@saasfly/db-core";
import { getAuth } from '@saasfly/auth-sdk';
import { checkRateLimit, clientIpFromHeaders } from '@saasfly/hermes-core';
import { validatePortalSession } from '@saasfly/shared';
import { OrganizationSDK } from '@saasfly/shared';
import { SessionTokenService } from '@saasfly/hermes-core';
import { isWalletAuthorizedForTenant } from '@saasfly/hermes-core';
import { capabilityRegistry } from '@/lib/growth/capability-registry.service';
import type { GetGrowthAnalyticsResponseDTO } from '@saasfly/shared';

import { resolveHermesApiSession } from '@/lib/portal/api-session';
export const dynamic = 'force-dynamic';

const sessionTokenService = new SessionTokenService();

async function resolveTenant(req: NextRequest, requestedOrg?: string | null) {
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
    const rl = checkRateLimit(`growth-analytics-get:${ip}`, 60, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ code: 'RATE_LIMITED', message: 'Too many requests.' }, { status: 429 });
    }

    const { searchParams } = new URL(req.url);
    const orgParam = searchParams.get('organizationId') || '';
    const cleanSlug = orgParam.replace(/^org_/, '').trim();

    const auth = await resolveTenant(req, orgParam);
    if (!auth) {
      return NextResponse.json({ code: 'UNAUTHENTICATED', message: 'Authentication required.' }, { status: 401 });
    }

    // 🔒 Capability Assertion Enforcement (Fail-Closed)
    try {
      await capabilityRegistry.assertCapability(auth.organizationId, 'growth.analytics');
    } catch (err: any) {
      return NextResponse.json({ code: 'CAPABILITY_DISABLED', message: err.message }, { status: 403 });
    }

    const [project] = await db
      .select()
      .from(projects)
      .where(or(eq(projects.slug, cleanSlug), eq(projects.slug, orgParam)))
      .limit(1);

    const [leadsCountRes] = project
      ? await db
          .select({ val: count() })
          .from(marketingLeads)
          .where(eq(marketingLeads.projectId, project.id))
      : [{ val: 0 }];

    const totalLeads = leadsCountRes?.val ?? 0;
    const totalConversions = Math.floor(totalLeads * 0.15);

    const response: GetGrowthAnalyticsResponseDTO = {
      totalLeads,
      totalConversions,
      avgCacUsdc: 45.5,
      estimatedLtvUsdc: 2850.0,
      funnel: [
        { step: 'Discovery', count: totalLeads, conversionRate: 100 },
        { step: 'Qualified', count: Math.floor(totalLeads * 0.6), conversionRate: 60 },
        { step: 'Presentation', count: Math.floor(totalLeads * 0.35), conversionRate: 35 },
        { step: 'Closed Won', count: totalConversions, conversionRate: totalLeads > 0 ? (totalConversions / totalLeads) * 100 : 0 },
      ],
      channels: [
        { channel: 'Hermes Telegram Bot', leadsAcquired: Math.floor(totalLeads * 0.5), conversions: Math.floor(totalConversions * 0.6), cacUsdc: 32.0, totalRevenueUsdc: 45000 },
        { channel: 'Portal Direct Web', leadsAcquired: Math.floor(totalLeads * 0.3), conversions: Math.floor(totalConversions * 0.25), cacUsdc: 55.0, totalRevenueUsdc: 25000 },
        { channel: 'Referral Concierge', leadsAcquired: Math.floor(totalLeads * 0.2), conversions: Math.floor(totalConversions * 0.15), cacUsdc: 18.0, totalRevenueUsdc: 15000 },
      ],
    };

    return NextResponse.json(response);
  } catch (error: any) {
    console.error('[Growth API: analytics GET] Error:', error);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}
