import { useCallback, useEffect, useState } from 'react';
import { nexusGet } from '../lib/api-client';
import type { NexusTmaSession } from '../lib/session-store';

interface PipelineLead {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  stage: string;
  score: number;
  consent: boolean;
  nextStep: string | null;
  nextStepDueAt: string | null;
  source: string | null;
}

/**
 * Pipeline para el móvil.
 *
 * No es el tablero completo del CRM: es "qué prospectos tengo abiertos y cuál es
 * el próximo paso". Suficiente para operar entre reuniones.
 */
export function PipelineView({ session }: { session: NexusTmaSession }) {
  const [leads, setLeads] = useState<PipelineLead[]>([]);
  const [dueToday, setDueToday] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await nexusGet<{ ok: boolean; leads: PipelineLead[]; dueToday: number }>(
        '/api/v1/tma/nexus/pipeline',
      );
      setLeads(data.leads ?? []);
      setDueToday(data.dueToday ?? 0);
    } catch (err: any) {
      setError(err?.message ?? 'No se pudo cargar el pipeline.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="screen p-4 pb-24">
      <header className="mb-4">
        <p className="text-[10px] font-mono uppercase tracking-widest text-violet-300">Pipeline</p>
        <h1 className="text-lg font-bold text-white">Prospectos abiertos</h1>
        <p className="text-[11px] text-zinc-500 mt-1">
          {leads.length} abiertos · {dueToday} con paso vencido · {session.activeWorkspace ?? 'pandoras'}
        </p>
      </header>

      {loading && <p className="text-xs text-zinc-500">Cargando…</p>}
      {error && (
        <div className="card border-rose-500/30 text-rose-200 text-xs">
          {error}
          <button onClick={() => void load()} className="ml-2 underline">Reintentar</button>
        </div>
      )}

      {!loading && !error && leads.length === 0 && (
        <div className="card text-center text-xs text-zinc-500">
          Sin prospectos abiertos en este tenant.
        </div>
      )}

      <div className="space-y-2">
        {leads.map((lead) => {
          const overdue = lead.nextStepDueAt ? new Date(lead.nextStepDueAt).getTime() <= Date.now() : false;
          return (
            <div key={lead.id} className="card">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">
                    {lead.name ?? lead.email ?? 'Prospecto'}
                  </p>
                  <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                    {lead.stage} · score {lead.score}
                    {lead.consent ? ' · consentimiento ✓' : ' · sin consentimiento'}
                  </p>
                </div>
                {overdue && (
                  <span className="shrink-0 rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-mono uppercase text-amber-300">
                    Vencido
                  </span>
                )}
              </div>

              {lead.nextStep && (
                <p className="mt-2 text-[11px] text-zinc-300">
                  {lead.nextStep}
                  {lead.nextStepDueAt && (
                    <span className="text-zinc-500"> · {String(lead.nextStepDueAt).slice(0, 10)}</span>
                  )}
                </p>
              )}

              <div className="mt-2 flex items-center gap-3 text-[10px] text-zinc-500">
                {lead.phone && <a href={`tel:${lead.phone}`} className="underline">{lead.phone}</a>}
                {lead.email && (
                  <a href={`mailto:${lead.email}`} className="underline truncate">{lead.email}</a>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
