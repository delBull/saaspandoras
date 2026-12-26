import Link from 'next/link';
import { DashApi } from '@/lib/dash-api';
import type { GrowthOverviewDTO } from '@saasfly/shared';
import { 
  Rocket, 
  TrendingUp, 
  Users, 
  Mail, 
  Wallet, 
  Sparkles, 
  ShieldCheck, 
  ArrowUpRight, 
  Clock, 
  Zap,
  Layers,
  Activity,
  Plus,
  Bot,
  Terminal,
  GraduationCap
} from 'lucide-react';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';
import { pickPortalCopy } from '@/lib/i18n/portal';

export default async function GrowthOverviewPage({ params }: { params: Promise<{ organizationSlug: string }> }) {
  const resolvedParams = await params;
  const slugId = resolvedParams?.organizationSlug;
  const orgId = `org_${slugId}`;
  const locale = await resolvePortalLocale(slugId);

  let overview: GrowthOverviewDTO = {
    organizationId: orgId,
    organizationName: slugId ? slugId.toUpperCase() : 'ORGANIZATION',
    organizationSlug: slugId || '',
    planTier: 'STARTER',
    hasHermes: true,
    enabledCapabilities: ['growth.crm', 'growth.email', 'growth.finance', 'growth.governance'],
    metrics: [
      { id: 'prospects', title: pickPortalCopy(locale, 'Prospectos en Pipeline', 'Pipeline Prospects'), value: '—', status: 'UNAVAILABLE' as any, changePercent: 0, capability: 'growth.crm' },
      { id: 'campaigns', title: pickPortalCopy(locale, 'Campañas Activas', 'Active Campaigns'), value: '—', status: 'UNAVAILABLE' as any, capability: 'growth.email' },
      { id: 'treasury', title: pickPortalCopy(locale, 'Tesorería Rastreada', 'Tracked Treasury'), value: '—', status: 'UNAVAILABLE' as any, capability: 'growth.finance' },
      { id: 'governance', title: pickPortalCopy(locale, 'Quórum de Gobernanza', 'Governance Quorum'), value: '—', status: 'UNAVAILABLE' as any, capability: 'growth.governance' },
    ],
    quickActions: [
      { id: 'qa_pipeline', label: pickPortalCopy(locale, 'Pipeline Comercial & CRM', 'Sales Pipeline & CRM'), href: `/growth-os/organizations/${slugId}/pipeline`, iconName: 'Users', capability: 'growth.crm' },
      { id: 'qa_campaigns', label: pickPortalCopy(locale, 'Email Marketing & Difusión', 'Email Marketing & Outreach'), href: `/growth-os/organizations/${slugId}/email`, iconName: 'Mail', capability: 'growth.email' },
      { id: 'qa_nft', label: pickPortalCopy(locale, 'NFT Lab & Passes de Acceso', 'NFT Lab & Access Passes'), href: `/growth-os/organizations/${slugId}/nft-lab`, iconName: 'Sparkles', capability: 'growth.nft' },
      { id: 'qa_finance', label: pickPortalCopy(locale, 'Pay & Finanzas Operativas', 'Pay & Operational Finance'), href: `/growth-os/organizations/${slugId}/finance`, iconName: 'ShieldCheck', capability: 'growth.finance' },
    ],
    recentActivities: [],
  };

  let fetched: GrowthOverviewDTO | null = null;
  try {
    fetched = await DashApi.growth.getOverview(orgId);
    if (fetched) {
      overview = {
        ...overview,
        ...fetched,
        metrics: fetched.metrics && fetched.metrics.length > 0 ? fetched.metrics : overview.metrics,
        quickActions: fetched.quickActions && fetched.quickActions.length > 0 ? fetched.quickActions : overview.quickActions,
      };
    }
  } catch (err) {
    console.warn(`[GrowthOverviewPage] Live fetch notice:`, err);
  }

  if (!fetched) {
    return (
      <div className="p-4 sm:p-6 md:p-8 max-w-7xl mx-auto">
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-6 text-sm text-amber-200">
          {pickPortalCopy(locale, `No se pudo cargar el overview de Growth OS para ${slugId}. No se muestran métricas ni estados estimados.`, `Could not load the Growth OS overview for ${slugId}. No metrics or estimated states are shown.`)}
        </div>
      </div>
    );
  }

  // ── K11-VIGILANCE: Hermes Omnipresente real stream ──────────────────────
  // Real data only: payment-inbox buckets + last hermes events for THIS org.
  let vigilance: { pending: number; processedToday: number; failed: number; lastEvents: { id: string; description: string; timestamp: string; actor: string }[] } = { pending: 0, processedToday: 0, failed: 0, lastEvents: [] };
  try {
    const { PaymentCoreService } = await import('@saasfly/hermes-core');
    const canonicalOrg = fetched?.organizationId || orgId;
    vigilance = await PaymentCoreService.vigilanceSnapshot(String(canonicalOrg));
  } catch (vigErr: any) {
    console.warn(`[GrowthOverviewPage] Vigilance stream notice:`, vigErr?.message);
  }

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-7xl mx-auto space-y-8">
      {/* ── HEADER COMMAND BANNER (Hermes Portal Glass Style) ── */}
      <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.04] via-white/[0.01] to-transparent p-6 sm:p-8 backdrop-blur-xl shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-violet-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1.5 text-[10px] font-mono font-bold tracking-widest uppercase bg-violet-500/10 text-violet-300 border border-violet-500/20 px-3 py-1 rounded-full">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-violet-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-violet-500" />
                </span>
                {pickPortalCopy(locale, 'GROWTH OS MESH ENGINE', 'GROWTH OS MESH ENGINE')}
              </span>
              <span className="text-xs text-zinc-500 font-mono">
                {overview.planTier ? pickPortalCopy(locale, `Plan ${overview.planTier.toUpperCase()}`, `Plan ${overview.planTier.toUpperCase()}`) : pickPortalCopy(locale, 'Plan STARTER', 'STARTER plan')}
              </span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
              {overview.organizationName}
            </h1>
            <p className="text-zinc-400 text-sm max-w-2xl leading-relaxed">
              {pickPortalCopy(locale, 'Consola operativa de crecimiento comercial, gestión de prospectos de inversión, automatización relacional y gobernanza de capital.', 'Operational console for commercial growth, investment prospect management, relational automation and capital governance.')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={`/ecosystem/${slugId}`}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-violet-600/20 hover:bg-violet-600/30 text-violet-300 border border-violet-500/30 text-xs font-semibold transition-all shadow-sm group backdrop-blur-sm"
            >
              <Layers className="w-4 h-4 text-zinc-400" />
              {pickPortalCopy(locale, 'Sovereign Mesh Hub', 'Sovereign Mesh Hub')}
            </Link>
            {overview.hasHermes && (
              <Link
                href={`/portal/${slugId}/overview`}
                className="inline-flex items-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition-all shadow-lg shadow-emerald-600/20"
              >
                <Zap className="w-4 h-4" />
                {pickPortalCopy(locale, 'Portal Hermes AI', 'Hermes AI Portal')}
              </Link>
            )}
            <a
              href={`${process.env.NEXT_PUBLIC_ACADEMY_URL || 'https://academy.saaspandoras.com'}/console?tenant=${slugId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition-all shadow-lg shadow-blue-600/20"
            >
              <GraduationCap className="w-4 h-4" />
              {pickPortalCopy(locale, 'Consola Academy', 'Academy Console')}
            </a>
          </div>
        </div>
      </div>

      {/* ── METRICS GRID (Real Database Signals & Accurate Status Badges) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {overview.metrics.map((metric) => (
          <div 
            key={metric.id} 
            className="p-5 rounded-2xl bg-white/[0.02] border border-white/10 backdrop-blur-md shadow-lg space-y-3 hover:border-white/20 transition-colors"
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-mono font-bold text-zinc-400 uppercase tracking-wider">{metric.title}</p>
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                metric.status === 'LIVE'
                  ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
                  : metric.status === 'DATABASE'
                  ? 'text-violet-400 bg-violet-500/10 border-violet-500/20'
                  : metric.status === 'PENDING'
                  ? 'text-amber-400 bg-amber-500/10 border-amber-500/20'
                  : 'text-zinc-500 bg-white/5 border-white/10'
              }`}>
                {metric.status || 'DATABASE'}
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-black text-white tracking-tight">{metric.value}</span>
              {metric.changePercent && (
                <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md flex items-center gap-0.5 border border-emerald-500/20 font-mono">
                  <TrendingUp className="w-3 h-3" />
                  +{metric.changePercent}%
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* ── QUICK ACTIONS (Hermes Glass Cards) ── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2 font-mono">
            <Activity className="w-4 h-4 text-violet-400" />
            {pickPortalCopy(locale, 'Acciones de Despacho Rápido', 'Quick Dispatch Actions')}
          </h2>
          <span className="text-xs text-zinc-500 font-mono">
            {pickPortalCopy(locale, `${overview.enabledCapabilities?.length || 0} Capacidades Activas`, `${overview.enabledCapabilities?.length || 0} Active Capabilities`)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {overview.quickActions.map((qa) => (
            <Link
              key={qa.id}
              href={qa.href}
              className="p-4 bg-white/[0.02] hover:bg-white/[0.05] border border-white/10 hover:border-violet-500/40 rounded-2xl shadow-lg transition-all flex items-center justify-between group backdrop-blur-md"
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-violet-500/10 border border-violet-500/20 text-violet-400 rounded-xl group-hover:bg-violet-600 group-hover:text-white transition-all shadow-md">
                  {qa.iconName === 'Users' && <Users className="w-4 h-4" />}
                  {qa.iconName === 'Mail' && <Mail className="w-4 h-4" />}
                  {qa.iconName === 'ShieldCheck' && <ShieldCheck className="w-4 h-4" />}
                  {qa.iconName === 'Sparkles' && <Sparkles className="w-4 h-4" />}
                </div>
                <span className="text-xs font-bold text-zinc-200 group-hover:text-white transition-colors">{qa.label}</span>
              </div>
              <ArrowUpRight className="w-4 h-4 text-zinc-500 group-hover:text-violet-400 transition-colors" />
            </Link>
          ))}
        </div>
      </div>

      {/* ── HERMES OMNIPRESENTE (Active Agent Tracking) ── */}
      <div className="rounded-3xl border border-emerald-500/20 bg-emerald-950/10 backdrop-blur-xl shadow-2xl overflow-hidden relative">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="p-5 border-b border-emerald-500/10 flex items-center justify-between bg-emerald-500/[0.02]">
          <h2 className="font-bold text-white text-sm flex items-center gap-2 font-mono">
            <Bot className="w-4 h-4 text-emerald-400" />
            {pickPortalCopy(locale, 'Hermes Omnipresente', 'Hermes Omnipresent')}
          </h2>
          <span className="text-[10px] text-emerald-400 font-mono font-bold px-2 py-0.5 rounded-md border border-emerald-500/20 bg-emerald-500/10 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {pickPortalCopy(locale, 'VIGILANDO', 'WATCHING')}
          </span>
          <div className="flex items-center gap-1.5">
            <span className="text-[9px] text-amber-400/80 font-mono px-1 rounded border border-amber-500/20 bg-amber-500/5">⏳ {vigilance.pending} {pickPortalCopy(locale, 'pend.', 'pend.')}</span>
            <span className="text-[9px] text-emerald-400/80 font-mono px-1 rounded border border-emerald-500/20 bg-emerald-500/10">✓ {vigilance.processedToday} {pickPortalCopy(locale, 'hoy', 'today')}</span>
            {vigilance.failed > 0 && (
              <span className="text-[9px] text-red-400/80 font-mono px-1 rounded border border-red-500/20 bg-red-500/10">✗ {vigilance.failed} {pickPortalCopy(locale, 'fail', 'fail')}</span>
            )}
          </div>
        </div>
        <div className="p-5">
          <div className="flex flex-col gap-3">
            {vigilance.lastEvents.length > 0 ? (
              vigilance.lastEvents.map((evt) => (
                <div key={evt.id} className="flex items-start gap-3 p-3 rounded-xl bg-black/40 border border-white/5">
                  <Terminal className="w-4 h-4 text-zinc-500 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-emerald-300 font-mono">{evt.description}</p>
                    <p className="text-[10px] text-zinc-500 font-mono mt-1">{new Date(evt.timestamp).toLocaleString()} · {evt.actor}</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="flex items-start gap-3 p-3 rounded-xl bg-black/40 border border-white/5">
                <Terminal className="w-4 h-4 text-zinc-500 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-zinc-300 font-mono">{pickPortalCopy(locale, 'Sin actividad de pagos registrada en las últimas 24h.', 'No payment activity recorded in the last 24h.')}</p>
                  <p className="text-[10px] text-zinc-500 font-mono mt-1">{pickPortalCopy(locale, 'El evento inbox de Payment Core queda a la escucha de Thirdweb y reportes SPEI.', 'The Payment Core event inbox is listening for Thirdweb and SPEI reports.')}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── RECENT ACTIVITIES (Live Real-Time Event Stream) ── */}
      <div className="rounded-3xl border border-white/10 bg-white/[0.02] backdrop-blur-xl shadow-2xl overflow-hidden">
        <div className="p-5 border-b border-white/10 flex items-center justify-between bg-white/[0.01]">
          <h2 className="font-bold text-white text-sm flex items-center gap-2 font-mono">
            <Clock className="w-4 h-4 text-zinc-400" />
            {pickPortalCopy(locale, 'Registro de Actividad del Growth Mesh', 'Growth Mesh Activity Log')}
          </h2>
          <span className="text-xs text-zinc-500 font-mono flex items-center gap-1.5">
            {overview.recentActivities && overview.recentActivities.length > 0 ? (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                {pickPortalCopy(locale, 'Stream Activo', 'Active Stream')}
              </>
            ) : (
              <>
                <span className="w-2 h-2 rounded-full bg-zinc-600" />
                {pickPortalCopy(locale, 'En Espera de Eventos', 'Waiting for Events')}
              </>
            )}
          </span>
        </div>

        {overview.recentActivities && overview.recentActivities.length > 0 ? (
          <div className="divide-y divide-white/5">
            {overview.recentActivities.map((act) => (
              <div key={act.id} className="p-5 flex items-start justify-between gap-4 hover:bg-white/[0.02] transition-colors">
                <div className="space-y-1">
                  <h3 className="font-bold text-white text-sm">{act.title}</h3>
                  <p className="text-xs text-zinc-400">{act.description}</p>
                  <div className="flex items-center gap-2 pt-1 font-mono">
                    <span className="text-[10px] font-bold bg-white/5 text-zinc-400 px-2 py-0.5 rounded-md border border-white/10">
                      {act.actor}
                    </span>
                    <span className="text-[10px] text-zinc-500">
                      {new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-lg bg-violet-500/10 border border-violet-500/20 text-violet-300">
                  {act.capability}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-zinc-500">
              <Activity className="w-5 h-5" />
            </div>
            <p className="text-xs text-zinc-400 font-medium">{pickPortalCopy(locale, 'No hay eventos registrados aún en el flujo comercial.', 'No events recorded yet in the commercial flow.')}</p>
            <p className="text-[11px] text-zinc-600 font-mono">{pickPortalCopy(locale, 'Los nuevos prospectos, campañas y ejecuciones de gobernanza aparecerán en este stream.', 'New prospects, campaigns and governance executions will appear in this stream.')}</p>
          </div>
        )}
      </div>
    </div>
  );
}
