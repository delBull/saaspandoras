'use client';

/**
 * PortalShell — Phase 6.1 & Hermes Channel Mesh (Fase 1: Mobile Web Portal)
 * components/hermes-portal/PortalShell.tsx
 * 
 * The visual frame for the Hermes Customer Operating Console.
 * Mobile-first responsive layout with slide-over backdrop drawer.
 * Reference: DOCUMENTACIÓN/Hermes/ROADMAP_HERMES_CHANNEL_MESH.md
 */

import React, { useEffect, useState } from 'react';
import type { PortalContext } from '@saasfly/shared';
import { PortalSidebar } from '@/components/hermes-portal/PortalSidebar';
import { SovereignHeader } from '@/components/sovereign-mesh/SovereignHeader';
import { PortalInspector } from '@/components/hermes-portal/PortalInspector';
import { HermesTerminalBar } from '@/components/hermes-portal/HermesTerminalBar';
import { ChevronRight, Menu, X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { InspectorProvider } from './InspectorContext';
import { TrialCockpitBanner } from './trial/TrialCockpitBanner';
import { TenantNotificationsBanner } from '@/components/portal/TenantNotificationsBanner';
import { TrialReadinessBanner } from '@/components/ecosystem/TrialReadinessBanner';
import { SimulationAlert } from './SimulationAlert';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';
import { PortalProvider } from '@pandoras/display-engine';
import { PasskeySecurityNudge } from '@/components/auth/PasskeySecurityNudge';
import '@pandoras/display-engine/styles.css';

interface PortalShellProps {
  context: PortalContext;
  children: React.ReactNode;
  activeModules?: string[];
}

export function PortalShell({ context, children, activeModules = [] }: PortalShellProps) {
  const { tr } = usePortalI18n();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [inspectorExpanded, setInspectorExpanded] = useState(false);
  const pathname = usePathname();

  const toggleSidebar = () => {
    const newCollapsed = !desktopCollapsed;
    setDesktopCollapsed(newCollapsed);
    if (!newCollapsed) setInspectorExpanded(false);
  };

  const toggleInspector = () => {
    const newExpanded = !inspectorExpanded;
    setInspectorExpanded(newExpanded);
    if (newExpanded) setDesktopCollapsed(true);
  };
  
  // Inspector is hidden on the Overview page so the Hermes Intelligence Chat can take its place
  const isOverview = pathname === `/portal/${context.organization.slug}` || pathname === `/portal/${context.organization.slug}/overview`;

  // Mobile drawer: Escape-to-close + body scroll-lock while the slide-over is open
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileMenuOpen]);

  return (
    <PortalProvider>
      <InspectorProvider>
        <div className="fixed inset-0 bg-[#08080A] text-white font-sans flex overflow-hidden">
      
      {/* Mobile Top Bar */}
      <div className="md:hidden flex items-center justify-between px-4 h-14 bg-[#0C0C12] border-b border-white/[0.08] fixed top-0 w-full z-40 backdrop-blur-md shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-600 to-indigo-700 flex items-center justify-center shadow-md">
            <span className="text-white text-xs font-bold">H</span>
          </div>
          <span className="font-semibold text-sm tracking-tight text-white">{context.organization.name}</span>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 text-white/70 hover:text-white rounded-lg bg-white/[0.05] active:bg-white/10 transition-all min-h-[44px] min-w-[44px] flex items-center justify-center"
          aria-label={tr('Alternar menú de navegación', 'Toggle Navigation Menu')}
        >
          {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Mobile Slide-Over Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-md z-40 md:hidden transition-opacity cursor-pointer touch-manipulation"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Desktop Sidebar & Mobile Slide-Over Drawer */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tr('Navegación del portal', 'Portal navigation')}
        className={`
          fixed top-0 bottom-0 left-0 z-50 transition-transform duration-300 md:relative md:translate-x-0 h-full shrink-0
          ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
        `}
      >
        <PortalSidebar
          organization={context.organization}
          permissions={context.tenant.permissions}
          collapsed={desktopCollapsed}
          onToggle={toggleSidebar}
          organizationSlug={context.organization.slug}
          onNavClick={() => setMobileMenuOpen(false)}
          installedProducts={context.organization.installedProducts}
        />
      </div>

      {/* Main content area (including Header and Inspector) */}
      <div className="flex-1 flex flex-col h-full max-h-full w-full relative pt-14 md:pt-0 overflow-hidden min-w-0">
        
        {/* Global Top Bar (Spans full width above Inspector) */}
        <div className="hidden md:block z-30 shrink-0 border-b border-white/[0.06]">
          <SovereignHeader
            organization={context.organization}
            organizationSlug={context.organization.slug}
            activeModules={activeModules}
          />
        </div>

        {/* Avisos del tenant DEBAJO del header (no encima del top bar) */}
        <div className="z-20 shrink-0">
          <TenantNotificationsBanner organizationSlug={context.organization.slug} />
        </div>

        {/* Trial Readiness & Pre-Activation Banner */}
        <TrialReadinessBanner
          organizationSlug={context.organization.slug}
          organizationName={context.organization.name}
          currentVertical={
              context.organization.activeProduct === 'GROWTH_OS'
                ? 'GROWTH_OS'
                : context.organization.activeProduct === 'TOKENIZATION'
                  ? 'PANDORAS_RWA'
                  : 'HERMES'
            }
        />

        {/* Trial Cockpit & Live Upgrade Banner */}
        {context.trial?.isTrial && context.trial?.status === 'ACTIVE' && (
          <div className="z-20 shrink-0">
            <TrialCockpitBanner
              trial={context.trial}
              organizationSlug={context.organization.slug}
              organizationName={context.organization.name}
            />
          </div>
        )}

        {context.organization?.isSimulationMode && (
          <div className="z-20 shrink-0">
            <SimulationAlert 
              projectId={context.organization.slug} 
              isSimulationMode={context.organization.isSimulationMode} 
            />
          </div>
        )}

        {/* Content Row: Main Page + Optional Inspector */}
        <div className="flex-1 flex flex-row overflow-hidden relative min-h-0 min-w-0">
          {/* Botón flotante para reabrir el sidebar cuando el Inspector lo colapsó */}
          {desktopCollapsed && (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={tr('Abrir barra lateral', 'Open sidebar')}
              title={tr('Abrir barra lateral', 'Open sidebar')}
              className="hidden md:flex fixed left-[72px] top-[72px] z-[60] h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#12121A] text-zinc-300 shadow-lg transition hover:bg-white/10 hover:text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
          <main className="flex-1 h-full overflow-y-auto pb-12 px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 min-w-0">
            {children}
          </main>

          {/* Desktop Right Inspector - Hidden on Overview */}
          {!isOverview && (
            <div className={`hidden xl:flex flex-col h-full shrink-0 pr-6 pl-2 pt-4 pb-12 transition-all duration-300 min-h-0 overflow-hidden ${inspectorExpanded ? 'w-[400px]' : 'w-[80px]'}`}>
              <PortalInspector 
                organization={context.organization} 
                expanded={inspectorExpanded}
                onToggle={toggleInspector}
              />
            </div>
          )}
        </div>
      </div>

      {/* Alerta de biometría para el tenant del portal (passkey de portal) */}
      <PasskeySecurityNudge
        mode="portal"
        settingsHref={`/portal/${context.organization.slug}/settings`}
      />

      {/* Global Terminal Bar sticky at bottom */}
      <HermesTerminalBar sidebarCollapsed={desktopCollapsed} />

    </div>
    </InspectorProvider>
    </PortalProvider>
  );
}
