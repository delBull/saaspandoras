import type { Metadata } from 'next';
import Link from 'next/link';
import { asc, eq } from 'drizzle-orm';
import { db } from '@saasfly/db-core';
import { CalendarBoard } from '@/components/content/CalendarBoard';
import { LaunchAgenda } from '@/components/marketing/LaunchAgenda';
import { ApprovalList } from '@/components/content/ApprovalList';
import { ContentRunwayPanel } from '@/components/content/ContentRunwayPanel';
import { NewContentPathButton } from '@/components/content/NewContentPathButton';
import {
  ContentCampaignsView,
  ContentKeywordsView,
  ContentPipelineView,
  ContentProductionView,
  ContentSeoView,
} from '@/components/content/ContentHubViews';
import { listXQueue } from '@/lib/content/x-queue';
import { listAllPublications } from '@/lib/content/publications';
import { contentCalendarItems } from '@/lib/content/calendar-schema';
import { getSeoSnapshots, getTenantCommunityConfig } from '@/lib/content/hub';
import { listUpcoming } from '@/lib/marketing/launches';
import { resolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';
import { pickPortalCopy } from '@/lib/i18n/portal';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ organizationSlug: string }>;
}): Promise<Metadata> {
  const { organizationSlug } = await params;
  const locale = await resolvePortalLocale(organizationSlug);
  return {
    title: pickPortalCopy(locale, 'Contenido', 'Content'),
  };
}

export const dynamic = 'force-dynamic';

const VIEWS = ['calendar', 'pipeline', 'production', 'campaigns', 'keywords', 'seo'] as const;
type HubView = (typeof VIEWS)[number];

function parseView(raw: string | undefined): HubView {
  return (VIEWS as readonly string[]).includes(raw ?? '') ? (raw as HubView) : 'calendar';
}

/** Extrae la keyword de atribución del `publish_config` de la pieza. */
function extractCalendarKeyword(publishConfig: unknown): string | null {
  if (!publishConfig || typeof publishConfig !== 'object' || Array.isArray(publishConfig)) return null;
  const config = publishConfig as Record<string, unknown>;
  const attribution =
    config.attribution && typeof config.attribution === 'object' && !Array.isArray(config.attribution)
      ? (config.attribution as Record<string, unknown>)
      : null;
  const raw =
    typeof attribution?.keyword === 'string'
      ? attribution.keyword
      : typeof config.keyword === 'string'
        ? config.keyword
        : '';
  const text = raw.trim();
  return text || null;
}

const TABS: Array<{ id: HubView; es: string; en: string }> = [
  { id: 'calendar', es: 'Calendario', en: 'Calendar' },
  { id: 'pipeline', es: 'Pipeline', en: 'Pipeline' },
  { id: 'production', es: 'Cola y producción', en: 'Queue & production' },
  { id: 'campaigns', es: 'Campañas y series', en: 'Campaigns & series' },
  { id: 'keywords', es: 'Keywords y entregables', en: 'Keywords & deliverables' },
  { id: 'seo', es: 'SEO / AEO', en: 'SEO / AEO' },
];

/**
 * `/portal/[organizationSlug]/calendar` — Content Hub del tenant.
 *
 * Consolida en una sola ruta lo que antes estaba repartido entre el Content
 * Studio local y el calendario del portal: calendario editorial (incluye el
 * planner migrado a `content_calendar_items`), pipeline, cola real de
 * publicación, campañas/series, keywords/entregables y SEO/AEO.
 *
 * Autoridad: `resolvePortalContext` resuelve la organización desde la sesión;
 * el parámetro de ruta sólo se usa para verificar pertenencia. No aprueba:
 * las aprobaciones IG/X siguen en sus endpoints tenant-scoped.
 */
export default async function CalendarPage({
  params,
  searchParams,
}: {
  params: Promise<{ organizationSlug: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const { organizationSlug } = await params;
  const { view: rawView } = await searchParams;
  const portalCtx = await resolvePortalContext(organizationSlug);
  const org = portalCtx.tenant.organizationSlug;
  const locale = await resolvePortalLocale(org);
  const view = parseView(rawView);

  let calendarRows: Array<typeof contentCalendarItems.$inferSelect> = [];
  let calendarError: string | null = null;
  try {
    calendarRows = await db
      .select()
      .from(contentCalendarItems)
      .where(eq(contentCalendarItems.organizationId, org))
      .orderBy(asc(contentCalendarItems.scheduledFor), asc(contentCalendarItems.format));
  } catch (error) {
    calendarError = error instanceof Error ? error.message : 'UNAVAILABLE';
  }

  const calendar = calendarRows.map((row) => ({
    id: row.id,
    title: row.title,
    channel: row.channel,
    format: row.format,
    scheduledFor: row.scheduledFor ? String(row.scheduledFor) : null,
    status: row.status,
    isProduced: Boolean(row.isProduced),
    seriesNo: row.seriesNo ?? null,
    season: row.season ?? null,
    pillar: row.pillar ?? null,
    account: row.account ?? null,
    source: row.source ?? null,
    copy: row.copy ?? null,
    url: row.url ?? null,
    keyword: extractCalendarKeyword(row.publishConfig),
  }));

  const [publishing, xQueue, launches, community, seo] = await Promise.all([
    listAllPublications(org).catch(() => []),
    listXQueue(org, 80).catch(() => []),
    listUpcoming(org, 180).catch(() => []),
    getTenantCommunityConfig(org),
    getSeoSnapshots(org, 6),
  ]);

  const publications = publishing.map((item) => ({
    id: item.id,
    series: item.series,
    title: item.title,
    kind: item.kind,
    scheduled_at: String(item.scheduled_at),
    status: item.status,
    approved: Boolean(item.approved),
    approved_by: item.approved_by ?? null,
    ig_audio: item.ig_audio ?? null,
    permalink: item.permalink ?? null,
  }));
  const upcomingPublications = publications.filter(
    (item) => item.status === 'pending' || item.status === 'failed',
  );
  const launchItems = launches.map((item) => ({
    id: item.id,
    title: item.title,
    channel: item.channel ?? null,
    scheduled_at: String(item.scheduled_at),
    status: item.status,
  }));

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#C5A059]">
          {pickPortalCopy(locale, 'Contenido', 'Content')} · {org}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          {pickPortalCopy(locale, 'Content Hub', 'Content Hub')}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-zinc-400">
          {pickPortalCopy(
            locale,
            'Calendario, pipeline, cola de publicación, campañas, keywords y SEO de tu organización. El planner local quedó migrado a la base; aprobar y publicar sigue su flujo canónico.',
            'Calendar, pipeline, publishing queue, campaigns, keywords and SEO for your organization. The local planner is migrated into the database; approvals and publishing keep their canonical flow.',
          )}
        </p>
        <nav className="flex flex-wrap gap-2 text-xs">
          {TABS.map((tab) => {
            const href =
              tab.id === 'calendar'
                ? `/portal/${encodeURIComponent(org)}/calendar`
                : `/portal/${encodeURIComponent(org)}/calendar?view=${tab.id}`;
            const active = view === tab.id;
            return (
              <Link
                key={tab.id}
                href={href}
                className={`rounded-lg border px-3 py-1.5 transition ${
                  active
                    ? 'border-[#C5A059]/40 bg-[#C5A059]/10 text-[#E4C88A]'
                    : 'border-white/10 text-zinc-300 hover:bg-white/5'
                }`}
              >
                {pickPortalCopy(locale, tab.es, tab.en)}
              </Link>
            );
          })}
          <Link
            href={`/portal/${encodeURIComponent(org)}/media`}
            className="rounded-lg border border-white/10 px-3 py-1.5 text-zinc-400 hover:bg-white/5"
          >
            {pickPortalCopy(locale, 'Media Studio →', 'Media Studio →')}
          </Link>
          <NewContentPathButton organizationSlug={org} />
        </nav>
      </header>

      <ContentRunwayPanel org={org} variant="portal" locale={locale} />

      {calendarError && (
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 font-mono text-xs text-rose-200">
          UNAVAILABLE · No se pudo leer el calendario: {calendarError}
        </div>
      )}

      {view === 'calendar' && (
        <>
          <CalendarBoard organizationSlug={org} />

          <ApprovalList organizationSlug={org} initial={upcomingPublications} />

          {xQueue.length > 0 ? (
            <section className="mx-auto max-w-6xl rounded-2xl border border-white/10 bg-black/40 p-6">
              <header className="mb-4 flex items-center justify-between">
                <h2 className="text-sm uppercase tracking-[0.3em] text-[#C5A059]">
                  {pickPortalCopy(locale, 'X · próximas piezas', 'X · upcoming pieces')}
                </h2>
                <span className="text-xs text-white/40">
                  {pickPortalCopy(locale, `${xQueue.length} en cola`, `${xQueue.length} queued`)}
                </span>
              </header>
              <ul className="space-y-3">
                {xQueue.slice(0, 12).map((item) => (
                  <li
                    key={item.series}
                    className="flex items-start gap-4 border-b border-white/5 pb-3 last:border-0"
                  >
                    <span className="w-28 shrink-0 text-xs text-white/40">
                      {new Date(item.scheduled_at).toLocaleString('es-MX', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                        timeZone: 'America/Mexico_City',
                      })}
                    </span>
                    <span className="w-16 shrink-0 text-xs uppercase tracking-widest text-white/50">
                      {item.format}
                    </span>
                    <span className="flex-1 text-sm text-white/80">{item.text.split('\n')[0]}</span>
                    <span
                      className={
                        item.status === 'published'
                          ? 'text-xs text-[#C5A059]'
                          : item.status === 'failed'
                            ? 'text-xs text-red-300'
                            : 'text-xs text-white/40'
                      }
                    >
                      {item.status}
                    </span>
                    {item.image_url ? (
                      <span className="text-xs text-emerald-300">
                        {pickPortalCopy(locale, 'tarjeta', 'card')}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <div className="mx-auto max-w-6xl">
            <LaunchAgenda organizationSlug={org} />
          </div>
        </>
      )}

      {view === 'pipeline' && (
        <ContentPipelineView
          calendar={calendar}
          publications={publications}
          xQueue={xQueue.map((item) => ({
            series: item.series,
            format: item.format,
            text: item.text,
            scheduled_at: String(item.scheduled_at),
            status: item.status,
            image_url: item.image_url ?? null,
          }))}
          launches={launchItems}
        />
      )}

      {view === 'production' && (
        <ContentProductionView calendar={calendar} publications={publications} />
      )}

      {view === 'campaigns' && <ContentCampaignsView calendar={calendar} />}

      {view === 'keywords' && <ContentKeywordsView community={community} calendar={calendar} />}

      {view === 'seo' && <ContentSeoView snapshots={seo.rows} error={seo.error} />}
    </div>
  );
}
