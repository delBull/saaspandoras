import React from 'react';
import { getNexusAuthContext } from '@saasfly/shared';
import { db } from '@saasfly/db';
import { sql } from '@saasfly/db-core';
import { AdminAccessGate } from '../../AdminAccessGate';

export const dynamic = 'force-dynamic';

/**
 * /admin/finance/media-usage
 *
 * Consumo de media por tenant, en el **portal de administración**
 * (admin.pandoras.finance). No es el portal del tenant ni Nexus: aquí sólo se
 * mide y se audita lo que cada tenant gastó.
 *
 * Fuente de verdad: `hermes_generation_attempts`, una fila por intento real de
 * generación (incluye fallos), más `hermes_tenant_credits` para el saldo.
 *
 * Honestidad de datos: si no hay intentos en la ventana, la tabla sale vacía y
 * se dice explícitamente. Nunca se rellena con ceros inventados ni se suma el
 * saldo precargado como si fuera consumo.
 */

interface TenantRow {
  tenant_id: string;
  completed: number;
  failed: number;
  seconds: number;
  raw: number;
  markup: number;
  charged: number;
  last_at: string | null;
}

interface ProviderRow {
  provider: string;
  attempts: number;
  seconds: number;
  raw: number;
  charged: number;
}

interface CreditRow {
  tenant_id: string;
  balance: number;
  reserved: number;
  spent: number;
  markup: number;
}

const money = (value: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 4 }).format(value || 0);

const minutes = (seconds: number) => `${(seconds / 60).toFixed(1)} min`;

export default async function MediaUsagePage() {
  const headers = await import('next/headers').then((m) => m.headers());
  const auth = await getNexusAuthContext(await headers);

  const canReview = auth.role === 'SUPER_ADMIN' || auth.role === 'ADMIN' || auth.role === 'ADMIN_OPERATIONS';
  if (!auth.isAuthenticated || !canReview) {
    return (
      <AdminAccessGate
        reason={
          auth.isAuthenticated
            ? `Tu cuenta con rol '${auth.role}' no puede ver consumo de tenants.`
            : 'Se requiere sesión de administrador de plataforma.'
        }
      />
    );
  }

  // Ventana de medición: 30 días. Se puede ampliar cuando haya histórico.
  const windowDays = 30;

  let tenantSlugs = new Set<string>();
  let tenants: TenantRow[] = [];
  let providers: ProviderRow[] = [];
  let credits: CreditRow[] = [];
  let unavailable: string | null = null;

  try {
    /**
     * Ámbito del gasto: `tenant` si el consumo está atribuido a un proyecto real
     * (S'Narai incluido: somos nosotros, pero se mide como tenant), `interno` si
     * es uso administrativo nuestro (pruebas, validaciones, demos).
     */
    const slugResult: any = await db.execute(sql`select slug from projects`);
    tenantSlugs = new Set(((slugResult?.rows ?? slugResult ?? []) as Array<{ slug: string }>).map((r) => r.slug));

    const tenantResult: any = await db.execute(sql`
      select a.tenant_id,
             count(*) filter (where a.status = 'COMPLETED')::int as completed,
             count(*) filter (where a.status = 'FAILED')::int as failed,
             coalesce(sum(a.compute_seconds), 0)::float as seconds,
             coalesce(sum(a.raw_cost_usd), 0)::float as raw,
             coalesce(sum(a.markup_cost_usd), 0)::float as markup,
             coalesce(sum(a.total_charged_usd), 0)::float as charged,
             max(a.created_at) as last_at
        from hermes_generation_attempts a
       where a.created_at >= now() - (${windowDays} || ' days')::interval
       group by a.tenant_id
       order by charged desc
    `);
    tenants = (tenantResult?.rows ?? tenantResult ?? []) as TenantRow[];

    const providerResult: any = await db.execute(sql`
      select a.provider,
             count(*)::int as attempts,
             coalesce(sum(a.compute_seconds), 0)::float as seconds,
             coalesce(sum(a.raw_cost_usd), 0)::float as raw,
             coalesce(sum(a.total_charged_usd), 0)::float as charged
        from hermes_generation_attempts a
       where a.created_at >= now() - (${windowDays} || ' days')::interval
       group by a.provider
       order by charged desc
    `);
    providers = (providerResult?.rows ?? providerResult ?? []) as ProviderRow[];

    const creditResult: any = await db.execute(sql`
      select tenant_id,
             coalesce(credit_balance_usd, 0)::float as balance,
             coalesce(reserved_balance_usd, 0)::float as reserved,
             coalesce(total_spent_usd, 0)::float as spent,
             coalesce(markup_percentage, 0)::int as markup
        from hermes_tenant_credits
       order by credit_balance_usd desc
    `);
    credits = (creditResult?.rows ?? creditResult ?? []) as CreditRow[];
  } catch (err: any) {
    // Sin base no se muestra una tabla vacía como si no hubiera gasto.
    unavailable = err?.message || 'consulta fallida';
  }

  const scopeOf = (tenantId: string) => (tenantSlugs.has(tenantId) ? 'tenant' : 'interno');
  const chargedByScope = tenants.reduce(
    (acc, row) => {
      const scope = scopeOf(row.tenant_id);
      acc[scope] += Number(row.charged || 0);
      return acc;
    },
    { tenant: 0, interno: 0 } as Record<'tenant' | 'interno', number>,
  );

  const totalCharged = tenants.reduce((sum, row) => sum + Number(row.charged || 0), 0);
  const totalRaw = tenants.reduce((sum, row) => sum + Number(row.raw || 0), 0);
  const totalMarkup = tenants.reduce((sum, row) => sum + Number(row.markup || 0), 0);
  const creditsByTenant = new Map(credits.map((c) => [c.tenant_id, c]));

  return (
    <div className="p-6 md:p-8 space-y-8 text-zinc-100">
      <header className="space-y-1">
        <p className="text-[10px] font-mono uppercase tracking-[0.3em] text-amber-400/80">Admin · Finanzas</p>
        <h1 className="text-2xl font-semibold">Consumo de media por tenant</h1>
        <p className="text-sm text-zinc-400">
          Últimos {windowDays} días. Una fila por intento real de generación (incluye fallos). El saldo del
          tenant se muestra aparte: no es consumo.
        </p>
      </header>

      {unavailable && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          No se pudo leer el consumo: {unavailable}. Los números de abajo no están disponibles, no son cero.
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-4">
        {[
          { label: 'Cobrado · tenants', value: money(chargedByScope.tenant) },
          { label: 'Cobrado · uso interno', value: money(chargedByScope.interno) },
          { label: 'Costo real de cómputo', value: money(totalRaw) },
          { label: 'Margen de plataforma', value: money(totalMarkup) },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-white/10 bg-black/40 p-4">
            <p className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">{card.label}</p>
            <p className="mt-1 text-xl font-semibold text-white">{card.value}</p>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-zinc-200">Por tenant</h2>
        {tenants.length === 0 ? (
          <p className="rounded-xl border border-white/10 bg-black/30 p-4 text-sm text-zinc-400">
            Sin consumo registrado en la ventana. Cuando se ejecute la primera generación por GPU aparecerá aquí.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-sm">
              <thead className="bg-white/[0.03] text-[10px] font-mono uppercase tracking-widest text-zinc-500">
                <tr>
                  <th className="px-4 py-2">Tenant</th>
                  <th className="px-4 py-2">Ámbito</th>
                  <th className="px-4 py-2">OK / fallidos</th>
                  <th className="px-4 py-2">Cómputo</th>
                  <th className="px-4 py-2">Costo real</th>
                  <th className="px-4 py-2">Margen</th>
                  <th className="px-4 py-2">Cobrado</th>
                  <th className="px-4 py-2">Saldo</th>
                  <th className="px-4 py-2">Último</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {tenants.map((row) => {
                  const credit = creditsByTenant.get(row.tenant_id);
                  return (
                    <tr key={row.tenant_id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-2 font-mono text-xs text-zinc-200">{row.tenant_id}</td>
                      <td className="px-4 py-2">
                        <span
                          className={
                            scopeOf(row.tenant_id) === 'tenant'
                              ? 'rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-mono uppercase text-sky-300'
                              : 'rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-mono uppercase text-amber-300'
                          }
                        >
                          {scopeOf(row.tenant_id)}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-zinc-300">
                        {row.completed} / <span className={row.failed > 0 ? 'text-amber-300' : 'text-zinc-500'}>{row.failed}</span>
                      </td>
                      <td className="px-4 py-2 text-zinc-400">{minutes(Number(row.seconds || 0))}</td>
                      <td className="px-4 py-2 text-zinc-300">{money(Number(row.raw || 0))}</td>
                      <td className="px-4 py-2 text-zinc-300">{money(Number(row.markup || 0))}</td>
                      <td className="px-4 py-2 font-medium text-white">{money(Number(row.charged || 0))}</td>
                      <td className="px-4 py-2 text-zinc-400">
                        {credit ? money(Number(credit.balance)) : '—'}
                        {credit && Number(credit.reserved) > 0 ? (
                          <span className="ml-1 text-[10px] text-amber-300">({money(Number(credit.reserved))} reservado)</span>
                        ) : null}
                      </td>
                      <td className="px-4 py-2 text-zinc-500">
                        {row.last_at ? new Date(row.last_at).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-zinc-200">Por motor</h2>
        {providers.length === 0 ? (
          <p className="rounded-xl border border-white/10 bg-black/30 p-4 text-sm text-zinc-400">
            Sin intentos por motor en la ventana.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-sm">
              <thead className="bg-white/[0.03] text-[10px] font-mono uppercase tracking-widest text-zinc-500">
                <tr>
                  <th className="px-4 py-2">Motor</th>
                  <th className="px-4 py-2">Intentos</th>
                  <th className="px-4 py-2">Cómputo</th>
                  <th className="px-4 py-2">Costo real</th>
                  <th className="px-4 py-2">Cobrado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {providers.map((row) => (
                  <tr key={row.provider}>
                    <td className="px-4 py-2 font-mono text-xs text-zinc-200">{row.provider}</td>
                    <td className="px-4 py-2 text-zinc-300">{row.attempts}</td>
                    <td className="px-4 py-2 text-zinc-400">{minutes(Number(row.seconds || 0))}</td>
                    <td className="px-4 py-2 text-zinc-300">{money(Number(row.raw || 0))}</td>
                    <td className="px-4 py-2 font-medium text-white">{money(Number(row.charged || 0))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="text-[11px] leading-relaxed text-zinc-500">
        El saldo de Runpod de la plataforma (uso interno y pruebas) no se reparte aquí: no es consumo de
        ningún tenant. Cada tenant recarga el suyo desde su portal y su gasto se descuenta de
        <code className="mx-1 text-zinc-400">hermes_tenant_credits</code>.
      </p>
    </div>
  );
}
