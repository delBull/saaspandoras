import React from 'react';
import Link from 'next/link';
import { getNexusAuthContext } from '@saasfly/shared';
import { AdminAccessGate } from '../../AdminAccessGate';
import { FunnelReportView } from '@/components/marketing/FunnelReportView';
import { listHubOrgs } from '@/lib/content/hub';
import { collectFunnelReport, normalizeFunnelOrg } from '@/lib/marketing/funnel';

export const dynamic = 'force-dynamic';

/**
 * /admin/marketing/funnel — embudo DM de Instagram → landing → lectura/CTA →
 * captura, por organización, entregable y keyword. Sólo lectura.
 *
 * El admin de plataforma puede medir todas las organizaciones; el filtro de
 * organizaciones se carga de `projects` (no una lista fija).
 */
export default async function AdminFunnelPage({
  searchParams,
}: {
  searchParams: Promise<{ org?: string; days?: string }>;
}) {
  const headers = await import('next/headers').then((m) => m.headers());
  const auth = await getNexusAuthContext(headers);
  if (
    !auth.isAuthenticated ||
    !['SUPER_ADMIN', 'ADMIN', 'ADMIN_OPERATIONS', 'ADMIN_MARKETING'].includes(String(auth.role))
  ) {
    return (
      <AdminAccessGate
        reason={
          auth.isAuthenticated
            ? `Tu rol '${auth.role}' no puede ver el embudo de marketing.`
            : 'Se requiere sesión de administrador.'
        }
      />
    );
  }

  const params = await searchParams;
  const org = params.org ? normalizeFunnelOrg(params.org) || null : null;
  const days = Math.min(180, Math.max(1, Number(params.days) || 30));
  const orgs = await listHubOrgs();

  let report: Awaited<ReturnType<typeof collectFunnelReport>> | null = null;
  let error: string | null = null;
  try {
    report = await collectFunnelReport({ org, sinceDays: days });
  } catch (err) {
    error = err instanceof Error ? err.message : 'error';
  }

  const rows = report?.rows ?? [];
  const currentOrg = org ? orgs.find((item) => item.slug === org) : null;

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 font-sans sm:p-6 md:p-8">
      <header className="space-y-2">
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#C5A059]">
          Marketing · Embudo medible
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Embudo Instagram → landing → CTA → captura
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-zinc-400">
          Últimos {days} días{org ? ` · ${currentOrg?.title ?? org}` : ' · todas las organizaciones'}.
          Mide DMs enviados, sesiones que abrieron la landing, lectura (scroll 50%+ o 30 s de
          permanencia), PDF, CTA/WhatsApp y formulario. Sin cookies ni PII.
        </p>
        <div className="flex flex-wrap gap-2 text-xs">
          <Link
            href="/admin/marketing/funnel"
            className={`rounded-lg border px-3 py-1.5 ${!org ? 'border-[#C5A059]/40 bg-[#C5A059]/10 text-[#E4C88A]' : 'border-white/10 text-zinc-300 hover:bg-white/5'}`}
          >
            Todas
          </Link>
          {orgs.map((item) => (
            <Link
              key={item.slug}
              href={`/admin/marketing/funnel?org=${encodeURIComponent(item.slug)}`}
              className={`rounded-lg border px-3 py-1.5 ${
                org === item.slug
                  ? 'border-[#C5A059]/40 bg-[#C5A059]/10 text-[#E4C88A]'
                  : 'border-white/10 text-zinc-300 hover:bg-white/5'
              }`}
            >
              {item.title}
            </Link>
          ))}
          <Link
            href="/admin/content"
            className="rounded-lg border border-white/10 px-3 py-1.5 text-zinc-300 hover:bg-white/5"
          >
            ← Contenido y supervisión
          </Link>
        </div>
      </header>

      {error && (
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 font-mono text-xs text-rose-200">
          UNAVAILABLE · {error}
        </div>
      )}

      {!error && report && (
        <FunnelReportView
          rows={rows}
          // `landing_events` es de las landings de Pandora's (sin columna de
          // organización): no se mezcla con el filtro de otro tenant.
          externalLandings={!org || org === 'pandoras' ? report.externalLandings : []}
          channels={report.channels}
          days={days}
          showOrg={!org}
        />
      )}
    </div>
  );
}
