/**
 * 🛰️ Hermes API Boundary — Settings & Integration Keys Service
 * /api/v1/hermes/settings
 */

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@saasfly/db';
import { projects, integrationClients } from '@saasfly/db/schema';
import { eq, or, and, desc } from "@saasfly/db-core";
import { validatePortalSession } from '@saasfly/shared';
import { OrganizationSDK } from '@saasfly/shared';
import { SessionTokenService } from '@saasfly/hermes-core';
import { checkRateLimit, clientIpFromHeaders } from '@saasfly/hermes-core';
import { resolveCanonicalAuthSession } from '@saasfly/hermes-core';
import { resolveDevAccessEntitlement } from '@/lib/platform/dev-access';
import type { GetSettingsResponseDTO, ApiKeyItemDTO, TenantSettingsDataDTO } from '@saasfly/shared';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

const sessionTokenService = new SessionTokenService();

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


export async function GET(req: NextRequest) {
  try {
    const ip = clientIpFromHeaders(req.headers);
    const rl = checkRateLimit(`hermes-settings-get:${ip}`, 60, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ code: 'RATE_LIMITED', message: 'Too many requests.' }, { status: 429 });
    }

    const url = new URL(req.url);
    const requestedSlug = url.searchParams.get('slug') || url.searchParams.get('organizationSlug');
    const auth = await resolveCanonicalAuthSession(req, requestedSlug || undefined);
    if (!auth) {
      return NextResponse.json({ code: 'UNAUTHENTICATED', message: 'Hermes session required.' }, { status: 401 });
    }

    const rows = await db.select().from(projects).where(buildProjectMatchCondition(auth.projectSlug, auth.canonicalOrgId)).limit(1);
    const project = rows[0];
    if (!project) {
      return NextResponse.json({ code: 'NOT_FOUND', message: 'Project not found' }, { status: 404 });
    }

    const rawKeys = await db
      .select()
      .from(integrationClients)
      .where(eq(integrationClients.projectId, project.id))
      .orderBy(desc(integrationClients.createdAt));

    const apiKeys: ApiKeyItemDTO[] = rawKeys.map((k) => ({
      id: k.id,
      name: k.name,
      keyFingerprint: k.keyFingerprint,
      permissions: (k.permissions as string[]) || [],
      isActive: k.isActive,
      lastUsedAt: k.lastUsedAt ? k.lastUsedAt.toISOString() : null,
      createdAt: k.createdAt.toISOString(),
    }));

    const runtimeCfg = (project.tenantRuntimeConfig as Record<string, any>) || {};

    const settings: TenantSettingsDataDTO = {
      title: project.title || '',
      tagline: project.tagline || '',
      description: project.description || '',
      website: project.website || '',
      whatsappPhone: project.whatsappPhone || '',
      telegramUrl: project.telegramUrl || '',
      twitterUrl: runtimeCfg.twitterUrl || '',
      linkedinUrl: runtimeCfg.linkedinUrl || '',
      contactEmail: runtimeCfg.contactEmail || '',
      language: typeof runtimeCfg.language === 'string' ? runtimeCfg.language : 'es',
      tonePreset: typeof runtimeCfg.tonePreset === 'string' ? runtimeCfg.tonePreset : 'institutional_concierge',
      humanHandoffContact: typeof runtimeCfg.humanHandoffContact === 'string' ? runtimeCfg.humanHandoffContact : '',
      maxResponseTokens: typeof runtimeCfg.maxResponseTokens === 'number' ? runtimeCfg.maxResponseTokens : 1024,
      channels: [
        {
          provider: 'telegram',
          configured: !!runtimeCfg.secrets?.telegramBotToken,
          status: runtimeCfg.secrets?.telegramBotToken ? 'READY' : 'NOT_CONFIGURED',
        }
      ],
    };

    const response: GetSettingsResponseDTO = { settings, apiKeys };
    return NextResponse.json(response);
  } catch (err: any) {
    console.error('[API /api/v1/hermes/settings GET] Error:', err);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: 'Failed to fetch settings' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const ip = clientIpFromHeaders(req.headers);
    const rl = checkRateLimit(`hermes-settings-put:${ip}`, 30, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ code: 'RATE_LIMITED', message: 'Too many requests.' }, { status: 429 });
    }

    const url = new URL(req.url);
    const requestedSlug = url.searchParams.get('slug');
    const auth = await resolveCanonicalAuthSession(req, requestedSlug || undefined);
    if (!auth) {
      return NextResponse.json({ code: 'UNAUTHENTICATED', message: 'Hermes session required.' }, { status: 401 });
    }
    if (!['OWNER', 'TENANT_ADMIN'].includes(auth.role)) {
      return NextResponse.json({ code: 'FORBIDDEN', message: 'Solo el owner/admin del tenant puede modificar settings.' }, { status: 403 });
    }

    const body = await req.json();
    const rows = await db.select().from(projects).where(buildProjectMatchCondition(auth.projectSlug, auth.canonicalOrgId)).limit(1);
    const project = rows[0];
    if (!project) {
      return NextResponse.json({ code: 'NOT_FOUND', message: 'Project not found' }, { status: 404 });
    }

    const currentRuntime = (project.tenantRuntimeConfig as Record<string, any>) || {};
    const updatedRuntime: Record<string, any> = {
      ...currentRuntime,
      ...(body.twitterUrl !== undefined ? { twitterUrl: body.twitterUrl } : {}),
      ...(body.linkedinUrl !== undefined ? { linkedinUrl: body.linkedinUrl } : {}),
      ...(body.contactEmail !== undefined ? { contactEmail: body.contactEmail } : {}),
      ...(body.language !== undefined ? { language: body.language } : {}),
      ...(body.tonePreset !== undefined ? { tonePreset: body.tonePreset } : {}),
      ...(body.humanHandoffContact !== undefined ? { humanHandoffContact: body.humanHandoffContact } : {}),
      ...(body.maxResponseTokens !== undefined ? { maxResponseTokens: body.maxResponseTokens } : {}),
    };

    if (body.telegramBotToken !== undefined) {
      // Owner gate: write only by verified owner wallet (communicator branch) OR the
      // tenant's own portal admin session (TENANT_ADMIN, already slug-matched above).
      const isOwnerWallet = auth.actorWallet?.toLowerCase() === project.applicantWalletAddress?.toLowerCase();
      if (!isOwnerWallet && auth.role !== 'TENANT_ADMIN') {
        return NextResponse.json({ code: 'FORBIDDEN', message: 'Capability telegram.bot.manage required. Only tenant owner can update Telegram secrets.' }, { status: 403 });
      }

      const res = await fetch(`https://api.telegram.org/bot${body.telegramBotToken}/getMe`, {
        signal: AbortSignal.timeout(8000),
      }).catch(() => null);
      if (!res || !res.ok) {
        return NextResponse.json({ code: 'INVALID_TOKEN', message: 'The provided Telegram bot token is invalid or inactive.' }, { status: 400 });
      }

      const { KnowledgeEnvelopeVault } = await import('@saasfly/hermes-core');
      const vault = new KnowledgeEnvelopeVault();
      const encrypted = await vault.encryptArtifact(body.telegramBotToken, {
        tenantId: project.organizationId,
        artifactId: 'telegram-bot-token',
        version: 1,
        classification: 'SECRET'
      });

      updatedRuntime.secrets = {
        ...(updatedRuntime.secrets || {}),
        telegramBotToken: encrypted,
      };
    }

    await db.update(projects)
      .set({
        title: body.title !== undefined ? body.title : project.title,
        tagline: body.tagline !== undefined ? body.tagline : project.tagline,
        description: body.description !== undefined ? body.description : project.description,
        website: body.website !== undefined ? body.website : project.website,
        whatsappPhone: body.whatsappPhone !== undefined ? body.whatsappPhone : project.whatsappPhone,
        telegramUrl: body.telegramUrl !== undefined ? body.telegramUrl : project.telegramUrl,
        tenantRuntimeConfig: updatedRuntime,
        updatedAt: new Date(),
      })
      .where(eq(projects.id, project.id));

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('[API /api/v1/hermes/settings PUT] Error:', err);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: 'Failed to update settings' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = clientIpFromHeaders(req.headers);
    const rl = checkRateLimit(`hermes-settings-post:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ code: 'RATE_LIMITED', message: 'Too many requests.' }, { status: 429 });
    }

    const auth = await resolveCanonicalAuthSession(req);
    if (!auth) {
      return NextResponse.json({ code: 'UNAUTHENTICATED', message: 'Hermes session required.' }, { status: 401 });
    }

    if (!['OWNER', 'TENANT_ADMIN'].includes(auth.role)) {
      return NextResponse.json({ code: 'FORBIDDEN', message: 'Solo el owner/admin del tenant puede emitir llaves.' }, { status: 403 });
    }

    const body = await req.json();
    const { name, permissions: requestedPermissions } = body;

    const rows = await db.select().from(projects).where(buildProjectMatchCondition(auth.projectSlug, auth.canonicalOrgId)).limit(1);
    const project = rows[0];
    if (!project) {
      return NextResponse.json({ code: 'NOT_FOUND', message: 'Project not found' }, { status: 404 });
    }

    // DEV_ACCESS es el único paquete que emite llaves de API. Sin entitlement
    // activo no se permite crear credenciales (sandbox sí; live exige plan comercial).
    const entitlement = await resolveDevAccessEntitlement(project.id);
    if (!entitlement.active) {
      return NextResponse.json(
        { code: 'DEV_ACCESS_NOT_ACTIVE', message: 'Activa el paquete Developer (DEV_ACCESS) en el Developer Hub para emitir llaves.' },
        { status: 403 },
      );
    }
    const environment = project.isSimulationMode ? 'staging' : 'production';
    if (environment === 'production' && !entitlement.canUseLive) {
      return NextResponse.json(
        { code: 'PAYMENT_REQUIRED', message: 'La llave live requiere un plan comercial DEV_ACCESS activo (starter/growth/enterprise).' },
        { status: 402 },
      );
    }

    // Allowlist server-side: el cliente no puede conceder permisos arbitrarios.
    const ALLOWED_PERMISSIONS = new Set(['read', 'deploy', 'events:write', 'intake:write', 'analytics:read', 'hermes_a2a', 'demand.view', 'demand.plan', 'demand.approve', 'demand.distribute', 'hermes.chat', 'knowledge.read']);
    const permissions = (Array.isArray(requestedPermissions)
      ? requestedPermissions.map((p: unknown) => String(p)).filter((p) => ALLOWED_PERMISSIONS.has(p))
      : ['read', 'deploy', 'events:write']
    ).filter((p: string) => p !== 'hermes_a2a' || entitlement.capabilities.hermes_a2a === true);
    if (permissions.length === 0) {
      return NextResponse.json({ code: 'VALIDATION_ERROR', message: 'No hay permisos válidos en la solicitud.' }, { status: 400 });
    }
    const cleanName = typeof name === 'string' && name.trim() ? name.trim().slice(0, 80) : 'API Key de Integración';

    const envPrefix = environment === 'production' ? 'live' : 'test';
    const rawKeySecret = crypto.randomBytes(24).toString('hex');
    const apiKey = `sk_${envPrefix}_${rawKeySecret}`;
    const apiKeyHash = crypto.createHash('sha256').update(apiKey).digest('hex');
    const keyFingerprint = `sk_${envPrefix}_...${apiKey.slice(-6)}`;

    const [inserted] = await db
      .insert(integrationClients)
      .values({
        name: cleanName,
        environment,
        projectId: project.id,
        apiKeyHash,
        keyFingerprint,
        permissions: permissions as any,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning({
        id: integrationClients.id,
        name: integrationClients.name,
        keyFingerprint: integrationClients.keyFingerprint,
        createdAt: integrationClients.createdAt,
      });

    const { SecurityAuditLogger } = await import('@saasfly/hermes-core');
    await SecurityAuditLogger.logEvent({
      organizationId: auth.canonicalOrgId,
      eventType: 'CREDENTIAL_ISSUED',
      severity: 'INFO',
      policyDecision: 'ALLOW',
      correlationId: `key_gen_${inserted?.id}`,
      metadata: {
        action: 'API_KEY_GENERATED',
        keyId: inserted?.id,
        keyFingerprint,
        name: inserted?.name,
        permissions,
      },
    }).catch((err) => console.error('[Settings] Failed to log API key creation audit:', err));

    return NextResponse.json({ success: true, apiKey, key: inserted });
  } catch (err: any) {
    console.error('[API /api/v1/hermes/settings POST] Error:', err);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: 'Failed to generate API key' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const ip = clientIpFromHeaders(req.headers);
    const rl = checkRateLimit(`hermes-settings-delete:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ code: 'RATE_LIMITED', message: 'Too many requests.' }, { status: 429 });
    }

    const auth = await resolveCanonicalAuthSession(req);
    if (!auth) {
      return NextResponse.json({ code: 'UNAUTHENTICATED', message: 'Hermes session required.' }, { status: 401 });
    }
    if (!['OWNER', 'TENANT_ADMIN'].includes(auth.role)) {
      return NextResponse.json({ code: 'FORBIDDEN', message: 'Solo el owner/admin del tenant puede revocar llaves.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const keyId = searchParams.get('keyId');
    if (!keyId) {
      return NextResponse.json({ code: 'VALIDATION_ERROR', message: 'keyId parameter required' }, { status: 400 });
    }

    const rows = await db.select().from(projects).where(buildProjectMatchCondition(auth.projectSlug, auth.canonicalOrgId)).limit(1);
    const project = rows[0];
    if (!project) {
      return NextResponse.json({ code: 'NOT_FOUND', message: 'Project not found' }, { status: 404 });
    }

    const [revoked] = await db
      .update(integrationClients)
      .set({
        isActive: false,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(integrationClients.id, keyId),
          eq(integrationClients.projectId, project.id)
        )
      )
      .returning({
        id: integrationClients.id,
        keyFingerprint: integrationClients.keyFingerprint,
      });

    if (!revoked) {
      return NextResponse.json({ code: 'NOT_FOUND', message: 'Key not found' }, { status: 404 });
    }

    const { SecurityAuditLogger } = await import('@saasfly/hermes-core');
    await SecurityAuditLogger.logEvent({
      organizationId: auth.canonicalOrgId,
      eventType: 'CREDENTIAL_REVOKED',
      severity: 'WARN',
      policyDecision: 'DENY',
      correlationId: `key_rev_${revoked.id}`,
      metadata: {
        action: 'API_KEY_REVOKED',
        keyId: revoked.id,
        keyFingerprint: revoked.keyFingerprint,
      },
    }).catch((err) => console.error('[Settings] Failed to log API key revocation audit:', err));

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('[API /api/v1/hermes/settings DELETE] Error:', err);
    return NextResponse.json({ code: 'INTERNAL_ERROR', message: 'Failed to revoke API key' }, { status: 500 });
  }
}
