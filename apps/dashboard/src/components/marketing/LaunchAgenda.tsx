import { notFound } from 'next/navigation';
import { normalizeOrgSlug } from '@/lib/governance/autonomy';
import { tryResolvePortalContext } from '@/lib/portal/resolve-portal-context';
import {
  LAUNCH_KIND_LABELS,
  launchMedia,
  listUpcoming,
  type LaunchEvent,
} from '@/lib/marketing/launches';
import { CopyButton } from './CopyButton';

/**
 * Agenda externa del tenant: lo que publica una **persona** en un canal de
 * terceros (LinkedIn, Hacker News, un directorio, prensa…).
 *
 * Sólo lectura. Esta pantalla no publica, no reagenda y no marca estados: el
 * `status` de `launch_events` sólo cambia por acción humana (`markPublished` o
 * el CLI). Lo que sí hace es entregar el copy con botón de copiar y la acción
 * concreta, que es exactamente lo que el cron avisa por Telegram.
 *
 * Publicar en LinkedIn desde un perfil personal no se automatiza: no hay una vía
 * estable para hacerlo en nombre de una persona y automatizar comentarios o
 * invitaciones va contra su acuerdo de usuario
 * (`docs/LINKEDIN-ESTRATEGIA-MANUAL.md`).
 *
 * Guardia: `tryResolvePortalContext` — el `organizationSlug` de la URL es
 * contexto de ruteo, no autoridad. Si la sesión no alcanza esta organización,
 * la sección no se renderiza.
 */

const DAY = new Intl.DateTimeFormat('es-MX', {
  weekday: 'long',
  day: '2-digit',
  month: 'long',
  timeZone: 'America/Mexico_City',
});

const TIME = new Intl.DateTimeFormat('es-MX', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Mexico_City',
});

const STATUS_TONE: Record<string, string> = {
  planned: 'text-zinc-400',
  ready: 'text-emerald-300',
  published: 'text-[#C5A059]',
  skipped: 'text-zinc-500',
  failed: 'text-rose-300',
};

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function AgendaItem({ event }: { event: LaunchEvent }) {
  const copy = text(event.payload?.copy);
  const action = text(event.payload?.action);
  const target = text(event.payload?.target);
  const description = text(event.payload?.description);
  const media = launchMedia(event.payload);
  const checklist = Array.isArray(event.payload?.checklist) ? event.payload.checklist : [];

  return (
    <article className="space-y-3 border-t border-white/5 px-4 py-5 first:border-t-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
          {TIME.format(new Date(event.scheduled_at))}
        </span>
        <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[9px] font-mono uppercase tracking-wider text-zinc-300">
          {LAUNCH_KIND_LABELS[event.kind] ?? event.kind}
        </span>
        <span className={`text-[10px] font-mono uppercase tracking-wider ${STATUS_TONE[event.status] ?? 'text-zinc-400'}`}>
          {event.status}
        </span>
        {event.channel && <span className="text-[11px] text-zinc-500">{event.channel}</span>}
      </div>

      <h3 className="text-sm font-semibold text-white">{event.title}</h3>

      {description && (
        <div>
          <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-500">
            Descripción
          </p>
          <p className="mt-1 text-xs leading-relaxed text-zinc-300">{description}</p>
        </div>
      )}

      {action && (
        <div>
          <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-500">Acción</p>
          <p className="mt-1 text-xs leading-relaxed text-zinc-200">{action}</p>
        </div>
      )}

      {target && (
        <div>
          <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-500">Para</p>
          <p className="mt-1 text-xs leading-relaxed text-zinc-400">{target}</p>
        </div>
      )}

      {media.length > 0 && (
        <div>
          <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-500">Media</p>
          <ul className="mt-1 space-y-1 text-[11px] leading-relaxed text-zinc-300">
            {media.map((item, index) => (
              <li key={`${event.id}-media-${index}`} className="flex gap-2">
                <span className="text-zinc-600">•</span>
                <span className="min-w-0 break-words">
                  {item.label ? <span className="text-zinc-400">{item.label}: </span> : null}
                  {item.url ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-300 underline decoration-emerald-300/40 underline-offset-2"
                    >
                      {item.url}
                    </a>
                  ) : (
                    <code className="font-mono text-zinc-400">{item.path}</code>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {copy ? (
        <div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-500">
              Copy · {copy.length} caracteres
            </p>
            <CopyButton text={copy} />
          </div>
          <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-white/10 bg-black/40 p-3 font-sans text-xs leading-relaxed text-zinc-200">
            {copy}
          </pre>
        </div>
      ) : (
        <p className="text-[11px] text-zinc-500">
          Sin copy guardado en <code className="font-mono">payload.copy</code>: este evento se marca a
          mano cuando salga.
        </p>
      )}

      {checklist.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer list-none text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-500 hover:text-zinc-300">
            Checklist ({checklist.length})
          </summary>
          <ul className="mt-2 space-y-1 text-[11px] leading-relaxed text-zinc-400">
            {checklist.map((item, index) => (
              <li key={`${event.id}-${index}`} className="flex gap-2">
                <span className="text-zinc-600">•</span>
                <span>{String(item)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {event.notes && <p className="text-[11px] leading-relaxed text-zinc-500">{event.notes}</p>}
    </article>
  );
}

export async function LaunchAgenda({ organizationSlug }: { organizationSlug: string }) {
  const portalCtx = await tryResolvePortalContext(organizationSlug);
  if (!portalCtx) notFound();

  // El id canónico del tenant sale del contexto resuelto, nunca del slug de la
  // URL: un slug manipulado no debe poder leer los eventos de otra organización.
  const org = normalizeOrgSlug(portalCtx.organization.slug);

  let events: LaunchEvent[] = [];
  let error: string | null = null;
  try {
    const upcoming = await listUpcoming(org, 30);
    const now = Date.now();
    events = upcoming.filter((event) => new Date(event.scheduled_at).getTime() >= now);
  } catch (err) {
    // Un fallo de lectura no es «no hay eventos»: se dice lo que pasó.
    error = err instanceof Error ? err.message : 'UNAVAILABLE';
  }

  const days = new Map<string, LaunchEvent[]>();
  for (const event of events) {
    const key = DAY.format(new Date(event.scheduled_at));
    const bucket = days.get(key) ?? [];
    bucket.push(event);
    days.set(key, bucket);
  }

  return (
    <section className="mx-auto max-w-6xl space-y-6 px-4 pb-16 sm:px-6">
      <header className="space-y-2">
        <p className="text-[10px] font-mono uppercase tracking-[0.28em] text-zinc-500">Agenda externa</p>
        <h2 className="text-xl font-semibold text-white sm:text-2xl">
          Lanzamientos y publicaciones de personas
        </h2>
        <p className="max-w-3xl text-sm leading-relaxed text-zinc-400">
          Próximos 30 días de canales donde publica una persona, no una API: LinkedIn, Hacker News,
          directorios, prensa. Aquí está el copy terminado y la acción concreta; el sistema avisa 24 h
          y 1 h antes y <span className="text-zinc-200">no publica nada por ti</span>. Se marca
          publicado con <code className="font-mono text-[11px] text-zinc-300">bun scripts/launch-events.ts publish</code>.
        </p>
      </header>

      {error && (
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-xs font-mono text-rose-200">
          UNAVAILABLE · no se pudo leer <code>launch_events</code>: {error}
        </div>
      )}

      {!error && events.length === 0 && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 text-sm text-zinc-400">
          Sin eventos externos agendados en los próximos 30 días para {portalCtx.organization.name}.
        </div>
      )}

      {Array.from(days.entries()).map(([day, entries]) => (
        <div key={day} className="space-y-3">
          <h3 className="text-[10px] font-mono uppercase tracking-[0.24em] text-zinc-500">{day}</h3>
          <div className="divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02]">
            {entries.map((event) => (
              <AgendaItem key={event.id} event={event} />
            ))}
          </div>
        </div>
      ))}

      <p className="text-[11px] leading-relaxed text-zinc-600">
        Sólo lectura. Reagendar, marcar publicado o saltar un evento son actos humanos fuera de esta
        pantalla. Publicar desde el perfil personal de una persona es lo que mantiene la cuenta dentro
        de los términos del canal.
      </p>
    </section>
  );
}
