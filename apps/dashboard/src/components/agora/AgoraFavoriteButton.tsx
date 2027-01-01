'use client';

import React, { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { isWebFavorite, toggleWebFavorite } from '@/components/agora/webFavorites';
import { useAgoraWeb } from '@/components/agora/AgoraWebProvider';

export function AgoraFavoriteButton({ slug, compact = false }: { slug: string; compact?: boolean }) {
  const { t } = useAgoraWeb();
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSaved(isWebFavorite(slug));
  }, [slug]);

  if (compact) {
    return (
      <button
        type="button"
        aria-label={saved ? t('Quitar de favoritos', 'Remove from favorites') : t('Guardar en favoritos', 'Save to favorites')}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setSaved(toggleWebFavorite(slug));
        }}
        className={`absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-xl border backdrop-blur transition ${
          saved ? 'border-[var(--ag-cyan-border)] bg-[var(--ag-cyan-soft)] text-[#0891B2]' : 'border-white/20 bg-black/30 text-white/80'
        }`}
      >
        <Star className={`h-3.5 w-3.5 ${saved ? 'fill-current' : ''}`} />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setSaved(toggleWebFavorite(slug))}
      className={`inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-[10px] font-black uppercase tracking-wider transition ${
        saved ? 'border-[var(--ag-cyan-border)] bg-[var(--ag-cyan-soft)] text-[var(--ag-cyan-text)]' : 'border-[var(--ag-border-strong)] bg-[var(--ag-surface)] text-[var(--ag-muted)] hover:border-[#18181B]'
      }`}
    >
      <Star className={`h-3.5 w-3.5 ${saved ? 'fill-current' : ''}`} />
      {saved ? t('GUARDADO EN FAVORITOS', 'SAVED TO FAVORITES') : t('GUARDAR EN FAVORITOS', 'SAVE TO FAVORITES')}
    </button>
  );
}
