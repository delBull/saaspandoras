import React from 'react';
import { notFound, redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { resolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { SovereignHeader } from '@/components/sovereign-mesh/SovereignHeader';
import { EcosystemFooter } from '@/components/ecosystem/EcosystemFooter';
import { setupProgressService } from '@saasfly/shared';
import { SimulationAlert } from '@/components/hermes-portal/SimulationAlert';
import { DashboardProvider } from '@pandoras/display-engine';
import '@pandoras/display-engine/styles.css';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';
import { PortalI18nProvider } from '@/components/i18n/PortalI18nProvider';

export const dynamic = 'force-dynamic';

interface EcosystemLayoutProps {
  children: React.ReactNode;
  params: Promise<{ organizationSlug: string }>;
}

export default async function EcosystemLayout({
  children,
  params,
}: EcosystemLayoutProps) {
  const { organizationSlug } = await params;
  const headerList = await headers();
  const host = headerList.get('x-forwarded-host') || headerList.get('host') || '';
  const isDashHost = host.startsWith('dash.') || host.startsWith('staging.dash.');
  const authRedirect = isDashHost ? '/auth' : `/accessv2?return=/ecosystem/${organizationSlug}`;

  let context;
  try {
    context = await resolvePortalContext(organizationSlug);
  } catch (err: any) {
    // If it's a PortalAuthorizationError, redirect to login
    redirect(authRedirect);
  }

  if (!context) {
    redirect(authRedirect);
  }


  // Load setup state to know which modules are active for the navbar
  let activeModules: string[] = [];
  try {
    const setupSummary = await setupProgressService.getEcosystemSetupState(organizationSlug);
    if (setupSummary && setupSummary.modules) {
      activeModules = setupSummary.modules.map(m => m.productKey);
    }
  } catch (err) {
    console.warn('[EcosystemLayout] Setup summary fetch notice:', err);
  }

  const locale = await resolvePortalLocale(organizationSlug);

  return (
    <PortalI18nProvider locale={locale}>
    <DashboardProvider>
      <div className="min-h-screen bg-[#060608] text-zinc-100 flex flex-col font-sans relative overflow-x-hidden selection:bg-amber-500/20 selection:text-amber-300">
        {/* Top Navbar */}
        <SovereignHeader 
          organization={context.organization} 
          organizationSlug={organizationSlug} 
          activeModules={activeModules}
        />

        {context.organization.isSimulationMode && (
          <SimulationAlert 
            projectId={context.organization.slug} 
            isSimulationMode={context.organization.isSimulationMode} 
          />
        )}

        {/* Main Orchestration Viewport */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-20">
          {children}
        </main>

        {/* Bottom Footbar */}
        <EcosystemFooter organization={context.organization} />
      </div>
    </DashboardProvider>
    </PortalI18nProvider>
  );
}
