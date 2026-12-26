import type { Metadata } from 'next';
import { CalendarBoard } from '@/components/content/CalendarBoard';
import { LaunchAgenda } from '@/components/marketing/LaunchAgenda';
import { ApprovalList } from '@/components/content/ApprovalList';
import { listXQueue } from '@/lib/content/x-queue';
import { listPublications } from '@/lib/content/publications';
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
    title: pickPortalCopy(locale, 'Calendario de contenido', 'Content calendar'),
  };
}

export const dynamic = 'force-dynamic';

/**
 * Calendario editorial único (Hermes + Growth OS):
 *  - `content_calendar_items` (CalendarBoard)
 *  - aprobaciones de publicaciones (ApprovalList)
 *  - cola X (x_posts)
 *  - agenda externa manual (launch_events / LaunchAgenda)
 *
 * Growth OS redirige aquí para no mantener dos versiones divergentes.
 */
export default async function CalendarPage({
  params,
}: {
  params: Promise<{ organizationSlug: string }>;
}) {
  const { organizationSlug } = await params;
  const locale = await resolvePortalLocale(organizationSlug);
  const [xQueue, publications] = await Promise.all([
    listXQueue(organizationSlug).catch(() => []),
    listPublications(organizationSlug).catch(() => []),
  ]);

  return (
    <div className="space-y-8">
      <CalendarBoard organizationSlug={organizationSlug} />

      <ApprovalList organizationSlug={organizationSlug} initial={publications} />

      {xQueue.length > 0 ? (
        <section className="rounded-2xl border border-white/10 bg-black/40 p-6">
          <header className="mb-4 flex items-center justify-between">
            <h2 className="text-sm uppercase tracking-[0.3em] text-[#C5A059]">
              {pickPortalCopy(locale, 'X · próximas piezas', 'X · upcoming pieces')}
            </h2>
            <span className="text-xs text-white/40">
              {pickPortalCopy(locale, `${xQueue.length} en cola`, `${xQueue.length} queued`)}
            </span>
          </header>
          <ul className="space-y-3">
            {xQueue.map((item) => (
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

      <LaunchAgenda organizationSlug={organizationSlug} />
    </div>
  );
}
