import type { ReactNode } from 'react';
import { DashApi } from '@/lib/dash-api';
import { GrowthOsSidebar } from './components/GrowthOsSidebar';
import { SovereignHeader } from '@/components/sovereign-mesh/SovereignHeader';
import { GrowthOsFooter } from './components/GrowthOsFooter';
import { getNexusAuthContext } from '@saasfly/shared';
import { redirect } from 'next/navigation';
import type { EcosystemSetupSummary } from '@saasfly/shared';
import { setupProgressService } from '@saasfly/shared';
import { resolvePortalContext } from '@/lib/portal/resolve-portal-context';
// ⚠️ La clase debe venir del MISMO módulo que la lanza (resolver local):
// hay copias duplicadas en shared y en '@/lib/portal/portal-types' y
// `instanceof` falla entre copias, enviando NO_SESSION a /portal/error.
import { PortalAuthorizationError } from '@/lib/portal/portal-types';
import { SimulationAlert } from '@/components/hermes-portal/SimulationAlert';
import { TrialReadinessBanner } from '@/components/ecosystem/TrialReadinessBanner';
import { DashboardProvider } from '@pandoras/display-engine';
import '@pandoras/display-engine/styles.css';
import { headers } from 'next/headers';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';
import { PortalI18nProvider } from '@/components/i18n/PortalI18nProvider';

export default async function ControlPlaneLayout({ 
  children, 
  params 
}: { 
  children: ReactNode; 
  params: Promise<{ organizationSlug: string }> 
}) {
  const resolvedParams = await params;
  const slugId = resolvedParams?.organizationSlug || '';
  const orgId = `org_${slugId}`;

  // 1. Secure Layout with Dual Gate: Platform Admin OR Authorized Tenant Context
  const requestHeaders = await headers();
  const nexusAuth = await getNexusAuthContext(requestHeaders).catch(() => null);
  const isPlatformAdmin = nexusAuth?.isAuthenticated && (nexusAuth.role === 'SUPER_ADMIN' || nexusAuth.role === 'ADMIN');

  let portalContext = null;
  if (!isPlatformAdmin) {
    try {
      portalContext = await resolvePortalContext(slugId);
    } catch (err: unknown) {
      if (err instanceof PortalAuthorizationError) {
        if (err.code === 'NO_SESSION' || err.code === 'INVALID_SESSION') {
          redirect(`/portal/login?return=/growth-os/organizations/${slugId}`);
        }
        redirect(`/portal/unauthorized?reason=${err.code}`);
      }
      redirect(`/accessv2?return=/growth-os/organizations/${slugId}`);
    }
    if (!portalContext) {
      redirect(`/accessv2?return=/growth-os/organizations/${slugId}`);
    }
  }

  let overview = {
    id: orgId,
    name: slugId ? slugId.toUpperCase() : 'Organization',
    slug: slugId,
    hasHermes: false,
  };

  try {
    const fetched = await DashApi.controlPlane.getOverview(orgId);
    if (fetched) {
      overview = fetched;
    }
  } catch (err) {
    console.warn(`[ControlPlaneLayout] Notice:`, err);
  }

  let enabledCapabilities: string[] = [];
  try {
    const growthOverview = await DashApi.growth.getOverview(orgId);
    if (growthOverview?.enabledCapabilities) {
      enabledCapabilities = growthOverview.enabledCapabilities;
    }
  } catch (err) {
    console.warn(`[ControlPlaneLayout] Growth Overview fetch notice:`, err);
  }

  // Load setup state to know which modules are active for the navbar
  let activeModules: string[] = [];
  let setupSummary: EcosystemSetupSummary | null = null;
  try {
    setupSummary = await setupProgressService.getEcosystemSetupState(slugId);
    if (setupSummary?.modules) {
      activeModules = setupSummary.modules.map((m) => m.productKey);
    }
  } catch (err) {
    console.warn('[ControlPlaneLayout] Setup summary fetch notice:', err);
  }

  const locale = await resolvePortalLocale(slugId);

  return (
    <PortalI18nProvider locale={locale}>
    <DashboardProvider>
      <div className="h-screen w-screen bg-[#050505] text-white flex flex-col font-sans overflow-hidden select-none">
        {/* Top Header Navbar */}
        <SovereignHeader 
          organization={overview} 
          organizationSlug={slugId} 
          activeModules={activeModules} 
        />

        {/* Trial Readiness & Pre-Activation Notification */}
        <TrialReadinessBanner
          organizationSlug={slugId}
          organizationName={overview.name}
          currentVertical="GROWTH_OS"
          initialSummary={setupSummary}
        />

        {portalContext?.organization?.isSimulationMode && (
          <SimulationAlert 
            projectId={portalContext.organization.slug} 
            isSimulationMode={portalContext.organization.isSimulationMode} 
          />
        )}

        {/* Main Workspace Frame */}
        <div className="flex-1 flex flex-col md:flex-row min-w-0 overflow-hidden relative">
          <GrowthOsSidebar 
            slugId={slugId} 
            orgName={overview.name} 
            hasHermes={overview.hasHermes} 
            enabledCapabilities={enabledCapabilities}
          />
          <main className="flex-1 h-full min-w-0 bg-[#050505] text-zinc-100 overflow-y-auto p-4 sm:p-6 lg:p-8">
            {children}
          </main>
        </div>

        {/* Bottom Status Footer */}
        <GrowthOsFooter slugId={slugId} />
      </div>
    </DashboardProvider>
    </PortalI18nProvider>
  );
}
