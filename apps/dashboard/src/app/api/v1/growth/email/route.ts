/**
 * 🛰️ Growth OS API Boundary — Email Marketing Service
 * /api/v1/growth/email
 */

import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { db } from '@saasfly/db';
import { projects, marketingCampaigns, marketingExecutions } from '@saasfly/db/schema';
import { eq, or, desc, sql } from "@saasfly/db-core";
import { getAuth } from '@saasfly/auth-sdk';
import { checkRateLimit, clientIpFromHeaders } from '@saasfly/hermes-core';
import { validatePortalSession } from '@saasfly/shared';
import { OrganizationSDK } from '@saasfly/shared';
import type { ProductKey } from '@saasfly/shared';
import { SessionTokenService } from '@saasfly/hermes-core';
import { isWalletAuthorizedForTenant } from '@saasfly/hermes-core';
import { capabilityRegistry } from '@/lib/growth/capability-registry.service';
import { requestCampaignApproval } from '@/lib/growth/campaign-approval';
import { requireGrowthPermission } from '@/lib/growth/require-growth-permission';
import type { 
  GetEmailMarketingResponseDTO, 
  EmailTemplateDTO, 
  EmailCampaignDTO 
} from '@saasfly/shared';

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
      const org = await OrganizationSDK.resolve(session.projectId, session.product as ProductKey);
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
  const incomingWallet = req.headers.get('x-wallet-address')?.toLowerCase() ??
    req.cookies.get('wallet-address')?.value?.toLowerCase() ??
    req.cookies.get('thirdweb:wallet-address')?.value?.toLowerCase();

  if (incomingWallet) {
    const isAuth = await isWalletAuthorizedForTenant(incomingWallet, cleanSlug);
    if (isAuth) {
      return {
        organizationId: requestedOrg ?? `org_${cleanSlug}`,
        organizationSlug: cleanSlug,
      };
    }
  }

  const auth = await getAuth();
  const sessionAddress = auth.isVerified ? (auth.session?.address as string | undefined) : undefined;
  if (sessionAddress) {
    const isAuth = await isWalletAuthorizedForTenant(sessionAddress, cleanSlug);
    if (!isAuth) return null;
    return {
      organizationId: requestedOrg ?? `org_${cleanSlug}`,
      organizationSlug: cleanSlug,
    };
  }

  // 3. Bearer Token
  const authHeader = req.headers.get('authorization') ?? '';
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
    const ip = clientIpFromHeaders(req.headers);
    const rl = checkRateLimit(`growth-email-get:${ip}`, 60, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ code: 'RATE_LIMITED', message: 'Too many requests.' }, { status: 429 });
    }

    const { searchParams } = new URL(req.url);
    const orgParam = searchParams.get('organizationId') ?? '';
    const cleanSlug = orgParam.replace(/^org_/, '').trim();

    const auth = await resolveTenant(req, orgParam);
    if (!auth) {
      return NextResponse.json({ code: 'UNAUTHENTICATED', message: 'Authentication required.' }, { status: 401 });
    }

    // 🔒 Capability Assertion Enforcement (Fail-Closed)
    try {
      await capabilityRegistry.assertCapability(auth.organizationId, 'growth.email');
    } catch (err: unknown) {
      const e = err instanceof Error ? err : new Error(String(err));
      return NextResponse.json({ code: 'CAPABILITY_DISABLED', message: e.message }, { status: 403 });
    }

    const [project] = await db
      .select()
      .from(projects)
      .where(or(eq(projects.slug, cleanSlug), eq(projects.slug, orgParam)))
      .limit(1);

    const projectName = project?.title ?? cleanSlug.toUpperCase();

    const templates: EmailTemplateDTO[] = [
      {
        id: 'tmpl_welcome_vip',
        name: 'Bienvenida Concierge VIP',
        category: 'WELCOME',
        subject: `Bienvenido a la comunidad privada de ${projectName}`,
        previewText: 'Acceso prioritario a documentación y sesiones privadas.',
        contentHtml: `<p>Hola {{name}},</p><p>Gracias por tu interés en <strong>${projectName}</strong>. Hermes ha preparado tu expediente personalizado.</p>`,
        variables: ['name', 'project_name', 'portal_link'],
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'tmpl_token_offering',
        name: 'Oportunidad de Participación',
        category: 'TOKEN_OFFERING',
        subject: `Información de participación disponible en ${projectName}`,
        previewText: 'Conoce el Título de Propiedad y la documentación del proyecto.',
        contentHtml: `<p>Estimado/a {{name}},</p><p>Te compartimos la información de participación de <strong>${projectName}</strong>; las condiciones se revisan en sesión con el equipo.</p>`,
        variables: ['name', 'price_per_token', 'available_supply'],
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'tmpl_investor_update',
        name: 'Reporte Trimestral de Transparencia',
        category: 'INVESTOR_UPDATE',
        subject: `Actualización de progreso — ${projectName}`,
        previewText: 'Resumen de avance documentado del proyecto.',
        contentHtml: `<p>Hola miembro de DAO,</p><p>Consulta el reporte de avance de <strong>${projectName}</strong> anclado en IPFS.</p>`,
        variables: ['name', 'yield_distributed', 'report_ipfs_url'],
        updatedAt: new Date().toISOString(),
      },
    ];

    // ─── REAL CAMPAIGNS (Production Truth) ──────────────────────────────
    const campaigns: EmailCampaignDTO[] = [];
    interface CampaignConfig {
      organizationId?: string;
      templateId?: string | null;
      subject?: string | null;
      scheduledAt?: string | null;
      status?: string;
      createdVia?: string;
    }

    try {
      const campaignRows = await db
        .select()
        .from(marketingCampaigns)
        .where(sql`config->>'organizationId' = ${auth.organizationId}`)
        .orderBy(desc(marketingCampaigns.createdAt))
        .limit(30);

      for (const c of campaignRows) {
        const cfg = (c.config as CampaignConfig | null) ?? {};
        const execs = await db
          .select({ status: marketingExecutions.status })
          .from(marketingExecutions)
          .where(eq(marketingExecutions.campaignId, c.id));
        const completed = execs.filter(e => e.status === 'completed').length;
        const active = execs.filter(e => e.status === 'active').length;
        campaigns.push({
          id: String(c.id),
          name: c.name,
          templateId: cfg.templateId ?? '',
          status: active > 0 ? 'SCHEDULED' : (completed > 0 ? 'SENT' : 'DRAFT'),
          recipientsCount: execs.length,
          openRate: 0,
          clickRate: 0,
          scheduledAt: cfg.scheduledAt ?? undefined,
          createdAt: c.createdAt.toISOString(),
        });
      }
    } catch (campaignsErr: unknown) {
      const err = campaignsErr instanceof Error ? campaignsErr : new Error(String(campaignsErr));
      console.warn('[Growth Email] Campaign fetch notice (fallback to empty):', err.message);
    }

    const response: GetEmailMarketingResponseDTO = {
      templates,
      campaigns,
      stats: {
        totalSent: campaigns.reduce((acc: number, c: EmailCampaignDTO) => acc + (c.recipientsCount ?? 0), 0),
        avgOpenRate: 0,
        avgClickRate: 0,
      },
    };

    return NextResponse.json(response);
  } catch (error: unknown) {
    const err = error instanceof Error ? error : new Error(String(error));
    console.error('[Growth API: email GET] Error:', err);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: err.message }, { status: 500 });
  }
}

interface CreateCampaignRequestBody {
  organizationId?: string;
  name?: string;
  templateId?: string;
  subject?: string;
  scheduledAt?: string;
}

export async function POST(req: NextRequest) {
  try {
    const denied = await requireGrowthPermission(req, { permission: 'marketing.manage' });
    if (denied) return denied;

    const ip = clientIpFromHeaders(req.headers);
    const rl = checkRateLimit(`growth-email-post:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ code: 'RATE_LIMITED', message: 'Too many requests.' }, { status: 429 });
    }

    const body = (await req.json()) as CreateCampaignRequestBody;
    const { organizationId: orgParam, name, templateId, subject, scheduledAt } = body;
    const cleanSlug = (orgParam ?? '').replace(/^org_/, '').trim();
    if (!cleanSlug) {
      return NextResponse.json({ code: 'INVALID_REQUEST', message: 'organizationId is required.' }, { status: 400 });
    }
    if (!name?.trim()) {
      return NextResponse.json({ code: 'INVALID_REQUEST', message: 'Campaign name is required.' }, { status: 400 });
    }

    const auth = await resolveTenant(req, orgParam);
    if (!auth) {
      return NextResponse.json({ code: 'UNAUTHENTICATED', message: 'Authentication required.' }, { status: 401 });
    }

    try {
      await capabilityRegistry.assertCapability(auth.organizationId, 'growth.email');
    } catch (err: unknown) {
      const e = err instanceof Error ? err : new Error(String(err));
      return NextResponse.json({ code: 'CAPABILITY_DISABLED', message: e.message }, { status: 403 });
    }

    const [createdCampaign] = await db
      .insert(marketingCampaigns)
      .values({
        name: name.trim(),
        triggerType: 'manual',
        // Nace inactiva: no se programa ni se envía hasta que el admin apruebe.
        isActive: false,
        config: {
          organizationId: auth.organizationId,
          templateId: templateId ?? null,
          subject: subject ? subject.trim() : null,
          scheduledAt: scheduledAt ?? null,
          status: 'PENDING_APPROVAL',
          createdVia: 'growth_os_email_modal',
        },
      })
      .returning();

    if (!createdCampaign) {
      return NextResponse.json({ code: 'INSERT_FAILED', message: 'Failed to persist campaign.' }, { status: 500 });
    }

    // Toda campaña pasa por aprobación del admin (aunque venga con fecha).
    let approvalId: string | null = null;
    try {
      const approval = await requestCampaignApproval({
        organizationId: auth.organizationId,
        organizationSlug: auth.organizationSlug,
        campaignId: String(createdCampaign.id),
        campaignName: createdCampaign.name,
        subject: subject ?? null,
        scheduledAt: scheduledAt ?? null,
        requestedBy: (auth as any).collaboratorId ? String((auth as any).collaboratorId) : null,
      });
      approvalId = approval.approvalId;
    } catch (err: any) {
      console.warn('[Growth Email] no se pudo crear la aprobación:', err?.message || err);
    }

    const cfg = (createdCampaign.config as Record<string, unknown> | null) ?? {};
    const campaign = {
      id: String(createdCampaign.id),
      name: createdCampaign.name,
      templateId: (cfg.templateId as string | null) ?? null,
      subject: (cfg.subject as string | null) ?? null,
      status: 'PENDING_APPROVAL',
      scheduledAt: scheduledAt ?? null,
      organizationId: auth.organizationId,
      createdAt: new Date().toISOString(),
      approvalId,
    };

    return NextResponse.json({ success: true, campaign, pendingApproval: true, approvalId }, { status: 201 });
  } catch (error: unknown) {
    const err = error instanceof Error ? error : new Error(String(error));
    console.error('[Growth API: email POST] Error:', err);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: err.message }, { status: 500 });
  }
}
