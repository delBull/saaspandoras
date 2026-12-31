import React from 'react';
import Link from 'next/link';
import { collectContentRunway, type ChannelRunway, type RunwayLevel } from '@/lib/content/runway';

/**
 * Tarjeta de runway de contenido por canal.
 *
 * Sólo presenta: los números salen de `collectContentRunway` (mismas consultas
 * agregadas que usa el cron). Si la lectura falla, dice UNAVAILABLE; no finge
 * un semáforo verde.
 */

const LEVEL_STYLES: Record<RunwayLevel, string> = {
  critical: 'border-rose-500/30 bg-rose-500/10 text-rose-200',
  warning: 'border-amber-500/30 bg-amber-500/10 text-amber-200',
  ok: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200',
  unknown: 'border-zinc-500/30 bg-zinc-500/10 text-zinc-300',
};

const LEVEL_DOT: Record<RunwayLevel, string> = {
  critical: 'bg-rose-400',
  warning: 'bg-amber-400',
  ok: 'bg-emerald-400',
  unknown: 'bg-zinc-500',
};

const CHANNEL_LABELS: Record<string, { es: string; en: string }> = {
  instagram: { es: 'Instagram', en: 'Instagram' },
  x: { es: 'X (Twitter)', en: 'X (Twitter)' },
  blog: { es: 'Blog', en: 'Blog' },
  newsletter: { es: 'Newsletter', en: 'Newsletter' },
  approvals: { es: 'Aprobaciones', en: 'Approvals' },
};

const LEVEL_LABELS: Record<RunwayLevel, { es: string; en: string }> = {
  critical: { es: 'Crítico', en: 'Critical' },
  warning: { es: 'Producir pronto', en: 'Produce soon' },
  ok: { es: 'Con holgura', en: 'Healthy' },
  unknown: { es: 'Sin datos', en: 'No data' },
};

function hrefFor(org: string, channel: string, variant: 'admin' | 'portal'): string {
  if (variant === 'portal') {
    if (channel === 'newsletter') return `/portal/${org}/developers`;
    if (channel === 'blog') return `/portal/${org}/messages`;
    return `/portal/${org}/calendar`;
  }
  if (channel === 'blog') return '/admin/blog';
  if (channel === 'newsletter') return '/admin/blog';
  return `/admin/content?org=${encodeURIComponent(org)}`;
}

function portalSummary(channel: ChannelRunway, locale: 'es' | 'en'): string {
  if (locale === 'es') {
    if (channel.channel === 'approvals') return `${channel.pieces} pieza(s) esperando aprobación.`;
    if (channel.daysRunway === null) return channel.detail;
    return `${channel.pieces} pieza(s) listas · ~${channel.daysRunway} día(s) de runway.`;
  }
  if (channel.channel === 'approvals') return `${channel.pieces} item(s) waiting for approval.`;
  if (channel.daysRunway === null) return 'No active audience yet.';
  return `${channel.pieces} ready item(s) · ~${channel.daysRunway} day(s) of runway.`;
}

export async function ContentRunwayPanel({
  org,
  variant = 'admin',
  locale = 'es',
}: {
  org: string;
  variant?: 'admin' | 'portal';
  locale?: 'es' | 'en';
}) {
  let channels: ChannelRunway[] = [];
  let recommendations: string[] = [];
  let error: string | null = null;
  try {
    const snapshot = await collectContentRunway({ org });
    channels = snapshot[0]?.channels ?? [];
    recommendations = snapshot[0]?.recommendations ?? [];
  } catch (err) {
    error = err instanceof Error ? err.message : 'error';
  }

  const copy = (es: string, en: string) => (locale === 'en' ? en : es);
  const title = copy('Runway de contenido', 'Content runway');
  const subtitle = copy(
    'Cuánto contenido listo queda por canal y cuándo conviene producir más. Los avisos urgentes también llegan por Telegram.',
    'How much ready content remains per channel and when to produce more. Urgent alerts also arrive via Telegram.',
  );

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 sm:p-5 space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-white">{title}</h2>
        <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">{subtitle}</p>
      </div>

      {error && (
        <p className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 font-mono text-[11px] text-rose-200">
          UNAVAILABLE · {error}
        </p>
      )}

      {!error && channels.length === 0 && (
        <p className="text-xs text-zinc-500">
          {copy('Sin datos de contenido todavía para esta organización.', 'No content data for this organization yet.')}
        </p>
      )}

      {!error && channels.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {channels.map((channel) => {
            const label = CHANNEL_LABELS[channel.channel]?.[locale] ?? channel.label;
            const levelLabel = LEVEL_LABELS[channel.level]?.[locale] ?? channel.level;
            return (
              <Link
                key={channel.channel}
                href={hrefFor(org, channel.channel, variant)}
                className={`rounded-xl border p-3 transition hover:brightness-110 ${LEVEL_STYLES[channel.level]}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">{label}</span>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider">
                    <span className={`w-1.5 h-1.5 rounded-full ${LEVEL_DOT[channel.level]}`} />
                    {levelLabel}
                  </span>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed opacity-90">
                  {variant === 'portal' ? portalSummary(channel, locale) : channel.detail}
                </p>
                {variant === 'admin' && channel.level !== 'ok' && (
                  <p className="mt-1.5 text-[11px] font-medium opacity-95">{channel.action}</p>
                )}
              </Link>
            );
          })}
        </div>
      )}

      {!error && recommendations.length > 0 && (
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.04] p-3">
          <p className="text-[11px] font-semibold text-amber-200">
            {copy('Recomendaciones de seguimiento y siguientes pasos', 'Follow-up and next-step recommendations')}
          </p>
          <ul className="mt-2 space-y-1 text-[11px] leading-relaxed text-zinc-300">
            {recommendations.map((rec, index) => (
              <li key={index}>• {rec}</li>
            ))}
          </ul>
          <Link
            href={
              variant === 'portal'
                ? `/portal/${encodeURIComponent(org)}/calendar`
                : `/admin/content?org=${encodeURIComponent(org)}`
            }
            className="mt-2 inline-block font-mono text-[10px] uppercase tracking-wider text-amber-300 hover:text-amber-200"
          >
            {copy('Abrir calendario y tareas →', 'Open calendar & tasks →')}
          </Link>
        </div>
      )}
    </section>
  );
}
