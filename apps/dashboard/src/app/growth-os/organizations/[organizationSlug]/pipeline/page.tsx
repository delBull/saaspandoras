import Link from 'next/link';
import {
  loadTenantPipeline,
  normalizeVerticalFilter,
  tenantOwnerOptions,
  tenantPodOptions,
  type TenantPipeline,
  type PipelineVerticalFilter,
} from '@/lib/growth/pipeline-data';
import { LeadControls } from './LeadControls';
import { resolveGrowthActorFromRequest } from '@/lib/growth/tenant-actor';
import { Users, DollarSign, Tag, ArrowRight, Activity } from 'lucide-react';
import { NewLeadModal } from './NewLeadModal';
import { checkGrowthPageAccess } from '@/lib/growth/page-gate';
import { GrowthCapabilityLocked } from '@/components/growth/GrowthCapabilityLocked';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';
import { pickPortalCopy } from '@/lib/i18n/portal';

export default async function PipelinePage({
  params,
  searchParams,
}: {
  params: Promise<{ organizationSlug: string }>;
  searchParams: Promise<{ vertical?: string | string[] }>;
}) {
  const resolvedParams = await params;
  const slugId = resolvedParams.organizationSlug;
  const resolvedSearch = await searchParams;
  const verticalParam = Array.isArray(resolvedSearch.vertical)
    ? resolvedSearch.vertical[0]
    : resolvedSearch.vertical;
  const verticalFilter = normalizeVerticalFilter(verticalParam);
  const locale = await resolvePortalLocale(slugId);
  const VERTICAL_FILTERS: Array<{ key: PipelineVerticalFilter; label: string }> = [
    { key: 'all', label: pickPortalCopy(locale, 'Todos', 'All') },
    { key: 'hermes', label: 'Hermes' },
    { key: 'growth', label: 'Growth' },
    { key: 'rwa', label: 'RWA' },
  ];

  const gate = await checkGrowthPageAccess(slugId, 'growth.crm');
  if (gate.status === 'locked') {
    return (
      <GrowthCapabilityLocked
        organizationSlug={slugId}
        capabilityLabel={gate.capabilityLabel}
        planTier={gate.planTier}
      />
    );
  }
  if (gate.status !== 'allowed') {
    return (
      <div className="mx-auto max-w-xl p-10 text-center">
        <h1 className="text-lg font-bold text-white">{pickPortalCopy(locale, 'Sin acceso a esta organización', 'No access to this organization')}</h1>
        <p className="mt-2 text-sm text-zinc-400">
          {pickPortalCopy(locale, 'Tu sesión no tiene acceso a', 'Your session does not have access to')} <span className="font-mono">{slugId}</span>.
        </p>
      </div>
    );
  }

  // Una sola identidad: equipo de Pandora's (Nexus), persona del tenant (portal)
  // o sesión de instalación. Cada una con su alcance.
  const actor = await resolveGrowthActorFromRequest(slugId);
  const actorCanSee = Boolean(
    actor &&
      (actor.kind === 'staff'
        ? actor.orgSlug === slugId || actor.canWrite
        : actor.orgSlug === slugId),
  );

  if (!actorCanSee) {
    return (
      <div className="mx-auto max-w-xl p-10 text-center">
        <h1 className="text-lg font-bold text-white">{pickPortalCopy(locale, 'Sin acceso a esta organización', 'No access to this organization')}</h1>
        <p className="mt-2 text-sm text-zinc-400">
          {pickPortalCopy(locale, 'Tu sesión no tiene acceso a', 'Your session does not have access to')} <span className="font-mono">{slugId}</span>.
        </p>
      </div>
    );
  }

  const canEdit = Boolean(actor?.canWrite);

  let pipelineData: TenantPipeline = { leads: [], stages: [] };
  let collaborators: Array<{ id: number; name: string }> = [];
  let pods: Array<{ code: string; displayName: string }> = [];

  try {
    [pipelineData, collaborators, pods] = await Promise.all([
      loadTenantPipeline(slugId, { vertical: verticalFilter }),
      tenantOwnerOptions(slugId),
      tenantPodOptions(slugId),
    ]);
  } catch (error) {
    console.warn('[PipelinePage] No se pudo cargar el pipeline:', error);
  }

  return (
    <div className="w-full max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 p-4 sm:p-6 md:p-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-white flex items-center gap-3 tracking-tight">
            <Users className="w-8 h-8 text-indigo-400" />
            {pickPortalCopy(locale, 'Pipeline & CRM Soberano', 'Sovereign Pipeline & CRM')}
          </h1>
          <p className="text-zinc-400 text-sm mt-2 max-w-2xl leading-relaxed">
            {pickPortalCopy(locale, `Gestión y cualificación de inversionistas y prospectos para ${slugId.toUpperCase()}.`, `Investor and prospect management and qualification for ${slugId.toUpperCase()}.`)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <NewLeadModal organizationSlug={slugId} />
        </div>
      </div>

      {/* Filtro por vertical (mismo CRM, sin pipelines paralelos) */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">{pickPortalCopy(locale, 'Vertical', 'Vertical')}</span>
        {VERTICAL_FILTERS.map((option) => {
          const active = verticalFilter === option.key;
          const href =
            option.key === 'all'
              ? `/growth-os/organizations/${slugId}/pipeline`
              : `/growth-os/organizations/${slugId}/pipeline?vertical=${option.key}`;
          return (
            <Link
              key={option.key}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`rounded-full border px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider transition ${
                active
                  ? 'border-indigo-500/50 bg-indigo-500/20 text-indigo-200'
                  : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:border-white/20 hover:text-white'
              }`}
            >
              {option.label}
            </Link>
          );
        })}
      </div>

      {/* Pipeline Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {pipelineData.stages.map((stage) => (
          <div key={stage.id} className="relative rounded-3xl border border-white/5 bg-[#09090D]/80 backdrop-blur-md p-5 shadow-xl overflow-hidden group hover:border-indigo-500/30 transition-all">
            <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity" />
            <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider font-mono relative z-10">{stage.label}</p>
            <p className="text-3xl font-black text-white font-mono mt-2 tracking-tighter relative z-10">{stage.count}</p>
            <p className="text-xs text-indigo-400 font-mono mt-1 font-bold relative z-10">
              ${(stage.totalValue || 0).toLocaleString()} USD
            </p>
          </div>
        ))}
      </div>

      {/* Leads List */}
      <div className="rounded-3xl border border-white/5 bg-[#09090D]/80 backdrop-blur-xl shadow-2xl overflow-hidden relative">
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-600/5 rounded-full blur-3xl pointer-events-none" />
        <div className="p-6 border-b border-white/5 flex items-center justify-between relative z-10">
          <h2 className="font-black text-white text-lg tracking-tight">
            {pickPortalCopy(locale, 'Prospectos Activos', 'Active Prospects')} ({pipelineData.leads.length}
            {verticalFilter !== 'all' ? ` · ${verticalFilter.toUpperCase()}` : ''})
          </h2>
          <span className="text-[10px] uppercase font-bold text-zinc-400 tracking-wider font-mono bg-white/5 px-3 py-1 rounded-md border border-white/10">{pickPortalCopy(locale, 'Sincronizado con Hermes Relational Mesh', 'Synced with Hermes Relational Mesh')}</span>
        </div>

        {pipelineData.leads.length === 0 ? (
          <div className="p-20 text-center flex flex-col items-center justify-center relative z-10">
            <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-6 shadow-lg">
              <Users className="w-8 h-8 text-zinc-600" />
            </div>
            <p className="text-xl font-black text-white mb-2 tracking-tight">{pickPortalCopy(locale, 'Sin prospectos activos en el pipeline', 'No active prospects in the pipeline')}</p>
            <p className="text-sm text-zinc-400 max-w-md mx-auto leading-relaxed">
              {pickPortalCopy(locale, 'Las conversaciones inteligentes de Hermes y los formularios de captura calificarán y sincronizarán prospectos en tiempo real.', 'Hermes smart conversations and capture forms will qualify and sync prospects in real time.')}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/5 relative z-10">
            {pipelineData.leads.map((lead) => (
              <div key={lead.id} className="p-5 hover:bg-white/[0.02] transition-colors flex flex-col gap-3 group">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <span className="font-black text-white text-base group-hover:text-indigo-400 transition-colors">{lead.name}</span>
                    <span className="text-[10px] px-2.5 py-0.5 rounded-md bg-indigo-500/10 text-indigo-400 font-mono font-bold border border-indigo-500/20">
                      Score: {lead.score}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-400 font-mono">
                    {lead.email && <span className="bg-white/5 px-2 py-0.5 rounded border border-white/10">{lead.email}</span>}
                    {lead.phone && <span className="bg-white/5 px-2 py-0.5 rounded border border-white/10">{lead.phone}</span>}
                    <span className="text-zinc-400 uppercase">{pickPortalCopy(locale, 'Origen:', 'Source:')} {lead.source}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {lead.vertical && (
                      <span className="text-[10px] uppercase font-bold tracking-wider bg-sky-500/10 border border-sky-500/20 text-sky-300 px-2 py-1 rounded-md">
                        {lead.vertical}
                      </span>
                    )}
                    {lead.tags.map((tag: string) => (
                      <span key={tag} className="text-[10px] uppercase font-bold tracking-wider bg-white/[0.04] border border-white/10 text-zinc-300 px-2 py-1 rounded-md">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <span className="text-xs font-mono font-bold px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 block shadow-sm">
                      {lead.stage}
                    </span>
                    {lead.ownerName && (
                      <span className="text-[10px] font-mono text-zinc-400 mt-1 block">{pickPortalCopy(locale, 'Resp.', 'Owner')} {lead.ownerName}</span>
                    )}
                    {lead.nextStep && (
                      <span className="text-[10px] font-mono text-amber-300/80 mt-1 block max-w-[180px] truncate">
                        {lead.nextStep}
                        {lead.nextStepDueAt ? ` · ${lead.nextStepDueAt.slice(0, 10)}` : ''}
                      </span>
                    )}
                  </div>
                </div>
                </div>
                <div>
                  <LeadControls
                    organizationSlug={slugId}
                    lead={lead}
                    collaborators={collaborators}
                    pods={pods}
                    canEdit={canEdit}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
