/**
 * 🛰️ Growth OS API Boundary — Capabilities Service
 * /api/v1/growth/capabilities
 */

import { NextRequest, NextResponse } from 'next/server';
import { getAuth } from '@saasfly/auth-sdk';
import { checkRateLimit, clientIpFromHeaders } from '@saasfly/hermes-core';
import { validatePortalSession } from '@saasfly/shared';
import { OrganizationSDK } from '@saasfly/shared';
import { SessionTokenService } from '@saasfly/hermes-core';
import { isWalletAuthorizedForTenant } from '@saasfly/hermes-core';
import { capabilityRegistry } from '@/lib/growth/capability-registry.service';
import type { GetCapabilitiesResponseDTO } from '@saasfly/shared';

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
    const rl = checkRateLimit(`growth-caps-get:${ip}`, 60, 60_000);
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

    const targetOrgId = auth.organizationId || `org_${cleanSlug}`;
    const profile = await capabilityRegistry.getTenantProfile(targetOrgId);
    const enabledKeys = profile.capabilities.filter((c) => c.enabled).map((c) => c.key);

    const response: GetCapabilitiesResponseDTO = {
      profile,
      enabledKeys,
    };

    return NextResponse.json(response);
  } catch (error: any) {
    console.error('[Growth API: capabilities GET] Error:', error);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}
