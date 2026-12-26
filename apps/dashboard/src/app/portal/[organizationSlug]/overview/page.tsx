import React from 'react';
import { notFound } from 'next/navigation';
import { tryResolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { OverviewDashboard } from '@/components/hermes-portal/overview/OverviewDashboard';
import { TenantPassportView } from '@/components/tenant-passport/TenantPassportView';
import { ProductEntryStrip } from '@/components/portal/ProductEntryStrip';
import { DashApi } from '@/lib/dash-api';
import type { HermesOverviewView } from '@saasfly/shared';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';
import { pickPortalCopy } from '@/lib/i18n/portal';

export default async function PortalOverviewSubPage({
  params,
  searchParams,
}: {
  params: Promise<{ organizationSlug: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const { organizationSlug } = await params;
  const { view } = await searchParams;

  // 1. Verify auth context (Fail-Closed: null → clean 404)
  const portalCtx = await tryResolvePortalContext(organizationSlug);
  if (!portalCtx) {
    notFound();
  }

  // 2. Fetch overview via Dash API Service Boundary
  let overview: HermesOverviewView | null = null;

  try {
    const data = await DashApi.overview.get(organizationSlug);
    if (data?.overview) {
      overview = data.overview;
    }
  } catch (err) {
    console.warn('[PortalOverviewSubPage] DashApi fallback activated:', err);
  }

  // 3. B2C default: Tenant Passport (Fase 1 & Fase 2).
  //    Carga de certificados notarizados, títulos y recompensas reales.
  if (view !== 'b2b') {
    // 🛡️ P0: la wallet SOLO de la sesión server-verificada (resolvePortalContext).
    // Cookies (snarai_wallet/pd_wallet) y headers x-wallet son forjables por el
    // cliente y exponían compras/balances de terceros.
    let callerWallet: string | null = null;

    if (
      portalCtx.tenant.sessionId.startsWith('wallet_session_') &&
      portalCtx.tenant.actorId.startsWith('wallet_')
    ) {
      callerWallet = portalCtx.tenant.sessionId.replace('wallet_session_', '');
    }

    const { getTenantPassportData } = await import('@/lib/tenant-passport/get-passport-data');
    const locale = await resolvePortalLocale(organizationSlug);
    const passportData = await getTenantPassportData(organizationSlug, callerWallet, locale);

    return (
      <>
        <ProductEntryStrip
          organizationSlug={organizationSlug}
          installedProducts={portalCtx.organization.installedProducts}
          activeProduct={portalCtx.organization.activeProduct}
        />
        <TenantPassportView
          context={portalCtx}
          overview={overview}
          passportData={passportData}
        />
      </>
    );
  }

  // 4. Legacy B2B console: sin overview real no se fabrican estados ni métricas.
  if (!overview) {
    const errorLocale = await resolvePortalLocale(organizationSlug);
    return (
      <div className="p-6 text-sm text-zinc-400">
        {pickPortalCopy(
          errorLocale,
          'No se pudo cargar el overview del tenant en este momento. No se muestran métricas estimadas.',
          'The tenant overview could not be loaded right now. No estimated metrics are shown.',
        )}
      </div>
    );
  }

  return (
    <>
      <ProductEntryStrip
        organizationSlug={organizationSlug}
        installedProducts={portalCtx.organization.installedProducts}
        activeProduct={portalCtx.organization.activeProduct}
      />
      <OverviewDashboard context={portalCtx} overview={overview} />
    </>
  );
}