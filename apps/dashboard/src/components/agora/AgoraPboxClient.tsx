'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Coins,
  Loader2,
  RefreshCw,
  Wallet,
} from 'lucide-react';

interface PboxClaimRow {
  id: string;
  amount: number;
  status: string;
  txHash: string | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
  confirmedAt: string | null;
}

interface PboxSummary {
  ok: boolean;
  walletAddress: string;
  configured: boolean;
  balance: {
    totalEarned: number;
    reserved: number;
    claimed: number;
    available: number;
  };
  claims: PboxClaimRow[];
}

const STATUS_STYLE: Record<string, string> = {
  PENDING: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
  SUBMITTING: 'bg-sky-500/10 text-sky-300 border-sky-500/30',
  CONFIRMED: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
  FAILED: 'bg-red-500/10 text-red-300 border-red-500/30',
};

function short(addr: string | null | undefined, size = 6): string {
  if (!addr) return '—';
  if (addr.length <= size * 2 + 2) return addr;
  return `${addr.slice(0, size + 2)}…${addr.slice(-size)}`;
}

function fmtDate(value: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString();
}

export function AgoraPboxClient() {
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
      const res = await fetch('/api/v1/me/pbox/summary', { cache: 'no-store' });
      if (res.status === 401) {
        setUnauthorized(true);
        setSummary(null);
        setError(null);
        return;
      }
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.ok) {
        throw new Error(body.message || body.error || `HTTP ${res.status}`);
      }
      setUnauthorized(false);
      setSummary(body as PboxSummary);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar tu PBOX.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Mientras haya un claim activo, refrescar para reflejar la confirmación on-chain.
  const hasActiveClaim = Boolean(
    summary?.claims?.some((c) => c.status === 'PENDING' || c.status === 'SUBMITTING'),
  );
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
      const res = await fetch('/api/v1/me/pbox/claim', { method: 'POST' });
      const body = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setUnauthorized(true);
        return;
      }
      if (!res.ok) {
        setClaimError(body.message || body.error || `Error ${res.status}`);
        return;
      }
      setClaimMessage(body.message || 'Reclamo en cola; se confirma en background.');
      await load(true);
    } catch {
      setClaimError('Error de red al solicitar el reclamo.');
    } finally {
      setClaiming(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#050508] text-zinc-100">
      <header className="sticky top-0 z-20 border-b border-zinc-900/80 bg-[#050508]/90 backdrop-blur">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link href="/marketplace" className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white">
            <ArrowLeft className="w-4 h-4" />
            Volver al marketplace
          </Link>
          <span className="text-xs font-bold tracking-tight">
            Agora <span className="text-zinc-500 font-normal">— By Pandora&apos;s</span>
          </span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <section>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white flex items-center gap-2">
            <Coins className="w-6 h-6 text-emerald-400" />
            Mi PBOX
          </h1>
          <p className="text-sm text-zinc-400 mt-2 max-w-2xl leading-relaxed">
            Saldo de participación y reclamos de tu cuenta. PBOX es un token de utilidad: sirve para
            beneficios internos del ecosistema; no es una inversión, no promete rendimiento y no se
            redime por dinero fiat.
          </p>
        </section>

        {loading ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-8 flex items-center justify-center gap-2 text-zinc-400">
            <Loader2 className="w-4 h-4 animate-spin" />
            Cargando tu PBOX…
          </div>
        ) : unauthorized ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-8 text-center space-y-4">
            <Wallet className="w-8 h-8 text-zinc-500 mx-auto" />
            <div>
              <h2 className="text-sm font-bold text-white">Inicia sesión para ver tu PBOX</h2>
              <p className="text-xs text-zinc-400 mt-1">
                Tu saldo y reclamos se leen de tu sesión verificada de Agora.
              </p>
            </div>
            <Link
              href="/auth?project=pandoras&origin=/pbox"
              className="inline-flex items-center justify-center px-5 py-3 rounded-xl text-sm font-bold bg-emerald-500 text-zinc-950 hover:bg-emerald-400 transition"
            >
              Iniciar sesión
            </Link>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5 text-sm text-red-300 space-y-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              {error}
            </div>
            <button
              onClick={() => void load()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 border border-zinc-700 text-zinc-200 hover:bg-zinc-800"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reintentar
            </button>
          </div>
        ) : summary ? (
          <>
            {!summary.configured ? (
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                El minteo PBOX no está configurado en este entorno; puedes ver tu saldo, pero el
                reclamo no estará disponible hasta configurarlo.
              </div>
            ) : null}

            <section className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono">
                  <Wallet className="w-4 h-4 text-emerald-400" />
                  {short(summary.walletAddress, 8)}
                </div>
                <button
                  onClick={() => void load()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 border border-zinc-800 text-zinc-300 hover:bg-zinc-800"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refrescar
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">Disponible</div>
                  <div className="text-2xl font-extrabold text-emerald-300 mt-1">{summary.balance.available}</div>
                  <div className="text-[10px] text-zinc-500">PBOX para reclamar</div>
                </div>
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">Ganado</div>
                  <div className="text-2xl font-extrabold text-white mt-1">{summary.balance.totalEarned}</div>
                  <div className="text-[10px] text-zinc-500">total histórico</div>
                </div>
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">Reservado</div>
                  <div className="text-2xl font-extrabold text-amber-300 mt-1">{summary.balance.reserved}</div>
                  <div className="text-[10px] text-zinc-500">claim en curso</div>
                </div>
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">Reclamado</div>
                  <div className="text-2xl font-extrabold text-zinc-200 mt-1">{summary.balance.claimed}</div>
                  <div className="text-[10px] text-zinc-500">confirmado on-chain</div>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  onClick={() => void handleClaim()}
                  disabled={
                    claiming ||
                    !summary.configured ||
                    summary.balance.available <= 0 ||
                    hasActiveClaim
                  }
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold bg-emerald-500 text-zinc-950 hover:bg-emerald-400 transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {claiming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Coins className="w-4 h-4" />}
                  {hasActiveClaim
                    ? 'Reclamo en curso…'
                    : summary.balance.available > 0
                      ? `Reclamar ${summary.balance.available} PBOX`
                      : 'Sin PBOX disponible'}
                </button>
                <p className="text-[11px] text-zinc-500">
                  El reclamo reserva tu saldo y se procesa en segundo plano; se confirma sólo cuando
                  la transacción on-chain es exitosa. Aplican topes diarios por wallet.
                </p>
                {claimMessage ? (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    {claimMessage}
                  </div>
                ) : null}
                {claimError ? (
                  <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    {claimError}
                  </div>
                ) : null}
              </div>
            </section>

            <section className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 sm:p-6">
              <h2 className="text-sm font-bold text-white mb-3">Reclamos recientes</h2>
              {summary.claims.length === 0 ? (
                <p className="text-xs text-zinc-500">Aún no tienes reclamos registrados.</p>
              ) : (
                <div className="divide-y divide-zinc-900">
                  {summary.claims.map((claim) => (
                    <div key={claim.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-zinc-100">{claim.amount} PBOX</span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold ${
                            STATUS_STYLE[claim.status] ?? 'border-zinc-700 text-zinc-300'
                          }`}
                        >
                          {claim.status === 'PENDING' || claim.status === 'SUBMITTING' ? (
                            <Clock className="w-3 h-3" />
                          ) : claim.status === 'CONFIRMED' ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <AlertTriangle className="w-3 h-3" />
                          )}
                          {claim.status}
                        </span>
                      </div>
                      <div className="text-zinc-500 text-[11px] flex flex-col sm:items-end">
                        <span>{fmtDate(claim.createdAt)}</span>
                        {claim.txHash ? (
                          <span className="font-mono text-zinc-400">tx {short(claim.txHash, 6)}</span>
                        ) : null}
                        {claim.error ? <span className="text-red-300">{claim.error}</span> : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
