'use client';

/**
 * 🔑 Bandeja de altas A2A (dentro de Nexus → Approvals)
 *
 * Antes el alta de un agente sólo se podía aprobar entrando al Developer Hub, así
 * que una solicitud podía quedarse días sin que nadie la viera. Aquí aparece junto
 * al resto de la gobernanza, con el secreto visible **una sola vez** al aprobar.
 *
 * Avisa a la app (`nexus:pending-changed`) para que el badge del sidebar se
 * actualice sin recargar.
 */
import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Loader2, PlugZap, ShieldAlert, X } from 'lucide-react';

interface RequestRow {
  id: string;
  agentId: string;
  name: string;
  walletAddress: string;
  capabilities: string[];
  requestedBy: string;
  createdAt: string;
}

function authHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const token = localStorage.getItem('pandoras_nexus_token') ?? localStorage.getItem('nexus_token');
  return token ? { 'x-nexus-token': token } : {};
}

function notifyBadge() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('nexus:pending-changed'));
  }
}

export function A2ARequestsInbox() {
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [secret, setSecret] = useState<{ agentId: string; value: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/nexus/agent/a2a', { cache: 'no-store', headers: authHeaders() });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setRows((data.pending ?? []) as RequestRow[]);
        setError(null);
      } else if (res.status === 403) {
        // No es admin: esta bandeja no le corresponde.
        setRows([]);
      } else {
        setError(data.error ?? 'No se pudo cargar la bandeja A2A.');
      }
    } catch {
      setError('Error de red al cargar la bandeja A2A.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (id: string, action: 'approve' | 'reject') => {
    setBusy(id);
    setError(null);
    try {
      const res = await fetch(`/api/nexus/agent/a2a/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.error ?? 'No se pudo resolver la solicitud.');
        return;
      }
      if (data.secret && data.agent?.agentId) {
        setSecret({ agentId: data.agent.agentId, value: data.secret });
      }
      setRows((prev) => prev.filter((row) => row.id !== id));
      notifyBadge();
    } catch {
      setError('Error de red al resolver la solicitud.');
    } finally {
      setBusy(null);
    }
  };

  const copySecret = async () => {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret.value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // copia manual
    }
  };

  if (loading) {
    return (
      <div className="p-4 rounded-xl border border-white/5 bg-[#0C0C10] flex items-center gap-2 text-xs text-zinc-400">
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Cargando altas de agente A2A…
      </div>
    );
  }

  // Sin pendientes y sin secreto pendiente de copiar: no ocupa espacio.
  if (rows.length === 0 && !secret && !error) return null;

  return (
    <div className="p-4 rounded-xl border border-sky-500/20 bg-sky-500/[0.04] space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-mono uppercase font-bold text-sky-300 flex items-center gap-1.5">
          <PlugZap className="w-3.5 h-3.5" /> Conectar agentes A2A
        </p>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded border border-sky-500/30 bg-sky-500/10 text-sky-300">
          {rows.length} pendiente{rows.length === 1 ? '' : 's'}
        </span>
      </div>

      {error && (
        <p className="text-[11px] text-rose-300 flex items-center gap-1.5">
          <ShieldAlert className="w-3.5 h-3.5" /> {error}
        </p>
      )}

      {secret && (
        <div className="p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 space-y-1.5">
          <p className="text-[11px] text-emerald-200 font-medium">
            Secreto de <span className="font-mono">{secret.agentId}</span> — se muestra UNA vez
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-[10px] font-mono break-all bg-black/50 border border-emerald-500/20 rounded p-2 text-emerald-200">
              {secret.value}
            </code>
            <button
              onClick={copySecret}
              className="p-1.5 rounded border border-emerald-500/30 text-emerald-200 hover:bg-emerald-500/10"
              aria-label="Copiar secreto"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
          <p className="text-[10px] text-emerald-300/80">
            Compártelo por canal seguro (no por chat abierto). Si se pierde: revocar el agente y crear otro.
          </p>
        </div>
      )}

      {rows.map((row) => (
        <div key={row.id} className="p-3 rounded-lg border border-white/10 bg-black/40 space-y-2">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <p className="text-sm text-white">
                <span className="font-mono">{row.agentId}</span>
                <span className="text-zinc-500"> · {row.name}</span>
              </p>
              <p className="text-[10px] text-zinc-500 font-mono break-all">
                {row.requestedBy} · wallet {row.walletAddress.slice(0, 10)}…{row.walletAddress.slice(-6)}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => decide(row.id, 'approve')}
                disabled={busy === row.id}
                className="px-2.5 py-1.5 text-[11px] rounded-lg border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10 disabled:opacity-40 flex items-center gap-1.5"
              >
                {busy === row.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                Aprobar
              </button>
              <button
                onClick={() => decide(row.id, 'reject')}
                disabled={busy === row.id}
                className="px-2.5 py-1.5 text-[11px] rounded-lg border border-rose-500/30 text-rose-300 hover:bg-rose-500/10 disabled:opacity-40 flex items-center gap-1.5"
              >
                <X className="w-3.5 h-3.5" /> Rechazar
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-1">
            {row.capabilities.map((capability) => (
              <span
                key={capability}
                className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-white/10 text-zinc-300"
              >
                {capability}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
