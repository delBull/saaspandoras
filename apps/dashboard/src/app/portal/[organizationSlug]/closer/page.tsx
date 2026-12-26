import React from 'react';
import { notFound } from 'next/navigation';
import { tryResolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';
import { pickPortalCopy } from '@/lib/i18n/portal';
import { listCloserDashboard, type CloserDashboard } from '@/lib/whatsapp/closer-store';
import CloserDashboardClient from './CloserDashboardClient';

export const dynamic = 'force-dynamic';

/**
 * Tablero dedicado del cerrador por lead.
 *
 * Sólo presenta: el estado sale de `hermes_whatsapp_closer_leads` /
 * `hermes_whatsapp_followups` acotado al tenant de la sesión. Las acciones
 * humanas viven en server actions que revalidan el rol y resuelven el teléfono
 * en servidor; la UI nunca concede autoridad.
 */
export default async function CloserPage({
  params,
}: {
  params: Promise<{ organizationSlug: string }>;
}) {
  const { organizationSlug } = await params;
  const portalCtx = await tryResolvePortalContext(organizationSlug);
  if (!portalCtx) notFound();

  const locale = await resolvePortalLocale(organizationSlug);
  const copy = (es: string, en: string) => pickPortalCopy(locale, es, en);

  let dashboard: CloserDashboard | null = null;
  let loadError: string | null = null;
  try {
    dashboard = await listCloserDashboard(portalCtx.tenant.organizationSlug ?? organizationSlug);
  } catch (error) {
    loadError = error instanceof Error ? error.message : 'error';
  }

  return (
    <div className="space-y-4">
      <noscript>
        <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-200">
          {copy(
            'Activa JavaScript para pausar, reanudar o cambiar el opt-out de un lead.',
            'Enable JavaScript to pause, resume or change a lead’s opt-out.',
          )}
        </div>
      </noscript>
      <CloserDashboardClient
        organizationSlug={organizationSlug}
        role={portalCtx.tenant.role}
        initialData={dashboard}
        loadError={loadError}
      />
    </div>
  );
}
