'use client';

import { useState, useTransition } from 'react';
import { CheckCircle2, Loader2, Sparkles } from 'lucide-react';
import { saveTenantMessagesAction } from './actions';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

type Field = 'firstResponse' | 'followUp' | 'closeWhatsApp' | 'signature';

const LABELS: Record<Field, { titleEs: string; titleEn: string; hintEs: string; hintEn: string }> = {
  firstResponse: {
    titleEs: 'Primer mensaje',
    titleEn: 'First message',
    hintEs: 'Lo que recibe un lead nuevo. Abre la conversación; no la cierra.',
    hintEn: 'What a new lead receives. Opens the conversation; does not close it.',
  },
  followUp: {
    titleEs: 'Seguimiento',
    titleEn: 'Follow-up',
    hintEs: 'El segundo toque, cuando no hubo respuesta.',
    hintEn: 'The second touch, when there was no reply.',
  },
  closeWhatsApp: {
    titleEs: 'Puente a WhatsApp',
    titleEn: 'WhatsApp bridge',
    hintEs: 'El mensaje que invita a seguir por WhatsApp.',
    hintEn: 'The message inviting them to continue on WhatsApp.',
  },
  signature: {
    titleEs: 'Firma',
    titleEn: 'Signature',
    hintEs: 'Cómo se despide el agente.',
    hintEn: 'How the agent signs off.',
  },
};

const ORDER: Field[] = ['firstResponse', 'followUp', 'closeWhatsApp', 'signature'];

/** Vista previa sin tocar el servidor: sólo rellena los placeholders. */
function preview(text: string, projectLabel: string): string {
  return text
    .replace(/\{\{\s*nombre\s*\}\}/gi, 'Marco')
    .replace(/\{\{\s*proyecto\s*\}\}/gi, projectLabel)
    .replace(/\{\{\s*telefono\s*\}\}/gi, '+52 ...');
}

export default function MessagesClient({
  organizationSlug,
  current,
  suggestions,
}: {
  organizationSlug: string;
  current: Record<Field, string>;
  suggestions: Record<Field, Array<{ label: string; value: string }>>;
}) {
  const { tr } = usePortalI18n();
  const [values, setValues] = useState<Record<Field, string>>(current);
  const [feedback, setFeedback] = useState<{ kind: 'idle' | 'ok' | 'error'; message?: string }>({
    kind: 'idle',
  });
  const [pending, startTransition] = useTransition();

  const projectLabel = organizationSlug.toUpperCase();

  const setField = (field: Field, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setFeedback({ kind: 'idle' });
  };

  const dirty = ORDER.some((field) => values[field] !== current[field]);

  const save = () => {
    startTransition(async () => {
      const result = await saveTenantMessagesAction(organizationSlug, values);
      if (result.ok) setFeedback({ kind: 'ok' });
      else setFeedback({ kind: 'error', message: result.error });
    });
  };

  return (
    <div className="space-y-6">
      {ORDER.map((field) => (
        <section
          key={field}
          className="rounded-3xl border border-white/10 bg-white/[0.02] p-5 space-y-3"
        >
          <div>
            <h2 className="text-sm font-bold text-white">
              {tr(LABELS[field].titleEs, LABELS[field].titleEn)}
            </h2>
            <p className="text-[11px] text-zinc-500 mt-1">
              {tr(LABELS[field].hintEs, LABELS[field].hintEn)}
            </p>
          </div>

          <textarea
            value={values[field]}
            onChange={(event) => setField(field, event.target.value)}
            rows={field === 'signature' ? 2 : 4}
            maxLength={900}
            className="w-full rounded-2xl border border-white/10 bg-black/30 px-3 py-2 text-xs text-zinc-200 leading-relaxed focus:outline-none focus:border-amber-400/40"
          />

          <div className="space-y-2">
            <p className="text-[10px] font-bold tracking-wider text-zinc-500 uppercase font-mono flex items-center gap-1.5">
              <Sparkles className="w-3 h-3" /> {tr('Hermes propone', 'Hermes suggests')}
            </p>
            <div className="flex flex-wrap gap-2">
              {suggestions[field].map((suggestion) => (
                <button
                  key={suggestion.label}
                  type="button"
                  onClick={() => setField(field, suggestion.value)}
                  className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-1.5 text-[11px] text-zinc-300 hover:border-amber-400/40 hover:text-amber-200 transition"
                >
                  {suggestion.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-white/5 bg-black/20 p-3">
            <p className="text-[10px] font-bold tracking-wider text-zinc-600 uppercase font-mono mb-1">
              {tr('Vista previa', 'Preview')}
            </p>
            <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap">
              {preview(values[field], projectLabel)}
            </p>
          </div>
        </section>
      ))}

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={pending || !dirty}
          className="inline-flex items-center gap-2 rounded-xl bg-amber-500/15 border border-amber-400/30 px-4 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 transition disabled:opacity-40"
        >
          {pending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
          {dirty ? tr('Guardar mensajes', 'Save messages') : tr('Sin cambios', 'No changes')}
        </button>

        {feedback.kind === 'ok' && (
          <span className="text-[11px] text-emerald-300 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" /> {tr('Guardado.', 'Saved.')}
          </span>
        )}
        {feedback.kind === 'error' && (
          <span className="text-[11px] text-rose-300">{feedback.message}</span>
        )}
      </div>
    </div>
  );
}
