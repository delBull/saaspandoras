'use client';

import React, { useState } from 'react';
import { CheckCircle2, Loader2, Send } from 'lucide-react';
import { MarketplaceApiError, submitMarketplaceLead, trackMarketplaceEvent } from '@saasfly/shared/marketplace';
import { useAgoraWeb } from '@/components/agora/AgoraWebProvider';

interface MarketplaceLeadFormProps {
  listingSlug: string;
  listingTitle: string;
  tenantSlug: string;
}

const UTM_KEYS = ['gclid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const;

export function MarketplaceLeadForm({ listingSlug, listingTitle, tenantSlug }: MarketplaceLeadFormProps) {
  const { t } = useAgoraWeb();
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '', consent: false, website_url: '' });
  const [state, setState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (state === 'loading') return;
    if (!form.name.trim() || !form.email.trim() || !form.consent) {
      setError(t('Completa tu nombre, correo y acepta el contacto.', 'Enter your name, email and accept contact.'));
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
          ? t('Demasiados intentos. Espera un minuto y vuelve a intentar.', 'Too many attempts. Wait a minute and try again.')
          : t('No pudimos registrar tu solicitud. Intenta de nuevo o escríbenos.', 'We could not register your request. Try again or contact us.'),
      );
    }
  }

  if (state === 'success') {
    return (
      <div className="rounded-[2.5rem] border border-emerald-200 bg-emerald-50 p-6">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div>
            <h3 className="text-sm font-black italic uppercase">{t('SOLICITUD RECIBIDA', 'REQUEST RECEIVED')}</h3>
            <p className="mt-1 text-xs leading-relaxed text-emerald-800">
              {t(
                `Tu mensaje entró al CRM de ${listingTitle} con su origen. Te responden por correo. Puedes darte de baja en un clic desde cualquier correo.`,
                `Your message entered the ${listingTitle} CRM with its source. They will reply by email. You can opt out in one click from any email.`,
              )}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const inputClass = 'w-full rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] px-4 py-3 text-sm text-[var(--ag-text)] placeholder-[#A1A1AA] outline-none focus:border-[#18181B]';

  return (
    <form onSubmit={handleSubmit} className="rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-6 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.06)] sm:p-8" aria-label={`${t('Solicitar información sobre', 'Request information about')} ${listingTitle}`}>
      <h2 className="text-sm font-black italic uppercase tracking-tight">{t('SOLICITAR INFORMACIÓN', 'REQUEST INFORMATION')}</h2>
      <p className="mb-4 mt-1 text-xs leading-relaxed text-[var(--ag-muted)]">
        {t(
          `Déjanos tus datos y el equipo de ${listingTitle} te contacta por correo. Sin compromiso.`,
          `Leave your details and the ${listingTitle} team will contact you by email. No commitment.`,
        )}
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input required placeholder={t('Nombre', 'Name')} autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} />
        <input required type="email" placeholder={t('Correo', 'Email')} autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} />
        <input type="tel" placeholder={t('WhatsApp (opcional)', 'WhatsApp (optional)')} autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={`${inputClass} sm:col-span-2`} />
        <textarea rows={3} placeholder={t('¿Qué te gustaría saber? (opcional)', 'What would you like to know? (optional)')} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className={`${inputClass} sm:col-span-2`} />
        <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website_url} onChange={(e) => setForm({ ...form, website_url: e.target.value })} className="hidden" />
      </div>
      <label className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-[var(--ag-muted)]">
        <input type="checkbox" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} className="mt-0.5 accent-[#16A34A]" />
        <span>
          {t(
            `Acepto que ${listingTitle} (${tenantSlug}) me contacte por correo sobre esta solicitud. Puedo darme de baja cuando quiera.`,
            `I agree that ${listingTitle} (${tenantSlug}) may contact me by email about this request. I can opt out anytime.`,
          )}
        </span>
      </label>
      {error ? <p className="mt-3 text-xs text-red-600">{error}</p> : null}
      <button type="submit" disabled={state === 'loading'} className="mt-5 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#18181B] px-5 py-3.5 text-[10px] font-black uppercase tracking-wider text-white transition hover:bg-[#27272A] disabled:opacity-50">
        {state === 'loading' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
        {t('ENVIAR SOLICITUD', 'SEND REQUEST')}
      </button>
    </form>
  );
}
