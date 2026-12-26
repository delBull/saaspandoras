import React from 'react';
import { DeveloperHubClient } from './DeveloperHubClient';
import { db } from '@saasfly/db-core';
import { projects } from '@saasfly/db-core';
import { eq } from "@saasfly/db-core";
import { IntegrationKeyService } from '@/lib/integrations/auth';
import { tryResolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { getNexusAuthContext, PlatformCapabilityRegistryService } from '@saasfly/shared';
import type { PlatformActor, PlatformRole } from '@saasfly/shared';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';
import { pickPortalCopy } from '@/lib/i18n/portal';

export const dynamic = 'force-dynamic';

export default async function DeveloperHubPage({ params }: { params: Promise<{ organizationSlug: string }> }) {
  const resolvedParams = await params;
  const slugId = resolvedParams?.organizationSlug;

  if (!slugId) {
    redirect('/unauthorized');
  }

  // Autoridad 1: sesión de portal del tenant (instalación o colaborador con developer.api).
  const portalCtx = await tryResolvePortalContext(slugId);
  let canonicalSlug: string | null = null;
  if (portalCtx) {
    if (!portalCtx.tenant.permissions.includes('developer.api')) {
      redirect(`/portal/${encodeURIComponent(portalCtx.organization.slug)}/overview?error=unauthorized`);
    }
    canonicalSlug = portalCtx.organization.slug;
  } else {
    // Autoridad 2: staff de plataforma con capability (flujo previo de Nexus).
    const auth = await getNexusAuthContext(await headers());
    if (!auth.isAuthenticated) {
      redirect(`/portal/login?return=${encodeURIComponent(`/growth-os/organizations/${slugId}/developer`)}`);
    }
    const actor: PlatformActor = {
      id: auth.email || auth.wallet || 'UNKNOWN',
      role: auth.role as PlatformRole,
      actorType: 'MAGIC_LINK',
      sessionStartedAt: new Date().toISOString(),
      isDiscord2faVerified: false,
    };
    const evalResult = PlatformCapabilityRegistryService.evaluateAuthorization(
      actor,
      'platform.integration.keys.read',
      { tenantId: `org_${slugId}` },
    );
    if (!evalResult.granted) {
      redirect('/unauthorized');
    }
    canonicalSlug = slugId;
  }
  const project = await db.query.projects.findFirst({
    where: eq(projects.slug, canonicalSlug)
  });

  if (!project) {
    const locale = await resolvePortalLocale(slugId);
    return (
      <div className="flex items-center justify-center h-full text-zinc-400">
        {pickPortalCopy(locale, 'Proyecto no encontrado para esta organización.', 'Project not found for this organization.')}
      </div>
    );
  }

  // Llave pública (pk_) del snippet de intake; en simulación usa staging.
  const envKey: 'staging' | 'production' = project.isSimulationMode ? 'staging' : 'production';
  const keyResult = await IntegrationKeyService.ensureKeyForProject(
    project.id,
    envKey,
    `Website Intake (${project.title})`,
    'public'
  );

  return (
    <DeveloperHubClient
      organizationId={canonicalSlug}
      projectId={project.id}
      publicApiKey={keyResult.key || keyResult.fingerprint}
    />
  );
}
