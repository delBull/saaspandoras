import { EventsTab } from '@/components/shared/tabs/EventsTab';
import { ProjectRepository } from "@/lib/domain/project-repository";
import { DashApi } from '@/lib/dash-api';
import { Activity } from 'lucide-react';
import { checkGrowthPageAccess } from '@/lib/growth/page-gate';
import { GrowthCapabilityLocked } from '@/components/growth/GrowthCapabilityLocked';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';
import { pickPortalCopy } from '@/lib/i18n/portal';

export default async function ActivityPage({ params }: { params: Promise<{ organizationSlug: string }> }) {
  const resolvedParams = await params;
  const slugId = resolvedParams.organizationSlug;
  const orgId = `org_${slugId}`;
  const locale = await resolvePortalLocale(slugId);

  const gate = await checkGrowthPageAccess(slugId, 'growth.governance');
  if (gate.status === 'locked') {
    return <GrowthCapabilityLocked organizationSlug={slugId} capabilityLabel={gate.capabilityLabel} planTier={gate.planTier} />;
  }
  if (gate.status !== 'allowed') {
    return (
      <div className="mx-auto max-w-xl p-10 text-center">
        <h1 className="text-lg font-bold text-white">{pickPortalCopy(locale, 'Sin acceso a esta organización', 'No access to this organization')}</h1>
        <p className="mt-2 text-sm text-zinc-400">{pickPortalCopy(locale, 'Tu sesión no tiene acceso a', 'Your session does not have access to')} <span className="font-mono">{slugId}</span>.</p>
      </div>
    );
  }

  try {
    await DashApi.controlPlane.getOverview(orgId);
  } catch (err) {
    console.warn(`[ActivityPage] Notice:`, err);
  }

  const project = await ProjectRepository.findBySlug(resolvedParams.organizationSlug);

  return (
    <div className="w-full max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 p-4 sm:p-6 md:p-8">
      <div>
        <h1 className="text-3xl font-black text-white flex items-center gap-3 tracking-tight">
          <Activity className="w-8 h-8 text-indigo-400" />
          {pickPortalCopy(locale, 'Activity & Audit', 'Activity & Audit')}
        </h1>
        <p className="text-zinc-400 text-sm mt-2 max-w-2xl leading-relaxed">
          {pickPortalCopy(locale, `Feed inmutable de auditoría, firmas criptográficas y registros de eventos verificables para ${resolvedParams.organizationSlug.toUpperCase()}.`, `Immutable audit feed, cryptographic signatures and verifiable event logs for ${resolvedParams.organizationSlug.toUpperCase()}.`)}
        </p>
      </div>

      <div className="relative rounded-3xl border border-white/5 bg-[#09090D]/80 backdrop-blur-xl shadow-2xl overflow-hidden p-6 sm:p-8">
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-600/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10">
          {project ? (
            <EventsTab project={project} />
          ) : (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-6 shadow-lg">
                <Activity className="w-8 h-8 text-zinc-600" />
              </div>
              <p className="text-xl font-black text-white mb-2 tracking-tight">{pickPortalCopy(locale, 'Workspace No Encontrado', 'Workspace Not Found')}</p>
              <p className="text-sm text-zinc-500">{pickPortalCopy(locale, 'El proyecto no pudo ser localizado en el sistema.', 'The project could not be located in the system.')}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
