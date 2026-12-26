import React from 'react';
import { notFound } from 'next/navigation';
import { tryResolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { getOrCreateSubscription } from '@/lib/billing/subscription';
import { resolveTreasuryWallet } from '@/lib/payments/treasury';
import { SubscriptionCheckout } from '@/components/portal/SubscriptionCheckout';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';
import { pickPortalCopy } from '@/lib/i18n/portal';

export const dynamic = 'force-dynamic';

/**
 * /portal/[slug]/billing — Plan mensual del tenant.
 *
 * El fee es la SUMA de los paquetes de los productos instalados (starter/growth
 * del PRODUCT_REGISTRY). Es independiente del saldo de créditos de media.
 */
export default async function PortalBillingPage({
  params,
}: {
  params: Promise<{ organizationSlug: string }>;
}) {
  const { organizationSlug } = await params;
  const ctx = await tryResolvePortalContext(organizationSlug);
  if (!ctx) notFound();

  const locale = await resolvePortalLocale(organizationSlug);
  const copy = (es: string, en: string) => pickPortalCopy(locale, es, en);

  const tenantId = ctx.organization.slug;
  const plan = await getOrCreateSubscription(tenantId);
  const treasury = resolveTreasuryWallet();

  const statusLabel =
    plan?.state.status === 'active'
      ? copy('Activo', 'Active')
      : plan?.state.status === 'grace'
        ? copy('En gracia', 'In grace period')
        : plan?.state.status === 'suspended'
          ? copy('Suspendido (solo lectura)', 'Suspended (read-only)')
          : plan?.state.status ?? '—';

  const statusTone =
    plan?.state.status === 'active'
      ? 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10'
      : plan?.state.status === 'grace'
        ? 'text-amber-200 border-amber-500/30 bg-amber-500/10'
        : 'text-rose-200 border-rose-500/30 bg-rose-500/10';

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold text-white">{copy('Plan y facturación', 'Plan & billing')}</h1>
        <p className="text-sm text-zinc-400">
          {copy(
            'Acceso mensual a los productos instalados. Los créditos de media se compran aparte.',
            'Monthly access to installed products. Media credits are purchased separately.',
          )}
        </p>
      </header>

      <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-zinc-500">{copy('Plan mensual', 'Monthly plan')}</p>
            <p className="text-2xl font-semibold text-white">${(plan?.amountUsd ?? 0).toFixed(2)} <span className="text-sm font-normal text-zinc-400">{copy('USD / mes', 'USD / month')}</span></p>
          </div>
          <span className={`rounded-full border px-3 py-1 text-xs ${statusTone}`}>{statusLabel}</span>
        </div>

        <div className="text-xs text-zinc-400">
          {plan?.state.status === 'active' && plan.currentPeriodEnd && (
            <>{copy('Próximo cargo:', 'Next charge:')} <strong className="text-zinc-200">{new Date(plan.currentPeriodEnd).toLocaleDateString(locale)}</strong> ({plan.state.daysToCharge} {copy('día(s).', 'day(s).')})</>
          )}
          {plan?.state.status === 'grace' && plan.graceEndsAt && (
            <>{copy('Periodo de gracia:', 'Grace period:')} <strong className="text-amber-200">{plan.state.graceDaysLeft} {copy('día(s)', 'day(s)')}</strong> {copy('antes de solo lectura (hasta', 'before read-only (until')} {new Date(plan.graceEndsAt).toLocaleDateString(locale)}).</>
          )}
          {plan?.state.status === 'suspended' && (
            <>{copy('Cuenta en', 'Account in')} <strong className="text-rose-200">{copy('solo lectura', 'read-only')}</strong>. {copy('Tus datos se conservan; paga el plan para reactivar.', 'Your data is preserved; pay the plan to reactivate.')}</>
          )}
        </div>

        {plan && plan.lines.length > 0 && (
          <ul className="divide-y divide-white/5 rounded-xl border border-white/10">
            {plan.lines.map((line) => (
              <li key={`${line.product}-${line.tier}`} className="flex items-center justify-between px-4 py-2 text-xs">
                <span className="text-zinc-300">
                  {line.product} <span className="text-zinc-500">· {line.tier}</span>
                </span>
                <span className="font-mono text-zinc-200">${line.priceUsd.toFixed(2)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-3">
        <h2 className="text-sm font-medium text-white">{copy('Pagar el plan (30 días)', 'Pay the plan (30 days)')}</h2>
        <SubscriptionCheckout
          tenantId={tenantId}
          amountUsd={plan?.amountUsd ?? 0}
          treasury={treasury.ok ? treasury.wallet : null}
        />
      </section>
    </div>
  );
}
