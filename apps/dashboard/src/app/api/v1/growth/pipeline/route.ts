/**
 * 🛰️ Growth OS API Boundary — Pipeline & CRM Service
 * /api/v1/growth/pipeline
 */

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@saasfly/db';
import { marketingLeads, projects, nexusCollaborators, nexusPodContacts, nexusDealPods } from '@saasfly/db/schema';
import { and, eq, inArray, or, sql } from "@saasfly/db-core";
import { getAuth } from '@saasfly/auth-sdk';
import { checkRateLimit, clientIpFromHeaders } from '@saasfly/hermes-core';
import { validatePortalSession } from '@saasfly/shared';
import { OrganizationSDK } from '@saasfly/shared';
import { SessionTokenService } from '@saasfly/hermes-core';
import { isWalletAuthorizedForTenant } from '@saasfly/hermes-core';
import { capabilityRegistry } from '@/lib/growth/capability-registry.service';
import { requireGrowthPermission } from '@/lib/growth/require-growth-permission';
import type { GetPipelineResponseDTO, TenantLeadDTO, LeadStage } from '@saasfly/shared';

export const dynamic = 'force-dynamic';

const sessionTokenService = new SessionTokenService();

async function resolveTenant(req: NextRequest, requestedOrg?: string | null): Promise<{
  organizationId: string;
  organizationSlug: string;
  projectId?: number;
} | null> {
  const cleanSlug = requestedOrg ? requestedOrg.replace(/^org_/, '').trim() : '';
  if (!cleanSlug) return null;

  // 1. Portal Session Cookie
  const portalCookie = req.cookies.get('pandoras_portal_session')?.value;
  if (portalCookie) {
    const session = await validatePortalSession(portalCookie);
    if (session) {
      const org = await OrganizationSDK.resolve(session.projectId, session.product as any);
      if (org) {
        if (cleanSlug !== org.slug && cleanSlug !== org.organizationId) {
          return null;
        }
        return {
          organizationId: org.organizationId,
          organizationSlug: org.slug,
          projectId: session.projectId,
        };
      }
    }
  }

  // 2. Web Wallet Session (Anti-IDOR)
  const auth = await getAuth();
  if (auth.isVerified && auth.session?.address) {
    const isAuth = await isWalletAuthorizedForTenant(auth.session.address, cleanSlug);
    if (!isAuth) return null;
    return {
      organizationId: requestedOrg || `org_${cleanSlug}`,
      organizationSlug: cleanSlug,
    };
  }

  // 3. Bearer Token
  const authHeader = req.headers.get('authorization') || '';
  const bearerToken = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (bearerToken) {
    try {
      const payload = sessionTokenService.verifyToken(bearerToken);
      const tenant = payload.organizationId.toLowerCase().replace(/^org_/, '');
      if (cleanSlug !== tenant && cleanSlug !== payload.organizationId) {
        return null;
      }
      return {
        organizationId: payload.organizationId,
        organizationSlug: tenant,
      };
    } catch {
      return null;
    }
  }

  return null;
}

export async function GET(req: NextRequest) {
  try {
  const denied = await requireGrowthPermission(req, { permission: 'growth.manage' });
  if (denied) return denied;

    const ip = clientIpFromHeaders(req.headers);
    const rl = checkRateLimit(`growth-pipeline-get:${ip}`, 60, 60_000);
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
      await capabilityRegistry.assertCapability(auth.organizationId, 'growth.crm');
    } catch (err: any) {
      return NextResponse.json({ code: 'CAPABILITY_DISABLED', message: err.message }, { status: 403 });
    }

    const [project] = await db
      .select()
      .from(projects)
      .where(or(eq(projects.slug, cleanSlug), eq(projects.slug, orgParam)))
      .limit(1);

    const projectLeads = project
      ? await db
          .select()
          .from(marketingLeads)
          .where(eq(marketingLeads.projectId, project.id))
          .limit(100)
      : [];

    // Etapa real: `crm_stage` es la fuente. La UI usa otro vocabulario, se traduce.
    const STAGE_FROM_DB: Record<string, LeadStage> = {
      LEAD: 'DISCOVERY',
      QUALIFIED: 'QUALIFIED',
      ASSESSMENT: 'PRESENTATION',
      PROPOSAL: 'NEGOTIATION',
      CLOSED_WON: 'CLOSED_WON',
      CLOSED_LOST: 'CLOSED_LOST',
    };

    const ownerIds = Array.from(
      new Set(projectLeads.map((l) => l.ownerCollaboratorId).filter((v): v is number => typeof v === 'number')),
    );
    const owners = ownerIds.length
      ? await db
          .select({ id: nexusCollaborators.id, name: nexusCollaborators.name, email: nexusCollaborators.email })
          .from(nexusCollaborators)
          .where(inArray(nexusCollaborators.id, ownerIds))
      : [];
    const ownerById = new Map(owners.map((o) => [o.id, o.name || o.email]));

    /**
     * Nada inventado: si un campo no existe, se devuelve vacío. Antes se ponían
     * tags "VIP/Inversor", score 70 por defecto, valor 5000 y fechas `now`, que
     * hacían ver un pipeline que no existía.
     */
    const mappedLeads: TenantLeadDTO[] = projectLeads.map((l) => ({
      id: String(l.id),
      name: l.name || l.email || `Lead ${String(l.id).slice(0, 6)}`,
      email: l.email || undefined,
      phone: l.phoneNumber || undefined,
      stage: STAGE_FROM_DB[String(l.crmStage)] ?? 'DISCOVERY',
      source: l.source || 'sin origen',
      score: Number(l.score ?? 0),
      tags: l.quality ? [String(l.quality)] : [],
      estimatedValue: l.conversionValue != null ? Number(l.conversionValue) : undefined,
      lastInteractionAt: l.lastEngagementAt ? l.lastEngagementAt.toISOString() : undefined,
      createdAt: l.createdAt.toISOString(),
      consent: Boolean(l.consent),
      quality: l.quality ? String(l.quality) : undefined,
      lastAction: l.lastAction ?? null,
      nextStep: l.nextStep ?? null,
      nextStepDueAt: l.nextStepDueAt ? l.nextStepDueAt.toISOString() : null,
      ownerCollaboratorId: l.ownerCollaboratorId ?? null,
      ownerName: l.ownerCollaboratorId ? ownerById.get(l.ownerCollaboratorId) ?? null : null,
      notes: (l.metadata as Record<string, unknown> | null)?.notes
        ? String((l.metadata as Record<string, unknown>).notes)
        : null,
    }));

    const STAGES: LeadStage[] = ['DISCOVERY', 'QUALIFIED', 'PRESENTATION', 'NEGOTIATION', 'CLOSED_WON', 'CLOSED_LOST'];
    const stagesSummary = STAGES.map((s) => {
      const matching = mappedLeads.filter((l) => l.stage === s);
      const totalValue = matching.reduce((acc, curr) => acc + (curr.estimatedValue || 0), 0);
      return {
        id: s,
        label: s.replace('_', ' '),
        count: matching.length,
        totalValue,
      };
    });

    const response: GetPipelineResponseDTO = {
      leads: mappedLeads,
      stages: stagesSummary,
    };

    return NextResponse.json(response);
  } catch (error: any) {
    console.error('[Growth API: pipeline GET] Error:', error);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = clientIpFromHeaders(req.headers);
    const rl = checkRateLimit(`growth-pipeline-post:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ code: 'RATE_LIMITED', message: 'Too many requests.' }, { status: 429 });
    }

    const body = await req.json();
    const { organizationId: orgParam, name, email, phone, source, notes, hermesNarrative } = body;
    // Hermes Omnicanal: narrative metadata (from the Concierge textarea) is
    // stored as correlation metadata, never as authorization.»»
    const cleanSlug = (orgParam || '').replace(/^org_/, '').trim();
    if (!cleanSlug) {
      return NextResponse.json({ code: 'INVALID_REQUEST', message: 'organizationId is required.' }, { status: 400 });
    }
    if (!name && !email) {
      return NextResponse.json({ code: 'INVALID_REQUEST', message: 'name or email is required.' }, { status: 400 });
    }

    const auth = await resolveTenant(req, orgParam);
    if (!auth) {
      return NextResponse.json({ code: 'UNAUTHENTICATED', message: 'Authentication required.' }, { status: 401 });
    }

    try {
      await capabilityRegistry.assertCapability(auth.organizationId, 'growth.crm');
    } catch (err: any) {
      return NextResponse.json({ code: 'CAPABILITY_DISABLED', message: err.message }, { status: 403 });
    }

    // Resolve authoritative project — server-side, never trust body projectId
    const [project] = await db
      .select()
      .from(projects)
      .where(or(eq(projects.slug, cleanSlug), eq(projects.slug, orgParam)))
      .limit(1);

    if (!project) {
      return NextResponse.json({ code: 'PROJECT_NOT_FOUND', message: 'Tenant project not found.' }, { status: 404 });
    }

    const [newLead] = await db.insert(marketingLeads).values({
      projectId: project.id,
      name: String(name || '').trim() || null,
      email: email ? String(email).trim().toLowerCase() : null,
      phoneNumber: phone ? String(phone).trim() : null,
      source: source ? String(source).trim() : 'Growth OS — Manual',
      status: 'active' as any,
      intent: 'explore' as any,
      score: 50,
      quality: 'medium' as any,
      ownerContext: 'client' as any,
      scope: 'b2c' as any,
      metadata: {
        notes: notes || '',
        createdVia: 'growth_os_pipeline_modal',
        hermesNarrative: hermesNarrative || null, // omnichannel context from Hermes runtime
        channel: 'growth_os_portal',
      },
      consent: false,
    }).returning();

    if (!newLead) {
      return NextResponse.json({ code: 'INSERT_FAILED', message: 'Failed to create lead.' }, { status: 500 });
    }

    return NextResponse.json({ success: true, lead: { id: newLead.id, name: newLead.name, email: newLead.email } }, { status: 201 });
  } catch (error: any) {
    console.error('[Growth API: pipeline POST] Error:', error);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}

/**
 * PATCH /api/v1/growth/pipeline — avanzar el lead.
 *
 * Sin esto el CRM sólo servía para mirar. Se puede cambiar etapa, marcar
 * consentimiento, asignar responsable, definir el próximo paso y mover el lead a
 * un deal pod (contacto para el agente).
 */
export async function PATCH(req: NextRequest) {
  try {
    const denied = await requireGrowthPermission(req, { permission: 'growth.manage' });
    if (denied) return denied;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ code: 'INVALID_BODY' }, { status: 400 });
    }

    const orgParam = String((body as any).organizationId ?? '');
    const leadId = String((body as any).leadId ?? '');
    const action = String((body as any).action ?? 'UPDATE').toUpperCase();
    const cleanSlug = orgParam.replace(/^org_/, '').trim();

    if (!cleanSlug || !leadId) {
      return NextResponse.json({ code: 'INVALID_REQUEST', message: 'organizationId y leadId son obligatorios.' }, { status: 400 });
    }

    const auth = await resolveTenant(req, orgParam);
    if (!auth) return NextResponse.json({ code: 'UNAUTHENTICATED' }, { status: 401 });

    try {
      await capabilityRegistry.assertCapability(auth.organizationId, 'growth.crm');
    } catch (err: any) {
      return NextResponse.json({ code: 'CAPABILITY_DISABLED', message: err.message }, { status: 403 });
    }

    const [project] = await db
      .select({ id: projects.id })
      .from(projects)
      .where(or(eq(projects.slug, cleanSlug), eq(projects.slug, orgParam)))
      .limit(1);
    if (!project) return NextResponse.json({ code: 'PROJECT_NOT_FOUND' }, { status: 404 });

    const [lead] = await db
      .select()
      .from(marketingLeads)
      .where(and(eq(marketingLeads.id, leadId), eq(marketingLeads.projectId, project.id)))
      .limit(1);
    if (!lead) return NextResponse.json({ code: 'LEAD_NOT_FOUND' }, { status: 404 });

    // ── Mover a un deal pod (contacto para el agente) ──────────────────────
    if (action === 'PROMOTE_TO_POD') {
      const podCode = String((body as any).podCode ?? '').trim().toLowerCase();
      const [pod] = await db
        .select({ id: nexusDealPods.id, code: nexusDealPods.code })
        .from(nexusDealPods)
        .where(eq(nexusDealPods.code, podCode))
        .limit(1);
      if (!pod) return NextResponse.json({ code: 'POD_NOT_FOUND' }, { status: 404 });

      const existing = await db
        .select({ id: nexusPodContacts.id })
        .from(nexusPodContacts)
        .where(
          and(
            eq(nexusPodContacts.podId, pod.id),
            lead.email
              ? eq(nexusPodContacts.email, lead.email)
              : eq(nexusPodContacts.phone, lead.phoneNumber ?? '—'),
          ),
        )
        .limit(1);

      if (existing.length === 0) {
        await db.insert(nexusPodContacts).values({
          podId: pod.id,
          canonicalOrgId: 'pandoras',
          name: lead.name ?? lead.email ?? 'Prospecto',
          email: lead.email ?? null,
          phone: lead.phoneNumber ?? null,
          role: 'Inversionista',
          relationship: 'prospecto',
          context: { source: 'pipeline', origin: lead.source ?? null },
        });
      }

      await db
        .update(marketingLeads)
        .set({ lastAction: `promoted_to_pod:${pod.code}`, updatedAt: new Date() })
        .where(eq(marketingLeads.id, lead.id));

      return NextResponse.json({ success: true, pod: pod.code, created: existing.length === 0 });
    }

    // ── Actualización normal ───────────────────────────────────────────────
    const STAGE_TO_DB: Record<string, string> = {
      DISCOVERY: 'LEAD',
      QUALIFIED: 'QUALIFIED',
      PRESENTATION: 'ASSESSMENT',
      NEGOTIATION: 'PROPOSAL',
      CLOSED_WON: 'CLOSED_WON',
      CLOSED_LOST: 'CLOSED_LOST',
    };

    const patch: Record<string, unknown> = { updatedAt: new Date() };

    if ((body as any).stage != null) {
      const mapped = STAGE_TO_DB[String((body as any).stage).toUpperCase()];
      if (!mapped) return NextResponse.json({ code: 'INVALID_STAGE' }, { status: 400 });
      patch.crmStage = mapped;
      patch.lastAction = `stage:${mapped}`;
    }
    if (typeof (body as any).consent === 'boolean') patch.consent = (body as any).consent;
    if ('ownerCollaboratorId' in (body as any)) {
      const raw = (body as any).ownerCollaboratorId;
      patch.ownerCollaboratorId = raw == null || raw === '' ? null : Number(raw);
    }
    if ('nextStep' in (body as any)) {
      patch.nextStep = (body as any).nextStep ? String((body as any).nextStep).slice(0, 255) : null;
    }
    if ('nextStepDueAt' in (body as any)) {
      const value = (body as any).nextStepDueAt;
      patch.nextStepDueAt = value ? new Date(String(value)) : null;
    }
    if ('notes' in (body as any)) {
      const current = (lead.metadata as Record<string, unknown> | null) ?? {};
      patch.metadata = { ...current, notes: (body as any).notes ? String((body as any).notes).slice(0, 4000) : '' };
    }

    const [updated] = await db
      .update(marketingLeads)
      .set(patch)
      .where(eq(marketingLeads.id, lead.id))
      .returning({ id: marketingLeads.id, crmStage: marketingLeads.crmStage, consent: marketingLeads.consent });

    return NextResponse.json({ success: true, lead: updated });
  } catch (error: any) {
    console.error('[Growth API: pipeline PATCH] Error:', error);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}
