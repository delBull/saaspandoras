/**
 * 🛰️ Hermes API Boundary — Identity & Team Service
 * /api/v1/hermes/identity
 */

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@saasfly/db';
import { projects, marketingLeads } from '@saasfly/db/schema';
import { eq, or, and, recordMissingLeadSource } from "@saasfly/db-core";
import { checkRateLimit, clientIpFromHeaders } from '@saasfly/hermes-core';
import type { GetIdentityResponseDTO, TeamMemberDTO } from '@saasfly/shared';

import { resolveHermesApiSession } from '@/lib/portal/api-session';
export const dynamic = 'force-dynamic';


import { isUuid } from '@saasfly/shared';

function buildProjectMatchCondition(targetSlug: string, orgId?: string) {
  const canonicalTarget = targetSlug?.replace(/^org_/, '').trim();
  const canonicalOrgId = orgId?.replace(/^org_/, '').trim();
  return or(
    ...(canonicalTarget ? [eq(projects.slug, canonicalTarget)] : []),
    ...(canonicalOrgId && isUuid(canonicalOrgId) ? [eq(projects.organizationId, canonicalOrgId)] : []),
    ...(isUuid(targetSlug) ? [eq(projects.organizationId, targetSlug)] : []),
    ...(canonicalOrgId && !isUuid(canonicalOrgId) ? [eq(projects.slug, canonicalOrgId)] : [])
  );
}

async function resolveAuthorizedTenant(req: NextRequest, requestedSlug?: string | null) {
  const session = await resolveHermesApiSession(req, requestedSlug);
  if (!session) return null;
  return {
    organizationId: session.canonicalTenant.canonicalOrgId,
    organizationSlug: session.canonicalTenant.projectSlug,
    projectId: null as number | null,
    permissions: session.permissions,
    portalRole: session.portalRole,
  };
}


export async function GET(req: NextRequest) {
  try {
    const ip = clientIpFromHeaders(req.headers);
    const rl = checkRateLimit(`hermes-identity-get:${ip}`, 60, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ code: 'RATE_LIMITED', message: 'Too many requests.' }, { status: 429 });
    }

    const { searchParams } = new URL(req.url);
    const requestedSlug = searchParams.get('organizationSlug');

    const auth = await resolveAuthorizedTenant(req, requestedSlug);
    if (!auth) {
      return NextResponse.json({ code: 'UNAUTHENTICATED', message: 'Hermes session required.' }, { status: 401 });
    }
    if (!auth.permissions.includes('identity.read')) {
      return NextResponse.json({ code: 'FORBIDDEN_PERMISSION', message: 'Missing identity.read permission.' }, { status: 403 });
    }

    const rows = await db.select({
      id: projects.id,
      title: projects.title,
      applicantName: projects.applicantName,
      applicantEmail: projects.applicantEmail,
      applicantPosition: projects.applicantPosition,
    }).from(projects).where(buildProjectMatchCondition(auth.organizationSlug, auth.organizationId)).limit(1);

    const project = rows[0];
    if (!project) {
      return NextResponse.json({ code: 'NOT_FOUND', message: 'Project not found' }, { status: 404 });
    }

    const explicitMembers = await db
      .select()
      .from(marketingLeads)
      .where(
        and(
          eq(marketingLeads.projectId, project.id),
          or(
            eq(marketingLeads.leadType, 'team_member'),
            eq(marketingLeads.origin, 'portal_invite')
          )
        )
      );

    const members: TeamMemberDTO[] = explicitMembers.map((m) => ({
      id: m.id.toString(),
      name: m.name || m.email || 'Member',
      email: m.email || '',
      role: 'Team Member',
      status: (m.origin === 'portal_invite' ? 'INVITED' : 'ACTIVE') as any,
    }));

    if (project.applicantEmail && !members.some((m) => m.email.toLowerCase() === project.applicantEmail?.toLowerCase())) {
      members.unshift({
        id: 'owner-principal',
        name: project.applicantName || 'Principal Owner',
        email: project.applicantEmail,
        role: project.applicantPosition || 'Founder / Admin',
        status: 'ACTIVE',
      });
    }

    const response: GetIdentityResponseDTO = {
      projectTitle: project.title || auth.organizationSlug,
      applicantName: project.applicantName || undefined,
      applicantEmail: project.applicantEmail || undefined,
      applicantPosition: project.applicantPosition || undefined,
      members,
    };

    return NextResponse.json(response);
  } catch (err: any) {
    console.error('[API /api/v1/hermes/identity GET] Error:', err);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: 'Failed to fetch identity data' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = clientIpFromHeaders(req.headers);
    const rl = checkRateLimit(`hermes-identity-post:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ code: 'RATE_LIMITED', message: 'Too many requests.' }, { status: 429 });
    }

    const auth = await resolveAuthorizedTenant(req);
    if (!auth) {
      return NextResponse.json({ code: 'UNAUTHENTICATED', message: 'Hermes session required.' }, { status: 401 });
    }
    if (!auth.permissions.includes('identity.write')) {
      return NextResponse.json({ code: 'FORBIDDEN_PERMISSION', message: 'Missing identity.write permission.' }, { status: 403 });
    }

    const body = await req.json();
    const { email } = body;

    if (!email || typeof email !== 'string') {
      return NextResponse.json({ code: 'VALIDATION_ERROR', message: 'email is required' }, { status: 400 });
    }

    const rows = await db.select().from(projects).where(buildProjectMatchCondition(auth.organizationSlug, auth.organizationId)).limit(1);
    const project = rows[0];
    if (!project) {
      return NextResponse.json({ code: 'NOT_FOUND', message: 'Project not found' }, { status: 404 });
    }

    const [lead] = await db
      .insert(marketingLeads)
      .values({
        projectId: project.id,
        name: email.split('@')[0],
        email: email.trim().toLowerCase(),
        leadType: 'team_member',
        origin: 'portal_invite',
        // Una invitación al portal no trae origen comercial: se dice, no se inventa.
        source: 'unknown',
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();

    await recordMissingLeadSource(db, {
      leadId: lead?.id,
      source: 'unknown',
      projectId: project.id,
      origin: 'portal_invite',
    });

    return NextResponse.json({ success: true, member: lead });
  } catch (err: any) {
    console.error('[API /api/v1/hermes/identity POST] Error:', err);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: 'Failed to invite team member' }, { status: 500 });
  }
}
