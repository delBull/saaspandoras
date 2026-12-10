'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Loader2, XCircle, AlertTriangle, Mail } from 'lucide-react';
import type { ProposalWithProspect } from '@/lib/outreach/repo';

/**
 * Bandeja de aprobación de contacto.
 *
 * Cada tarjeta es una propuesta: el cuerpo se puede editar antes de aprobar
 * (lo editado se envía y queda guardado). **Aprobar envía**, sin segunda
 * confirmación, porque el contrato de esta pantalla es «un clic = un envío».
 * Los estados que no son `draft` no ofrecen botones: la decisión ya se tomó o
 * el envío ya ocurrió.
 */

const STATUS_LABEL: Record<string, string> = {
  draft: 'pendiente',
  approved: 'aprobada · sin envío confirmado',
  sent: 'enviada',
  rejected: 'rechazada',
  failed: 'fallida',
};

const STATUS_TONE: Record<string, string> = {
  draft: 'border-amber-500/25 bg-amber-500/10 text-amber-200',
  approved: 'border-sky-500/25 bg-sky-500/10 text-sky-200',
  sent: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200',
  rejected: 'border-white/10 bg-white/[0.04] text-zinc-400',
  failed: 'border-rose-500/25 bg-rose-500/10 text-rose-200',
};

const fmt = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString('es-MX', {
        day: '2-digit',
        month: 'short',
        year: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'America/Mexico_City',
      })
    : '—';

const qualityTone = (score: number | null): string => {
  if (score === null) return 'border-white/10 bg-white/[0.04] text-zinc-400';
  if (score >= 70) return 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200';
  if (score >= 45) return 'border-amber-500/25 bg-amber-500/10 text-amber-200';
  return 'border-rose-500/25 bg-rose-500/10 text-rose-200';
};

/**
 * Celda de copy usada, tal como la guardó el cron en `payload.variant`.
 *
 * Se lee defensivamente: una fila vieja (sin `payload`) o con un payload escrito
 * por otra versión no rompe la pantalla; simplemente no muestra la línea.
 */
const variantOf = (
  row: ProposalWithProspect,
): { id: string; openingIndex: number; openingReused: boolean } | null => {
  const payload = row.payload as
    | { variant?: { id?: unknown; openingIndex?: unknown; openingReused?: unknown } }
    | null
    | undefined;
  const variant = payload?.variant;
  if (!variant || typeof variant.id !== 'string' || !variant.id) return null;
  return {
    id: variant.id,
    openingIndex: Number.isFinite(Number(variant.openingIndex)) ? Number(variant.openingIndex) : 0,
    openingReused: variant.openingReused === true,
  };
};

export default function OutreachClient({
  org,
  proposals,
}: {
  org: string;
  proposals: ProposalWithProspect[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, { subject: string; body: string }>>({});
  const [feedback, setFeedback] = useState<Record<string, { kind: 'ok' | 'error'; message: string }>>({});

  const ordered = proposals;

  const valueFor = (row: ProposalWithProspect) =>
    edits[row.id] ?? { subject: row.subject ?? '', body: row.body ?? '' };

  const setValue = (id: string, patch: Partial<{ subject: string; body: string }>) => {
    setEdits((prev) => {
      const current = prev[id] ?? { subject: '', body: '' };
      return { ...prev, [id]: { ...current, ...patch } };
    });
  };

  const decide = (row: ProposalWithProspect, decision: 'APPROVE' | 'REJECT') => {
    const edit = edits[row.id];
    setBusyId(row.id);
    setFeedback((prev) => {
      const next = { ...prev };
      delete next[row.id];
      return next;
    });

    startTransition(async () => {
      try {
        const response = await fetch(`/api/v1/admin/outreach/${row.id}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            decision,
            // Sólo se manda lo editado: el endpoint conserva el resto.
            ...(edit?.subject !== undefined ? { subject: edit.subject } : {}),
            ...(edit?.body !== undefined ? { body: edit.body } : {}),
          }),
        });
        const payload = (await response.json()) as {
          ok?: boolean;
          error?: string;
          status?: string | null;
          leadEvent?: string;
          warning?: string;
        };

        if (!response.ok || !payload.ok) {
          setFeedback((prev) => ({
            ...prev,
            [row.id]: {
              kind: 'error',
              message: [payload.error ?? `HTTP ${response.status}`, payload.status ? `estado: ${payload.status}` : '']
                .filter(Boolean)
                .join(' · '),
            },
          }));
          router.refresh();
          return;
        }

        const suffix =
          decision === 'APPROVE'
            ? payload.leadEvent && payload.leadEvent !== 'OK' && payload.leadEvent !== 'NONE'
              ? ` · evento de lead: ${payload.leadEvent}`
              : payload.leadEvent === 'NONE'
                ? ' · sin lead asociado (sólo en la propuesta)'
                : ''
            : '';

        setFeedback((prev) => ({
          ...prev,
          [row.id]: {
            kind: 'ok',
            message:
              decision === 'APPROVE'
                ? `Enviada${suffix}${payload.warning ? ` · ${payload.warning}` : ''}`
                : 'Rechazada',
          },
        }));
        router.refresh();
      } catch (error) {
        setFeedback((prev) => ({
          ...prev,
          [row.id]: {
            kind: 'error',
            message: error instanceof Error ? error.message : 'Error de red',
          },
        }));
      } finally {
        setBusyId(null);
      }
    });
  };

  if (!ordered.length) {
    return (
      <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-8 text-center space-y-2">
        <p className="text-sm text-zinc-300">No hay propuestas para {org}.</p>
        <p className="text-xs text-zinc-500">
          El cron <span className="font-mono text-zinc-400">/api/cron/outreach-proposals</span>{' '}
          sólo crea propuestas de prospectos con correo en su fuente. Un prospecto sin buzón no
          genera propuesta: se queda en la bandeja de prospección con la nota «falta correo».
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {ordered.map((row) => {
        const edit = valueFor(row);
        const isBusy = busyId === row.id && pending;
        const note = feedback[row.id];
        const variant = variantOf(row);

        return (
          <article
            key={row.id}
            className="rounded-3xl border border-white/10 bg-white/[0.02] p-4 sm:p-5 space-y-3"
          >
            <header className="flex flex-wrap items-start gap-2 justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-sm font-semibold text-white truncate">
                    {row.company ?? '—'}
                  </span>
                  {row.door && (
                    <span className="text-[9px] font-mono uppercase text-amber-300/80">
                      {row.door}
                    </span>
                  )}
                  <span className="text-[10px] font-mono text-zinc-500">{row.channel}</span>
                </div>
                <p className="text-xs text-zinc-300 mt-1 truncate">
                  {row.person_name ?? '—'}
                  <span className="text-zinc-600"> · </span>
                  {row.role ?? 'cargo no publicado'}
                </p>
                <p className="text-[10px] font-mono text-zinc-600 mt-1 flex items-center gap-1 truncate">
                  <Mail className="w-3 h-3 shrink-0" />
                  {row.to_email ?? '—'}
                  <span className="text-zinc-700">·</span>
                  correo {row.email_status ?? '—'}
                  {row.source_url && (
                    <>
                      <span className="text-zinc-700">·</span>
                      <a
                        href={row.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline decoration-zinc-700 hover:text-zinc-300 truncate"
                      >
                        fuente
                      </a>
                    </>
                  )}
                </p>
                {variant && (
                  <p className="text-[10px] font-mono text-zinc-600 mt-1 truncate">
                    variante {variant.id} · apertura {variant.openingIndex + 1}
                    {variant.openingReused ? ' (repetida: lista agotada)' : ''}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${qualityTone(
                    row.quality_score,
                  )}`}
                  title="Calidad del lead para esta propuesta (0–100)"
                >
                  calidad {row.quality_score ?? '—'}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                    STATUS_TONE[row.status] ?? 'border-white/10 bg-white/[0.04] text-zinc-300'
                  }`}
                >
                  {STATUS_LABEL[row.status] ?? row.status}
                </span>
              </div>
            </header>

            <div className="space-y-2">
              <label className="block">
                <span className="text-[10px] font-mono uppercase text-zinc-500">Asunto</span>
                <input
                  type="text"
                  value={edit.subject}
                  maxLength={200}
                  disabled={row.status !== 'draft' || isBusy}
                  onChange={(event) => setValue(row.id, { subject: event.target.value })}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-amber-400/40 disabled:opacity-60"
                />
              </label>
              <label className="block">
                <span className="text-[10px] font-mono uppercase text-zinc-500">Cuerpo</span>
                <textarea
                  value={edit.body}
                  rows={Math.min(16, Math.max(6, edit.body.split('\n').length + 2))}
                  disabled={row.status !== 'draft' || isBusy}
                  onChange={(event) => setValue(row.id, { body: event.target.value })}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs leading-relaxed text-zinc-100 focus:outline-none focus:border-amber-400/40 disabled:opacity-60"
                />
              </label>
            </div>

            {row.error && row.status === 'failed' && (
              <p className="text-[11px] font-mono text-rose-300 flex items-start gap-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                {row.error}
              </p>
            )}

            {row.status !== 'draft' && (
              <p className="text-[10px] font-mono text-zinc-600">
                decidida por {row.approved_by ?? '—'} · {fmt(row.approved_at)}
                {row.sent_at ? ` · enviada ${fmt(row.sent_at)}` : ''}
                {row.provider_id ? ` · id ${row.provider_id}` : ''}
              </p>
            )}

            {row.status === 'draft' && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => decide(row, 'APPROVE')}
                  disabled={isBusy}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/15 border border-emerald-400/30 px-4 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 transition disabled:opacity-40"
                >
                  {isBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  Aprobar y enviar
                </button>
                <button
                  type="button"
                  onClick={() => decide(row, 'REJECT')}
                  disabled={isBusy}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-500/10 border border-rose-400/30 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 transition disabled:opacity-40"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Rechazar
                </button>
                <span className="text-[10px] font-mono text-zinc-600">
                  un clic = un envío · no hay deshacer
                </span>
              </div>
            )}

            {note && (
              <p
                className={`text-[11px] flex items-center gap-2 ${
                  note.kind === 'ok' ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {note.kind === 'ok' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <XCircle className="w-3.5 h-3.5" />
                )}
                {note.message}
              </p>
            )}
          </article>
        );
      })}
    </div>
  );
}
