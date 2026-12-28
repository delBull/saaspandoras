import type { Metadata } from 'next';
import Link from 'next/link';
import { resolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';
import { pickPortalCopy } from '@/lib/i18n/portal';
import { collectFunnelReport } from '@/lib/marketing/funnel';
import { buildTenantWeeklyAnalysis, type TenantWeeklyAnalysis } from '@/lib/reporting/tenant-weekly-analysis';
import { FunnelReportView } from '@/components/marketing/FunnelReportView';
import { TenantWeeklyAnalysisView } from '@/components/reporting/TenantWeeklyAnalysisView';
import WeeklyReportClient from './WeeklyReportClient';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ organizationSlug: string }>;
}): Promise<Metadata> {
  const { organizationSlug } = await params;
  const locale = await resolvePortalLocale(organizationSlug);
  return {
    title: pickPortalCopy(locale, 'Reportes y medición', 'Reports & measurement'),
  };
}

export const dynamic = 'force-dynamic';

/**
 * `/portal/[organizationSlug]/reportes` — reportes y medición del tenant.
 *
 * Dos pestañas:
 *  - `reporte`: reporte semanal canónico (weekly report) que ya existía.
 *  - `embudo`: embudo IG DM → landing → lectura → CTA → captura. La
 *    organización se resuelve server-side desde la sesión (`resolvePortalContext`),
 *    nunca de la URL ni del cliente.
 */
export default async function PortalReportsPage({
  params,
  searchParams,
}: {
  params: Promise<{ organizationSlug: string }>;
  searchParams: Promise<{ tab?: string; days?: string }>;
}) {
  const { organizationSlug } = await params;
  const { tab, days: rawDays } = await searchParams;
  const portalCtx = await resolvePortalContext(organizationSlug);
  const org = portalCtx.tenant.organizationSlug || portalCtx.organization.slug;
  const locale = await resolvePortalLocale(org);
  const activeTab = tab === 'embudo' ? 'embudo' : tab === 'analisis' ? 'analisis' : 'reporte';
  const days = Math.min(180, Math.max(1, Number(rawDays) || 30));

  let funnel: Awaited<ReturnType<typeof collectFunnelReport>> | null = null;
  let funnelError: string | null = null;
  let analysis: TenantWeeklyAnalysis | null = null;
  let analysisError: string | null = null;
  if (activeTab === 'embudo') {
    try {
      funnel = await collectFunnelReport({ org, sinceDays: days });
    } catch (error) {
      funnelError = error instanceof Error ? error.message : 'UNAVAILABLE';
    }
  }
  if (activeTab === 'analisis') {
    try {
      analysis = await buildTenantWeeklyAnalysis(org);
    } catch (error) {
      analysisError = error instanceof Error ? error.message : 'UNAVAILABLE';
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 md:p-8">
      <header className="space-y-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#C5A059]">
          {pickPortalCopy(locale, 'Medición', 'Measurement')} · {org}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          {pickPortalCopy(locale, 'Reportes y medición', 'Reports & measurement')}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-zinc-400">
          {pickPortalCopy(
            locale,
            'Reporte semanal de tu operación y embudo de Instagram: DM enviado, apertura de landing, lectura, PDF, CTA y captura. Sólo tu organización; sin cookies ni PII.',
            'Weekly report of your operation and Instagram funnel: DM sent, landing open, reading, PDF, CTA and capture. Only your organization; no cookies or PII.',
          )}
        </p>
        <nav className="flex flex-wrap gap-2 text-xs">
          <Link
            href={`/portal/${encodeURIComponent(org)}/reportes`}
            className={`rounded-lg border px-3 py-1.5 ${
              activeTab === 'reporte'
                ? 'border-[#C5A059]/40 bg-[#C5A059]/10 text-[#E4C88A]'
                : 'border-white/10 text-zinc-300 hover:bg-white/5'
            }`}
          >
            {pickPortalCopy(locale, 'Reporte semanal', 'Weekly report')}
          </Link>
          <Link
            href={`/portal/${encodeURIComponent(org)}/reportes?tab=embudo`}
            className={`rounded-lg border px-3 py-1.5 ${
              activeTab === 'embudo'
                ? 'border-[#C5A059]/40 bg-[#C5A059]/10 text-[#E4C88A]'
                : 'border-white/10 text-zinc-300 hover:bg-white/5'
            }`}
          >
            {pickPortalCopy(locale, 'Embudo IG → landing → captura', 'Funnel IG → landing → capture')}
          </Link>
          <Link
            href={`/portal/${encodeURIComponent(org)}/reportes?tab=analisis`}
            className={`rounded-lg border px-3 py-1.5 ${
              activeTab === 'analisis'
                ? 'border-[#C5A059]/40 bg-[#C5A059]/10 text-[#E4C88A]'
                : 'border-white/10 text-zinc-300 hover:bg-white/5'
            }`}
          >
            {pickPortalCopy(locale, 'Análisis semanal · Hermes', 'Weekly analysis · Hermes')}
          </Link>
          <Link
            href={`/portal/${encodeURIComponent(org)}/calendar`}
            className="rounded-lg border border-white/10 px-3 py-1.5 text-zinc-400 hover:bg-white/5"
          >
            {pickPortalCopy(locale, 'Content Hub →', 'Content Hub →')}
          </Link>
        </nav>
      </header>

      {activeTab === 'reporte' ? <WeeklyReportClient /> : null}

      {activeTab === 'analisis' ? (
        analysisError ? (
          <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 font-mono text-xs text-rose-200">
            UNAVAILABLE · {analysisError}
          </div>
        ) : analysis ? (
          <TenantWeeklyAnalysisView analysis={analysis} locale={locale === 'en' ? 'en' : 'es'} />
        ) : null
      ) : null}

      {activeTab === 'embudo' ? (
        <section className="space-y-4">
          <div className="flex flex-wrap gap-2 text-xs">
            {[7, 30, 90].map((option) => (
              <Link
                key={option}
                href={`/portal/${encodeURIComponent(org)}/reportes?tab=embudo&days=${option}`}
                className={`rounded-lg border px-3 py-1.5 ${
                  days === option
                    ? 'border-[#C5A059]/40 bg-[#C5A059]/10 text-[#E4C88A]'
                    : 'border-white/10 text-zinc-300 hover:bg-white/5'
                }`}
              >
                {option} {pickPortalCopy(locale, 'días', 'days')}
              </Link>
            ))}
          </div>
          {funnelError ? (
            <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 font-mono text-xs text-rose-200">
              UNAVAILABLE · {funnelError}
            </div>
          ) : null}
          {!funnelError && funnel ? (
            <FunnelReportView
              rows={funnel.rows.filter((row) => row.org === org)}
              // `landing_events` es de las landings de Pandora's (sin columna de
              // organización): no se expone a otros tenants.
              externalLandings={org === 'pandoras' ? funnel.externalLandings : []}
              channels={funnel.channels}
              days={days}
              showOrg={false}
            />
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
