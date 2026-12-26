import React from 'react';
import Link from 'next/link';
import {
  getProductEntryPath,
  normalizeProductKey,
  productDisplayName,
  type ProvisionableProduct,
} from '@saasfly/shared';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';
import { pickPortalCopy } from '@/lib/i18n/portal';

/**
 * Tira de productos del tenant en el hub (overview).
 *
 * Sólo NAVEGA: muestra los productos realmente instalados y enlaza a su entrada.
 * No reimplementa el hub rico (`EcosystemHubClient`, hoy huérfano) ni el
 * sidebar: reutiliza el catálogo canónico para nombre y ruta.
 */

const PRODUCT_BLURB: Record<ProvisionableProduct, { es: string; en: string }> = {
  HERMES: { es: 'Agentes, conocimiento y operación diaria.', en: 'Agents, knowledge and daily operations.' },
  GROWTH_OS: { es: 'Campañas, audiencias y contenido.', en: 'Campaigns, audiences and content.' },
  TOKENIZATION: { es: 'RWA: activos tokenizados, gobernanza y tesorería.', en: 'RWA: tokenized assets, governance and treasury.' },
  MEDIA_CO: { es: 'Producción y distribución de contenido.', en: 'Content production and distribution.' },
};

export async function ProductEntryStrip({
  organizationSlug,
  installedProducts,
  activeProduct,
}: {
  organizationSlug: string;
  installedProducts?: string[];
  activeProduct?: string | null;
}) {
  const locale = await resolvePortalLocale(organizationSlug);
  const products = Array.from(
    new Set(
      (installedProducts ?? [])
        .map((p) => normalizeProductKey(p))
        .filter((p): p is ProvisionableProduct => Boolean(p))
    )
  );

  if (products.length === 0) return null;

  const activeKey = normalizeProductKey(activeProduct ?? null);

  return (
    <section aria-label="Tus productos" className="mb-6">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-[11px] uppercase tracking-[0.14em] text-zinc-400">{pickPortalCopy(locale, 'Tus productos', 'Your products')}</h2>
        <span className="text-[11px] text-zinc-400">{pickPortalCopy(locale, `${products.length} instalado(s)`, `${products.length} installed`)}</span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((product) => {
          const isActive = activeKey === product;
          return (
            <Link
              key={product}
              href={getProductEntryPath(product, organizationSlug)}
              className={`group rounded-2xl border p-4 transition-colors ${
                isActive
                  ? 'border-emerald-400/30 bg-emerald-400/[0.06] hover:bg-emerald-400/[0.1]'
                  : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.05]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-white">{productDisplayName(product)}</p>
                {isActive && (
                  <span className="shrink-0 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[10px] uppercase tracking-wide text-emerald-300">
                    Activo
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">{pickPortalCopy(locale, PRODUCT_BLURB[product].es, PRODUCT_BLURB[product].en)}</p>
              <p className="mt-3 text-[11px] text-zinc-400 group-hover:text-zinc-200">
                {pickPortalCopy(locale, 'Entrar →', 'Open →')}
              </p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
