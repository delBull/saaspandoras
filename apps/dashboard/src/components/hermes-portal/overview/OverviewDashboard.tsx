'use client';

/**
 * OverviewDashboard — Phase 6.2 Mission Control
 * 
 * Container for the Mission Control dashboard.
 * 
 * Hierarchy: STATE → INTELLIGENCE → ACTIVITY → METRICS
 */

import React from 'react';
import type { HermesOverviewView, PortalContext } from '@saasfly/shared';
import { SystemCore } from './SystemCore';
import { StrategicActivityCard } from './StrategicActivityCard';
import { TelegramOperatorLinkCard } from './TelegramOperatorLinkCard';
import { LiveActivityFeed } from './LiveActivityFeed';
import { OperatingLayers } from './OperatingLayers';
import { OverviewMetrics } from './OverviewMetrics';
import { HermesIntelligencePanel } from './HermesIntelligencePanel';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

interface OverviewDashboardProps {
  context: PortalContext;
  overview: HermesOverviewView | null;
}

export function OverviewDashboard({ context, overview }: OverviewDashboardProps) {
  const { tr } = usePortalI18n();
  if (!overview) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
        <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mb-6">
          <span className="text-white/20 text-xl">⚠</span>
        </div>
        <h2 className="text-white/60 text-lg font-semibold mb-2">{tr('System unavailable', 'System unavailable')}</h2>
        <p className="text-white/30 text-sm max-w-sm">
          {tr('Unable to retrieve current system status.', 'Unable to retrieve current system status.')}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 sm:gap-8 pt-4 sm:pt-6 pb-12 animate-in fade-in duration-500 w-full px-3 sm:px-6">
      
      {/* TOP ROW: Core, Mission, Operator Bridge, and Hermes Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start w-full">
        {/* Left Column: System Core, Current Mission & Operator Link (7 cols on lg, 7 cols on xl) */}
        <div className="lg:col-span-7 xl:col-span-7 flex flex-col gap-6 w-full">
          {/* ZONE 2: UNIFIED SYSTEM CORE (HERMES HEALTH & 6 NODES) */}
          <section>
            <SystemCore 
              status={overview.system} 
              organization={{
                id: context.organization.id || context.organization.slug,
                name: overview.organization.name || context.organization.name,
                slug: context.organization.slug
              }} 
            />
          </section>

          {/* ZONE 3: CURRENT STRATEGIC MISSION */}
          <section className="w-full">
            <StrategicActivityCard 
              activity={overview.strategicActivity} 
              organizationSlug={context.organization.slug}
            />
          </section>

          {/* ZONE 3.5: TELEGRAM OPERATOR COMMAND CENTER (HERMES TENANT-FIRST) */}
          <section className="w-full">
            <TelegramOperatorLinkCard 
              organizationSlug={context.organization.slug} 
              organizationName={overview.organization.name || context.organization.name}
            />
          </section>
        </div>

        {/* Right Column: Hermes Intelligence Chat (5 cols on lg, 5 cols on xl) */}
        {/* Responsive height on mobile, sticky and tall on desktop */}
        <div className="lg:col-span-5 xl:col-span-5 lg:sticky lg:top-6 flex flex-col w-full min-h-[400px] h-[calc(100dvh-200px)] lg:h-[min(calc(100vh-140px),680px)]">
          <HermesIntelligencePanel 
            organizationSlug={context.organization.slug} 
            organizationName={overview.organization.name} 
          />
        </div>
      </div>

      {/* BOTTOM SECTIONS: Full Width */}
      <div className="flex flex-col gap-8 w-full max-w-full">
        {/* ZONE 4: OPERATING LAYERS */}
        <section>
          <OperatingLayers status={overview.system} organizationSlug={context.organization.slug} />
        </section>

        {/* ZONE 5: LIVE ACTIVITY */}
        <section>
          <LiveActivityFeed activity={overview.activity} />
        </section>

        {/* ZONE 6: METRICS (Secondary) */}
        {Object.keys(overview.metrics).length > 0 && (
          <section>
            <OverviewMetrics metrics={overview.metrics} />
          </section>
        )}
      </div>
    </div>
  );
}
