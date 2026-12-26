import { redirect } from 'next/navigation';
import { tryResolvePortalContext } from '@/lib/portal/resolve-portal-context';

export const dynamic = 'force-dynamic';

/**
 * Hub de desarrolladores del ecosistema → hub canónico del portal.
 * Se evita una segunda UI con manejo de errores/permisos distinto.
 */
export default async function EcosystemDevelopersPage({
  params,
}: {
  params: Promise<{ organizationSlug: string }>;
}) {
  const { organizationSlug } = await params;
  const portalCtx = await tryResolvePortalContext(organizationSlug);
  if (!portalCtx) {
    redirect(`/accessv2?return=/ecosystem/${organizationSlug}/developers`);
  }
  redirect(`/portal/${encodeURIComponent(portalCtx.organization.slug)}/developers`);
}
