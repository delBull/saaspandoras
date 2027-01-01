'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAgoraWeb } from '@/components/agora/AgoraWebProvider';

interface ReferralData {
  referralLink: string;
  stats: { totalReferrals: number; completedReferrals: number; pendingReferrals: number };
  recentReferrals: Array<{ id: number; referredWalletAddress: string; status: string; createdAt: string }>;
}

export function AgoraReferralsClient() {
  const { t, authenticated, language } = useAgoraWeb();
  const [data, setData] = useState<ReferralData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!authenticated) {
      setLoading(false);
      return;
    }
    fetch('/api/referrals/my', { credentials: 'include', cache: 'no-store' })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok || !body?.referralLink) throw new Error(body?.message || t('No se pudo cargar tu programa de referidos.', 'Could not load your referral program.'));
        setData(body);
      })
      .catch((err) => setError(err instanceof Error ? err.message : t('No se pudo cargar tu programa de referidos.', 'Could not load your referral program.')))
      .finally(() => setLoading(false));
  }, [authenticated, t]);

  if (!authenticated) {
    return (
      <div className="mx-auto max-w-3xl px-4 pb-16 pt-14 sm:px-6 lg:px-8">
        <div className="rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-8 text-center shadow-[0_24px_48px_-12px_rgba(0,0,0,0.06)]">
          <h1 className="text-3xl font-black italic uppercase tracking-tighter">{t('REFERIR AMIGOS', 'REFER FRIENDS')}</h1>
          <p className="mt-2 text-sm text-[var(--ag-muted)]">{t('Inicia sesión para obtener tu enlace de invitación.', 'Sign in to get your invite link.')}</p>
          <Link href="/auth?project=pandoras&origin=/marketplace/referrals" className="mt-5 inline-flex rounded-2xl bg-[#18181B] px-5 py-3 text-[10px] font-black uppercase tracking-wider text-white">
            {t('INICIAR SESIÓN', 'SIGN IN')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      <div className="space-y-2 pb-6">
        <p className="text-[10px] font-black italic uppercase tracking-[0.18em] text-[var(--ag-subtle)]">{t('INVITA AL ECOSISTEMA', 'INVITE TO THE ECOSYSTEM')}</p>
        <h1 className="text-4xl font-black italic uppercase leading-none tracking-tighter sm:text-5xl">{t('REFIERE AMIGOS', 'REFER FRIENDS')}</h1>
      </div>
      {loading ? (
        <div className="h-40 animate-pulse rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)]" />
      ) : error ? (
        <div className="rounded-[2rem] border border-red-200 bg-red-50 p-6 text-sm text-red-700">{error}</div>
      ) : data ? (
        <div className="space-y-5">
          <section className="rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-6 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.06)] sm:p-7">
            <p className="text-[10px] font-black italic uppercase tracking-[0.16em] text-[var(--ag-subtle)]">{t('TU ENLACE', 'YOUR LINK')}</p>
            <p className="mt-3 break-all rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] p-4 font-mono text-xs">{data.referralLink}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(data.referralLink);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="rounded-2xl bg-[#18181B] px-5 py-3 text-[10px] font-black uppercase tracking-wider text-white"
              >
                {copied ? t('COPIADO', 'COPIED') : t('COPIAR ENLACE', 'COPY LINK')}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (navigator.share) void navigator.share({ text: `${t('Únete a Agora by Pandora\'s', 'Join Agora by Pandora\'s')}: ${data.referralLink}` });
                }}
                className="rounded-2xl border border-[var(--ag-border-strong)] bg-[var(--ag-surface)] px-5 py-3 text-[10px] font-black uppercase tracking-wider"
              >
                {t('COMPARTIR', 'SHARE')}
              </button>
            </div>
          </section>
          <section className="grid grid-cols-3 gap-3 rounded-[2rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-5 shadow-sm">
            {[
              [t('Total', 'Total'), data.stats.totalReferrals],
              [t('Completados', 'Completed'), data.stats.completedReferrals],
              [t('Pendientes', 'Pending'), data.stats.pendingReferrals],
            ].map(([label, value]) => (
              <div key={String(label)} className="text-center">
                <p className="text-2xl font-black italic tracking-tight">{String(value)}</p>
                <p className="text-[9px] font-black uppercase tracking-wide text-[var(--ag-subtle)]">{String(label)}</p>
              </div>
            ))}
          </section>
          <section className="rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-6 shadow-sm">
            <p className="text-[10px] font-black italic uppercase tracking-[0.16em] text-[var(--ag-subtle)]">{t('INVITADOS RECIENTES', 'RECENT INVITEES')}</p>
            {data.recentReferrals.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--ag-muted)]">{t('Aún no tienes invitados registrados con tu enlace.', 'You have no invitees registered with your link yet.')}</p>
            ) : (
              <div className="mt-3 divide-y divide-[#F1F1F3]">
                {data.recentReferrals.map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                    <div>
                      <p className="font-mono font-semibold">{r.referredWalletAddress.slice(0, 6)}…{r.referredWalletAddress.slice(-4)}</p>
                      <p className="text-[10px] text-[var(--ag-subtle)]">{new Date(r.createdAt).toLocaleDateString(language === 'en' ? 'en-US' : 'es-MX')}</p>
                    </div>
                    <span className="rounded-lg border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] px-2.5 py-1 text-[9px] font-black uppercase tracking-wide text-[var(--ag-muted)]">{r.status}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
