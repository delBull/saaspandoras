import React from 'react';
import { DeveloperHubClient } from './DeveloperHubClient';
import { db } from '@saasfly/db-core';
import { projects } from '@saasfly/db-core';
import { eq } from "@saasfly/db-core";
import { IntegrationKeyService } from '@/lib/integrations/auth';
import { tryResolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function DeveloperHubPage({ params }: { params: Promise<{ organizationSlug: string }> }) {
  const resolvedParams = await params;
  const slugId = resolvedParams?.organizationSlug;

  if (!slugId) {
    redirect('/unauthorized');
  }

  // Autoridad: sesión de portal del tenant (instalación o colaborador con developer.api).
  const portalCtx = await tryResolvePortalContext(slugId);
  if (!portalCtx) {
    redirect(`/portal/login?return=${encodeURIComponent(`/growth-os/organizations/${slugId}/developer`)}`);
  }
  if (!portalCtx.tenant.permissions.includes('developer.api')) {
    redirect(`/portal/${encodeURIComponent(portalCtx.organization.slug)}/overview?error=unauthorized`);
  }

  const canonicalSlug = portalCtx.organization.slug;
  const project = await db.query.projects.findFirst({
    where: eq(projects.slug, canonicalSlug)
  });

  if (!project) {
    return (
      <div className="flex items-center justify-center h-full text-zinc-400">
        Project not found for this organization.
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
