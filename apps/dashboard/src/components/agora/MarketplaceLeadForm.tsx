'use client';

import React, { useState } from 'react';
import { CheckCircle2, Loader2, Send } from 'lucide-react';
import { MarketplaceApiError, submitMarketplaceLead, trackMarketplaceEvent } from '@saasfly/shared';

interface MarketplaceLeadFormProps {
  listingSlug: string;
  listingTitle: string;
  tenantSlug: string;
}

const UTM_KEYS = ['gclid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const;

export function MarketplaceLeadForm({ listingSlug, listingTitle, tenantSlug }: MarketplaceLeadFormProps) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    message: '',
    consent: false,
    website_url: '',
  });
  const [state, setState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (state === 'loading') return;
    if (!form.name.trim() || !form.email.trim() || !form.consent) {
      setError('Completa tu nombre, correo y acepta el contacto.');
      return;
    }
    setState('loading');
    setError(null);

    const params = new URLSearchParams(window.location.search);
    const utm: Record<string, string> = {};
    for (const key of UTM_KEYS) {
      const value = params.get(key);
      if (value) utm[key] = value;
    }

    try {
      await submitMarketplaceLead({
        listingSlug,
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        message: form.message.trim() || undefined,
        consent: true,
        website_url: form.website_url,
        landingPage: window.location.pathname,
        ...utm,
      });
      setState('success');
      void trackMarketplaceEvent({
        listingSlug,
        eventType: 'lead',
        channel: 'web',
        path: window.location.pathname,
        utm_source: utm.utm_source,
        utm_medium: utm.utm_medium,
        utm_campaign: utm.utm_campaign,
        utm_content: utm.utm_content,
      });
    } catch (err) {
      setState('error');
      setError(
        err instanceof MarketplaceApiError && err.code === 'RATE_LIMITED'
          ? 'Demasiados intentos. Espera un minuto y vuelve a intentar.'
          : 'No pudimos registrar tu solicitud. Intenta de nuevo o escríbenos.',
      );
    }
  }

  if (state === 'success') {
    return (
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-5">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-emerald-200">Solicitud recibida</h3>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              Tu mensaje entró al CRM de {listingTitle} con su origen. Te responden por correo.
              Puedes darte de baja en un clic desde cualquier correo.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const inputClass =
    'w-full px-3 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40';

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-5"
      aria-label={`Solicitar información sobre ${listingTitle}`}
    >
      <h2 className="text-sm font-semibold text-zinc-100">Solicitar información</h2>
      <p className="text-xs text-zinc-400 mt-1 mb-4 leading-relaxed">
        Déjanos tus datos y el equipo de {listingTitle} te contacta por correo. Sin compromiso.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input
          required
          placeholder="Nombre"
          autoComplete="name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className={inputClass}
        />
        <input
          required
          type="email"
          placeholder="Correo"
          autoComplete="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          className={inputClass}
        />
        <input
          type="tel"
          placeholder="WhatsApp (opcional)"
          autoComplete="tel"
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
          className={`${inputClass} sm:col-span-2`}
        />
        <textarea
          rows={3}
          placeholder="¿Qué te gustaría saber? (opcional)"
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          className={`${inputClass} sm:col-span-2`}
        />
        {/* honeypot */}
        <input
          type="text"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          value={form.website_url}
          onChange={(e) => setForm({ ...form, website_url: e.target.value })}
          className="hidden"
        />
      </div>
      <label className="mt-3 flex items-start gap-2 text-[11px] text-zinc-400 leading-relaxed cursor-pointer">
        <input
          type="checkbox"
          checked={form.consent}
          onChange={(e) => setForm({ ...form, consent: e.target.checked })}
          className="mt-0.5 rounded bg-zinc-800 border-zinc-700 text-emerald-500"
        />
        <span>
          Acepto que {listingTitle} ({tenantSlug}) me contacte por correo sobre esta solicitud. Puedo darme de
          baja cuando quiera.
        </span>
      </label>
      {error && <p className="text-xs text-red-300 mt-3">{error}</p>}
      <button
        type="submit"
        disabled={state === 'loading'}
        className="mt-4 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-zinc-800 border border-zinc-700 text-zinc-100 hover:border-emerald-500/40 disabled:opacity-50"
      >
        {state === 'loading' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
        Enviar solicitud
      </button>
    </form>
  );
}
