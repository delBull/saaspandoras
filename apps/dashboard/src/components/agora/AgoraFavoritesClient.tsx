'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import type { MarketplaceListingDto } from '@saasfly/shared/marketplace';
import { fetchMarketplaceListings } from '@saasfly/shared/marketplace';
import { MarketplaceListingCard } from '@/components/agora/MarketplaceListingCard';
import { useAgoraWeb } from '@/components/agora/AgoraWebProvider';
import { getWebFavorites } from '@/components/agora/webFavorites';

export function AgoraFavoritesClient() {
  const { t } = useAgoraWeb();
  const [items, setItems] = useState<MarketplaceListingDto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const favs = getWebFavorites();
    fetchMarketplaceListings()
      .then((data) => setItems((data.items || []).filter((item) => favs.includes(item.slug))))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      <div className="space-y-2 pb-6">
        <p className="text-[10px] font-black italic uppercase tracking-[0.18em] text-[var(--ag-subtle)]">{t('GUARDADOS', 'SAVED')}</p>
        <h1 className="text-4xl font-black italic uppercase leading-none tracking-tighter sm:text-5xl">{t('MIS FAVORITOS', 'MY FAVORITES')}</h1>
        <p className="text-sm text-[var(--ag-muted)]">{t('Fichas que guardaste en este dispositivo.', 'Listings you saved on this device.')}</p>
      </div>
      {loading ? (
        <div className="h-64 animate-pulse rounded-[2rem] border border-[var(--ag-border)] bg-[var(--ag-surface)]" />
      ) : items.length === 0 ? (
        <div className="rounded-[2.5rem] border border-dashed border-[var(--ag-border-strong)] p-10 text-center">
          <p className="text-sm font-black italic uppercase">{t('AÚN NO TIENES FAVORITOS', 'YOU HAVE NO FAVORITES YET')}</p>
          <p className="mt-2 text-xs text-[var(--ag-muted)]">
            {t('Abre una ficha del catálogo y toca la estrella para verla aquí.', 'Open a catalog listing and tap the star to see it here.')}
          </p>
          <Link href="/marketplace/catalog" className="mt-5 inline-flex rounded-2xl bg-[#18181B] px-5 py-3 text-[10px] font-black uppercase tracking-wider text-white">
            {t('EXPLORAR CATÁLOGO', 'EXPLORE CATALOG')}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => <MarketplaceListingCard key={item.id} listing={item} />)}
        </div>
      )}
    </div>
  );
}
