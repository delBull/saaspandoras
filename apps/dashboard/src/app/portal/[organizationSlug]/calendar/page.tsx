import type {Metadata} from 'next';
import {asc, eq} from 'drizzle-orm';
import {db} from '@saasfly/db-core';
import {contentCalendarItems} from '@/lib/content/calendar-schema';

export const metadata: Metadata = {
  title: 'Calendario de contenido',
};

export const dynamic = 'force-dynamic';

const FORMAT_STYLE: Record<string, string> = {
  reel: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
  carousel: 'bg-sky-500/10 text-sky-300 border-sky-500/30',
  story: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
  static: 'bg-zinc-500/10 text-zinc-300 border-zinc-500/30',
};

const STATUS_STYLE: Record<string, string> = {
  APPROVED: 'text-emerald-300',
  DRAFT: 'text-zinc-400',
  PRODUCING: 'text-sky-300',
  READY: 'text-white',
  PUBLISHED: 'text-[#C5A059]',
  SKIPPED: 'text-red-300',
};

const DATE = new Intl.DateTimeFormat('es-MX', {weekday: 'short', day: '2-digit', month: 'short', timeZone: 'UTC'});

type PublishConfig = Record<string, {audio?: string; human_steps?: string[]; mode?: string}> | null;

function audioBadge(config: PublishConfig) {
  const audio = config?.instagram?.audio;
  if (audio === 'trending') return {label: 'audio IG', tone: 'border-amber-500/40 bg-amber-500/10 text-amber-300'};
  if (audio === 'own') return {label: 'bed propio', tone: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'};
  return null;
}

function humanSteps(config: PublishConfig) {
  if (!config) return 0;
  return Object.values(config).reduce((total, entry) => total + (entry?.human_steps?.length ?? 0), 0);
}

function weekLabel(iso: string) {
  const date = new Date(`${iso}T00:00:00Z`);
  const monday = new Date(date);
  const day = (date.getUTCDay() + 6) % 7;
  monday.setUTCDate(date.getUTCDate() - day);
  return monday.toISOString().slice(0, 10);
}

/**
 * Calendario editorial del tenant.
 *
 * Lee `content_calendar_items` (una fila por pieza planificada) y lo agrupa por
 * semana. Es de sólo lectura: aprobar o producir se hace desde el proceso de
 * producción, no desde aquí.
 */
export default async function CalendarPage({params}: {params: Promise<{organizationSlug: string}>}) {
  const {organizationSlug} = await params;

  const rows = await db
    .select()
    .from(contentCalendarItems)
    .where(eq(contentCalendarItems.organizationId, organizationSlug))
    .orderBy(asc(contentCalendarItems.scheduledFor), asc(contentCalendarItems.format));

  const calendarKeys = Array.from(new Set(rows.map((row) => row.calendarKey)));
  const [latestKey] = calendarKeys.slice(-1);

  const items = latestKey ? rows.filter((row) => row.calendarKey === latestKey) : [];
  const toProduce = items.filter((row) => row.isProduced);

  const weeks = new Map<string, typeof items>();
  for (const item of items) {
    const key = weekLabel(String(item.scheduledFor));
    const bucket = weeks.get(key) ?? [];
    bucket.push(item);
    weeks.set(key, bucket);
  }

  return (
    <main className="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:px-6">
      <header className="space-y-3">
        <p className="text-[10px] font-mono uppercase tracking-[0.28em] text-zinc-500">Contenido</p>
        <h1 className="text-2xl font-semibold text-white sm:text-3xl">Calendario editorial</h1>
        <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
          {items.length} piezas planificadas. {toProduce.length} marcadas para producir en esta tanda.
          Las historias son diarias; los posts, lunes, miércoles y viernes.
        </p>
        <p className="max-w-3xl text-[11px] leading-relaxed text-zinc-500">
          <span className="text-emerald-300">bed propio</span>: audio de la pieza, no requiere nada en la app ·{' '}
          <span className="text-amber-300">audio IG</span>: elegir música en Instagram al publicar · los pasos
          humanos por plataforma están en cada pieza.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(['reel', 'carousel', 'story', 'static'] as const).map((format) => {
          const count = items.filter((item) => item.format === format).length;
          return (
            <div key={format} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
              <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-500">{format}</p>
              <p className="mt-1 text-xl font-semibold text-white">{count}</p>
            </div>
          );
        })}
      </div>

      {items.length === 0 ? (
        <p className="rounded-xl border border-white/10 bg-white/[0.02] p-6 text-sm text-zinc-400">
          Este tenant no tiene calendario cargado.
        </p>
      ) : null}

      <div className="space-y-8">
        {Array.from(weeks.entries()).map(([week, entries]) => (
          <section key={week} className="space-y-3">
            <h2 className="text-[10px] font-mono uppercase tracking-[0.24em] text-zinc-500">
              Semana del {DATE.format(new Date(`${week}T00:00:00Z`))}
            </h2>
            <div className="divide-y divide-white/5 overflow-hidden rounded-xl border border-white/10 bg-white/[0.02]">
              {entries.map((item) => (
                <article key={item.id} className="grid gap-2 px-4 py-3 sm:grid-cols-[92px_80px_1fr_auto] sm:items-center">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                    {DATE.format(new Date(`${item.scheduledFor}T00:00:00Z`))}
                  </p>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[9px] font-mono uppercase tracking-wider ${
                        FORMAT_STYLE[item.format] ?? FORMAT_STYLE.static
                      }`}
                    >
                      {item.format}
                    </span>
                    {item.seriesNo ? <span className="text-[10px] font-mono text-zinc-500">{item.seriesNo}</span> : null}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm text-white">{item.title}</p>
                    <p className="truncate text-[11px] text-zinc-500">{item.hook}</p>
                  </div>
                  <div className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-wider">
                    {item.durationSeconds ? <span className="text-zinc-500">{item.durationSeconds}s</span> : null}
                    <span className={STATUS_STYLE[item.status] ?? 'text-zinc-400'}>{item.status}</span>
                    {item.isProduced ? (
                      <span className="rounded-full border border-[#C5A059]/40 bg-[#C5A059]/10 px-2 py-0.5 text-[#C5A059]">
                        producir
                      </span>
                    ) : null}
                    {(() => {
                      const badge = audioBadge(item.publishConfig as PublishConfig);
                      return badge ? (
                        <span className={`rounded-full border px-2 py-0.5 ${badge.tone}`}>{badge.label}</span>
                      ) : null;
                    })()}
                    {humanSteps(item.publishConfig as PublishConfig) > 0 ? (
                      <span className="text-zinc-600">{humanSteps(item.publishConfig as PublishConfig)} pasos</span>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
