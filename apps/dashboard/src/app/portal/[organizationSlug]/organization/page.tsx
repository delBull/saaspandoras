import React from 'react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ExternalLink, Building2 } from 'lucide-react';
import { tryResolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { getOrganizationForProject, ensureOrganizationForProject, listOrganizationsForEmail } from '@/lib/portal/organizations';
import { OrganizationClient } from './OrganizationClient';

export const dynamic = 'force-dynamic';

export default async function PortalOrganizationPage({
  params,
}: {
  params: Promise<{ organizationSlug: string }>;
}) {
  const { organizationSlug } = await params;
  const portalCtx = await tryResolvePortalContext(organizationSlug);
  if (!portalCtx) notFound();
  if (!portalCtx.tenant.permissions.includes('organization.read')) {
    redirect(`/portal/${organizationSlug}/overview?error=unauthorized`);
  }

  const projectId = portalCtx.organization.projectId;
  let workspace = await getOrganizationForProject(projectId);
  if (!workspace) {
    workspace = await ensureOrganizationForProject({
      projectId,
      projectTitle: portalCtx.organization.name,
      ownerEmail: null,
    });
  }
  const email = workspace.members[0]?.email || workspace.ownerEmail || workspace.projects.find((p) => p.applicantEmail)?.applicantEmail || null;
  const myOrganizations = await listOrganizationsForEmail(email);
  const canEdit = portalCtx.tenant.permissions.includes('organization.update');

  return (
    <div className="w-full max-w-5xl mx-auto min-w-0 space-y-6 px-4 py-6 sm:px-6">
      <div>
        <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.25em] text-zinc-500">
          <Building2 className="h-3.5 w-3.5" /> Organización
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">Mi organización</h1>
        <p className="mt-1 max-w-2xl text-sm text-zinc-400">
          Agrupa tus tenants/proyectos bajo una organización. Cada proyecto conserva su propio UUID y slug; puedes
          renombrar la organización o el slug cuando lo necesites. Un mismo correo puede pertenecer a varias
          organizaciones.
        </p>
      </div>
      <OrganizationClient
        projectSlug={portalCtx.organization.slug}
        initialWorkspace={workspace}
        myOrganizations={myOrganizations}
        canEdit={canEdit}
      />
    </div>
  );
}
