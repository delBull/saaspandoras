import React from 'react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ExternalLink, Store } from 'lucide-react';
import { tryResolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { loadTenantAgoraProfile, type AgoraReadiness, type TenantAgoraProfile } from '@/lib/agora/tenant-profile';
import { AgoraProfileClient } from './AgoraProfileClient';

export const dynamic = 'force-dynamic';

export default async function PortalAgoraPage({
  params,
}: {
  params: Promise<{ organizationSlug: string }>;
}) {
  const { organizationSlug } = await params;
  const portalCtx = await tryResolvePortalContext(organizationSlug);
  if (!portalCtx) notFound();
  if (!portalCtx.tenant.permissions.includes('agora.profile.read')) {
    redirect(`/portal/${organizationSlug}/overview?error=unauthorized`);
  }

  let data: { profile: TenantAgoraProfile; readiness: AgoraReadiness } | null = null;
  let loadError: string | null = null;
  try {
    const loaded = await loadTenantAgoraProfile(portalCtx.organization.slug);
    data = { profile: loaded.profile, readiness: loaded.readiness };
  } catch (error) {
    loadError = error instanceof Error ? error.message : 'No se pudo cargar el perfil Agora.';
  }

  const canEdit = portalCtx.tenant.permissions.includes('agora.profile.write');
  const publicUrl = data ? `/marketplace/${encodeURIComponent(data.profile.slug)}` : null;

  return (
    <div className="w-full max-w-6xl mx-auto min-w-0 space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.25em] text-zinc-500">
            <Store className="h-3.5 w-3.5" /> Agora · perfil público
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">
            Perfil del tenant en Agora
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-zinc-400">
            Edita aquí tu ficha pública. Agora queda 100% para clientes finales; este panel es el punto de
            configuración del tenant. El readiness es opcional y no bloquea guardar: te ayuda a mostrar una
            mejor ficha y se sincroniza con el readiness global del hub.
          </p>
        </div>
        {publicUrl ? (
          <Link
            href={publicUrl}
            target="_blank"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.03] px-4 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10"
          >
            Ver ficha pública <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        ) : null}
      </div>

      {loadError || !data ? (
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 font-mono text-xs text-rose-200">
          UNAVAILABLE · {loadError ?? 'Sin datos para esta organización.'}
        </div>
      ) : (
        <AgoraProfileClient
          organizationSlug={portalCtx.organization.slug}
          initialProfile={data.profile}
          initialReadiness={data.readiness}
          canEdit={canEdit}
        />
      )}
    </div>
  );
}
