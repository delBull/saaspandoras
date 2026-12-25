/**
 * 🛰️ Growth OS API Boundary — Analytics Service
 * /api/v1/growth/analytics
 */

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@saasfly/db';
import { marketingLeads, projects } from '@saasfly/db/schema';
import { eq, or } from "@saasfly/db-core";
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

    const leadRows = project
      ? await db
          .select({ crmStage: marketingLeads.crmStage, source: marketingLeads.source })
          .from(marketingLeads)
          .where(eq(marketingLeads.projectId, project.id))
      : [];

    const totalLeads = leadRows.length;
    const countStage = (stages: string[]) =>
      leadRows.filter((lead) => stages.includes(String(lead.crmStage ?? 'LEAD').toUpperCase())).length;
    const totalConversions = countStage(['CLOSED_WON']);
    const rateFor = (count: number) => (totalLeads > 0 ? Number(((count / totalLeads) * 100).toFixed(1)) : 0);

    // Sin datos reales de costo publicitario ni de ingresos atribuidos, CAC/LTV se
    // reportan en 0 (nunca con cifras inventadas). Los canales se agrupan por el
    // `source` real de cada lead.
    const channelMap = new Map<string, { leads: number; conversions: number }>();
    for (const lead of leadRows) {
      const channel = String(lead.source ?? '').trim() || 'Sin origen';
      const entry = channelMap.get(channel) ?? { leads: 0, conversions: 0 };
      entry.leads += 1;
      if (String(lead.crmStage ?? '').toUpperCase() === 'CLOSED_WON') entry.conversions += 1;
      channelMap.set(channel, entry);
    }

    const response: GetGrowthAnalyticsResponseDTO = {
      totalLeads,
      totalConversions,
      avgCacUsdc: 0,
      estimatedLtvUsdc: 0,
      funnel: [
        { step: 'Discovery', count: countStage(['LEAD', 'DISCOVERY']), conversionRate: rateFor(countStage(['LEAD', 'DISCOVERY'])) },
        { step: 'Qualified', count: countStage(['QUALIFIED']), conversionRate: rateFor(countStage(['QUALIFIED'])) },
        { step: 'Presentation', count: countStage(['ASSESSMENT', 'PRESENTATION', 'PROPOSAL']), conversionRate: rateFor(countStage(['ASSESSMENT', 'PRESENTATION', 'PROPOSAL'])) },
        { step: 'Closed Won', count: totalConversions, conversionRate: rateFor(totalConversions) },
      ],
      channels: Array.from(channelMap.entries()).map(([channel, stats]) => ({
        channel,
        leadsAcquired: stats.leads,
        conversions: stats.conversions,
        cacUsdc: 0,
        totalRevenueUsdc: 0,
      })),
    };

    return NextResponse.json(response);
  } catch (error: any) {
    console.error('[Growth API: analytics GET] Error:', error);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}
