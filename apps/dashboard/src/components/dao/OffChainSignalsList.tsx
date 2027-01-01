'use client';

import useSWR from 'swr';
import { FileTextIcon } from 'lucide-react';

interface GovernanceEvent {
  id: number;
  title: string;
  description: string | null;
  type: string;
  status: string;
  startDate: string;
  createdAt: string;
}

const fetcher = (url: string) => fetch(url).then((res) => {
  if (!res.ok) throw new Error(`HTTP_${res.status}`);
  return res.json();
});

export function OffChainSignalsList({ projectId }: { projectId: number }) {
  const { data, isLoading } = useSWR<GovernanceEvent[]>(
    projectId ? `/api/governance-events?projectId=${projectId}` : null,
    fetcher,
  );
  const signals = (Array.isArray(data) ? data : []).filter((e) => e.type === 'off_chain_signal');

  if (isLoading) {
    return <div className="text-xs text-zinc-500 animate-pulse">Cargando señales off-chain...</div>;
  }
  if (signals.length === 0) return null;

  return (
    <div className="space-y-3">
      <h4 className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider flex items-center gap-2 px-1">
        <FileTextIcon className="w-3.5 h-3.5" /> Señales off-chain (sin costo de gas)
      </h4>
      {signals.map((signal) => (
        <div key={signal.id} className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-white">{signal.title}</h3>
            <span className="px-2 py-0.5 rounded border border-zinc-700 bg-zinc-950 text-zinc-400 text-[10px] uppercase">
              Señal · {signal.status}
            </span>
          </div>
          {signal.description ? (
            <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-zinc-400">{signal.description}</p>
          ) : null}
          <p className="mt-3 text-[10px] text-zinc-500">
            Registrada: {signal.startDate ? new Date(signal.startDate).toLocaleString('es-MX') : '—'} · No ejecuta transacciones on-chain.
          </p>
        </div>
      ))}
    </div>
  );
}
