'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { Loader2, Send, Sparkles } from 'lucide-react';
import { useAgoraWeb } from '@/components/agora/AgoraWebProvider';

interface Msg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  error?: boolean;
}

const SUGGESTIONS = [
  { es: "¿Qué es S'Narai?", en: "What is S'Narai?" },
  { es: '¿Cómo participo en una oferta?', en: 'How do I join an offer?' },
  { es: '¿Qué es PBOX y cómo lo reclamo?', en: 'What is PBOX and how do I claim it?' },
  { es: '¿Qué DAOs hay disponibles?', en: 'Which DAOs are available?' },
  { es: '¿Cómo publico mi app o proyecto?', en: 'How do I publish my app or project?' },
];

export function AgoraHermesClient() {
  const { t, authenticated } = useAgoraWeb();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  function scrollToEnd() {
    setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
  }

  async function ask(text: string) {
    const clean = text.trim();
    if (!clean || sending) return;
    setError(null);
    setInput('');
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: clean }]);
    setSending(true);
    scrollToEnd();
    try {
      const res = await fetch('/api/v1/me/hermes/chat', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ message: clean, conversationId }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; reply?: string; conversationId?: string; message?: string } | null;
      if (!res.ok || !data?.ok) throw new Error(data?.message || t('Hermes no está disponible.', 'Hermes is not available.'));
      if (data.conversationId) setConversationId(data.conversationId);
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: data.reply || t('Hermes no devolvió una respuesta.', 'Hermes returned no answer.') },
      ]);
    } catch (err) {
      const message = err instanceof Error ? err.message : t('Hermes no está disponible.', 'Hermes is not available.');
      setError(message);
      setMessages((prev) => [...prev, { id: `e-${Date.now()}`, role: 'assistant', text: message, error: true }]);
    } finally {
      setSending(false);
      scrollToEnd();
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      <div className="space-y-2 pb-6">
        <p className="flex items-center gap-2 text-[10px] font-black italic uppercase tracking-[0.18em] text-[var(--ag-subtle)]">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--ag-action-solid)]" />
          {t('GUÍA DE SÓLO LECTURA', 'READ-ONLY GUIDE')}
        </p>
        <h1 className="text-4xl font-black italic uppercase leading-none tracking-tighter sm:text-5xl">HERMES</h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[var(--ag-muted)]">
          {t(
            'Pregúntale sobre tenants, ofertas, DAOs y PBOX. Hermes sólo lee información pública curada y nunca ejecuta pagos ni acciones sin tu confirmación.',
            'Ask about tenants, offers, DAOs and PBOX. Hermes only reads curated public information and never executes payments or actions without your confirmation.',
          )}
        </p>
      </div>

      {!authenticated ? (
        <div className="rounded-[2.5rem] bg-[#18181B] p-8 text-white sm:p-10">
          <Sparkles className="h-8 w-8 text-[var(--ag-action)]" />
          <h2 className="mt-5 text-3xl font-black italic uppercase leading-none tracking-tighter">
            {t('HABLA CON HERMES', 'TALK TO HERMES')}
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-zinc-400">
            {t(
              'Inicia sesión para preguntarle sobre tenants, ofertas, DAOs y PBOX. Hermes sólo lee información pública curada.',
              'Sign in to ask about tenants, offers, DAOs and PBOX. Hermes only reads curated public information.',
            )}
          </p>
          <Link
            href="/auth?project=pandoras&origin=/marketplace/hermes"
            className="mt-6 inline-flex rounded-2xl bg-[var(--ag-surface)] px-5 py-3 text-[10px] font-black uppercase tracking-wider text-[var(--ag-text)]"
          >
            {t('INICIAR SESIÓN', 'SIGN IN')}
          </Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] shadow-[0_24px_48px_-12px_rgba(0,0,0,0.06)]">
          <div className="max-h-[560px] space-y-4 overflow-y-auto p-5 sm:p-7">
            {messages.length === 0 ? (
              <div className="rounded-[2rem] bg-[#18181B] p-6 text-white">
                <p className="text-[10px] font-black italic uppercase tracking-[0.18em] text-[#20F2D5]">AGORA</p>
                <h2 className="mt-1 text-2xl font-black italic uppercase tracking-tight">HERMES</h2>
                <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                  {t(
                    'Pregúntame sobre el catálogo, ofertas, gobernanza o PBOX. No ejecuto acciones ni pagos: si algo requiere confirmación, te digo cómo hacerlo en la app.',
                    'Ask me about the catalog, offers, governance or PBOX. I do not execute actions or payments: if something needs confirmation, I tell you how to do it in the app.',
                  )}
                </p>
              </div>
            ) : null}
            {messages.length === 0 ? (
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s.es}
                    onClick={() => void ask(t(s.es, s.en))}
                    disabled={sending}
                    className="rounded-xl border border-[var(--ag-border)] bg-[var(--ag-surface)] px-3 py-2 text-[11px] font-medium text-[var(--ag-muted)] transition hover:border-[#18181B] hover:text-[var(--ag-text)]"
                  >
                    {t(s.es, s.en)}
                  </button>
                ))}
              </div>
            ) : null}
            {messages.map((m) => (
              <div
                key={m.id}
                className={`max-w-[85%] rounded-3xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'ml-auto bg-[#18181B] text-white'
                    : m.error
                      ? 'border border-red-200 bg-red-50 text-red-700'
                      : 'border border-[var(--ag-border)] bg-[var(--ag-bg)] text-[var(--ag-text)]'
                }`}
              >
                {m.text}
              </div>
            ))}
            {sending ? (
              <div className="flex items-center gap-2 text-xs text-[var(--ag-muted)]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> {t('Hermes está pensando…', 'Hermes is thinking…')}
              </div>
            ) : null}
            <div ref={endRef} />
          </div>
          <div className="border-t border-[var(--ag-border)] p-4 sm:p-5">
            {error ? <p className="mb-2 text-[11px] text-red-600">{error}</p> : null}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void ask(input);
              }}
              className="flex items-end gap-2"
            >
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t('Pregúntale a Hermes...', 'Ask Hermes...')}
                rows={1}
                maxLength={1500}
                className="min-h-[48px] flex-1 resize-none rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] px-4 py-3 text-sm text-[var(--ag-text)] outline-none focus:border-[#18181B]"
              />
              <button
                type="submit"
                disabled={!input.trim() || sending}
                className="inline-flex h-12 items-center gap-2 rounded-2xl bg-[#18181B] px-4 text-[10px] font-black uppercase tracking-wider text-white disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
                {t('ENVIAR', 'SEND')}
              </button>
            </form>
            <p className="mt-2 text-[10px] text-[var(--ag-subtle)]">
              {t(
                'Hermes es un asistente de IA y puede equivocarse. No es asesoría financiera ni legal.',
                'Hermes is an AI assistant and may make mistakes. It is not financial or legal advice.',
              )}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
