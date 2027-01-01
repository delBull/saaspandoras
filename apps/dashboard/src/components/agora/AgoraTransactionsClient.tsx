'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAgoraWeb } from '@/components/agora/AgoraWebProvider';

interface Claim {
  id: string;
  amount: number;
  status: string;
  txHash: string | null;
  createdAt: string;
}

const STATUS: Record<string, { es: string; en: string; cls: string }> = {
  PENDING: { es: 'En cola', en: 'Queued', cls: 'border-amber-200 bg-amber-50 text-amber-700' },
  SUBMITTING: { es: 'Confirmando', en: 'Confirming', cls: 'border-sky-200 bg-sky-50 text-sky-700' },
  CONFIRMED: { es: 'Confirmado', en: 'Confirmed', cls: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  FAILED: { es: 'Falló', en: 'Failed', cls: 'border-red-200 bg-red-50 text-red-700' },
};

export function AgoraTransactionsClient() {
  const { t, authenticated, language } = useAgoraWeb();
  const [summary, setSummary] = useState<{ balance: { totalEarned: number; reserved: number; claimed: number; available: number }; claims: Claim[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authenticated) {
      setLoading(false);
      return;
    }
    fetch('/api/v1/me/pbox/summary', { credentials: 'include', cache: 'no-store' })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok || !body?.ok) throw new Error(body?.message || t('No se pudo cargar tu historial.', 'Could not load your history.'));
        setSummary({ balance: body.balance, claims: Array.isArray(body.claims) ? body.claims : [] });
      })
      .catch((err) => setError(err instanceof Error ? err.message : t('No se pudo cargar tu historial.', 'Could not load your history.')))
      .finally(() => setLoading(false));
  }, [authenticated, t]);

  if (!authenticated) {
    return (
      <div className="mx-auto max-w-3xl px-4 pb-16 pt-14 sm:px-6 lg:px-8">
        <div className="rounded-[2.5rem] border border-[#F1F1F3] bg-white p-8 text-center shadow-sm">
          <h1 className="text-3xl font-black italic uppercase tracking-tighter">{t('HISTORIAL DE TRANSACCIONES', 'TRANSACTION HISTORY')}</h1>
          <Link href="/auth?project=pandoras&origin=/marketplace/transactions" className="mt-5 inline-flex rounded-2xl bg-[#18181B] px-5 py-3 text-[10px] font-black uppercase tracking-wider text-white">
            {t('INICIAR SESIÓN', 'SIGN IN')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      <div className="space-y-2 pb-6">
        <p className="text-[10px] font-black italic uppercase tracking-[0.18em] text-[#A1A1AA]">{t('MOVIMIENTOS VERIFICADOS', 'VERIFIED MOVEMENTS')}</p>
        <h1 className="text-4xl font-black italic uppercase leading-none tracking-tighter sm:text-5xl">{t('HISTORIAL DE TRANSACCIONES', 'TRANSACTION HISTORY')}</h1>
      </div>
      {loading ? (
        <div className="h-40 animate-pulse rounded-[2.5rem] border border-[#F1F1F3] bg-white" />
      ) : error ? (
        <div className="rounded-[2rem] border border-red-200 bg-red-50 p-6 text-sm text-red-700">{error}</div>
      ) : summary ? (
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-3 rounded-[2rem] border border-[#F1F1F3] bg-white p-5 shadow-sm">
            {[
              [t('Ganado', 'Earned'), summary.balance.totalEarned],
              [t('En proceso', 'Pending'), summary.balance.reserved],
              [t('Reclamado', 'Claimed'), summary.balance.claimed],
            ].map(([label, value]) => (
              <div key={String(label)} className="text-center">
                <p className="text-2xl font-black italic tracking-tight">{String(value)}</p>
                <p className="text-[9px] font-black uppercase tracking-wide text-[#A1A1AA]">{String(label)}</p>
              </div>
            ))}
          </div>
          <section className="rounded-[2.5rem] border border-[#F1F1F3] bg-white p-5 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.06)] sm:p-6">
            {summary.claims.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#71717A]">{t('Aún no tienes reclamos registrados.', 'You have no claims recorded yet.')}</p>
            ) : (
              <div className="divide-y divide-[#F1F1F3]">
                {summary.claims.map((claim) => {
                  const s = STATUS[claim.status] ?? { es: claim.status, en: claim.status, cls: 'border-[#F1F1F3] bg-[#F7F7F8] text-[#71717A]' };
                  return (
                    <div key={claim.id} className="flex flex-wrap items-center justify-between gap-3 py-4 text-xs">
                      <div>
                        <p className="font-black italic tracking-tight">{claim.amount} PBOX</p>
                        <p className="mt-0.5 text-[10px] text-[#A1A1AA]">{new Date(claim.createdAt).toLocaleDateString(language === 'en' ? 'en-US' : 'es-MX', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        {claim.txHash ? (
                          <a href={`https://basescan.org/tx/${claim.txHash}`} target="_blank" rel="noopener noreferrer" className="font-mono text-[10px] text-[#06B6D4] hover:underline">
                            tx {claim.txHash.slice(0, 10)}…{claim.txHash.slice(-6)}
                          </a>
                        ) : null}
                        <span className={`rounded-lg border px-2.5 py-1 text-[9px] font-black uppercase tracking-wide ${s.cls}`}>{t(s.es, s.en)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
