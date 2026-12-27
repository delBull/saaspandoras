import React from 'react';
import Link from 'next/link';
import { getNexusAuthContext } from '@saasfly/shared';
import { AdminAccessGate } from '../../AdminAccessGate';
import { collectFunnelReport } from '@/lib/marketing/funnel';

export const dynamic = 'force-dynamic';

/**
 * /admin/marketing/funnel — embudo DM de Instagram → landing → lectura/CTA →
 * captura, por organización, entregable y keyword. Sólo lectura.
 */
function pct(part: number, total: number): string {
  if (!total) return '—';
  return `${Math.round((part / total) * 100)}%`;
}

function formatDuration(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${Math.round(ms / 1000)} s`;
}

export default async function AdminFunnelPage({
  searchParams,
}: {
  searchParams: Promise<{ org?: string; days?: string }>;
}) {
  const headers = await import('next/headers').then((m) => m.headers());
  const auth = await getNexusAuthContext(headers);
  if (!auth.isAuthenticated || !['SUPER_ADMIN', 'ADMIN', 'ADMIN_OPERATIONS'].includes(String(auth.role))) {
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
  const org = params.org?.trim().toLowerCase().replace(/^org_/, '') || null;
  const days = Math.min(180, Math.max(1, Number(params.days) || 30));

  let report: Awaited<ReturnType<typeof collectFunnelReport>> | null = null;
  let error: string | null = null;
  try {
    report = await collectFunnelReport({ org, sinceDays: days });
  } catch (err) {
    error = err instanceof Error ? err.message : 'error';
  }

  const rows = report?.rows ?? [];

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
          Últimos {days} días{org ? ` · ${org}` : ' · todas las organizaciones'}. Mide DMs
          enviados, sesiones que abrieron la landing, lectura (scroll 50%+ o 30 s de
          permanencia), PDF, CTA/WhatsApp y formulario. Sin cookies ni PII.
        </p>
        <div className="flex flex-wrap gap-2 text-xs">
          <Link
            href="/admin/marketing/funnel"
            className={`rounded-lg border px-3 py-1.5 ${!org ? 'border-[#C5A059]/40 bg-[#C5A059]/10 text-[#E4C88A]' : 'border-white/10 text-zinc-300 hover:bg-white/5'}`}
          >
            Todas
          </Link>
          <Link
            href="/admin/marketing/funnel?org=snarai"
            className={`rounded-lg border px-3 py-1.5 ${org === 'snarai' ? 'border-[#C5A059]/40 bg-[#C5A059]/10 text-[#E4C88A]' : 'border-white/10 text-zinc-300 hover:bg-white/5'}`}
          >
            S’Narai
          </Link>
          <Link
            href="/admin/marketing/funnel?org=pandoras"
            className={`rounded-lg border px-3 py-1.5 ${org === 'pandoras' ? 'border-[#C5A059]/40 bg-[#C5A059]/10 text-[#E4C88A]' : 'border-white/10 text-zinc-300 hover:bg-white/5'}`}
          >
            Pandora’s
          </Link>
          <Link
            href="/admin/content"
            className="rounded-lg border border-white/10 px-3 py-1.5 text-zinc-300 hover:bg-white/5"
          >
            ← Aprobación de contenido
          </Link>
        </div>
      </header>

      {error && (
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 font-mono text-xs text-rose-200">
          UNAVAILABLE · {error}
        </div>
      )}

      {!error && rows.length === 0 && (
        <div className="rounded-2xl border border-white/10 bg-[#09090D] p-6 text-sm text-zinc-400">
          Todavía no hay eventos del embudo para este filtro. Los eventos aparecen cuando se
          envía un DM con keyword y la persona abre la landing o pulsa un CTA.
        </div>
      )}

      {!error && rows.length > 0 && (
        <section className="overflow-x-auto rounded-2xl border border-white/10 bg-[#09090D]">
          <table className="w-full min-w-[1080px] border-collapse text-left text-xs">
            <thead className="border-b border-white/10 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="px-3 py-3">Org</th>
                <th className="px-3 py-3">Entregable</th>
                <th className="px-3 py-3">Keyword</th>
                <th className="px-3 py-3">DMs</th>
                <th className="px-3 py-3">Landing</th>
                <th className="px-3 py-3">Lectura</th>
                <th className="px-3 py-3">30 s+</th>
                <th className="px-3 py-3">PDF</th>
                <th className="px-3 py-3">CTA/WA</th>
                <th className="px-3 py-3">Captura</th>
                <th className="px-3 py-3">Scroll prom.</th>
                <th className="px-3 py-3">Permanencia</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rows.map((row) => (
                <tr key={`${row.org}:${row.deliverableCode}:${row.keyword}`} className="text-zinc-300">
                  <td className="px-3 py-3 font-mono text-[11px] text-white">{row.org}</td>
                  <td className="px-3 py-3 font-mono text-[11px]">{row.deliverableCode}</td>
                  <td className="px-3 py-3 font-mono text-[11px] text-zinc-400">{row.keyword || '—'}</td>
                  <td className="px-3 py-3">{row.dmSent}</td>
                  <td className="px-3 py-3">
                    {row.landingSessions}
                    <span className="ml-1 text-zinc-500">({pct(row.landingSessions, row.dmSent)})</span>
                  </td>
                  <td className="px-3 py-3">
                    {row.engagedSessions}
                    <span className="ml-1 text-zinc-500">({pct(row.engagedSessions, row.landingSessions)})</span>
                  </td>
                  <td className="px-3 py-3">{row.stayed30Sessions}</td>
                  <td className="px-3 py-3">{row.pdfSessions}</td>
                  <td className="px-3 py-3">{row.ctaSessions}</td>
                  <td className="px-3 py-3 font-semibold text-[#E4C88A]">
                    {row.formSessions}
                    <span className="ml-1 font-normal text-zinc-500">
                      ({pct(row.formSessions, row.landingSessions)})
                    </span>
                  </td>
                  <td className="px-3 py-3">{row.avgMaxScroll === null ? '—' : `${row.avgMaxScroll}%`}</td>
                  <td className="px-3 py-3">{formatDuration(row.avgDwellMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {!error && report && report.externalLandings.length > 0 && (
        <section className="rounded-2xl border border-white/10 bg-[#09090D] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">
            Landings externas de Pandora’s (`landing_events`, últimos {days} días)
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {report.externalLandings.map((item) => (
              <div key={item.vertical} className="rounded-xl border border-white/10 bg-black/30 p-4">
                <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">{item.vertical}</p>
                <p className="mt-1 text-lg font-semibold text-white">
                  {item.views} vistas · {item.submits} envíos
                </p>
                <p className="text-[11px] text-zinc-500">Conversión: {pct(item.submits, item.views)}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
