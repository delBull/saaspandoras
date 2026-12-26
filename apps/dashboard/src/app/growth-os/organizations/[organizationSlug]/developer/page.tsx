import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getNexusAuthContext, PlatformCapabilityRegistryService } from '@saasfly/shared';
import type { PlatformActor, PlatformRole } from '@saasfly/shared';
import { tryResolvePortalContext } from '@/lib/portal/resolve-portal-context';

export const dynamic = 'force-dynamic';

/**
 * El Developer Hub canónico del tenant vive en `/portal/<slug>/developers`.
 * Esta ruta histórica de Growth OS se conserva como deep link y redirige al
 * hub único para evitar dos implementaciones con llaves y estados divergentes.
 */
export default async function DeveloperHubPage({
  params,
}: {
  params: Promise<{ organizationSlug: string }>;
}) {
  const { organizationSlug: slugId } = await params;
  if (!slugId) redirect('/unauthorized');

  const portalCtx = await tryResolvePortalContext(slugId);
  if (portalCtx) {
    redirect(`/portal/${encodeURIComponent(portalCtx.organization.slug)}/developers`);
  }

  // Fallback staff de plataforma (flujo previo de Growth), misma capability.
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
  redirect(`/portal/${encodeURIComponent(slugId)}/developers`);
}
