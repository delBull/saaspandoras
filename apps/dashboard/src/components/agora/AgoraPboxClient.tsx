'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Clock, Coins, Loader2, RefreshCw, Wallet } from 'lucide-react';
import { useAgoraWeb } from '@/components/agora/AgoraWebProvider';

interface PboxClaimRow {
  id: string;
  amount: number;
  status: string;
  txHash: string | null;
  error: string | null;
  createdAt: string;
}
interface PboxSummary {
  ok: boolean;
  walletAddress: string;
  configured: boolean;
  balance: { totalEarned: number; reserved: number; claimed: number; available: number };
  claims: PboxClaimRow[];
}

const STATUS_STYLE: Record<string, string> = {
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  SUBMITTING: 'bg-sky-50 text-sky-700 border-sky-200',
  CONFIRMED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  FAILED: 'bg-red-50 text-red-700 border-red-200',
};
const STATUS_ES: Record<string, string> = { PENDING: 'En cola', SUBMITTING: 'Confirmando', CONFIRMED: 'Confirmado', FAILED: 'Falló' };
const STATUS_EN: Record<string, string> = { PENDING: 'Queued', SUBMITTING: 'Confirming', CONFIRMED: 'Confirmed', FAILED: 'Failed' };

function short(addr: string | null | undefined, size = 6): string {
  if (!addr) return '—';
  return addr.length <= size * 2 + 2 ? addr : `${addr.slice(0, size + 2)}…${addr.slice(-size)}`;
}

export function AgoraPboxClient() {
  const { t, language, authenticated } = useAgoraWeb();
  const [summary, setSummary] = useState<PboxSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [claimMessage, setClaimMessage] = useState<string | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch('/api/v1/me/pbox/summary', { cache: 'no-store', credentials: 'include' });
      if (res.status === 401) {
        setUnauthorized(true);
        setSummary(null);
        setError(null);
        return;
      }
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.ok) throw new Error(body.message || body.error || `HTTP ${res.status}`);
      setUnauthorized(false);
      setSummary(body as PboxSummary);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('No se pudo cargar tu PBOX.', 'Could not load your PBOX.'));
    } finally {
      if (!silent) setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const hasActiveClaim = Boolean(summary?.claims?.some((c) => c.status === 'PENDING' || c.status === 'SUBMITTING'));
  useEffect(() => {
    if (!hasActiveClaim) return;
    const timer = setInterval(() => void load(true), 15_000);
    return () => clearInterval(timer);
  }, [hasActiveClaim, load]);

  async function handleClaim() {
    if (claiming) return;
    setClaiming(true);
    setClaimError(null);
    setClaimMessage(null);
    try {
      const res = await fetch('/api/v1/me/pbox/claim', { method: 'POST', credentials: 'include' });
      const body = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setUnauthorized(true);
        return;
      }
      if (!res.ok) {
        setClaimError(body.message || body.error || `Error ${res.status}`);
        return;
      }
      setClaimMessage(body.message || t('Reclamo en cola; se confirma en segundo plano.', 'Claim queued; it will be confirmed in the background.'));
      await load(true);
    } catch {
      setClaimError(t('Error de red al solicitar el reclamo.', 'Network error requesting the claim.'));
    } finally {
      setClaiming(false);
    }
  }

  const isLoggedOut = unauthorized || (!authenticated && !loading && !summary);

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      <div className="space-y-2 pb-6">
        <p className="flex items-center gap-2 text-[10px] font-black italic uppercase tracking-[0.18em] text-[var(--ag-subtle)]">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--ag-action-solid)]" />
          {t('TOKEN DE UTILIDAD', 'UTILITY TOKEN')}
        </p>
        <h1 className="text-4xl font-black italic uppercase leading-none tracking-tighter sm:text-5xl">
          {t('MI PBOX', 'MY PBOX')}
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[var(--ag-muted)]">
          {t(
            'Saldo de participación y reclamos de tu cuenta. PBOX es un token de utilidad: sirve para beneficios internos del ecosistema; no es una inversión, no promete rendimiento y no se redime por dinero fiat.',
            'Participation balance and claims for your account. PBOX is a utility token for internal ecosystem benefits; it is not an investment, does not promise returns and cannot be redeemed for fiat money.',
          )}
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-10 text-sm text-[var(--ag-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" /> {t('Cargando tu PBOX…', 'Loading your PBOX…')}
        </div>
      ) : isLoggedOut ? (
        <div className="rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-10 text-center shadow-[0_24px_48px_-12px_rgba(0,0,0,0.06)]">
          <Wallet className="mx-auto h-8 w-8 text-[var(--ag-subtle)]" />
          <h2 className="mt-3 text-xl font-black italic uppercase">{t('INICIA SESIÓN PARA VER TU PBOX', 'SIGN IN TO SEE YOUR PBOX')}</h2>
          <p className="mt-1 text-xs text-[var(--ag-muted)]">{t('Tu saldo y reclamos se leen de tu sesión verificada de Agora.', 'Your balance and claims are read from your verified Agora session.')}</p>
          <Link href="/auth?project=pandoras&origin=/marketplace/wallet" className="mt-5 inline-flex rounded-2xl bg-[#18181B] px-5 py-3 text-[10px] font-black uppercase tracking-wider text-white">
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
      ) : summary ? (
        <div className="space-y-5">
          {!summary.configured ? (
            <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {t('El minteo PBOX no está configurado en este entorno; puedes ver tu saldo, pero el reclamo no estará disponible.', 'PBOX minting is not configured in this environment; you can see your balance, but claiming is unavailable.')}
            </div>
          ) : null}

          <section className="relative overflow-hidden rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-6 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.06)] sm:p-8">
            <span className="pointer-events-none absolute -right-14 -top-16 h-52 w-52 rounded-full bg-[#5B5BFF]/10 blur-2xl" />
            <div className="relative flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[10px] font-black italic uppercase tracking-[0.16em] text-[var(--ag-muted)]">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#18181B] text-white"><Wallet className="h-3.5 w-3.5" /></span>
                {t('BÓVEDA PBOX', 'PBOX VAULT')}
              </div>
              <button onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ag-border-strong)] bg-[var(--ag-surface)] px-3 py-2 text-[10px] font-semibold text-[var(--ag-muted)] hover:border-[#18181B]">
                <RefreshCw className="h-3.5 w-3.5" /> {t('Refrescar', 'Refresh')}
              </button>
            </div>
            <div className="relative mt-5 flex items-baseline gap-2">
              <span className="text-6xl font-black italic leading-none tracking-tighter">{summary.balance.available}</span>
              <span className="text-xs font-black italic uppercase tracking-widest text-[var(--ag-action)]">PBOX</span>
            </div>
            <p className="relative mt-1 text-[11px] text-[var(--ag-subtle)]">
              {t('Token de utilidad · sin valor monetario garantizado', 'Utility token · no guaranteed monetary value')}
            </p>
            <p className="relative mt-2 font-mono text-[10px] text-[var(--ag-muted)]">{short(summary.walletAddress, 8)}</p>

            <div className="relative mt-6 grid grid-cols-3 gap-3">
              {[
                [t('Ganado', 'Earned'), summary.balance.totalEarned],
                [t('En proceso', 'Pending'), summary.balance.reserved],
                [t('Reclamado', 'Claimed'), summary.balance.claimed],
              ].map(([label, value]) => (
                <div key={String(label)} className="rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] p-4 text-center">
                  <p className="text-xl font-black italic tracking-tight">{String(value)}</p>
                  <p className="text-[8px] font-black uppercase tracking-wide text-[var(--ag-subtle)]">{String(label)}</p>
                </div>
              ))}
            </div>

            <button
              onClick={() => void handleClaim()}
              disabled={claiming || !summary.configured || summary.balance.available <= 0 || hasActiveClaim}
              className="relative mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#18181B] px-5 py-4 text-[10px] font-black uppercase tracking-wider text-white transition hover:bg-[#27272A] disabled:opacity-40"
            >
              {claiming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Coins className="h-4 w-4" />}
              {hasActiveClaim
                ? t('RECLAMO EN CURSO…', 'CLAIM IN PROGRESS…')
                : summary.balance.available > 0
                  ? t(`RECLAMAR ${summary.balance.available} PBOX`, `CLAIM ${summary.balance.available} PBOX`)
                  : t('SIN PBOX DISPONIBLE', 'NO PBOX AVAILABLE')}
            </button>
            <p className="relative mt-2 text-[10px] leading-relaxed text-[var(--ag-subtle)]">
              {t(
                'El reclamo reserva tu saldo y se procesa en segundo plano; se confirma sólo cuando la transacción on-chain es exitosa. Aplican topes diarios por wallet.',
                'The claim reserves your balance and is processed in the background; it is confirmed only when the on-chain transaction succeeds. Daily caps per wallet apply.',
              )}
            </p>
            {claimMessage ? (
              <div className="relative mt-3 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0" /> {claimMessage}
              </div>
            ) : null}
            {claimError ? (
              <div className="relative mt-3 flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                <AlertTriangle className="h-4 w-4 shrink-0" /> {claimError}
              </div>
            ) : null}
          </section>

          <section className="rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-black italic uppercase tracking-[0.16em] text-[var(--ag-muted)]">{t('RECLAMOS RECIENTES', 'RECENT CLAIMS')}</h2>
              <Link href="/marketplace/transactions" className="text-[10px] font-black uppercase tracking-wider text-[var(--ag-action)]">{t('VER HISTORIAL', 'VIEW HISTORY')}</Link>
            </div>
            {summary.claims.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--ag-muted)]">{t('Aún no tienes reclamos registrados.', 'You have no claims recorded yet.')}</p>
            ) : (
              <div className="mt-3 divide-y divide-[#F1F1F3]">
                {summary.claims.slice(0, 5).map((claim) => (
                  <div key={claim.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-black italic">{claim.amount} PBOX</span>
                      <span className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[9px] font-black uppercase tracking-wide ${STATUS_STYLE[claim.status] ?? 'border-[var(--ag-border)] text-[var(--ag-muted)]'}`}>
                        {claim.status === 'PENDING' || claim.status === 'SUBMITTING' ? <Clock className="h-3 w-3" /> : claim.status === 'CONFIRMED' ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                        {language === 'en' ? STATUS_EN[claim.status] ?? claim.status : STATUS_ES[claim.status] ?? claim.status}
                      </span>
                    </div>
                    <span className="text-[10px] text-[var(--ag-subtle)]">{new Date(claim.createdAt).toLocaleDateString(language === 'en' ? 'en-US' : 'es-MX')}</span>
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
