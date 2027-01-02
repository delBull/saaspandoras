'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Bell, CheckCheck, Loader2, RefreshCw } from 'lucide-react';
import { useAgoraWeb } from '@/components/agora/AgoraWebProvider';

interface NotificationItem {
  id: string;
  category: string;
  type: string;
  title: string;
  body: string;
  deepLink: string | null;
  readAt: string | null;
  createdAt: string;
}

const CATEGORY_LABELS: Record<string, { es: string; en: string }> = {
  governance: { es: 'Gobernanza', en: 'Governance' },
  marketplace: { es: 'Marketplace', en: 'Marketplace' },
  wallet: { es: 'Wallet y PBOX', en: 'Wallet & PBOX' },
  rewards: { es: 'Recompensas', en: 'Rewards' },
  security: { es: 'Seguridad', en: 'Security' },
  legal: { es: 'Legal y términos', en: 'Legal & terms' },
};

function formatDate(value: string, language: 'es' | 'en'): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(language === 'en' ? 'en-US' : 'es-MX', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AgoraNotificationsClient() {
  const { t, language, authenticated } = useAgoraWeb();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch('/api/v1/me/notifications?limit=40', {
        cache: 'no-store',
        credentials: 'include',
      });
      if (res.status === 401) {
        setUnauthorized(true);
        setItems([]);
        setUnreadCount(0);
        setError(null);
        return;
      }
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.ok) throw new Error(body.message || body.error || `HTTP ${res.status}`);
      setUnauthorized(false);
      setItems(Array.isArray(body.items) ? body.items : []);
      setUnreadCount(Number(body.unreadCount || 0));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('No se pudieron cargar tus notificaciones.', 'Could not load notifications.'));
    } finally {
      if (!silent) setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function markAll() {
    if (busy || unreadCount === 0) return;
    setBusy(true);
    try {
      const res = await fetch('/api/v1/me/notifications/read-all', {
        method: 'POST',
        credentials: 'include',
      });
      if (res.ok) {
        setItems((prev) => prev.map((n) => (n.readAt ? n : { ...n, readAt: new Date().toISOString() })));
        setUnreadCount(0);
      }
    } finally {
      setBusy(false);
    }
  }

  async function openItem(item: NotificationItem) {
    if (!item.readAt) {
      try {
        const res = await fetch(`/api/v1/me/notifications/${encodeURIComponent(item.id)}/read`, {
          method: 'PATCH',
          credentials: 'include',
        });
        if (res.ok) {
          setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, readAt: new Date().toISOString() } : n)));
          setUnreadCount((c) => Math.max(0, c - 1));
        }
      } catch {
        // Navegamos aunque falle el marcado.
      }
    }
    if (item.deepLink) window.location.assign(item.deepLink);
  }

  const isLoggedOut = unauthorized || (!authenticated && !loading && items.length === 0);

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-[10px] font-black italic uppercase tracking-[0.18em] text-[var(--ag-subtle)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--ag-action-solid)]" />
            {t('TU BANDEJA', 'YOUR INBOX')}
          </p>
          <h1 className="text-4xl font-black italic uppercase leading-none tracking-tighter sm:text-5xl">
            {t('NOTIFICACIONES', 'NOTIFICATIONS')}
          </h1>
          <p className="text-xs text-[var(--ag-muted)]">
            {unreadCount > 0
              ? t(`${unreadCount} sin leer`, `${unreadCount} unread`)
              : t('Estás al día.', 'You are all caught up.')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load(true)}
            className="inline-flex h-10 items-center gap-2 rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface)] px-3 text-[10px] font-black uppercase tracking-wider text-[var(--ag-muted)]"
          >
            <RefreshCw className="h-3.5 w-3.5" /> {t('Actualizar', 'Refresh')}
          </button>
          <button
            type="button"
            onClick={() => void markAll()}
            disabled={busy || unreadCount === 0}
            className="inline-flex h-10 items-center gap-2 rounded-2xl bg-[#18181B] px-3 text-[10px] font-black uppercase tracking-wider text-white disabled:opacity-40"
          >
            <CheckCheck className="h-3.5 w-3.5" /> {t('Leer todo', 'Read all')}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-10 text-sm text-[var(--ag-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" /> {t('Cargando notificaciones…', 'Loading notifications…')}
        </div>
      ) : isLoggedOut ? (
        <div className="rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-10 text-center">
          <Bell className="mx-auto h-8 w-8 text-[var(--ag-subtle)]" />
          <h2 className="mt-3 text-xl font-black italic uppercase">
            {t('INICIA SESIÓN PARA VER TUS AVISOS', 'SIGN IN TO SEE YOUR ALERTS')}
          </h2>
          <p className="mt-1 text-xs text-[var(--ag-muted)]">
            {t('Las notificaciones de compras, gobernanza y PBOX viven en tu cuenta Agora.', 'Purchase, governance and PBOX notifications live in your Agora account.')}
          </p>
          <Link href="/auth?project=pandoras&origin=/marketplace/notifications" className="mt-5 inline-flex rounded-2xl bg-[#18181B] px-5 py-3 text-[10px] font-black uppercase tracking-wider text-white">
            {t('INICIAR SESIÓN', 'SIGN IN')}
          </Link>
        </div>
      ) : error ? (
        <div className="rounded-[2rem] border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          <div className="flex items-center gap-2"><AlertTriangle className="h-4 w-4" /> {error}</div>
          <button onClick={() => void load()} className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#18181B] px-4 py-2 text-[10px] font-bold text-white">
            <RefreshCw className="h-3.5 w-3.5" /> {t('REINTENTAR', 'RETRY')}
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-10 text-center">
          <Bell className="mx-auto h-8 w-8 text-[var(--ag-subtle)]" />
          <h2 className="mt-3 text-lg font-black italic uppercase">{t('SIN AVISOS POR AHORA', 'NO ALERTS YET')}</h2>
          <p className="mt-1 text-xs text-[var(--ag-muted)]">
            {t('Cuando adquieras artefactos, reclames PBOX o haya actividad en tus DAOs, lo verás aquí.', 'When you acquire artifacts, claim PBOX or your DAOs have activity, you will see it here.')}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const unread = !item.readAt;
            const category = CATEGORY_LABELS[item.category];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => void openItem(item)}
                className={`flex w-full items-start gap-3 rounded-[1.75rem] border p-4 text-left transition ${
                  unread
                    ? 'border-[var(--ag-cyan-border)] bg-[var(--ag-cyan-soft)]'
                    : 'border-[var(--ag-border)] bg-[var(--ag-surface)]'
                }`}
              >
                <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${unread ? 'bg-[var(--ag-surface)] text-[var(--ag-cyan-text)]' : 'bg-[var(--ag-surface-alt)] text-[var(--ag-muted)]'}`}>
                  <Bell className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[9px] font-black uppercase tracking-[0.14em] text-[var(--ag-cyan-text)]">
                      {category ? (language === 'en' ? category.en : category.es) : item.category}
                    </span>
                    <span className="text-[10px] text-[var(--ag-subtle)]">{formatDate(item.createdAt, language)}</span>
                  </span>
                  <span className="mt-1 block text-sm font-extrabold text-[var(--ag-text)]">{item.title}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-[var(--ag-muted)]">{item.body}</span>
                </span>
                {unread ? <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#20F2D5]" /> : null}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
