/**
 * 📡 Hermes Sovereign Direct Channel Publishing Endpoint (FASE 2)
 * apps/dashboard/src/app/api/v1/hermes/channels/publish/route.ts
 *
 * POST /api/v1/hermes/channels/publish
 *
 * MANDATORY INVARIANTS:
 * 1. Authority derived exclusively from authenticated server session (canonicalOrgId).
 * 2. Requires active 'demand.distribute' capability grant.
 * 3. Never returns decrypted credentials, tokens, or plaintext secrets.
 * 4. Returns formal, uniform PublicationReceipt.
 */

import { NextRequest, NextResponse } from 'next/server';
import { resolveDemandSession } from '@/app/api/v1/hermes/demand/route';
import { CapabilityGrantService } from '@saasfly/hermes-core';
import { directChannelPublisher } from '@saasfly/hermes-core';
import { checkTenantRateLimit, buildRateLimitHeaders } from '@saasfly/hermes-core';
import { enforceA2AEnvironment } from '@/lib/integrations/a2a-env';
import type { PublicationPayload } from '@saasfly/hermes-core';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const session = await resolveDemandSession(req);
    if (!session) {
      return NextResponse.json(
        { ok: false, error: 'Authentication required.' },
        { status: 401 }
      );
    }

    // H5: Environment allowlist enforcement (integration-key sessions).
    const envCheck = enforceA2AEnvironment(req, session.environment);
    if (!envCheck.ok) {
      return NextResponse.json({ ok: false, error: envCheck.error }, { status: envCheck.status });
    }

    // H5: Tenant-scoped rate limiting (anti-abuse). Publishing has real external side effects.
    const rl = checkTenantRateLimit(session.canonicalOrgId, 20, 60_000);
    const rlHeaders = buildRateLimitHeaders(rl);
    if (!rl.allowed) {
      return NextResponse.json(
        { ok: false, error: 'RATE_LIMIT_EXCEEDED', message: 'Límite de publicaciones por minuto excedido para este tenant.', retryAfter: rl.retryAfterSeconds },
        { status: 429, headers: rlHeaders }
      );
    }

    // Capability check
    const hasDistributeAccess = await CapabilityGrantService.isCapabilityGranted(
      session.projectSlug,
      'demand.distribute'
    );
    if (!hasDistributeAccess) {
      return NextResponse.json(
        { ok: false, error: "Access denied. Tenant missing 'demand.distribute' capability." },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { integrationId, payload } = body;

    if (!integrationId || !payload) {
      return NextResponse.json(
        { ok: false, error: 'integrationId and payload are required.' },
        { status: 400 }
      );
    }

    const typedPayload: PublicationPayload = {
      text: payload.text || '',
      mediaUrls: payload.mediaUrls,
      contentType: payload.contentType || 'text',
      ctaUrl: payload.ctaUrl,
      subject: typeof payload.subject === 'string' ? payload.subject : undefined,
      ctaLabel: typeof payload.ctaLabel === 'string' ? payload.ctaLabel : undefined,
      idempotencyKey: payload.idempotencyKey,
    };

    const receipt = await directChannelPublisher.publishToChannel(
      session.canonicalOrgId,
      integrationId,
      typedPayload
    );

    // H4: Tamper-evident audit trail for the publish action (actor + tenant scoped).
    const { SecurityAuditLogger } = await import('@saasfly/hermes-core');
    await SecurityAuditLogger.logEvent({
      organizationId: session.canonicalOrgId,
      actorId: session.actorId,
      eventType: 'DISTRIBUTION_PUBLISHED',
      severity: receipt.success ? 'INFO' : 'WARN',
      policyDecision: receipt.success ? 'ALLOW' : 'DENY',
      correlationId: typedPayload.idempotencyKey || `pub_${integrationId}_${Date.now()}`,
      artifactId: integrationId,
      metadata: { channel: integrationId, success: receipt.success },
    }).catch((err) => console.error('[Hermes Publish API] Failed to log publish audit:', err));

    return NextResponse.json(
      {
        ok: receipt.success,
        receipt,
      },
      { status: receipt.success ? 200 : 422 }
    );
  } catch (err: any) {
    console.error('[Hermes Publish API] Error:', err);
    return NextResponse.json(
      { ok: false, error: err?.message || 'Publishing operation failed.' },
      { status: 500 }
    );
  }
}
