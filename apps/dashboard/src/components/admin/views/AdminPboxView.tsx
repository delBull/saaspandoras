'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  ExternalLink,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  Wallet,
} from 'lucide-react';

interface PboxClaimRow {
  id: string;
  userId: string;
  walletAddress: string;
  amount: number;
  status: string;
  txHash: string | null;
  explorerUrl: string | null;
  error: string | null;
  attempts: number;
  source: string;
  createdAt: string | null;
  updatedAt: string | null;
  submittedAt: string | null;
  confirmedAt: string | null;
  outbox: {
    id: string;
    status: string;
    attempts: number;
    lastError: string | null;
    processedAt: string | null;
    createdAt: string | null;
  } | null;
}

interface PboxClaimsResponse {
  ok: boolean;
  config: {
    configured: boolean;
    chainId: number | null;
    chainName: string | null;
    tokenAddress: string | null;
    explorerBaseUrl: string | null;
    missing: string[];
  };
  summary: {
    wallets: number;
    totalEarned: number;
    reserved: number;
    claimed: number;
    available: number;
    claims: Record<string, { count: number; amount: number }>;
    outbox: Record<string, number>;
    reconciliation: {
      reservedVsOpenClaimsDelta: number;
      claimedVsConfirmedClaimsDelta: number;
      openClaimsTotal: number;
      confirmedClaimsTotal: number;
      ok: boolean;
    };
    onChain:
      | {
          available: true;
          chainId: number;
          chainName: string;
          tokenAddress: string;
          totalSupplyPbox: string;
          workerAddress: string;
          workerBalanceEth: string;
        }
      | {
          available: false;
          reason: string;
          missing?: string[];
        };
  };
  claims: PboxClaimRow[];
}

const STATUS_STYLE: Record<string, string> = {
  PENDING: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
  SUBMITTING: 'bg-sky-500/10 text-sky-300 border-sky-500/30',
  CONFIRMED: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
  FAILED: 'bg-red-500/10 text-red-300 border-red-500/30',
};

const OUTBOX_STYLE: Record<string, string> = {
  pending: 'text-amber-300',
  processing: 'text-sky-300',
  processed: 'text-emerald-300',
  failed: 'text-red-300',
};

const STATUS_FILTERS = ['ALL', 'PENDING', 'SUBMITTING', 'CONFIRMED', 'FAILED'] as const;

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

export function AdminPboxView() {
  const [data, setData] = useState<PboxClaimsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<(typeof STATUS_FILTERS)[number]>('ALL');
  const [walletInput, setWalletInput] = useState('');
  const [walletFilter, setWalletFilter] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (status !== 'ALL') params.set('status', status);
      if (walletFilter) params.set('wallet', walletFilter);
      const qs = params.toString();
      const res = await fetch(`/api/admin/pbox/claims${qs ? `?${qs}` : ''}`, { cache: 'no-store' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
      setData(body as PboxClaimsResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar PBOX');
    } finally {
      setLoading(false);
    }
  }, [status, walletFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  async function requeue(claim: PboxClaimRow) {
    if (
      !window.confirm(
        `¿Reencolar el claim ${claim.id.slice(0, 8)}… de ${claim.amount} PBOX para ${short(claim.walletAddress)}? El worker sólo verificará/enviará si no hay tx activa.`,
      )
    ) {
      return;
    }
    setBusyId(claim.id);
    try {
      const res = await fetch('/api/admin/pbox/claims', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'requeue', claimId: claim.id }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(body.message || body.error || `Error ${res.status}`);
        return;
      }
      toast.success('Claim reencolado; el worker lo reconcilia en background.');
      await load();
    } catch {
      toast.error('Error de red');
    } finally {
      setBusyId(null);
    }
  }

  const summary = data?.summary;
  const config = data?.config;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Coins className="w-5 h-5 text-emerald-400" />
            PBOX · Claims &amp; conciliación
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            Ledger Core (fuente única), outbox de mints y estado on-chain. Sólo lectura salvo reintento de claims sin evento activo.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-800 text-zinc-200 hover:bg-zinc-700 disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            Refrescar
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          {error}
        </div>
      ) : null}

      {config ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
            <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">Red / contrato</div>
            {config.configured ? (
              <div className="mt-2 space-y-1 text-sm text-zinc-200">
                <div className="font-semibold">{config.chainName}</div>
                <a
                  href={config.explorerBaseUrl && config.tokenAddress ? `${config.explorerBaseUrl}/address/${config.tokenAddress}` : undefined}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 font-mono text-xs"
                >
                  {short(config.tokenAddress, 8)}
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            ) : (
              <div className="mt-2 text-sm text-red-300">
                PBOX no configurado (faltan: {config.missing.join(', ')})
              </div>
            )}
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
            <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">Ledger Core</div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
              <div><span className="text-zinc-500">Wallets:</span> <span className="text-white font-semibold">{summary?.wallets ?? 0}</span></div>
              <div><span className="text-zinc-500">Earned:</span> <span className="text-white font-semibold">{summary?.totalEarned ?? 0}</span></div>
              <div><span className="text-zinc-500">Reserved:</span> <span className="text-amber-300 font-semibold">{summary?.reserved ?? 0}</span></div>
              <div><span className="text-zinc-500">Claimed:</span> <span className="text-emerald-300 font-semibold">{summary?.claimed ?? 0}</span></div>
              <div className="col-span-2"><span className="text-zinc-500">Disponible:</span> <span className="text-white font-semibold">{summary?.available ?? 0} PBOX</span></div>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
            <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">On-chain (lectura RPC)</div>
            {summary?.onChain?.available ? (
              <div className="mt-2 space-y-1 text-sm">
                <div><span className="text-zinc-500">Total supply:</span> <span className="text-white font-semibold">{summary.onChain.totalSupplyPbox} PBOX</span></div>
                <div className="text-xs text-zinc-400 font-mono">worker {short(summary.onChain.workerAddress, 6)}</div>
                <div className="text-xs">
                  <span className="text-zinc-500">Gas worker:</span>{' '}
                  <span className={Number(summary.onChain.workerBalanceEth) < 0.002 ? 'text-red-300 font-semibold' : 'text-emerald-300 font-semibold'}>
                    {summary.onChain.workerBalanceEth} ETH
                  </span>
                </div>
              </div>
            ) : (
              <div className="mt-2 text-xs text-zinc-400">
                No disponible:{' '}
                {summary?.onChain && !summary.onChain.available
                  ? summary.onChain.reason
                  : 'sin lectura'}
                {summary?.onChain &&
                !summary.onChain.available &&
                summary.onChain.missing?.length
                  ? ` (${summary.onChain.missing.join(', ')})`
                  : ''}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {summary ? (
        <div
          className={`rounded-xl border p-4 flex flex-col gap-2 ${
            summary.reconciliation.ok
              ? 'border-emerald-500/30 bg-emerald-500/5'
              : 'border-amber-500/40 bg-amber-500/10'
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-semibold">
            {summary.reconciliation.ok ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span className="text-emerald-300">Conciliación ledger OK</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4 text-amber-300" />
                <span className="text-amber-200">Drift detectado en el ledger</span>
              </>
            )}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div><span className="text-zinc-500">Reserved vs open claims Δ:</span> <span className="text-zinc-200 font-semibold">{summary.reconciliation.reservedVsOpenClaimsDelta}</span></div>
            <div><span className="text-zinc-500">Claimed vs confirmed Δ:</span> <span className="text-zinc-200 font-semibold">{summary.reconciliation.claimedVsConfirmedClaimsDelta}</span></div>
            <div><span className="text-zinc-500">Open claims:</span> <span className="text-zinc-200 font-semibold">{summary.reconciliation.openClaimsTotal}</span></div>
            <div><span className="text-zinc-500">Confirmed claims:</span> <span className="text-zinc-200 font-semibold">{summary.reconciliation.confirmedClaimsTotal}</span></div>
          </div>
          <div className="flex flex-wrap gap-3 text-xs text-zinc-400">
            {Object.entries(summary.claims).map(([key, value]) => (
              <span key={key}>
                <span className={`inline-block px-1.5 py-0.5 rounded border mr-1 ${STATUS_STYLE[key] ?? 'border-zinc-700 text-zinc-300'}`}>{key}</span>
                {value.count} · {value.amount} PBOX
              </span>
            ))}
            <span>
              outbox: pending {summary.outbox.pending ?? 0} · processing {summary.outbox.processing ?? 0} · processed {summary.outbox.processed ?? 0} · failed {summary.outbox.failed ?? 0}
            </span>
          </div>
        </div>
      ) : null}

      <div className="rounded-xl border border-zinc-800 bg-zinc-900/60">
        <div className="p-4 border-b border-zinc-800 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((option) => (
              <button
                key={option}
                onClick={() => setStatus(option)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold border ${
                  status === option
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                    : 'bg-zinc-800/60 text-zinc-400 border-zinc-700 hover:text-zinc-200'
                }`}
              >
                {option === 'ALL' ? 'Todos' : option}
              </button>
            ))}
          </div>
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setWalletFilter(walletInput.trim());
            }}
          >
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={walletInput}
                onChange={(e) => setWalletInput(e.target.value)}
                placeholder="0x wallet..."
                className="pl-8 pr-2 py-1.5 rounded-lg bg-zinc-950 border border-zinc-700 text-xs text-zinc-200 w-64 font-mono"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
            >
              Filtrar
            </button>
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-zinc-500 border-b border-zinc-800">
                <th className="px-4 py-2.5 font-semibold">Claim</th>
                <th className="px-4 py-2.5 font-semibold">Wallet</th>
                <th className="px-4 py-2.5 font-semibold">Monto</th>
                <th className="px-4 py-2.5 font-semibold">Estado</th>
                <th className="px-4 py-2.5 font-semibold">Tx</th>
                <th className="px-4 py-2.5 font-semibold">Outbox</th>
                <th className="px-4 py-2.5 font-semibold">Error</th>
                <th className="px-4 py-2.5 font-semibold">Creado / confirmado</th>
                <th className="px-4 py-2.5 font-semibold text-right">Acción</th>
              </tr>
            </thead>
            <tbody>
              {data?.claims?.length ? (
                data.claims.map((claim) => {
                  const canRequeue =
                    (claim.status === 'PENDING' || claim.status === 'SUBMITTING') &&
                    !(claim.outbox && ['pending', 'processing'].includes(claim.outbox.status));
                  return (
                    <tr key={claim.id} className="border-b border-zinc-800/60 align-top">
                      <td className="px-4 py-3 font-mono text-zinc-400">
                        {claim.id.slice(0, 8)}…
                        <div className="text-[10px] text-zinc-600 mt-0.5">{claim.source}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-zinc-300">
                        <span className="inline-flex items-center gap-1">
                          <Wallet className="w-3 h-3 text-zinc-500" />
                          {short(claim.walletAddress, 5)}
                        </span>
                        <div className="text-[10px] text-zinc-600 mt-0.5">user {short(claim.userId, 4)}</div>
                      </td>
                      <td className="px-4 py-3 text-zinc-100 font-semibold">{claim.amount}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-block px-2 py-0.5 rounded border text-[10px] font-semibold ${STATUS_STYLE[claim.status] ?? 'border-zinc-700 text-zinc-300'}`}>
                          {claim.status}
                        </span>
                        {claim.attempts > 0 ? (
                          <div className="text-[10px] text-zinc-500 mt-1">intentos: {claim.attempts}</div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 font-mono">
                        {claim.txHash && claim.explorerUrl ? (
                          <a
                            href={claim.explorerUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200"
                          >
                            {short(claim.txHash, 5)}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-zinc-600">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {claim.outbox ? (
                          <>
                            <span className={`font-semibold ${OUTBOX_STYLE[claim.outbox.status] ?? 'text-zinc-300'}`}>
                              {claim.outbox.status}
                            </span>
                            <div className="text-[10px] text-zinc-600 mt-0.5">
                              intentos: {claim.outbox.attempts}
                            </div>
                          </>
                        ) : (
                          <span className="text-zinc-600">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-red-300/90 max-w-[220px] break-words">
                        {claim.error || claim.outbox?.lastError || '—'}
                      </td>
                      <td className="px-4 py-3 text-zinc-400 whitespace-nowrap">
                        <div>{fmtDate(claim.createdAt)}</div>
                        <div className="text-[10px] text-zinc-600 mt-0.5">{fmtDate(claim.confirmedAt)}</div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canRequeue ? (
                          <button
                            onClick={() => void requeue(claim)}
                            disabled={busyId === claim.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-sky-600/20 text-sky-300 border border-sky-500/30 hover:bg-sky-600/30 disabled:opacity-50"
                          >
                            {busyId === claim.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <RotateCcw className="w-3 h-3" />
                            )}
                            Reconciliar
                          </button>
                        ) : (
                          <span className="text-[10px] text-zinc-600">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-zinc-500">
                    {loading ? 'Cargando claims…' : 'Sin claims para el filtro actual.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
