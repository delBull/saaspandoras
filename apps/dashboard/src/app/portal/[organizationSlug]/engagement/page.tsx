import React from 'react';
import { requirePortalEngagement } from '@/lib/marketing/engagement-scope';
import { criteriaFor } from '@/lib/marketing/engagement-criteria';
import {
  ENGAGEMENT_PLATFORMS,
  ENGAGEMENT_PLATFORM_LABELS,
  ensureEngagementSchema,
  listQueue,
  type EngagementPlatform,
  type EngagementTargetRow,
} from '@/lib/marketing/engagement';
import EngagementClient from './EngagementClient';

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
  const scope = await requirePortalEngagement(organizationSlug);

  if (!scope.ok) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6 md:p-8">
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-rose-300">
            Acceso restringido
          </p>
          <p className="mt-2 text-sm leading-relaxed text-rose-100">{scope.reason}</p>
        </div>
      </div>
    );
  }

  const org = scope.orgId;
  const criteria = criteriaFor(org);

  let queue: EngagementTargetRow[] = [];
  let error: string | null = null;
  try {
    await ensureEngagementSchema();
    queue = await listQueue(org);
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
          Comentarios preparados, no publicados
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-zinc-400">
          {total === 0
            ? 'La cola está vacía.'
            : `${total} pendiente${total === 1 ? '' : 's'} en la cola.`}{' '}
          El sistema propone el texto y tú lo publicas desde tu cuenta:{' '}
          <span className="text-zinc-200">nada sale de aquí hacia una red social</span>.
        </p>
        {!scope.canWrite && (
          <p className="rounded-2xl border border-white/10 bg-white/[0.02] px-4 py-3 text-xs leading-relaxed text-zinc-400">
            Tu rol <span className="font-mono text-zinc-200">{scope.role}</span> es de sólo lectura:
            puedes ver la cola, pero preparar o registrar comentarios requiere el permiso{' '}
            <code className="font-mono text-[11px] text-zinc-300">growth.content</code>.
          </p>
        )}
      </header>

      {/* Bloque plegable: qué es, cómo funciona y qué se espera. Tres líneas. */}
      <details className="group rounded-2xl border border-white/10 bg-[#09090D] open:border-[#C5A059]/30">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm text-zinc-200 hover:text-white">
          <span className="font-medium">¿Qué es esto?</span>
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500 group-open:text-[#C5A059]">
            abrir / cerrar
          </span>
        </summary>
        <dl className="grid gap-x-6 gap-y-4 border-t border-white/5 px-5 py-5 sm:grid-cols-[150px_1fr]">
          <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#C5A059]">
            Para qué sirve
          </dt>
          <dd className="text-sm leading-relaxed text-zinc-300">
            una cola de conversaciones donde comentar sin parecer un bot
          </dd>

          <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#C5A059]">
            Cómo funciona
          </dt>
          <dd className="text-sm leading-relaxed text-zinc-300">
            pegas la URL y el texto del post; el sistema propone un comentario con el criterio del
            tenant; tú lo editas, lo publicas y marcas la URL
          </dd>

          <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#C5A059]">
            Qué espera de ti
          </dt>
          <dd className="text-sm leading-relaxed text-zinc-300">
            dos comentarios al día, no diez. La calidad es el filtro
          </dd>
        </dl>
      </details>

      {error && (
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 font-mono text-xs text-rose-200">
          UNAVAILABLE · no se pudo leer la cola de engagement: {error}
        </div>
      )}

      {!error && (
        <EngagementClient
          organizationSlug={scope.organizationSlug}
          org={org}
          canWrite={scope.canWrite}
          groups={groups}
          criteria={{ reglas: criteria.reglas, prohibido: criteria.prohibido }}
        />
      )}

      <p className="text-[11px] leading-relaxed text-zinc-600">
        Este módulo no publica en ninguna red. «Marcar publicado» sólo guarda la URL donde quedó tu
        comentario; «saltar» cierra el candidato con el motivo escrito.
      </p>
    </div>
  );
}
