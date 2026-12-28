import Link from 'next/link';
import type { TenantWeeklyAnalysis } from '@/lib/reporting/tenant-weekly-analysis';

function num(value: number | null | undefined): string {
  return value === null || value === undefined || !Number.isFinite(value) ? '—' : String(value);
}

function dateLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('es-MX', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Mexico_City',
  });
}

/**
 * Vista de lectura del análisis semanal del tenant. Determinista, sin LLM:
 * el mismo snapshot que consume el endpoint de portal y la propuesta de Hermes
 * in-app. Todas las recomendaciones enlazan a una acción existente del portal.
 */
export function TenantWeeklyAnalysisView({
  analysis,
  locale = 'es',
}: {
  analysis: TenantWeeklyAnalysis;
  locale?: 'es' | 'en';
}) {
  const tr = (es: string, en: string) => (locale === 'en' ? en : es);
  const { channels, metrics, funnel, leads, seo, email, recommendations, links } = analysis;

  const channelCards = [
    { label: 'Instagram', data: channels.instagram },
    { label: 'Facebook', data: channels.facebook },
    { label: 'X', data: channels.x },
  ];

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-[#C5A059]/25 bg-gradient-to-br from-[#14110b] via-[#09090D] to-[#09090D] p-6">
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#C5A059]">
          {tr('Hermes · análisis semanal', 'Hermes · weekly analysis')}
        </p>
        <h2 className="mt-2 text-xl font-semibold tracking-tight text-white sm:text-2xl">
          {tr('Tu semana en cinco minutos', 'Your week in five minutes')}
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-zinc-400">
          {tr(
            `Ventana de ${analysis.windowDays} días · ${analysis.orgId}. Datos reales de tus canales; cuando una fuente no tiene lectura se muestra —, nunca 0 inventado.`,
            `${analysis.windowDays}-day window · ${analysis.orgId}. Real data from your channels; missing reads show —, never an invented 0.`,
          )}
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <Link
            href={links.funnel}
            className="rounded-lg border border-[#C5A059]/35 bg-[#C5A059]/10 px-3 py-1.5 text-[#E4C88A] hover:bg-[#C5A059]/20"
          >
            {tr('Abrir embudo', 'Open funnel')} →
          </Link>
          <Link
            href={links.content}
            className="rounded-lg border border-white/10 px-3 py-1.5 text-zinc-300 hover:bg-white/5"
          >
            {tr('Content Hub', 'Content Hub')} →
          </Link>
          <Link
            href={links.engagement}
            className="rounded-lg border border-white/10 px-3 py-1.5 text-zinc-300 hover:bg-white/5"
          >
            {tr('Engagement y watchlist', 'Engagement & watchlist')} →
          </Link>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        {channelCards.map(({ label, data }) => (
          <div key={label} className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
            <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">{label}</p>
            <p className="mt-2 text-lg font-semibold text-white">
              {data.published} {tr('publicadas', 'published')} · {data.scheduled}{' '}
              {tr('programadas', 'scheduled')}
            </p>
            <p className="mt-1 text-[11px] text-zinc-500">
              {data.pendingApproval} {tr('sin aprobar', 'unapproved')} · {data.failed}{' '}
              {tr('fallidas', 'failed')}
            </p>
          </div>
        ))}
      </section>

      <section className="grid gap-3 md:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
          <h3 className="text-sm font-semibold text-white">{tr('Lo que funcionó', 'What worked')}</h3>
          <p className="mt-1 text-[11px] text-zinc-500">
            {tr('Última ventana por pieza medida; no suma 24/72/168 h como si fueran piezas distintas.', 'Latest window per measured piece; does not add 24/72/168 h as separate pieces.')}
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-white/5 bg-black/20 p-3">
              <dt className="font-mono text-[10px] uppercase text-zinc-500">IG reach</dt>
              <dd className="mt-1 text-lg font-semibold text-white">{num(metrics.instagram.totals.reach)}</dd>
              <dd className="text-[10px] text-zinc-600">{metrics.instagram.pieces} {tr('piezas', 'pieces')}</dd>
            </div>
            <div className="rounded-xl border border-white/5 bg-black/20 p-3">
              <dt className="font-mono text-[10px] uppercase text-zinc-500">IG saves / shares</dt>
              <dd className="mt-1 text-lg font-semibold text-white">
                {num(metrics.instagram.totals.saves)} / {num(metrics.instagram.totals.shares)}
              </dd>
            </div>
            <div className="rounded-xl border border-white/5 bg-black/20 p-3">
              <dt className="font-mono text-[10px] uppercase text-zinc-500">FB views</dt>
              <dd className="mt-1 text-lg font-semibold text-white">{num(metrics.facebook.totals.views)}</dd>
              <dd className="text-[10px] text-zinc-600">{metrics.facebook.pieces} {tr('piezas', 'pieces')}</dd>
            </div>
            <div className="rounded-xl border border-white/5 bg-black/20 p-3">
              <dt className="font-mono text-[10px] uppercase text-zinc-500">X impressions</dt>
              <dd className="mt-1 text-lg font-semibold text-white">{num(metrics.x.totals.impressions)}</dd>
              <dd className="text-[10px] text-zinc-600">{metrics.x.pieces} {tr('piezas', 'pieces')}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
          <h3 className="text-sm font-semibold text-white">{tr('Dónde se cae', 'Where it drops')}</h3>
          {funnel.available ? (
            <div className="mt-4 space-y-2 text-sm">
              <p className="text-zinc-300">
                <span className="font-mono text-white">{num(funnel.dmSent)}</span> DMs →{' '}
                <span className="font-mono text-white">{num(funnel.landingSessions)}</span> landings →{' '}
                <span className="font-mono text-[#E4C88A]">{num(funnel.formSessions)}</span> capturas
              </p>
              <p className="text-[11px] text-zinc-500">
                {tr(
                  'Cada etapa se mide por sesión anónima; sin cookies ni PII.',
                  'Each stage is measured by anonymous session; no cookies or PII.',
                )}
              </p>
            </div>
          ) : (
            <p className="mt-3 text-xs leading-relaxed text-zinc-500">
              {tr('Sin datos del embudo todavía:', 'No funnel data yet:')} {funnel.note ?? '—'}
            </p>
          )}
          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-white/5 bg-black/20 p-3">
              <p className="font-mono text-[10px] uppercase text-zinc-500">{tr('Leads nuevos', 'New leads')}</p>
              <p className="mt-1 text-lg font-semibold text-white">{leads.total}</p>
              <p className="text-[10px] text-zinc-600">
                {leads.withSource} {tr('con origen', 'with source')} · {leads.withoutSource}{' '}
                {tr('sin origen', 'without source')}
              </p>
            </div>
            <div className="rounded-xl border border-white/5 bg-black/20 p-3">
              <p className="font-mono text-[10px] uppercase text-zinc-500">Newsletter</p>
              <p className="mt-1 text-lg font-semibold text-white">{email ? email.consents : '—'}</p>
              <p className="text-[10px] text-zinc-600">
                {tr('consentimientos activos', 'active consents')} · {email?.sent ?? '—'} {tr('envíos', 'sends')}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">SEO / AEO / GEO</p>
          {seo ? (
            <>
              <p className="mt-2 text-sm text-white">
                {seo.pagesOk}/{seo.pagesTotal} {tr('páginas OK', 'pages OK')} · {tr('salud', 'health')}{' '}
                {num(seo.health)}
              </p>
              <p className="mt-1 text-[11px] text-zinc-500">
                {seo.runKey} · {seo.criticalIssues} {tr('críticos', 'critical')} · {dateLabel(seo.updatedAt)}
              </p>
            </>
          ) : (
            <p className="mt-2 text-xs text-zinc-500">{tr('Sin snapshot SEO todavía.', 'No SEO snapshot yet.')}</p>
          )}
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            {tr('Aprobaciones pendientes', 'Pending approvals')}
          </p>
          <p className="mt-2 text-lg font-semibold text-white">{analysis.approvalsPending ?? '—'}</p>
          <p className="mt-1 text-[11px] text-zinc-500">
            {tr('Piezas IG/FB/X esperando aprobación humana.', 'IG/FB/X pieces waiting for human approval.')}
          </p>
          <Link href={links.content} className="mt-2 inline-block text-[11px] text-[#E4C88A] hover:underline">
            {tr('Ir al Content Hub', 'Go to Content Hub')} →
          </Link>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            {tr('Watchlist LinkedIn', 'LinkedIn watchlist')}
          </p>
          <p className="mt-2 text-lg font-semibold text-white">{analysis.watchlistDue ?? '—'}</p>
          <p className="mt-1 text-[11px] text-zinc-500">
            {tr('Cuentas/búsquedas por revisar esta semana.', 'Accounts/searches to review this week.')}
          </p>
          <Link href={links.engagement} className="mt-2 inline-block text-[11px] text-[#E4C88A] hover:underline">
            {tr('Abrir watchlist', 'Open watchlist')} →
          </Link>
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
        <h3 className="text-sm font-semibold text-white">
          {tr('Qué hacer esta semana', 'What to do this week')}
        </h3>
        {recommendations.length === 0 ? (
          <p className="mt-2 text-xs text-zinc-500">
            {tr('Sin acciones sugeridas con los datos actuales.', 'No suggested actions from current data.')}
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {recommendations.map((rec, index) => (
              <li key={`${rec.text}-${index}`} className="rounded-xl border border-white/5 bg-black/20 p-3">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider ${
                      rec.level === 'alta'
                        ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                        : rec.level === 'media'
                          ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                          : 'border-white/10 text-zinc-400'
                    }`}
                  >
                    {rec.level}
                  </span>
                  <p className="text-xs text-zinc-200">{rec.text}</p>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">{rec.action}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
