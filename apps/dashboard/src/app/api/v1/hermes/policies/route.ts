import { NextRequest, NextResponse } from 'next/server';
import { db } from '@saasfly/db';
import { hermesKnowledge } from '@saasfly/db/schema';
import { eq, or, and, desc } from "@saasfly/db-core";
import { checkRateLimit, clientIpFromHeaders } from '@saasfly/hermes-core';
import crypto from 'crypto';
import type { 
  GetPoliciesResponseDTO, 
  PolicyDTO, 
  SavePolicyRequestDTO, 
  SavePolicyResponseDTO 
} from '@saasfly/shared';

import { resolveHermesApiSession } from '@/lib/portal/api-session';
export const dynamic = 'force-dynamic';


async function resolveTenant(req: NextRequest, requestedSlug?: string | null) {
  const session = await resolveHermesApiSession(req, requestedSlug);
  if (!session) return null;
  return {
    organizationId: session.canonicalTenant.canonicalOrgId,
    slug: session.canonicalTenant.projectSlug,
    permissions: session.permissions,
    portalRole: session.portalRole,
  };
}


export async function GET(req: NextRequest) {
  try {
    const ip = clientIpFromHeaders(req.headers);
    const rl = checkRateLimit(`hermes-policies-get:${ip}`, 60, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ code: 'RATE_LIMITED', message: 'Too many requests.' }, { status: 429 });
    }

    const { searchParams } = new URL(req.url);
    const requestedSlug = searchParams.get('organizationSlug');

    const auth = await resolveTenant(req, requestedSlug);
    if (!auth) {
      return NextResponse.json({ code: 'UNAUTHENTICATED', message: 'Hermes session required.' }, { status: 401 });
    }
    if (!auth.permissions.includes('policies.read')) {
      return NextResponse.json({ code: 'FORBIDDEN_PERMISSION', message: 'Missing policies.read permission.' }, { status: 403 });
    }

    const rows = await db
      .select()
      .from(hermesKnowledge)
      .where(
        and(
          eq(hermesKnowledge.dimension, 'policy'),
          or(
            eq(hermesKnowledge.organizationId, auth.slug),
            eq(hermesKnowledge.organizationId, auth.organizationId),
            eq(hermesKnowledge.organizationId, `org_${auth.slug}`)
          )
        )
      )
      .orderBy(desc(hermesKnowledge.updatedAt));

    const policies: PolicyDTO[] = rows.map(r => ({
      id: r.id,
      key: r.key,
      content: r.content || '',
      dimension: r.dimension,
      status: r.status,
      authority: r.authority,
      updatedAt: r.updatedAt.toISOString(),
    }));

    const response: GetPoliciesResponseDTO = { policies };
    return NextResponse.json(response);
  } catch (err: any) {
    console.error('[API /api/v1/hermes/policies GET] Error:', err);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: 'Failed to fetch policies' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = clientIpFromHeaders(req.headers);
    const rl = checkRateLimit(`hermes-policies-post:${ip}`, 30, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ code: 'RATE_LIMITED', message: 'Too many requests.' }, { status: 429 });
    }

    const auth = await resolveTenant(req);
    if (!auth) {
      return NextResponse.json({ code: 'UNAUTHENTICATED', message: 'Hermes session required.' }, { status: 401 });
    }
    if (!auth.permissions.includes('policies.write')) {
      return NextResponse.json({ code: 'FORBIDDEN_PERMISSION', message: 'Missing policies.write permission.' }, { status: 403 });
    }

    const body: SavePolicyRequestDTO = await req.json();
    const { key, content } = body;

    if (!key || typeof content !== 'string') {
      return NextResponse.json({ code: 'VALIDATION_ERROR', message: 'key and content (string) required' }, { status: 400 });
    }

    // Delete previous override for this key
    await db.delete(hermesKnowledge).where(
      and(
        or(
          eq(hermesKnowledge.organizationId, auth.slug),
          eq(hermesKnowledge.organizationId, auth.organizationId)
        ),
        eq(hermesKnowledge.dimension, 'policy'),
        eq(hermesKnowledge.key, key)
      )
    );

    // Insert new active tenant policy
    await db.insert(hermesKnowledge).values({
      id: crypto.randomUUID(),
      organizationId: auth.slug,
      dimension: 'policy',
      key,
      content,
      status: 'ACTIVE',
      visibility: 'PRIVATE',
      authority: 'TENANT',
      version: 1,
      source: 'PORTAL_UI',
      sourceReference: 'manual_override',
      createdBy: 'system',
    });

    const response: SavePolicyResponseDTO = {
      success: true,
      key,
    };
    return NextResponse.json(response);
  } catch (err: any) {
    console.error('[API /api/v1/hermes/policies POST] Error:', err);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: 'Failed to save policy' }, { status: 500 });
  }
}
