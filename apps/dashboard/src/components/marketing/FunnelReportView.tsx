import React from 'react';
import type { ExternalLandingRow, FunnelChannelRow, FunnelReportRow } from '@/lib/marketing/funnel';

function pct(part: number, total: number): string {
  if (!total) return '—';
  return `${Math.round((part / total) * 100)}%`;
}

function formatDuration(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${Math.round(ms / 1000)} s`;
}

/**
 * Presentación compartida del embudo (admin global y portal del tenant).
 * Quien la usa resuelve la organización autoritativa server-side; este
 * componente sólo pinta filas ya consultadas.
 */
export function FunnelReportView({
  rows,
  externalLandings,
  channels = [],
  days,
  showOrg = true,
}: {
  rows: FunnelReportRow[];
  externalLandings: ExternalLandingRow[];
  channels?: FunnelChannelRow[];
  days: number;
  showOrg?: boolean;
}) {
  return (
    <div className="space-y-6">
      {channels.length > 0 ? (
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {channels.map((item) => (
            <div key={item.channel} className="rounded-xl border border-white/10 bg-[#09090D] p-4">
              <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">{item.channel}</p>
              <p className="mt-1 text-sm font-semibold text-white">
                {item.dmSent} DMs · {item.landingSessions} landings · {item.formSessions} capturas
              </p>
              <p className="mt-1 text-[11px] text-zinc-500">
                Conversión landing: {pct(item.formSessions, item.landingSessions)}
              </p>
            </div>
          ))}
        </section>
      ) : null}
      {rows.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#09090D] p-6 text-sm text-zinc-400">
          Todavía no hay eventos del embudo para este filtro en los últimos {days} días. Los
          eventos aparecen cuando se envía un DM con keyword y la persona abre la landing o pulsa
          un CTA.
        </div>
      ) : (
        <section className="overflow-x-auto rounded-2xl border border-white/10 bg-[#09090D]">
          <table className="w-full min-w-[1080px] border-collapse text-left text-xs">
            <thead className="border-b border-white/10 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              <tr>
                {showOrg ? <th className="px-3 py-3">Org</th> : null}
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
                  {showOrg ? (
                    <td className="px-3 py-3 font-mono text-[11px] text-white">{row.org}</td>
                  ) : null}
                  <td className="px-3 py-3 font-mono text-[11px]">{row.deliverableCode}</td>
                  <td className="px-3 py-3 font-mono text-[11px] text-zinc-400">{row.keyword || '—'}</td>
                  <td className="px-3 py-3">{row.dmSent}</td>
                  <td className="px-3 py-3">
                    {row.landingSessions}
                    <span className="ml-1 text-zinc-500">({pct(row.landingSessions, row.dmSent)})</span>
                  </td>
                  <td className="px-3 py-3">
                    {row.engagedSessions}
                    <span className="ml-1 text-zinc-500">
                      ({pct(row.engagedSessions, row.landingSessions)})
                    </span>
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

      {externalLandings.length > 0 ? (
        <section className="space-y-3 rounded-2xl border border-white/10 bg-[#09090D] p-5">
          <h2 className="text-sm font-semibold text-white">
            Landings externas de Pandora’s (`landing_events`, últimos {days} días)
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {externalLandings.map((item) => (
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
      ) : null}
    </div>
  );
}
