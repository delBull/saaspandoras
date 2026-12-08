'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';

export type ContentItem = {
  id: string;
  series: string;
  label: string;
  kind: string;
  scheduledAt: string;
  approved: boolean;
  approvedBy: string | null;
};

type Platform = 'ig' | 'x';

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString('es-MX', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Mexico_City',
  });

const fmtDay = (iso: string) =>
  new Date(iso).toLocaleDateString('es-MX', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    timeZone: 'America/Mexico_City',
  });

export default function ContentApprovalClient({
  org,
  ig,
  x,
}: {
  org: string;
  ig: ContentItem[];
  x: ContentItem[];
}) {
  const router = useRouter();
  const [platform, setPlatform] = useState<Platform>(ig.length ? 'ig' : 'x');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [note, setNote] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'idle' | 'ok' | 'error'; message?: string }>({
    kind: 'idle',
  });
  const [pending, startTransition] = useTransition();

  const items = platform === 'ig' ? ig : x;

  const byDay = useMemo(() => {
    const groups = new Map<string, ContentItem[]>();
    for (const item of items) {
      const day = fmtDay(item.scheduledAt);
      const list = groups.get(day) ?? [];
      list.push(item);
      groups.set(day, list);
    }
    return [...groups.entries()];
  }, [items]);

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setFeedback({ kind: 'idle' });
  };

  const selectAllPending = () => {
    setSelected(new Set(items.filter((item) => !item.approved).map((item) => item.id)));
    setFeedback({ kind: 'idle' });
  };

  const decide = (decision: 'APPROVE' | 'REJECT') => {
    if (!selected.size) return;
    startTransition(async () => {
      try {
        const response = await fetch('/api/v1/admin/content/approve-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ org, platform, decision, ids: [...selected], note }),
        });
        const payload = (await response.json()) as { ok?: boolean; updated?: number; error?: string };
        if (!response.ok || !payload.ok) {
          setFeedback({ kind: 'error', message: payload.error ?? `HTTP ${response.status}` });
          return;
        }
        setFeedback({
          kind: 'ok',
          message: `${payload.updated ?? 0} piezas ${decision === 'APPROVE' ? 'aprobadas' : 'rechazadas'}.`,
        });
        setSelected(new Set());
        setNote('');
        router.refresh();
      } catch (error) {
        setFeedback({
          kind: 'error',
          message: error instanceof Error ? error.message : 'Error de red',
        });
      }
    });
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setPlatform('ig');
            setSelected(new Set());
          }}
          className={`rounded-xl px-4 py-2 text-xs font-semibold border transition ${
            platform === 'ig'
              ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
              : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:border-white/20'
          }`}
        >
          Instagram · {ig.length}
        </button>
        <button
          type="button"
          onClick={() => {
            setPlatform('x');
            setSelected(new Set());
          }}
          className={`rounded-xl px-4 py-2 text-xs font-semibold border transition ${
            platform === 'x'
              ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
              : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:border-white/20'
          }`}
        >
          X · {x.length}
        </button>

        <span className="flex-1" />

        <button
          type="button"
          onClick={selectAllPending}
          className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-xs text-zinc-300 hover:border-white/20"
        >
          Seleccionar lo no aprobado
        </button>
      </div>

      <div className="rounded-3xl border border-white/10 bg-white/[0.02] divide-y divide-white/5">
        {byDay.length === 0 && (
          <p className="p-8 text-center text-sm text-zinc-500">No hay piezas pendientes en esta plataforma.</p>
        )}

        {byDay.map(([day, list]) => (
          <div key={day} className="p-4 space-y-2">
            <p className="text-[10px] font-bold tracking-wider text-zinc-500 uppercase font-mono">{day}</p>
            {list.map((item) => {
              const checked = selected.has(item.id);
              return (
                <label
                  key={item.id}
                  className={`flex items-start gap-3 rounded-2xl border p-3 cursor-pointer transition ${
                    checked
                      ? 'border-amber-400/40 bg-amber-500/[0.06]'
                      : 'border-white/5 bg-black/20 hover:border-white/15'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(item.id)}
                    className="mt-1 accent-amber-400"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-mono uppercase text-zinc-500">{item.kind}</span>
                      <span className="text-[10px] font-mono text-zinc-600">{item.series}</span>
                      {item.approved ? (
                        <span className="text-[10px] text-emerald-400 font-mono">
                          aprobada{item.approvedBy ? ` · ${item.approvedBy}` : ''}
                        </span>
                      ) : (
                        <span className="text-[10px] text-amber-400 font-mono">sin aprobar</span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-200 mt-1 line-clamp-2">{item.label}</p>
                    <p className="text-[10px] text-zinc-600 font-mono mt-1">{fmtDate(item.scheduledAt)}</p>
                  </div>
                </label>
              );
            })}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          value={note}
          maxLength={280}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Nota del lote (queda en auditoría)"
          className="flex-1 min-w-[220px] rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-amber-400/40"
        />
        <button
          type="button"
          onClick={() => decide('APPROVE')}
          disabled={pending || selected.size === 0}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/15 border border-emerald-400/30 px-4 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 transition disabled:opacity-40"
        >
          {pending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
          Aprobar {selected.size || ''}
        </button>
        <button
          type="button"
          onClick={() => decide('REJECT')}
          disabled={pending || selected.size === 0}
          className="inline-flex items-center gap-2 rounded-xl bg-rose-500/10 border border-rose-400/30 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 transition disabled:opacity-40"
        >
          <XCircle className="w-3.5 h-3.5" />
          Rechazar {selected.size || ''}
        </button>
      </div>

      {feedback.kind === 'ok' && (
        <p className="text-[11px] text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5" /> {feedback.message}
        </p>
      )}
      {feedback.kind === 'error' && (
        <p className="text-[11px] text-rose-300 flex items-center gap-2">
          <XCircle className="w-3.5 h-3.5" /> {feedback.message}
        </p>
      )}
    </section>
  );
}
