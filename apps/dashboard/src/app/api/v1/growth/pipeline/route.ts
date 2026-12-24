/**
 * 🛰️ Growth OS API Boundary — Pipeline & CRM Service
 * /api/v1/growth/pipeline
 */

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@saasfly/db';
import { marketingLeads, projects, nexusCollaborators, nexusPodContacts, nexusDealPods, projectCollaborators } from '@saasfly/db/schema';
import { loadTenantPipeline } from '@/lib/growth/pipeline-data';
import { portalSessionFromCookieHeader, resolveGrowthActor } from '@/lib/growth/tenant-actor';
import { and, eq, inArray, or, sql } from "@saasfly/db-core";
import { getAuth } from '@saasfly/auth-sdk';
import { checkRateLimit, clientIpFromHeaders } from '@saasfly/hermes-core';
import { validatePortalSession, getNexusAuthContext } from '@saasfly/shared';
import { OrganizationSDK } from '@saasfly/shared';
import { SessionTokenService } from '@saasfly/hermes-core';
import { isWalletAuthorizedForTenant } from '@saasfly/hermes-core';
import { capabilityRegistry } from '@/lib/growth/capability-registry.service';
import { requireGrowthPermission } from '@/lib/growth/require-growth-permission';
import type { GetPipelineResponseDTO, TenantLeadDTO, LeadStage } from '@saasfly/shared';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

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

  /**
   * 3.5. Sesión de portal (persona del tenant o instalación).
   */
  const portalToken = portalSessionFromCookieHeader(req.headers.get('cookie'));
  if (portalToken) {
    const actor = await resolveGrowthActor({
      requestHeaders: req.headers,
      portalSessionToken: portalToken,
      requestedSlug: cleanSlug,
    });
    if (actor && actor.orgSlug === cleanSlug) {
      return { organizationId: `org_${cleanSlug}`, organizationSlug: cleanSlug };
    }
    // Cookie inválida o de otra organización: no autoriza por esta vía, pero se
    // sigue evaluando la sesión de Nexus (un operador puede tener una cookie de
    // portal vieja de otro tenant y no debe quedar bloqueado).
  }

  /**
   * 4. Sesión de Nexus (magic link / cookie). Es como entra el equipo y los
   * colaboradores de un tenant; sin esta rama, la UI podía leer (server) pero
   * no guardar (PATCH) porque `resolveTenant` devolvía null.
   */
  const nexusAuth = await getNexusAuthContext(req.headers);
  if (nexusAuth.isAuthenticated) {
    // El equipo de Pandora's opera el CRM de los tenants; no necesita membresía
    // por tenant (los colaboradores son de Pandora's, no del tenant).
    const isHouse = nexusAuth.role === 'SUPER_ADMIN' || nexusAuth.role === 'ADMIN';
    const canOperate = isHouse || nexusAuth.permissions?.['growth.manage'] === true;
    if (canOperate || nexusAuth.canonicalOrgId === cleanSlug) {
      return { organizationId: `org_${cleanSlug}`, organizationSlug: cleanSlug };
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

    // Misma consulta que usa la página: una sola verdad para el pipeline.
    const pipeline = await loadTenantPipeline(cleanSlug, {
      vertical: searchParams.get('vertical'),
    });
    const response: GetPipelineResponseDTO = { leads: pipeline.leads, stages: pipeline.stages };
    return NextResponse.json(response);
  } catch (error: any) {
    console.error('[Growth API: pipeline GET] Error:', error);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const denied = await requireGrowthPermission(req, { permission: 'growth.manage' });
    if (denied) return denied;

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

    const narrative = hermesNarrative ? String(hermesNarrative).trim().slice(0, 4000) : '';
    const noteText = notes ? String(notes).trim().slice(0, 4000) : '';
    const cleanEmail = email ? String(email).trim().toLowerCase() : null;
    const cleanPhone = phone ? String(phone).trim() : null;

    // Dedupe dentro del tenant: si ya existe por email/teléfono, enriquece en
    // lugar de chocar con el índice único y devolver 500.
    if (cleanEmail || cleanPhone) {
      const matchConditions = [];
      if (cleanEmail) matchConditions.push(eq(marketingLeads.email, cleanEmail));
      if (cleanPhone) matchConditions.push(eq(marketingLeads.phoneNumber, cleanPhone));
      const [existingLead] = await db
        .select()
        .from(marketingLeads)
        .where(and(eq(marketingLeads.projectId, project.id), or(...matchConditions)))
        .limit(1);
      if (existingLead) {
        const prevMeta = (existingLead.metadata as Record<string, unknown> | null) ?? {};
        const prevContext = (existingLead.contactContext as Record<string, unknown> | null) ?? {};
        const [updatedLead] = await db
          .update(marketingLeads)
          .set({
            name: existingLead.name || String(name || '').trim() || null,
            phoneNumber: existingLead.phoneNumber || cleanPhone,
            source: existingLead.source || (source ? String(source).trim() : 'Growth OS — Manual'),
            contactContext: {
              ...prevContext,
              ...(narrative ? { hermesNarrative: narrative } : {}),
              ...(noteText ? { notes: noteText } : {}),
              updatedFrom: 'growth_os_pipeline_modal',
              updatedAt: new Date().toISOString(),
            },
            metadata: {
              ...prevMeta,
              ...(noteText ? { notes: noteText } : {}),
              ...(narrative ? { hermesNarrative: narrative } : {}),
              updatedVia: 'growth_os_pipeline_modal',
            },
            updatedAt: new Date(),
          })
          .where(eq(marketingLeads.id, existingLead.id))
          .returning({ id: marketingLeads.id, name: marketingLeads.name, email: marketingLeads.email });
        return NextResponse.json(
          { success: true, existing: true, lead: { id: updatedLead?.id ?? existingLead.id, name: updatedLead?.name ?? existingLead.name, email: updatedLead?.email ?? existingLead.email } },
          { status: 200 },
        );
      }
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
      crmStage: 'LEAD',
      // Contexto operativo que Hermes lee al atender al prospecto (mismo
      // contrato que usa SessionManager/contactContext). `hermesNarrative`
      // también queda en metadata para trazabilidad y doctrina de contacto.
      contactContext: {
        entrypoint: 'growth_os_portal',
        hermesNarrative: narrative || null,
        notes: noteText || null,
        capturedAt: new Date().toISOString(),
      },
      metadata: {
        notes: noteText,
        createdVia: 'growth_os_pipeline_modal',
        hermesNarrative: narrative || null, // omnichannel context from Hermes runtime
        channel: 'growth_os_portal',
      },
      consent: false,
    }).returning();

    if (!newLead) {
      return NextResponse.json({ code: 'INSERT_FAILED', message: 'Failed to create lead.' }, { status: 500 });
    }

    // Aviso canónico al equipo (in-app + webhook/canal del proyecto). Nunca
    // bloquea la creación: si falla, el lead ya existe en el pipeline.
    try {
      const { notifyLeadCreated } = await import('@/lib/marketing/lead-notification');
      const notice = await notifyLeadCreated({
        projectId: newLead.projectId,
        leadId: String(newLead.id),
        email: newLead.email,
        name: newLead.name,
        origin: 'growth_os_pipeline_modal',
        sourceDetail: newLead.source,
        interest: 'b2b',
      });
      if (notice.outcome !== 'SENT') {
        console.warn(`[growth/pipeline POST] lead notice: ${notice.outcome}`);
      }
    } catch (noticeError) {
      console.warn('[growth/pipeline POST] lead notice failed:', noticeError instanceof Error ? noticeError.message : noticeError);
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

    // Un usuario de tenant con rol `viewer` no escribe: lee.
    const actor = await resolveGrowthActor({
      requestHeaders: req.headers,
      portalSessionToken: portalSessionFromCookieHeader(req.headers.get('cookie')),
      requestedSlug: cleanSlug,
    });
    if (actor?.kind === 'tenant_user' && !actor.canWrite) {
      return NextResponse.json(
        { code: 'READ_ONLY_ROLE', message: 'Tu rol en este tenant es de sólo lectura.' },
        { status: 403 },
      );
    }
    const updatedBy = actor?.actorId ?? 'unknown';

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
        .select({ id: nexusDealPods.id, code: nexusDealPods.code, orgId: nexusDealPods.canonicalOrgId })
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
          // El contacto pertenece a la organización del pod, no a una fija.
          canonicalOrgId: pod.orgId,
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

    // ── Enviar a Hermes (HITL gobernado; consentimiento obligatorio) ───────
    if (action === 'SEND_TO_HERMES') {
      const { requestLeadOutreach } = await import('@saasfly/hermes-core');
      const outreach = await requestLeadOutreach({
        leadId: lead.id,
        projectId: project.id,
        actorId: updatedBy,
        mode: 'HITL',
      });
      if (!outreach.ok) {
        return NextResponse.json(
          { code: outreach.code, message: outreach.message },
          { status: outreach.status },
        );
      }
      return NextResponse.json({
        success: true,
        leadId: lead.id,
        outreach: {
          success: outreach.dispatch.success,
          deduplicated: Boolean(outreach.dispatch.deduplicated),
          provider: outreach.dispatch.provider ?? null,
        },
      });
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
      if (raw == null || raw === '') {
        patch.ownerCollaboratorId = null;
      } else {
        const ownerId = Number(raw);
        if (!Number.isInteger(ownerId) || ownerId <= 0) {
          return NextResponse.json({ code: 'INVALID_OWNER' }, { status: 400 });
        }
        // El responsable es del equipo de Pandora's (Nexus), no del tenant.
        // Los tenants no tienen colaboradores propios en este modelo.
        const [owner] = await db
          .select({ id: nexusCollaborators.id })
          .from(nexusCollaborators)
          .where(and(eq(nexusCollaborators.id, ownerId), eq(nexusCollaborators.status, 'ACTIVE')))
          .limit(1);
        if (!owner) {
          return NextResponse.json({ code: 'OWNER_NOT_ACTIVE' }, { status: 400 });
        }
        patch.ownerCollaboratorId = ownerId;
      }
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
    // Auditoría mínima por persona: quién tocó el lead.
    const currentMeta = (lead.metadata as Record<string, unknown> | null) ?? {};
    patch.metadata = {
      ...(patch.metadata as Record<string, unknown> | undefined ?? currentMeta),
      updatedBy,
      updatedAt: new Date().toISOString(),
    };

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
