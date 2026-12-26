import React from 'react';
import { ActivityTimeline } from './ActivityTimeline';
import { AssetPortfolioBento } from './AssetPortfolioBento';
import { LoyaltyProgressCard } from './LoyaltyProgressCard';
import { TenantPassportShell } from './TenantPassportShell';
import { PerksAndClaimsCard } from './PerksAndClaimsCard';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';
import { pickPortalCopy, type PortalLocale } from '@/lib/i18n/portal';
import type { PortalContext } from '@/lib/portal/portal-types';
import type { HermesOverviewView } from '@saasfly/shared';
import type { TenantPassportData } from '@/lib/tenant-passport/get-passport-data';
import type {
  ActivityBlock,
  ActivityItemState,
  AssetBlock,
  LoyaltyBlock,
  PerksBlock,
  RewardsBlock,
} from './passport-view';

const ACTIVITY_STATE_MAP = new Set(['completed', 'success', 'confirmed', 'sent']);
const PENDING_STATE_MAP = new Set(['pending', 'queued', 'processing', 'in_progress']);

function mapActivity(overview: HermesOverviewView | null, locale: PortalLocale): ActivityBlock {
  if (!overview) {
    return { state: 'unavailable', message: pickPortalCopy(locale, 'Historial de actividad no disponible en este momento.', 'Activity history is unavailable right now.') };
  }
  const items: ActivityItemState[] = (overview.activity || []).map((event) => {
    const status = (event.status || '').toLowerCase();
    const state = ACTIVITY_STATE_MAP.has(status)
      ? ('confirmed' as const)
      : PENDING_STATE_MAP.has(status)
        ? ('pending' as const)
        : status.includes('fail') || status.includes('error') || status.includes('blocked')
          ? ('failed' as const)
          : ('unknown' as const);
    return {
      id: event.id,
      title: event.description || event.type,
      at: event.timestamp,
      state,
      detail: [event.channel, event.journey].filter(Boolean).join(' · ') || undefined,
    };
  });
  return { state: 'available', items };
}

function mapFallbackAssets(overview: HermesOverviewView | null, locale: PortalLocale): AssetBlock {
  if (!overview) {
    return { state: 'unavailable', message: pickPortalCopy(locale, 'No pudimos confirmar tus activos en este momento.', 'We could not confirm your assets right now.') };
  }
  return {
    state: 'empty',
    message: pickPortalCopy(locale, 'Aún no tienes certificados o participaciones visibles en este tenant.', 'You do not have visible certificates or participations in this tenant yet.'),
  };
}

interface TenantPassportViewProps {
  context: PortalContext;
  overview: HermesOverviewView | null;
  passportData?: TenantPassportData | null;
}

export async function TenantPassportView({
  context,
  overview,
  passportData,
}: TenantPassportViewProps) {
  const organization = context.organization;
  const isSimulation = organization.isSimulationMode === true;
  const locale = await resolvePortalLocale(organization.slug);

  const assetBlock = passportData?.assetBlock || mapFallbackAssets(overview, locale);
  const rewardsBlock: RewardsBlock = passportData?.rewardsBlock || {
    state: 'available',
    rewardsDisplay: '0.00 USDC',
    rewardsValue: 0,
    canClaim: false,
    votingPower: 0,
  };
  const perksBlock: PerksBlock = passportData?.perksBlock || {
    state: 'available',
    currentTier: 'Titular',
    perks: [],
  };

  return (
    <TenantPassportShell
      organization={{
        id: organization.id,
        slug: organization.slug,
        name: organization.name,
        logoUrl: organization.logoUrl,
      }}
    >
      {isSimulation && (
        <div className="mb-6 rounded-xl border border-amber-400/20 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          {pickPortalCopy(locale, 'Este tenant está en modo simulación. Los datos que verás corresponden a la simulación, no a producción.', 'This tenant is in simulation mode. The data shown belongs to the simulation, not production.')}
        </div>
      )}

      <div className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.06] to-white/[0.02] p-5">
          <p className="text-[11px] uppercase tracking-[0.12em] text-zinc-400">{pickPortalCopy(locale, 'Estado del sistema', 'System status')}</p>
          <p className="mt-2 text-lg font-semibold">
            {overview
              ? overview.systemStatus === 'NOT_CONFIGURED'
                ? pickPortalCopy(locale, 'En configuración', 'Setting up')
                : overview.systemStatus === 'ATTENTION_REQUIRED'
                  ? pickPortalCopy(locale, 'Requiere atención', 'Needs attention')
                  : pickPortalCopy(locale, 'Operativo', 'Operational')
              : pickPortalCopy(locale, 'No disponible', 'Unavailable')}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.06] to-white/[0.02] p-5">
          <p className="text-[11px] uppercase tracking-[0.12em] text-zinc-400">{pickPortalCopy(locale, 'Programa', 'Program')}</p>
          <p className="mt-2 text-lg font-semibold capitalize">
            {overview ? overview.journeyStatus.toLowerCase().replace('_', ' ') : pickPortalCopy(locale, 'No disponible', 'Unavailable')}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.06] to-white/[0.02] p-5">
          <p className="text-[11px] uppercase tracking-[0.12em] text-zinc-400">{pickPortalCopy(locale, 'Concierge AI', 'Concierge AI')}</p>
          <p className="mt-2 text-lg font-semibold">{pickPortalCopy(locale, 'Fase 4', 'Phase 4')}</p>
          <p className="text-xs text-zinc-400">{pickPortalCopy(locale, 'Se activa con la base de conocimiento del tenant.', 'Activated with the tenant knowledge base.')}</p>
        </div>
      </div>

      <div className="mb-8">
        <AssetPortfolioBento block={assetBlock} />
      </div>

      <div className="mb-8">
        <PerksAndClaimsCard rewardsBlock={rewardsBlock} perksBlock={perksBlock} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <LoyaltyProgressCard
          block={{ state: 'available', userId: context.tenant.actorId } as LoyaltyBlock}
        />
        <ActivityTimeline block={mapActivity(overview, locale)} />
      </div>
    </TenantPassportShell>
  );
}