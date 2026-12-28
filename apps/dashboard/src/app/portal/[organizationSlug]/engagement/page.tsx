import React from 'react';
import { requirePortalEngagement } from '@/lib/marketing/engagement-scope';
import { criteriaFor } from '@/lib/marketing/engagement-criteria';
import {
  ENGAGEMENT_PLATFORMS,
  ENGAGEMENT_PLATFORM_LABELS,
  ensureEngagementSchema,
  listQueue,
  listWatchlist,
  type EngagementPlatform,
  type EngagementTargetRow,
  type EngagementWatchlistEntry,
} from '@/lib/marketing/engagement';
import EngagementClient from './EngagementClient';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';
import { pickPortalCopy } from '@/lib/i18n/portal';

export const dynamic = 'force-dynamic';

/**
 * `/portal/[organizationSlug]/engagement` — cola de conversaciones donde comentar.
 *
 * Vive sólo en el portal Hermes del tenant; el admin de plataforma ya no tiene
 * esta pantalla. El módulo **no publica en ninguna red**: prepara el texto con
 * el criterio de la organización, deja editarlo y registra dónde quedó el
 * comentario cuando la persona lo publica desde su cuenta.
 *
 * Autoridad: `requirePortalEngagement()` — sesión, pertenencia al tenant y
 * permiso resueltos por `resolvePortalContext`. La organización canónica sale
 * del contexto del portal, nunca de un valor fijo ni de `searchParams`.
 */

type Group = {
  platform: EngagementPlatform;
  label: string;
  rows: EngagementTargetRow[];
};

export default async function PortalEngagementPage({
  params,
}: {
  params: Promise<{ organizationSlug: string }>;
}) {
  const { organizationSlug } = await params;
  const locale = await resolvePortalLocale(organizationSlug);
  const copy = (es: string, en: string) => pickPortalCopy(locale, es, en);
  const scope = await requirePortalEngagement(organizationSlug);

  if (!scope.ok) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6 md:p-8">
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-rose-300">
            {copy('Acceso restringido', 'Restricted access')}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-rose-100">{scope.reason}</p>
        </div>
      </div>
    );
  }

  const org = scope.orgId;
  const criteria = criteriaFor(org);

  let queue: EngagementTargetRow[] = [];
  let watchlist: EngagementWatchlistEntry[] = [];
  let error: string | null = null;
  try {
    await ensureEngagementSchema();
    queue = await listQueue(org);
    watchlist = await listWatchlist(org, { includePaused: true });
  } catch (err) {
    // Un fallo de lectura no es «no hay nada»: se dice qué pasó.
    error = err instanceof Error ? err.message : 'UNAVAILABLE';
    console.error('[portal/engagement]', error);
  }

  const groups: Group[] = ENGAGEMENT_PLATFORMS.map((platform) => ({
    platform,
    label: ENGAGEMENT_PLATFORM_LABELS[platform],
    rows: queue.filter((row) => row.platform === platform),
  }));

  const total = queue.length;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 font-sans sm:p-6 md:p-8">
      <header className="space-y-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#C5A059]">
          Engagement · {org}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          {copy('Comentarios preparados, no publicados', 'Prepared comments, not published')}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-zinc-400">
          {total === 0
            ? copy('La cola está vacía.', 'The queue is empty.')
            : copy(
                `${total} pendiente${total === 1 ? '' : 's'} en la cola.`,
                `${total} pending in the queue.`,
              )}{' '}
          {copy(
            'El sistema propone el texto y tú lo publicas desde tu cuenta:',
            'The system proposes the text and you publish it from your account:',
          )}{' '}
          <span className="text-zinc-200">
            {copy('nada sale de aquí hacia una red social', 'nothing leaves here to a social network')}
          </span>.
        </p>
        {!scope.canWrite && (
          <p className="rounded-2xl border border-white/10 bg-white/[0.02] px-4 py-3 text-xs leading-relaxed text-zinc-400">
            {copy('Tu rol', 'Your role')} <span className="font-mono text-zinc-200">{scope.role}</span>{' '}
            {copy(
              'es de sólo lectura: puedes ver la cola, pero preparar o registrar comentarios requiere el permiso',
              'is read-only: you can view the queue, but preparing or recording comments requires the permission',
            )}{' '}
            <code className="font-mono text-[11px] text-zinc-300">growth.content</code>.
          </p>
        )}
      </header>

      {/* Bloque plegable: qué es, cómo funciona y qué se espera. Tres líneas. */}
      <details className="group rounded-2xl border border-white/10 bg-[#09090D] open:border-[#C5A059]/30">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm text-zinc-200 hover:text-white">
          <span className="font-medium">{copy('¿Qué es esto?', 'What is this?')}</span>
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500 group-open:text-[#C5A059]">
            {copy('abrir / cerrar', 'open / close')}
          </span>
        </summary>
        <dl className="grid gap-x-6 gap-y-4 border-t border-white/5 px-5 py-5 sm:grid-cols-[150px_1fr]">
          <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#C5A059]">
            {copy('Para qué sirve', 'What it is for')}
          </dt>
          <dd className="text-sm leading-relaxed text-zinc-300">
            {copy(
              'una cola de conversaciones donde comentar sin parecer un bot',
              'a queue of conversations to comment on without looking like a bot',
            )}
          </dd>

          <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#C5A059]">
            {copy('Cómo funciona', 'How it works')}
          </dt>
          <dd className="text-sm leading-relaxed text-zinc-300">
            {copy(
              'pegas la URL y el texto del post; el sistema propone un comentario con el criterio del tenant; tú lo editas, lo publicas y marcas la URL',
              'you paste the URL and the post text; the system proposes a comment using the tenant criteria; you edit it, publish it and mark the URL',
            )}
          </dd>

          <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#C5A059]">
            {copy('Qué espera de ti', 'What it expects from you')}
          </dt>
          <dd className="text-sm leading-relaxed text-zinc-300">
            {copy(
              'dos comentarios al día, no diez. La calidad es el filtro',
              'two comments a day, not ten. Quality is the filter',
            )}
          </dd>
        </dl>
      </details>

      {error && (
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 font-mono text-xs text-rose-200">
          {copy('UNAVAILABLE · no se pudo leer la cola de engagement:', 'UNAVAILABLE · could not read the engagement queue:')} {error}
        </div>
      )}

      {!error && (
        <EngagementClient
          organizationSlug={scope.organizationSlug}
          org={org}
          canWrite={scope.canWrite}
          groups={groups}
          watchlist={watchlist}
          criteria={{ reglas: criteria.reglas, prohibido: criteria.prohibido }}
        />
      )}

      <p className="text-[11px] leading-relaxed text-zinc-600">
        {copy(
          'Este módulo no publica en ninguna red. «Marcar publicado» sólo guarda la URL donde quedó tu comentario; «saltar» cierra el candidato con el motivo escrito.',
          'This module does not publish to any network. "Mark posted" only saves the URL where your comment was posted; "skip" closes the candidate with the written reason.',
        )}
      </p>
    </div>
  );
}
