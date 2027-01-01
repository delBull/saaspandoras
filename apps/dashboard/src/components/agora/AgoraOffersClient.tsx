'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, RefreshCw } from 'lucide-react';
import { useAgoraWeb } from '@/components/agora/AgoraWebProvider';

interface CatalogItem {
  id: string;
  slug: string;
  title: string;
  tagline: string | null;
  description: string;
  tenantName: string;
  tenantSlug: string;
  vertical: string;
  productNature: string;
  pricing: { amount: number | null; currency: string; formatted: string; isCustomQuote?: boolean };
  integration: { targetUrl: string | null; ctaLabel: string };
  verificationFlags: string[];
  evidence: { contractAddress?: string | null; chainId?: number | null; whitepaperUrl?: string | null };
}

const NATURE_ES: Record<string, string> = {
  FRACTIONAL_RIGHT: 'Participación fraccionada',
  MEMBERSHIP_PASS: 'Membresía',
  ACCESS_LICENSE: 'Licencia de acceso',
  B2B_SERVICE: 'Servicio B2B',
  PRODUCT_OFFER: 'Producto / oferta',
  UTILITY_TOKEN: 'Token de utilidad',
};
const NATURE_EN: Record<string, string> = {
  FRACTIONAL_RIGHT: 'Fractional participation',
  MEMBERSHIP_PASS: 'Membership',
  ACCESS_LICENSE: 'Access license',
  B2B_SERVICE: 'B2B service',
  PRODUCT_OFFER: 'Product / offer',
  UTILITY_TOKEN: 'Utility token',
};
const VERIFY_ES: Record<string, string> = {
  TENANT_AUTHENTICATED: 'Tenant verificado',
  LEGAL_STRUCTURE_REVIEWED: 'Estructura legal revisada',
  CRYPTOGRAPHICALLY_SEALED: 'Sellado on-chain',
  HERMES_CONCIERGE_ENABLED: 'Hermes disponible',
};
const VERIFY_EN: Record<string, string> = {
  TENANT_AUTHENTICATED: 'Verified tenant',
  LEGAL_STRUCTURE_REVIEWED: 'Legal structure reviewed',
  CRYPTOGRAPHICALLY_SEALED: 'On-chain sealed',
  HERMES_CONCIERGE_ENABLED: 'Hermes available',
};
const CHAIN_EXPLORER: Record<number, string> = {
  8453: 'https://basescan.org',
  84532: 'https://sepolia.basescan.org',
  11155111: 'https://sepolia.etherscan.io',
};

export function AgoraOffersClient() {
  const { t, language, formatPrice } = useAgoraWeb();
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/catalog', { cache: 'no-store', headers: { Accept: 'application/json' } });
      const data = (await res.json().catch(() => null)) as { success?: boolean; items?: CatalogItem[]; message?: string } | null;
      if (!res.ok || !data?.success || !Array.isArray(data.items)) {
        throw new Error(data?.message || t('Catálogo no disponible.', 'Catalog unavailable.'));
      }
      setItems(data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('No se pudieron cargar las oportunidades.', 'Could not load opportunities.'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load, reloadKey]);

  const opportunities = items.filter(
    (item) =>
      item.vertical === 'RWA_REAL_ESTATE' ||
      ['FRACTIONAL_RIGHT', 'MEMBERSHIP_PASS', 'PRODUCT_OFFER', 'ACCESS_LICENSE', 'UTILITY_TOKEN'].includes(item.productNature),
  );

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      <div className="space-y-2 pb-8">
        <p className="flex items-center gap-2 text-[10px] font-black italic uppercase tracking-[0.18em] text-[var(--ag-subtle)]">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--ag-action-solid)]" />
          {t('OFERTAS CURADAS', 'CURATED OFFERS')}
        </p>
        <h1 className="text-4xl font-black italic uppercase leading-none tracking-tighter sm:text-5xl">
          {t('OPORTUNIDADES', 'OPPORTUNITIES')}
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[var(--ag-muted)]">
          {t(
            'Ofertas y participaciones publicadas por tenants verificados. Revisa la ficha y su evidencia antes de decidir.',
            'Offers and participations published by verified tenants. Review each listing and its evidence before deciding.',
          )}
        </p>
      </div>

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-72 animate-pulse rounded-[2rem] border border-[var(--ag-border)] bg-[var(--ag-surface)]" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-[2rem] border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
          {error}
          <button onClick={() => setReloadKey((k) => k + 1)} className="mx-auto mt-3 flex items-center gap-1.5 rounded-full bg-[#18181B] px-4 py-2 text-[10px] font-bold text-white">
            <RefreshCw className="h-3.5 w-3.5" /> {t('Reintentar', 'Retry')}
          </button>
        </div>
      ) : opportunities.length === 0 ? (
        <div className="rounded-[2rem] border border-dashed border-[var(--ag-border-strong)] p-10 text-center text-sm text-[var(--ag-muted)]">
          {t('Aún no hay oportunidades publicadas.', 'No published opportunities yet.')}
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {opportunities.map((item) => {
            const chainBase = item.evidence.chainId ? CHAIN_EXPLORER[item.evidence.chainId] : undefined;
            const contractUrl = chainBase && item.evidence.contractAddress ? `${chainBase}/address/${item.evidence.contractAddress}` : null;
            return (
              <article key={item.id} className="flex flex-col gap-4 rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-6 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.06)] sm:p-7">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-black italic uppercase tracking-[0.16em] text-[var(--ag-action)]">{item.tenantName}</p>
                    <h2 className="mt-1 text-2xl font-black italic uppercase leading-tight tracking-tighter">{item.title}</h2>
                  </div>
                  <span className="shrink-0 rounded-xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] px-3 py-1.5 text-xs font-black italic">
                    {formatPrice(item.pricing)}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[var(--ag-muted)]">{item.tagline || item.description}</p>
                <div className="flex flex-wrap gap-1.5">
                  <span className="rounded-lg border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] px-2.5 py-1 text-[8px] font-black uppercase tracking-wide text-[var(--ag-muted)]">
                    {language === 'en' ? NATURE_EN[item.productNature] ?? item.productNature : NATURE_ES[item.productNature] ?? item.productNature}
                  </span>
                  {item.verificationFlags.map((flag) => (
                    <span key={flag} className="rounded-lg border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] px-2.5 py-1 text-[8px] font-black uppercase tracking-wide text-[var(--ag-muted)]">
                      {language === 'en' ? VERIFY_EN[flag] ?? flag : VERIFY_ES[flag] ?? flag}
                    </span>
                  ))}
                </div>
                <div className="flex flex-wrap gap-4 text-[10px] font-black uppercase tracking-wide text-[var(--ag-action)]">
                  {contractUrl ? (
                    <a href={contractUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                      {t('CONTRATO ON-CHAIN ↗', 'ON-CHAIN CONTRACT ↗')}
                    </a>
                  ) : null}
                  {item.evidence.whitepaperUrl ? (
                    <a href={item.evidence.whitepaperUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                      WHITEPAPER ↗
                    </a>
                  ) : null}
                </div>
                <div className="mt-auto flex flex-col gap-2 sm:flex-row">
                  <Link
                    href={`/marketplace/${item.slug}`}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#18181B] px-4 py-3 text-[10px] font-black uppercase tracking-wider text-white transition hover:bg-[#27272A]"
                  >
                    {t('VER FICHA Y SOLICITAR INFO', 'VIEW LISTING AND REQUEST INFO')}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                  {item.integration.targetUrl ? (
                    <a
                      href={item.integration.targetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center rounded-2xl border border-[var(--ag-border-strong)] bg-[var(--ag-surface-alt)] px-4 py-3 text-[10px] font-black uppercase tracking-wider text-[var(--ag-text)]"
                    >
                      {item.integration.ctaLabel}
                    </a>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
