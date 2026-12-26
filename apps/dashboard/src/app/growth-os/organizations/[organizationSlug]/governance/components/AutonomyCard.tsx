'use client';

import { useState, useTransition } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { setTenantAutonomyAction, type TenantAutonomyView } from '../../actions';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

/**
 * Interruptor de autonomía del tenant.
 *
 * No ejecuta nada: sólo cambia qué acciones quedan detrás de una aprobación
 * humana. El cambio lo valida el servidor (SUPER_ADMIN) y queda auditado en
 * `nexus_audit_events` con el estado anterior y el nuevo.
 */

type Preset = TenantAutonomyView['preset'];

function getPresetCopy(tr: (es: string, en: string) => string): Record<
  Preset,
  { title: string; summary: string; detail: string; icon: typeof ShieldCheck; tone: string }
> {
  return {
    strict: {
      title: tr('Estricto', 'Strict'),
      summary: tr('Todo lo externo pide tu visto bueno.', 'Everything external asks for your approval.'),
      detail: tr('Correo, WhatsApp, publicación, pagos, dominios e identidades.', 'Email, WhatsApp, publishing, payments, domains and identities.'),
      icon: ShieldAlert,
      tone: 'text-amber-300',
    },
    balanced: {
      title: tr('Equilibrado', 'Balanced'),
      summary: tr('Lo interno fluye; lo externo no.', 'Internal flows; external does not.'),
      detail: tr('Notas internas y tareas sin preguntar; comunicación externa e irreversible con aprobación.', 'Internal notes and tasks without asking; external and irreversible communication with approval.'),
      icon: ShieldCheck,
      tone: 'text-emerald-300',
    },
    auto_low_risk: {
      title: tr('Bajo riesgo', 'Low risk'),
      summary: tr('Sólo lo irreversible pide permiso.', 'Only irreversible actions ask for permission.'),
      detail: tr('Puede publicar contenido ya aprobado; pagos, dominios, identidades y borrados no.', 'Can publish already approved content; payments, domains, identities and deletions cannot.'),
      icon: Sparkles,
      tone: 'text-indigo-300',
    },
  };
}

export default function AutonomyCard({ initial }: { initial: TenantAutonomyView }) {
  const { tr } = usePortalI18n();
  const PRESET_COPY = getPresetCopy(tr);
  const [preset, setPreset] = useState<Preset>(initial.preset);
  const [note, setNote] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'idle' | 'saved' | 'error'; message?: string }>({
    kind: 'idle',
  });
  const [pending, startTransition] = useTransition();

  const dirty = preset !== initial.preset;
  const disabled = pending || !initial.canEdit;

  function save() {
    if (!dirty) return;
    startTransition(async () => {
      const result = await setTenantAutonomyAction(initial.organizationSlug, preset, note);
      if (result.success) {
        setFeedback({ kind: 'saved' });
        setNote('');
      } else {
        setFeedback({ kind: 'error', message: result.message });
      }
    });
  }

  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.02] backdrop-blur-xl shadow-2xl overflow-hidden">
      <header className="p-5 border-b border-white/10 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white tracking-tight">{tr('Autonomía del agente', 'Agent autonomy')}</h2>
          <p className="text-xs text-zinc-400 mt-1 max-w-xl">
            {tr(`Qué puede hacer ${initial.organizationSlug.toUpperCase()} sin preguntarte. El agente propone; aprobar no ejecuta nada por sí solo.`, `What ${initial.organizationSlug.toUpperCase()} can do without asking you. The agent proposes; approving does not execute anything by itself.`)}
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-[10px] font-bold tracking-wider text-zinc-500 uppercase font-mono">
            {tr('Origen', 'Source')}
          </p>
          <p className="text-xs text-zinc-300 font-mono">
            {initial.source === 'tenant' ? tr('declarado', 'declared') : initial.source === 'default_after_error' ? tr('strict (error de lectura)', 'strict (read error)') : tr('strict por omisión', 'strict by default')}
          </p>
        </div>
      </header>

      <div className="p-5 space-y-3">
        {(Object.keys(PRESET_COPY) as Preset[]).map((key) => {
          const copy = PRESET_COPY[key];
          const Icon = copy.icon;
          const selected = preset === key;
          return (
            <label
              key={key}
              className={`flex items-start gap-3 rounded-2xl border p-4 cursor-pointer transition ${
                selected
                  ? 'border-amber-400/40 bg-amber-500/[0.06]'
                  : 'border-white/10 bg-white/[0.01] hover:border-white/20'
              } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
            >
              <input
                type="radio"
                name="autonomy-preset"
                value={key}
                checked={selected}
                disabled={disabled}
                onChange={() => {
                  setPreset(key);
                  setFeedback({ kind: 'idle' });
                }}
                className="mt-1 accent-amber-400"
              />
              <div className="space-y-1">
                <p className={`text-sm font-semibold flex items-center gap-2 ${copy.tone}`}>
                  <Icon className="w-4 h-4" />
                  {copy.title}
                </p>
                <p className="text-xs text-zinc-200">{copy.summary}</p>
                <p className="text-[11px] text-zinc-500">{copy.detail}</p>
              </div>
            </label>
          );
        })}

        <div className="rounded-2xl border border-white/10 bg-white/[0.01] p-4 space-y-2 font-mono">
          <p className="text-[10px] font-bold tracking-wider text-zinc-500 uppercase">
            {tr('Remitente de correo del tenant', 'Tenant email sender')}
          </p>
          <p className="text-xs text-zinc-200 break-all">{initial.emailIdentity.from}</p>
          <p className="text-[11px] text-zinc-500">
            {initial.emailIdentity.status === 'VERIFIED'
              ? tr('verificado (dominio autorizado)', 'verified (authorized domain)')
              : tr(`no configurado · ${initial.emailIdentity.note ?? 'sin detalle'}`, `not configured · ${initial.emailIdentity.note ?? 'no detail'}`)}
          </p>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="autonomy-note"
            className="text-[10px] font-bold tracking-wider text-zinc-500 uppercase font-mono"
          >
            {tr('Motivo del cambio (queda en auditoría)', 'Reason for change (kept in audit)')}
          </label>
          <input
            id="autonomy-note"
            type="text"
            value={note}
            maxLength={280}
            disabled={disabled}
            onChange={(event) => setNote(event.target.value)}
            placeholder={tr('p. ej. arrancamos con strict hasta cerrar el primer paquete', 'e.g. we start with strict until the first package is closed')}
            className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-amber-400/40 disabled:opacity-60"
          />
        </div>

        {!initial.canEdit && (
          <p className="text-[11px] text-amber-300 flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5" />
            {tr('Sólo SUPER_ADMIN puede cambiar la autonomía de un tenant.', 'Only SUPER_ADMIN can change a tenant\'s autonomy.')}
          </p>
        )}

        {feedback.kind === 'saved' && (
          <p className="text-[11px] text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {tr('Guardado y auditado. Recarga para ver el estado confirmado.', 'Saved and audited. Reload to see the confirmed state.')}
          </p>
        )}
        {feedback.kind === 'error' && (
          <p className="text-[11px] text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5" />
            {feedback.message ?? tr('No se pudo guardar.', 'Could not save.')}
          </p>
        )}

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={save}
            disabled={disabled || !dirty}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500/15 border border-amber-400/30 px-4 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {pending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            {dirty ? tr('Guardar autonomía', 'Save autonomy') : tr('Sin cambios', 'No changes')}
          </button>
        </div>
      </div>
    </section>
  );
}
