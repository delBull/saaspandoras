import React from 'react';
import type { TenantCommunityConfig, SeoSnapshot } from '@/lib/content/hub';

export interface HubCalendarItem {
  id: string;
  title: string;
  channel: string;
  format: string;
  scheduledFor: string | null;
  status: string;
  isProduced: boolean;
  seriesNo: string | null;
  season: string | null;
  pillar: string | null;
  account: string | null;
  source: string | null;
  copy: string | null;
  url: string | null;
  keyword?: string | null;
}

export interface HubPublicationItem {
  id: string;
  series: string;
  title: string;
  kind: string;
  scheduled_at: string;
  status: string;
  approved: boolean;
  approved_by: string | null;
  permalink: string | null;
}

export interface HubXItem {
  series: string;
  format: string;
  text: string;
  scheduled_at: string;
  status: string;
  image_url: string | null;
}

export interface HubLaunchItem {
  id: string;
  title: string;
  channel: string | null;
  scheduled_at: string;
  status: string;
}

function fmt(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('es-MX', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Mexico_City',
  });
}

function statusTone(status: string): string {
  const value = status.toUpperCase();
  if (['PUBLISHED', 'APPROVED', 'SENT', 'READY'].includes(value)) return 'text-emerald-300';
  if (['FAILED', 'SKIPPED', 'ERROR'].includes(value)) return 'text-rose-300';
  if (['PENDING', 'DRAFT', 'IDEA', 'PLANNED'].includes(value)) return 'text-amber-300';
  return 'text-zinc-400';
}

const th = 'px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500';
const td = 'px-3 py-2 align-top text-zinc-300';

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl border border-white/10 bg-white/[0.02] p-6 text-sm text-zinc-400">
      {children}
    </p>
  );
}

export function ContentPipelineView({
  calendar,
  publications,
  xQueue,
  launches,
}: {
  calendar: HubCalendarItem[];
  publications: HubPublicationItem[];
  xQueue: HubXItem[];
  launches: HubLaunchItem[];
}) {
  const rows = [
    ...calendar.map((item) => ({
      key: `cal:${item.id}`,
      source: 'Calendario',
      title: item.title,
      channel: item.channel,
      when: item.scheduledFor,
      status: item.status,
      extra: item.account || item.season || item.seriesNo || '',
    })),
    ...publications.map((item) => ({
      key: `pub:${item.id}`,
      source: 'Cola IG',
      title: item.title,
      channel: item.kind,
      when: item.scheduled_at,
      status: item.status,
      extra: `${item.approved ? 'aprobada' : 'sin aprobar'}${item.approved_by ? ` · ${item.approved_by}` : ''}`,
    })),
    ...xQueue.map((item) => ({
      key: `x:${item.series}`,
      source: 'Cola X',
      title: item.text.split('\n')[0]?.slice(0, 140) ?? item.series,
      channel: item.format,
      when: item.scheduled_at,
      status: item.status,
      extra: item.series,
    })),
    ...launches.map((item) => ({
      key: `launch:${item.id}`,
      source: 'Lanzamiento',
      title: item.title,
      channel: item.channel ?? 'manual',
      when: item.scheduled_at,
      status: item.status,
      extra: '',
    })),
  ].sort((a, b) => String(b.when ?? '').localeCompare(String(a.when ?? '')));

  const counts = rows.reduce<Record<string, number>>((acc, row) => {
    const status = row.status.toUpperCase();
    acc[status] = (acc[status] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {Object.entries(counts).map(([status, count]) => (
          <span
            key={status}
            className={`rounded-full border border-white/10 bg-white/[0.02] px-3 py-1 text-[10px] font-mono uppercase tracking-wider ${statusTone(status)}`}
          >
            {status} · {count}
          </span>
        ))}
      </div>
      {rows.length === 0 ? (
        <Empty>No hay piezas en el pipeline de esta organización.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10 bg-white/[0.02]">
          <table className="w-full min-w-[860px] border-collapse text-left text-xs">
            <thead className="border-b border-white/10">
              <tr>
                <th className={th}>Fuente</th>
                <th className={th}>Pieza</th>
                <th className={th}>Canal</th>
                <th className={th}>Fecha</th>
                <th className={th}>Estado</th>
                <th className={th}>Detalle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rows.map((row) => (
                <tr key={row.key}>
                  <td className={`${td} font-mono text-[10px] uppercase tracking-wider text-zinc-500`}>{row.source}</td>
                  <td className={`${td} max-w-md text-white`}>{row.title}</td>
                  <td className={`${td} font-mono text-[11px]`}>{row.channel}</td>
                  <td className={`${td} whitespace-nowrap text-zinc-400`}>{fmt(row.when)}</td>
                  <td className={`${td} font-mono text-[10px] uppercase ${statusTone(row.status)}`}>{row.status}</td>
                  <td className={`${td} text-zinc-500`}>{row.extra}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function ContentProductionView({
  calendar,
  publications,
}: {
  calendar: HubCalendarItem[];
  publications: HubPublicationItem[];
}) {
  const produced = calendar.filter((item) => item.isProduced).length;
  const published = publications.filter((item) => item.status === 'published').length;
  const pending = publications.filter((item) => item.status === 'pending').length;
  const failed = publications.filter((item) => item.status === 'failed').length;
  const cards = [
    { label: 'Planificadas', value: calendar.length },
    { label: 'Marcadas producidas', value: produced },
    { label: 'En cola (pending)', value: pending },
    { label: 'Publicadas', value: published },
    { label: 'Fallidas', value: failed },
  ];
  return (
    <section className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {cards.map((card) => (
          <div key={card.label} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
            <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">{card.label}</p>
            <p className="mt-1 text-xl font-semibold text-white">{card.value}</p>
          </div>
        ))}
      </div>
      <h2 className="text-sm font-semibold text-white">Cola real de publicación</h2>
      {publications.length === 0 ? (
        <Empty>Sin registros en la cola de publicación de esta organización.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10 bg-white/[0.02]">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead className="border-b border-white/10">
              <tr>
                <th className={th}>Fecha</th>
                <th className={th}>Serie</th>
                <th className={th}>Título</th>
                <th className={th}>Tipo</th>
                <th className={th}>Estado</th>
                <th className={th}>Aprobación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {publications.map((item) => (
                <tr key={item.id}>
                  <td className={`${td} whitespace-nowrap text-zinc-400`}>{fmt(item.scheduled_at)}</td>
                  <td className={`${td} font-mono text-[11px] text-zinc-500`}>{item.series}</td>
                  <td className={`${td} text-white`}>
                    {item.permalink ? (
                      <a href={item.permalink} target="_blank" rel="noopener noreferrer" className="hover:underline">
                        {item.title}
                      </a>
                    ) : (
                      item.title
                    )}
                  </td>
                  <td className={`${td} font-mono text-[11px]`}>{item.kind}</td>
                  <td className={`${td} font-mono text-[10px] uppercase ${statusTone(item.status)}`}>{item.status}</td>
                  <td className={`${td} text-zinc-400`}>
                    {item.approved ? `aprobada${item.approved_by ? ` · ${item.approved_by}` : ''}` : 'sin aprobar'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function ContentCampaignsView({ calendar }: { calendar: HubCalendarItem[] }) {
  const groups = new Map<string, HubCalendarItem[]>();
  for (const item of calendar) {
    const key = item.season || item.pillar || 'Sin campaña';
    const bucket = groups.get(key) ?? [];
    bucket.push(item);
    groups.set(key, bucket);
  }
  if (groups.size === 0) return <Empty>No hay campañas o series planificadas.</Empty>;
  return (
    <section className="space-y-3">
      {Array.from(groups.entries()).map(([name, items]) => {
        const channels = Array.from(new Set(items.map((item) => item.channel))).sort();
        const dates = items
          .map((item) => item.scheduledFor)
          .filter((value): value is string => Boolean(value))
          .sort();
        return (
          <div key={name} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">{name}</h2>
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                {items.length} piezas
                {dates.length > 0 ? ` · ${dates[0]} → ${dates[dates.length - 1]}` : ' · sin fecha'}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {channels.map((channel) => (
                <span
                  key={channel}
                  className="rounded-full border border-white/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-zinc-300"
                >
                  {channel} · {items.filter((item) => item.channel === channel).length}
                </span>
              ))}
            </div>
            <ul className="mt-3 space-y-1 text-xs text-zinc-400">
              {items.slice(0, 8).map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3">
                  <span className="text-zinc-300">{item.title}</span>
                  <span className={`shrink-0 font-mono text-[10px] uppercase ${statusTone(item.status)}`}>
                    {item.scheduledFor || 'sin fecha'} · {item.status}
                  </span>
                </li>
              ))}
              {items.length > 8 ? <li className="text-zinc-600">+ {items.length - 8} más</li> : null}
            </ul>
          </div>
        );
      })}
    </section>
  );
}

export function ContentKeywordsView({
  community,
  calendar,
}: {
  community: TenantCommunityConfig;
  calendar: HubCalendarItem[];
}) {
  const keywordNames = Array.from(
    new Set([
      ...Object.keys(community.keywords),
      ...Object.values(community.deliverables)
        .map((item) => item.keyword)
        .filter(Boolean),
    ]),
  ).sort((a, b) => a.localeCompare(b, 'es'));
  if (community.error) {
    return <Empty>UNAVAILABLE · No se pudo leer la configuración de la organización: {community.error}</Empty>;
  }
  if (keywordNames.length === 0 && Object.keys(community.deliverables).length === 0) {
    return <Empty>Esta organización no tiene keywords ni entregables configurados.</Empty>;
  }
  const byCode = community.deliverables;
  return (
    <section className="space-y-5">
      <div>
        <h2 className="mb-2 text-sm font-semibold text-white">Keywords y entregables</h2>
        {keywordNames.length === 0 ? (
          <Empty>Sin keywords configuradas.</Empty>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-white/10 bg-white/[0.02]">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead className="border-b border-white/10">
                <tr>
                  <th className={th}>Keyword</th>
                  <th className={th}>Entregable</th>
                  <th className={th}>Título</th>
                  <th className={th}>Landing / URL</th>
                  <th className={th}>Piezas en calendario</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {keywordNames.map((keyword) => {
                  const code = community.keywords[keyword] ?? null;
                  const deliverable = code ? byCode[code] : undefined;
                  const normalizedKeyword = keyword
                    .normalize('NFD')
                    .replace(/[\u0300-\u036f]/g, '')
                    .trim()
                    .toUpperCase();
                  const pieces = calendar.filter((item) => {
                    if (item.keyword) {
                      return (
                        item.keyword
                          .normalize('NFD')
                          .replace(/[\u0300-\u036f]/g, '')
                          .trim()
                          .toUpperCase() === normalizedKeyword
                      );
                    }
                    const text = `${item.title} ${item.copy ?? ''} ${item.pillar ?? ''}`.toUpperCase();
                    return text.includes(normalizedKeyword);
                  }).length;
                  return (
                    <tr key={keyword}>
                      <td className={`${td} font-mono text-[11px] text-white`}>{keyword}</td>
                      <td className={`${td} font-mono text-[11px]`}>{code || '—'}</td>
                      <td className={`${td} text-white`}>{deliverable?.title ?? '—'}</td>
                      <td className={`${td} break-all text-zinc-400`}>
                        {deliverable?.landingUrl || deliverable?.pdfUrl || '—'}
                      </td>
                      <td className={`${td} text-zinc-400`}>{pieces}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <div>
        <h2 className="mb-2 text-sm font-semibold text-white">Entregables configurados</h2>
        {Object.keys(byCode).length === 0 ? (
          <Empty>Sin entregables configurados.</Empty>
        ) : (
          <ul className="space-y-2 text-xs">
            {Object.entries(byCode).map(([code, item]) => (
              <li key={code} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-mono text-[11px] text-[#E4C88A]">{code}</span>
                  <span className="text-white">{item.title}</span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    keyword {item.keyword}
                  </span>
                </div>
                {item.summary ? <p className="mt-1 text-zinc-400">{item.summary}</p> : null}
                <p className="mt-1 break-all font-mono text-[10px] text-zinc-600">
                  {item.landingUrl || item.pdfUrl}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export function ContentSeoView({
  snapshots,
  error,
}: {
  snapshots: SeoSnapshot[];
  error: string | null;
}) {
  if (error) {
    return <Empty>UNAVAILABLE · No se pudo leer `seo_visibility_snapshots`: {error}</Empty>;
  }
  if (snapshots.length === 0) {
    return <Empty>Esta organización todavía no tiene snapshots de visibilidad SEO/AEO.</Empty>;
  }
  const [latest, ...history] = snapshots;
  if (!latest) {
    return <Empty>Esta organización todavía no tiene snapshots de visibilidad SEO/AEO.</Empty>;
  }
  const summaryEntries = Object.entries(latest.summary ?? {});
  return (
    <section className="space-y-5">
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">Último snapshot · {latest.runKey}</h2>
          <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            {fmt(latest.updatedAt)}
          </span>
        </div>
        {summaryEntries.length === 0 ? (
          <p className="mt-2 text-xs text-zinc-500">El snapshot no trae `summary`.</p>
        ) : (
          <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {summaryEntries.slice(0, 12).map(([key, value]) => (
              <div key={key} className="rounded-lg border border-white/5 bg-black/20 p-3">
                <dt className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">{key}</dt>
                <dd className="mt-1 break-words text-sm text-white">
                  {typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value ?? '—')}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {history.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-white/10 bg-white/[0.02]">
          <table className="w-full min-w-[560px] border-collapse text-left text-xs">
            <thead className="border-b border-white/10">
              <tr>
                <th className={th}>Run</th>
                <th className={th}>Actualizado</th>
                <th className={th}>Resumen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {history.map((snapshot) => (
                <tr key={snapshot.id}>
                  <td className={`${td} font-mono text-[11px]`}>{snapshot.runKey}</td>
                  <td className={`${td} whitespace-nowrap text-zinc-400`}>{fmt(snapshot.updatedAt)}</td>
                  <td className={`${td} max-w-xl break-words text-zinc-500`}>
                    {Object.keys(snapshot.summary ?? {}).length > 0
                      ? JSON.stringify(snapshot.summary)
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
