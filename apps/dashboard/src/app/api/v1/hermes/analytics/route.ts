import { NextRequest, NextResponse } from 'next/server';
import { HermesIntelligenceEngine } from '@saasfly/hermes-core';
import { db } from '@saasfly/db';
import { projects, marketingLeads } from '@saasfly/db/schema';
import { count } from "@saasfly/db-core";
import { validateAdminSession } from '@/lib/admin-auth';
export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/hermes/analytics
 * Mission Control & Growth OS Telemetry Endpoint for Hermes Agent
 */
export async function GET(req: NextRequest) {
  try {
    const admin = await validateAdminSession(req.headers);
    if (!admin.session) {
      return admin.errorResponse ?? NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const productionSlug = searchParams.get('productionProject') || 'sandbox';

    const sandboxSummary = HermesIntelligenceEngine.getProjectAnalyticsSummary('sandbox');
    const productionSummary = HermesIntelligenceEngine.getProjectAnalyticsSummary(productionSlug);

    // Total Projects in Growth OS
    const projectsCount = await db.select({ value: count() }).from(projects);
    const totalLeadsCount = await db.select({ value: count() }).from(marketingLeads);

    return NextResponse.json({
      success: true,
      timestamp: Date.now(),
      platform: {
        totalProjects: projectsCount[0]?.value || 0,
        totalLeadsCaptured: totalLeadsCount[0]?.value || 0
      },
      hermesMetrics: {
        sandbox: {
          totalInteractions: sandboxSummary.totalEvents,
          objectionsHandled: sandboxSummary.totalEvents,
          status: 'ACTIVE_RATE_LIMITED'
        },
        production: {
          [productionSlug]: productionSummary,
          status: 'ACTIVE_OMNICHANNEL'
        }
      }
    });
  } catch (err: any) {
    console.error('[Hermes Analytics Error]:', err);
    return NextResponse.json({
      error: 'Error al recuperar métricas de Hermes',
      details: err.message
    }, { status: 500 });
  }
}
