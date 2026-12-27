'use client';

import { useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { sendFunnelEvent } from '@/lib/marketing/funnel-client';

export default function CaptureForm({
  org,
  source = 'web',
  keyword = null,
  deliverableCode = null,
}: {
  org: string;
  source?: string;
  keyword?: string | null;
  deliverableCode?: string | null;
}) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'ok' | 'error'>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const startedRef = useRef(false);

  const markFormStart = () => {
    if (startedRef.current) return;
    startedRef.current = true;
    sendFunnelEvent({
      org,
      event: 'form_start',
      deliverableCode,
      keyword,
      metadata: { source },
    });
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      try {
        const response = await fetch('/api/v1/public/email-consent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            org,
            email,
            source,
            ...(keyword ? { keyword } : {}),
            ...(deliverableCode ? { deliverable_code: deliverableCode } : {}),
          }),
        });
        const payload = (await response.json()) as { ok?: boolean; error?: string };
        if (!response.ok || !payload.ok) {
          setStatus('error');
          setMessage(
            payload.error === 'INVALID_EMAIL'
              ? 'Revisa el correo: parece incompleto.'
              : 'No pudimos registrarlo. Intenta de nuevo.',
          );
          return;
        }
        setStatus('ok');
        setMessage(null);
        sendFunnelEvent({
          org,
          event: 'form_submit',
          deliverableCode,
          keyword,
          metadata: { source },
        });

        /**
         * Conversión del lado del servidor: se ancla al correo que la persona
         * acaba de dejar, y la cookie de atribución (`gclid`/`utm_*`) viaja sola
         * porque es httpOnly y same-origin. No bloquea la confirmación: si el
         * registro falla, la solicitud ya quedó hecha y se avisa en consola.
         */
        void fetch('/api/v1/public/conversion', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ org, email, source }),
        }).catch((error) => {
          console.warn('[capture] conversión no registrada:', error);
        });
      } catch {
        setStatus('error');
        setMessage('Sin conexión. Intenta de nuevo.');
      }
    });
  };

  if (status === 'ok') {
    return (
      <div className="rounded-2xl border border-[#C99960]/40 bg-[#C99960]/10 p-5 flex items-start gap-3">
        <CheckCircle2 className="w-5 h-5 text-[#C99960] mt-0.5" />
        <div>
          <p className="text-sm font-semibold">Listo.</p>
          <p className="text-xs text-[#b9b3a6] mt-1">
            Te llega el documento al correo. Si no aparece en unos minutos, revisa spam o
            promociones.
          </p>
          <Link
            href={`/gracias/${org}`}
            className="inline-block text-xs text-[#C99960] underline underline-offset-2 mt-2 hover:text-[#d8a86e]"
          >
            Ver qué sigue
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <input
        type="email"
        required
        value={email}
        onFocus={markFormStart}
        onChange={(event) => {
          markFormStart();
          setEmail(event.target.value);
          setStatus('idle');
        }}
        placeholder="tu@correo.com"
        className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-sm text-[#F5F2EA] placeholder:text-[#6f6a60] focus:outline-none focus:border-[#C99960]/60"
      />
      <button
        type="submit"
        disabled={pending || !email.includes('@')}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#C99960] px-4 py-3 text-sm font-semibold text-[#0A151F] hover:bg-[#d8a86e] transition disabled:opacity-40"
      >
        {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
        Enviarme el documento
      </button>
      {status === 'error' && message && <p className="text-xs text-rose-300">{message}</p>}
    </form>
  );
}
