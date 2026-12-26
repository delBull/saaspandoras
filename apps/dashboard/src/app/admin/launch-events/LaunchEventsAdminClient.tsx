'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { LaunchEvent } from '@/lib/marketing/launches';
import { CopyButton } from '@/components/marketing/CopyButton';
import { confirmLaunchPublished, skipLaunchEvent } from './actions';

const KIND_LABELS: Record<string, string> = {
  hn: 'Hacker News',
  product_hunt: 'Product Hunt',
  directory: 'Directorio',
  pr: 'Prensa',
  newsletter: 'Newsletter',
  community: 'Comunidad',
  linkedin_post: 'LinkedIn · publicación',
  linkedin_comment: 'LinkedIn · comentario',
  linkedin_dm: 'LinkedIn · invitación',
  custom: 'Canal propio',
};

const STATUS_TONE: Record<string, string> = {
  planned: 'border-white/15 bg-white/[0.03] text-zinc-300',
  ready: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  published: 'border-amber-500/30 bg-amber-500/10 text-amber-200',
  skipped: 'border-zinc-500/30 bg-zinc-500/10 text-zinc-400',
  failed: 'border-rose-500/30 bg-rose-500/10 text-rose-200',
};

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

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function mediaList(payload: LaunchEvent['payload']): Array<{ label?: string; url?: string; path?: string }> {
  const raw = payload?.media;
  const rawList = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const out: Array<{ label?: string; url?: string; path?: string }> = [];
  for (const entry of rawList) {
    if (typeof entry === 'string') {
      const value = entry.trim();
      if (!value) continue;
      out.push(/^https?:\/\//i.test(value) ? { url: value } : { path: value });
    } else if (entry && typeof entry === 'object') {
      const record = entry as Record<string, unknown>;
      const label = text(record.label);
      const url = text(record.url);
      const path = text(record.path);
      if (url || path) {
        out.push({
          ...(label ? { label } : {}),
          ...(url && /^https?:\/\//i.test(url) ? { url } : {}),
          ...(path ? { path } : {}),
        });
      }
    }
  }
  const single = text(payload?.media_url);
  if (single) {
    const item = /^https?:\/\//i.test(single) ? { url: single } : { path: single };
    if (!out.some((entry) => (item.url && entry.url === item.url) || (item.path && entry.path === item.path))) {
      out.push(item);
    }
  }
  return out;
}

type Feedback = { tone: 'ok' | 'error'; text: string };

export function LaunchEventsAdminClient({
  initialEvents,
  focusEventId,
  loadError,
}: {
  initialEvents: LaunchEvent[];
  focusEventId: string | null;
  loadError: string | null;
}) {
  const [events, setEvents] = useState<LaunchEvent[]>(initialEvents);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Record<string, Feedback>>({});

  useEffect(() => {
    if (!focusEventId) return;
    const el = document.getElementById(`launch-${focusEventId}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [focusEventId]);

  const pendingCount = useMemo(
    () => events.filter((event) => event.status === 'planned' || event.status === 'ready').length,
    [events],
  );

  async function handlePublished(event: LaunchEvent) {
    setBusyId(event.id);
    setFeedback((prev) => ({ ...prev, [event.id]: { tone: 'ok', text: 'Guardando…' } }));
    try {
      const result = await confirmLaunchPublished(event.id, urls[event.id] ?? '');
      if (result.success) {
        const updated = result.event;
        setEvents((prev) =>
          prev.map((item) =>
            item.id === event.id
              ? { ...updated, scheduled_at: new Date(updated.scheduled_at).toISOString() }
              : item,
          ),
        );
        setFeedback((prev) => ({ ...prev, [event.id]: { tone: 'ok', text: result.message } }));
      } else {
        setFeedback((prev) => ({ ...prev, [event.id]: { tone: 'error', text: result.error } }));
      }
    } catch (error) {
      setFeedback((prev) => ({
        ...prev,
        [event.id]: {
          tone: 'error',
          text: error instanceof Error ? error.message : 'Error de conexión.',
        },
      }));
    } finally {
      setBusyId(null);
    }
  }

  async function handleSkip(event: LaunchEvent) {
    const ok = window.confirm(
      `¿Marcar como saltado «${event.title}»? El evento dejará de avisar y quedará registrado como skipped.`,
    );
    if (!ok) return;
    setBusyId(event.id);
    setFeedback((prev) => ({ ...prev, [event.id]: { tone: 'ok', text: 'Guardando…' } }));
    try {
      const result = await skipLaunchEvent(event.id, 'Saltado desde admin');
      if (result.success) {
        const updated = result.event;
        setEvents((prev) =>
          prev.map((item) =>
            item.id === event.id
              ? { ...updated, scheduled_at: new Date(updated.scheduled_at).toISOString() }
              : item,
          ),
        );
        setFeedback((prev) => ({ ...prev, [event.id]: { tone: 'ok', text: result.message } }));
      } else {
        setFeedback((prev) => ({ ...prev, [event.id]: { tone: 'error', text: result.error } }));
      }
    } catch (error) {
      setFeedback((prev) => ({
        ...prev,
        [event.id]: {
          tone: 'error',
          text: error instanceof Error ? error.message : 'Error de conexión.',
        },
      }));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="space-y-2">
        <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-zinc-500">
          Plataforma · Agenda externa
        </p>
        <h1 className="text-2xl font-semibold text-white">Lanzamientos manuales</h1>
        <p className="max-w-3xl text-sm leading-relaxed text-zinc-400">
          LinkedIn, Hacker News, Product Hunt, directorios, prensa y cualquier canal donde publica una
          persona. Aquí está el copy y el checklist; el sistema no publica por ti. Cuando ya salió,
          confírmalo aquí para cerrar el aviso.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
          <span className="font-mono text-zinc-500">
            {pendingCount} pendiente(s) de {events.length} en ventana
          </span>
          <Link
            href="/portal/pandoras/calendar"
            className="text-emerald-300 underline decoration-emerald-300/40 underline-offset-2 hover:text-emerald-200"
          >
            Abrir agenda en el Portal →
          </Link>
        </div>
      </header>

      {loadError && (
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 font-mono text-xs text-rose-200">
          UNAVAILABLE · no se pudo leer <code>launch_events</code>: {loadError}
        </div>
      )}

      {!loadError && events.length === 0 && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 text-sm text-zinc-400">
          Sin lanzamientos manuales en la ventana actual.
        </div>
      )}

      <div className="space-y-4">
        {events.map((event) => {
          const copy = text(event.payload?.copy);
          const action = text(event.payload?.action);
          const target = text(event.payload?.target);
          const description = text(event.payload?.description);
          const checklist = Array.isArray(event.payload?.checklist) ? event.payload.checklist : [];
          const media = mediaList(event.payload);
          const publishedUrl = text(event.payload?.published_url);
          const isFocused = focusEventId === event.id;
          const isPending = event.status === 'planned' || event.status === 'ready';
          const isBusy = busyId === event.id;
          const itemFeedback = feedback[event.id];
          const scheduled = new Date(event.scheduled_at);

          return (
            <article
              key={event.id}
              id={`launch-${event.id}`}
              className={`space-y-4 rounded-2xl border bg-white/[0.02] p-5 ${
                isFocused ? 'border-violet-500/50 ring-1 ring-violet-500/30' : 'border-white/10'
              }`}
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                  {DAY.format(scheduled)} · {TIME.format(scheduled)}
                </span>
                <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-zinc-300">
                  {KIND_LABELS[event.kind] ?? event.kind}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider ${
                    STATUS_TONE[event.status] ?? STATUS_TONE.planned
                  }`}
                >
                  {event.status}
                </span>
                {event.channel && <span className="text-[11px] text-zinc-500">{event.channel}</span>}
              </div>

              <h2 className="text-base font-semibold text-white">{event.title}</h2>

              {description && <p className="text-xs leading-relaxed text-zinc-300">{description}</p>}

              {action && (
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Acción</p>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-200">{action}</p>
                </div>
              )}

              {target && (
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Para</p>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">{target}</p>
                </div>
              )}

              {media.length > 0 && (
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Media</p>
                  <ul className="mt-1 space-y-1 text-[11px] leading-relaxed text-zinc-300">
                    {media.map((item, index) => (
                      <li key={`${event.id}-media-${index}`} className="break-words">
                        <span className="text-zinc-600">• </span>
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
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {copy ? (
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                      Copy · {copy.length} caracteres
                    </p>
                    <CopyButton text={copy} />
                  </div>
                  <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-white/10 bg-black/40 p-3 font-sans text-xs leading-relaxed text-zinc-200">
                    {copy}
                  </pre>
                </div>
              ) : (
                <p className="text-[11px] text-zinc-500">
                  Sin copy guardado en <code className="font-mono">payload.copy</code>.
                </p>
              )}

              {checklist.length > 0 && (
                <details>
                  <summary className="cursor-pointer list-none font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500 hover:text-zinc-300">
                    Checklist ({checklist.length})
                  </summary>
                  <ul className="mt-2 space-y-1 text-[11px] leading-relaxed text-zinc-400">
                    {checklist.map((item, index) => (
                      <li key={`${event.id}-check-${index}`} className="flex gap-2">
                        <span className="text-zinc-600">•</span>
                        <span>{String(item)}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}

              {event.notes && (
                <p className="whitespace-pre-wrap text-[11px] leading-relaxed text-zinc-500">{event.notes}</p>
              )}

              {publishedUrl && (
                <p className="text-[11px] text-zinc-400">
                  Publicado en:{' '}
                  <a
                    href={publishedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="break-all text-emerald-300 underline decoration-emerald-300/40 underline-offset-2"
                  >
                    {publishedUrl}
                  </a>
                </p>
              )}

              {isPending ? (
                <div className="space-y-3 rounded-xl border border-white/10 bg-black/30 p-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                    <label className="flex-1 space-y-1">
                      <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                        URL del post publicado (opcional)
                      </span>
                      <input
                        type="url"
                        inputMode="url"
                        value={urls[event.id] ?? ''}
                        onChange={(e) =>
                          setUrls((prev) => ({ ...prev, [event.id]: e.target.value }))
                        }
                        placeholder="https://www.linkedin.com/feed/update/..."
                        className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-violet-500/50"
                      />
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handlePublished(event)}
                        disabled={isBusy}
                        className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-40"
                      >
                        {isBusy ? 'Guardando…' : 'Confirmar publicado'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSkip(event)}
                        disabled={isBusy}
                        className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-zinc-300 transition hover:border-white/25 hover:text-white disabled:opacity-40"
                      >
                        Saltar
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-3 text-xs">
                {event.url && (
                  <a
                    href={event.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-300 underline decoration-emerald-300/40 underline-offset-2 hover:text-emerald-200"
                  >
                    Abrir canal
                  </a>
                )}
                <span className="font-mono text-[10px] text-zinc-600">{event.id}</span>
              </div>

              {itemFeedback && (
                <p
                  role="status"
                  className={`rounded-lg border px-3 py-2 font-mono text-[11px] ${
                    itemFeedback.tone === 'error'
                      ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                      : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                  }`}
                >
                  {itemFeedback.text}
                </p>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
