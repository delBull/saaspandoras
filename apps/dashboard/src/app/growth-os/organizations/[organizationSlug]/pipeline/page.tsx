import { cookies, headers } from 'next/headers';
import { getNexusAuthContext, OrganizationSDK, validatePortalSession } from '@saasfly/shared';
import {
  canAccessTenant,
  loadTenantPipeline,
  tenantOwnerOptions,
  tenantPodOptions,
  type TenantPipeline,
} from '@/lib/growth/pipeline-data';
import { LeadControls } from './LeadControls';
import { Users, DollarSign, Tag, ArrowRight, Activity } from 'lucide-react';
import { NewLeadModal } from './NewLeadModal';

export default async function PipelinePage({ params }: { params: Promise<{ organizationSlug: string }> }) {
  const resolvedParams = await params;
  const slugId = resolvedParams.organizationSlug;

  // Autorización por tenant: o eres de la casa, o tienes membresía explícita.
  const requestHeaders = await headers();
  const auth = await getNexusAuthContext(requestHeaders);

  // Un colaborador de un tenant externo puede entrar por el portal (no por Nexus).
  let portalAccess = false;
  if (!auth.isAuthenticated) {
    const portalCookie = (await cookies()).get('pandoras_portal_session')?.value;
    if (portalCookie) {
      const session = await validatePortalSession(portalCookie);
      if (session) {
        const org = await OrganizationSDK.resolve(session.projectId, session.product as any);
        portalAccess = Boolean(org && org.slug === slugId);
      }
    }
  }

  if (!portalAccess && !(await canAccessTenant(auth, slugId))) {
    return (
      <div className="mx-auto max-w-xl p-10 text-center">
        <h1 className="text-lg font-bold text-white">Sin acceso a esta organización</h1>
        <p className="mt-2 text-sm text-zinc-400">
          Tu sesión no tiene membresía en <span className="font-mono">{slugId}</span>.
        </p>
      </div>
    );
  }

  let pipelineData: TenantPipeline = { leads: [], stages: [] };
  let collaborators: Array<{ id: number; name: string }> = [];
  let pods: Array<{ code: string; displayName: string }> = [];

  try {
    [pipelineData, collaborators, pods] = await Promise.all([
      loadTenantPipeline(slugId),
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
            Pipeline & CRM Soberano
          </h1>
          <p className="text-zinc-400 text-sm mt-2 max-w-2xl leading-relaxed">
            Gestión y cualificación de inversionistas y prospectos para {slugId.toUpperCase()}.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <NewLeadModal organizationSlug={slugId} />
        </div>
      </div>

      {/* Pipeline Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {pipelineData.stages.map((stage) => (
          <div key={stage.id} className="relative rounded-3xl border border-white/5 bg-[#09090D]/80 backdrop-blur-md p-5 shadow-xl overflow-hidden group hover:border-indigo-500/30 transition-all">
            <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity" />
            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider font-mono relative z-10">{stage.label}</p>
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
          <h2 className="font-black text-white text-lg tracking-tight">Prospectos Activos ({pipelineData.leads.length})</h2>
          <span className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider font-mono bg-white/5 px-3 py-1 rounded-md border border-white/10">Sincronizado con Hermes Relational Mesh</span>
        </div>

        {pipelineData.leads.length === 0 ? (
          <div className="p-20 text-center flex flex-col items-center justify-center relative z-10">
            <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-6 shadow-lg">
              <Users className="w-8 h-8 text-zinc-600" />
            </div>
            <p className="text-xl font-black text-white mb-2 tracking-tight">Sin prospectos activos en el pipeline</p>
            <p className="text-sm text-zinc-400 max-w-md mx-auto leading-relaxed">
              Las conversaciones inteligentes de Hermes y los formularios de captura calificarán y sincronizarán prospectos en tiempo real.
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
                    <span className="text-zinc-500 uppercase">Origen: {lead.source}</span>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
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
                      <span className="text-[10px] font-mono text-zinc-500 mt-1 block">Resp. {lead.ownerName}</span>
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
