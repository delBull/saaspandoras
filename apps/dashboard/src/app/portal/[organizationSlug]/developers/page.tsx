import React from 'react';
import { notFound, redirect } from 'next/navigation';
import { tryResolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { DeveloperDomainService } from '@/lib/platform/developers.service';
import { DevelopersClient } from './DevelopersClient';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';
import { pickPortalCopy } from '@/lib/i18n/portal';
import type { DevHubData } from '@/lib/platform/developer-hub-types';

export default async function PortalDevelopersPage({
  params,
}: {
  params: Promise<{ organizationSlug: string }>;
}) {
  const { organizationSlug } = await params;

  const portalCtx = await tryResolvePortalContext(organizationSlug);
  if (!portalCtx) notFound();

  if (!portalCtx.tenant.permissions.includes('developer.api')) {
    redirect(`/portal/${organizationSlug}/overview?error=unauthorized`);
  }

  const locale = await resolvePortalLocale(organizationSlug);
  const service = new DeveloperDomainService(portalCtx.tenant);

  let hub: DevHubData | null = null;
  let loadError: string | null = null;
  try {
    hub = await service.getHubData();
  } catch (error) {
    loadError = error instanceof Error ? error.message : 'UNAVAILABLE';
  }

  return (
    <div className="w-full max-w-5xl mx-auto min-w-0 space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-zinc-500">
            {pickPortalCopy(locale, 'Paquete Developer', 'Developer package')}
          </p>
          <h1 className="text-2xl font-semibold text-white tracking-tight">
            {pickPortalCopy(locale, 'Developer Hub', 'Developer Hub')}
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            {pickPortalCopy(
              locale,
              `Gestiona llaves, webhooks, entregas y consumo de ${portalCtx.organization.name}.`,
              `Manage API keys, webhooks, deliveries and usage for ${portalCtx.organization.name}.`,
            )}
          </p>
        </div>
      </div>

      {loadError || !hub ? (
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 font-mono text-xs text-rose-200">
          UNAVAILABLE · {pickPortalCopy(locale, 'No se pudo cargar el Developer Hub', 'Could not load the Developer Hub')}: {loadError ?? 'UNKNOWN'}
        </div>
      ) : (
        <DevelopersClient hub={hub} />
      )}
    </div>
  );
}
