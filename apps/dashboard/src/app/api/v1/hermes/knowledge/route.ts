import { NextRequest, NextResponse } from 'next/server';
import { checkTenantRateLimit, buildRateLimitHeaders } from '@saasfly/hermes-core';
import { KnowledgeService } from '@saasfly/hermes-core';
import { MAX_KNOWLEDGE_CONTENT_CHARS } from '@saasfly/hermes-core';
import { TenantAuthorityService, CanonicalTenantIdentity } from '@saasfly/hermes-core';
import { resolveHermesApiSession } from '@/lib/portal/api-session';
import type { 
  AddKnowledgeSourceRequestDTO,
  UpdateKnowledgeFactStatusRequestDTO 
} from '@saasfly/shared';

export const dynamic = 'force-dynamic';


interface ResolvedTenantAuth {
  canonicalTenant: CanonicalTenantIdentity;
  actorId: string;
  sessionId: string;
  role: 'owner' | 'operator';
}

async function resolveTenant(req: NextRequest, requestedSlug?: string | null) {
  const session = await resolveHermesApiSession(req, requestedSlug);
  if (!session) return null;
  return {
    canonicalTenant: session.canonicalTenant,
    actorId: session.actorId,
    sessionId: session.sessionId,
    role: session.role,
    permissions: session.permissions,
    portalRole: session.portalRole,
  };
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const requestedSlug = searchParams.get('organizationSlug');

    const auth = await resolveTenant(req, requestedSlug);
    if (!auth) {
      return NextResponse.json({ code: 'UNAUTHENTICATED', message: 'Hermes authenticated session required.' }, { status: 401 });
    }
    if (!auth.permissions.includes('knowledge.read')) {
      return NextResponse.json({ code: 'FORBIDDEN_PERMISSION', message: 'Missing knowledge.read permission.' }, { status: 403 });
    }

    // Rate Limiting by Canonical Tenant Identity (Rule J)
    const rateLimit = checkTenantRateLimit(auth.canonicalTenant.canonicalOrgId, 120, 60_000);
    const rlHeaders = buildRateLimitHeaders(rateLimit);
    if (!rateLimit.allowed) {
      return NextResponse.json({ code: 'RATE_LIMITED', message: 'Too many requests for this tenant.' }, { status: 429, headers: rlHeaders });
    }

    const snapshot = await KnowledgeService.getTenantKnowledge(auth.canonicalTenant.projectSlug, { maxClassification: 'INTERNAL_OPERATIONAL' });

    return NextResponse.json({
      facts: snapshot.facts,
      sources: snapshot.sources,
      overview: snapshot.overview,
    }, { headers: rlHeaders });
  } catch (err: any) {
    console.error('[API /api/v1/hermes/knowledge GET] Error:', err);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: 'Failed to fetch knowledge' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await resolveTenant(req);
    if (!auth) {
      return NextResponse.json({ code: 'UNAUTHENTICATED', message: 'Hermes authenticated session required.' }, { status: 401 });
    }
    if (!auth.permissions.includes('knowledge.write')) {
      return NextResponse.json({ code: 'FORBIDDEN_PERMISSION', message: 'Missing knowledge.write permission.' }, { status: 403 });
    }

    // Rate Limiting by Canonical Tenant Identity (Rule J)
    const rateLimit = checkTenantRateLimit(auth.canonicalTenant.canonicalOrgId, 60, 60_000);
    const rlHeaders = buildRateLimitHeaders(rateLimit);
    if (!rateLimit.allowed) {
      return NextResponse.json({ code: 'RATE_LIMITED', message: 'Too many requests for this tenant.' }, { status: 429, headers: rlHeaders });
    }

    const body: AddKnowledgeSourceRequestDTO = await req.json();
    const { type, title, content } = body;

    if (!type || !title || !content) {
      return NextResponse.json({ code: 'VALIDATION_ERROR', message: 'type, title and content required' }, { status: 400 });
    }

    // Server-side payload ceiling (client is not authority). Also keeps the request under
    // the Server Action / serverless body limit so the UI gets a real message instead of a 413.
    if (typeof content !== 'string' || content.length > MAX_KNOWLEDGE_CONTENT_CHARS) {
      return NextResponse.json({
        code: 'PAYLOAD_TOO_LARGE',
        message: `El contenido excede el límite de ${MAX_KNOWLEDGE_CONTENT_CHARS.toLocaleString('es-MX')} caracteres. Divide el documento o sube una versión resumida.`,
      }, { status: 413 });
    }

    const sourceId = await KnowledgeService.addKnowledgeSource(
      {
        sessionId: auth.sessionId,
        actorId: auth.actorId,
        canonicalTenant: auth.canonicalTenant,
      },
      body
    );

    if (!sourceId) {
      // Never fabricate an identifier: without a real source id the operation is a failure.
      return NextResponse.json({ code: 'INTERNAL_ERROR', message: 'Knowledge source was not created' }, { status: 500 });
    }

    return NextResponse.json({ success: true, sourceId }, { headers: rlHeaders });
  } catch (err: any) {
    console.error('[API /api/v1/hermes/knowledge POST] Error:', err);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: 'Failed to add knowledge source' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await resolveTenant(req);
    if (!auth) {
      return NextResponse.json({ code: 'UNAUTHENTICATED', message: 'Hermes authenticated session required.' }, { status: 401 });
    }
    if (!auth.permissions.includes('knowledge.write')) {
      return NextResponse.json({ code: 'FORBIDDEN_PERMISSION', message: 'Missing knowledge.write permission.' }, { status: 403 });
    }

    // Rate Limiting by Canonical Tenant Identity (Rule J)
    const rateLimit = checkTenantRateLimit(auth.canonicalTenant.canonicalOrgId, 60, 60_000);
    const rlHeaders = buildRateLimitHeaders(rateLimit);
    if (!rateLimit.allowed) {
      return NextResponse.json({ code: 'RATE_LIMITED', message: 'Too many requests for this tenant.' }, { status: 429, headers: rlHeaders });
    }

    const body: UpdateKnowledgeFactStatusRequestDTO = await req.json();
    const { factId, status } = body;

    if (!factId || !['ACTIVE', 'REJECTED'].includes(status)) {
      return NextResponse.json({ code: 'VALIDATION_ERROR', message: 'factId and valid status required' }, { status: 400 });
    }

    const updated = await KnowledgeService.updateFactStatus(auth.canonicalTenant, factId, status, {
      actorId: auth.actorId,
      // Portal cookie sessions are human actors; bearer/service tokens are system actors.
      actorType: auth.role === 'owner' ? 'USER' : 'SYSTEM',
    }, { maxClassification: 'INTERNAL_OPERATIONAL' });
    if (!updated) {
      return NextResponse.json({ code: 'NOT_FOUND', message: 'Fact not found or does not belong to authorized tenant.' }, { status: 404 });
    }

    return NextResponse.json({ success: true, factId, status }, { headers: rlHeaders });
  } catch (err: any) {
    console.error('[API /api/v1/hermes/knowledge PATCH] Error:', err);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: 'Failed to update fact' }, { status: 500 });
  }
}
