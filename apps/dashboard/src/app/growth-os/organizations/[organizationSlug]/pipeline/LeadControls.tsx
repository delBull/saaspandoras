'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { TenantLeadDTO } from '@saasfly/shared';

/**
 * Controles de seguimiento del lead.
 *
 * Antes el pipeline era sólo lectura: se podía ver un prospecto pero no
 * avanzarlo, marcarlo con consentimiento ni asignarlo. Esto es lo que convierte
 * la lista en un CRM operable.
 */
const STAGES = ['DISCOVERY', 'QUALIFIED', 'PRESENTATION', 'NEGOTIATION', 'CLOSED_WON', 'CLOSED_LOST'] as const;

export function LeadControls({
  organizationSlug,
  lead,
  collaborators,
  pods,
  canEdit = true,
}: {
  organizationSlug: string;
  lead: TenantLeadDTO;
  collaborators: Array<{ id: number; name: string }>;
  pods: Array<{ code: string; displayName: string }>;
  /** Un usuario de tenant con rol `viewer` sólo lee. */
  canEdit?: boolean;
}) {
  const router = useRouter();
  const [stage, setStage] = useState(lead.stage);
  const [consent, setConsent] = useState(Boolean(lead.consent));
  const [owner, setOwner] = useState<string>(lead.ownerCollaboratorId ? String(lead.ownerCollaboratorId) : '');
  const [nextStep, setNextStep] = useState(lead.nextStep ?? '');
  const [dueAt, setDueAt] = useState(lead.nextStepDueAt ? lead.nextStepDueAt.slice(0, 10) : '');
  const [notes, setNotes] = useState(lead.notes ?? '');
  const [podCode, setPodCode] = useState(pods[0]?.code ?? '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch('/api/v1/growth/pipeline', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          organizationId: `org_${organizationSlug}`,
          leadId: lead.id,
          stage,
          consent,
          ownerCollaboratorId: owner === '' ? null : Number(owner),
          nextStep,
          nextStepDueAt: dueAt || null,
          notes,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message ?? data?.code ?? 'No se pudo guardar');
      setMessage('Guardado');
      router.refresh();
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function launchHermes() {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch('/api/v1/growth/pipeline', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          organizationId: `org_${organizationSlug}`,
          leadId: lead.id,
          action: 'SEND_TO_HERMES',
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message ?? data?.code ?? 'No se pudo enviar a Hermes');
      setMessage(
        data?.outreach?.deduplicated
          ? 'Hermes ya había iniciado el contacto con este lead'
          : 'Hermes inició el contacto',
      );
      router.refresh();
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function promote() {
    if (!podCode) return;
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch('/api/v1/growth/pipeline', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          organizationId: `org_${organizationSlug}`,
          leadId: lead.id,
          action: 'PROMOTE_TO_POD',
          podCode,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message ?? data?.code ?? 'No se pudo mover');
      setMessage(`En el pod ${data?.pod ?? podCode}`);
      router.refresh();
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <details className="mt-2 rounded-xl border border-white/10 bg-black/30">
      <summary className="cursor-pointer select-none px-3 py-2 text-[11px] font-mono uppercase tracking-wider text-zinc-400">
        Seguimiento
      </summary>
      <div className="grid gap-3 p-3 sm:grid-cols-2">
        <label className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
          Etapa
          <select
            disabled={!canEdit} value={stage}
            onChange={(e) => setStage(e.target.value as typeof stage)}
            className="mt-1 w-full rounded-lg border border-white/10 bg-black/50 px-2 py-1.5 text-[12px] text-white"
          >
            {STAGES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </label>

        <label className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
          Responsable
          <select
            disabled={!canEdit} value={owner}
            onChange={(e) => setOwner(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/10 bg-black/50 px-2 py-1.5 text-[12px] text-white"
          >
            <option value="">Sin asignar</option>
            {collaborators.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>

        <label className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
          Próximo paso
          <input
            disabled={!canEdit} value={nextStep}
            onChange={(e) => setNextStep(e.target.value)}
            placeholder="Llamar, mandar sala, agendar…"
            className="mt-1 w-full rounded-lg border border-white/10 bg-black/50 px-2 py-1.5 text-[12px] text-white placeholder:text-zinc-600"
          />
        </label>

        <label className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
          Para cuándo
          <input
            type="date"
            disabled={!canEdit} value={dueAt}
            onChange={(e) => setDueAt(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/10 bg-black/50 px-2 py-1.5 text-[12px] text-white"
          />
        </label>

        <label className="sm:col-span-2 text-[10px] font-mono uppercase tracking-wider text-zinc-500">
          Notas
          <textarea
            disabled={!canEdit} value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            className="mt-1 w-full rounded-lg border border-white/10 bg-black/50 px-2 py-1.5 text-[12px] text-white"
          />
        </label>

        <label className="flex items-center gap-2 text-[12px] text-zinc-300">
          <input type="checkbox" disabled={!canEdit} checked={consent} onChange={(e) => setConsent(e.target.checked)} className="accent-emerald-500" />
          Tiene consentimiento para contacto
        </label>

        {(!lead.consent || !lead.phone) && (
          <p className="sm:col-span-2 text-[11px] text-amber-300/80">
            Para enviar a Hermes guarda primero consentimiento y teléfono del lead.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <button
            type="button"
            onClick={launchHermes}
            disabled={saving || !canEdit || !lead.consent || !lead.phone}
            className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-[11px] text-indigo-200 disabled:opacity-50"
            title={!lead.consent || !lead.phone ? 'Guarda consentimiento y teléfono primero' : 'Solicitar a Hermes iniciar el contacto'}
          >
            Enviar a Hermes
          </button>
          <select
            value={podCode}
            onChange={(e) => setPodCode(e.target.value)}
            className="rounded-lg border border-white/10 bg-black/50 px-2 py-1.5 text-[11px] text-white"
          >
            {pods.map((p) => (
              <option key={p.code} value={p.code}>{p.displayName}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={promote}
            disabled={saving || !podCode || !canEdit}
            className="rounded-lg border border-violet-500/30 bg-violet-500/10 px-3 py-1.5 text-[11px] text-violet-200 disabled:opacity-50"
          >
            Mover a pod
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving || !canEdit}
            className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] text-emerald-200 disabled:opacity-50"
          >
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </div>

        {message && <p className="sm:col-span-2 text-[11px] text-zinc-400">{message}</p>}
      </div>
    </details>
  );
}
