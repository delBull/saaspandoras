/**
 * 🛠️ Hermes OS — Governed Tool Gateway Execution Endpoint
 * apps/dashboard/src/app/api/hermes/tools/execute/route.ts
 *
 * Exposes the production HTTP gateway for executing governed tools
 * (Web Intelligence, SEO, GEO, MCP, Autonomous Research)
 * through HermesRuntime and ToolAuthorizationGate.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDefaultRuntime } from '@saasfly/hermes-core';
import { TenantAuthorityService } from '@saasfly/hermes-core';
import { CognitiveContextBuilder } from '@saasfly/hermes-core';
import { ToolAuthorizationRequest } from '@saasfly/hermes-core';
import { validateAdminSession } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    // Gateway interno: exige sesión de administrador verificada (JWT).
    const admin = await validateAdminSession(req.headers);
    if (!admin.session) {
      return admin.errorResponse ?? NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON payload' },
        { status: 400 }
      );
    }

    const { organizationId, capabilityId, toolName, parameters } = body;

    if (!organizationId || !capabilityId || !toolName) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing required parameters: organizationId, capabilityId, toolName',
        },
        { status: 400 }
      );
    }

    // 1. Resolve Canonical Tenant Authority (F6 Boundary) — fail-closed
    const canonical = await TenantAuthorityService.resolveCanonicalTenant(organizationId);
    if (!canonical) {
      return NextResponse.json({ success: false, error: 'TENANT_NOT_FOUND' }, { status: 404 });
    }
    const canonicalTenantId = canonical.canonicalOrgId;
    // El actor y el clearance salen de la sesión admin verificada, no del body.
    const actorId = admin.session.address;

    // 2. Fetch Active Capabilities for this tenant/actor
    let activeCapabilities: any[] = [];
    try {
      const effectiveContext = await CognitiveContextBuilder.buildEffectiveContext(
        canonicalTenantId,
        actorId
      );
      activeCapabilities = effectiveContext.activeCapabilities || [];
    } catch (ctxErr) {
      console.warn('[ToolGateway API] Warning resolving effective capabilities:', ctxErr);
    }

    // 3. Dispatch through HermesRuntime Tool Gateway
    const runtime = getDefaultRuntime();
    const toolRequest: ToolAuthorizationRequest = {
      organizationId: canonicalTenantId,
      actorId,
      capabilityId,
      toolName,
      parameters,
      clearanceLevel: 'SYSTEM_ADMIN',
    };

    const executionResult = await runtime.executeTool!(toolRequest, activeCapabilities);

    if (executionResult.unauthorized) {
      return NextResponse.json(
        {
          success: false,
          unauthorized: true,
          violationCode: executionResult.violationCode,
          reason: executionResult.reason,
        },
        { status: 403 }
      );
    }

    if (!executionResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: executionResult.reason || 'Tool execution failed',
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      result: executionResult.data,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown tool gateway error';
    console.error('[ToolGateway API] Execution error:', error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
