'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAgoraWeb } from '@/components/agora/AgoraWebProvider';

interface ActivityItem {
  eventType: string;
  listingSlug: string;
  title: string;
  channel: string;
  createdAt: string;
}

const EVENT_LABEL: Record<string, { es: string; en: string }> = {
  view: { es: 'Vista de ficha', en: 'Listing view' },
  click: { es: 'Clic a portal', en: 'Portal click' },
  lead: { es: 'Solicitud enviada', en: 'Request submitted' },
};

export function AgoraActivityClient() {
  const { t, language } = useAgoraWeb();
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/v1/marketplace/activity', { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.ok) throw new Error(data?.message || t('No se pudo cargar la actividad pública.', 'Could not load public activity.'));
        setItems(Array.isArray(data.items) ? data.items : []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : t('No se pudo cargar la actividad pública.', 'Could not load public activity.')))
      .finally(() => setLoading(false));
  }, [t]);

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      <div className="space-y-2 pb-6">
        <p className="text-[10px] font-black italic uppercase tracking-[0.18em] text-[var(--ag-subtle)]">{t('PROVENANCE PÚBLICA', 'PUBLIC PROVENANCE')}</p>
        <h1 className="text-4xl font-black italic uppercase leading-none tracking-tighter sm:text-5xl">{t('ACTIVIDAD', 'ACTIVITY')}</h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[var(--ag-muted)]">
          {t('Eventos públicos y anónimos de fichas publicadas en Agora. Sin datos personales.', 'Public, anonymous events from listings published on Agora. No personal data.')}
        </p>
      </div>
      {loading ? (
        <div className="h-40 animate-pulse rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)]" />
      ) : error ? (
        <div className="rounded-[2rem] border border-red-200 bg-red-50 p-6 text-sm text-red-700">{error}</div>
      ) : items.length === 0 ? (
        <div className="rounded-[2.5rem] border border-dashed border-[var(--ag-border-strong)] p-10 text-center text-sm text-[var(--ag-muted)]">
          {t('Aún no hay actividad pública registrada.', 'No public activity recorded yet.')}
        </div>
      ) : (
        <div className="divide-y divide-[var(--ag-border)] rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-2 shadow-sm sm:p-3">
          {items.map((item, index) => (
            <div key={`${item.createdAt}-${index}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 text-xs">
              <div className="min-w-0">
                <Link href={`/marketplace/${item.listingSlug}`} className="font-black italic uppercase tracking-tight hover:text-[var(--ag-action)]">
                  {item.title}
                </Link>
                <p className="mt-0.5 text-[10px] uppercase tracking-wide text-[var(--ag-subtle)]">
                  {language === 'en' ? EVENT_LABEL[item.eventType]?.en ?? item.eventType : EVENT_LABEL[item.eventType]?.es ?? item.eventType} · {item.channel}
                </p>
              </div>
              <span className="text-[10px] text-[var(--ag-subtle)]">
                {new Date(item.createdAt).toLocaleString(language === 'en' ? 'en-US' : 'es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
