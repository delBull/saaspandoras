'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { PortalLanguageToggle, usePortalI18n } from '@/components/i18n/PortalI18nProvider';
import { PortalPasskeyLoginButton } from '@/components/auth/PortalPasskeyActions';

const USED_EMAILS_KEY = 'hermes_used_emails';

export default function PortalLoginPage() {
  return (
    <Suspense fallback={null}>
      <PortalLoginContent />
    </Suspense>
  );
}

function PortalLoginContent() {
  const { tr } = usePortalI18n();
  const searchParams = useSearchParams();
  const returnPath = searchParams.get('return') || '';
  const token = searchParams.get('token');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(!!token);
  const [error, setError] = useState<string | null>(null);
  // Si el correo no está aprovisionado, ofrecemos la otra puerta (wallet).
  const [needsWalletAccess, setNeedsWalletAccess] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);
  const [choices, setChoices] = useState<Array<{ organizationName: string; organizationSlug: string; slug: string; title: string }>>([]);
  const [usedEmails, setUsedEmails] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const consumedTokenRef = useRef<string | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(USED_EMAILS_KEY);
      if (stored) {
        setUsedEmails(JSON.parse(stored).filter((e: unknown) => typeof e === 'string'));
      }
    } catch {
      // ignore corrupted storage
    }
  }, []);

  // Token consumption logic. The ref guard prevents React StrictMode (dev) or
  // repeated renders from firing the single-use token exchange twice.
  useEffect(() => {
    if (!token) return;
    if (consumedTokenRef.current === token) return;
    consumedTokenRef.current = token;

    async function resolveTarget(data: any): Promise<string> {
      if (returnPath && returnPath.startsWith('/') && returnPath !== '/portal') return returnPath;
      if (data?.organization?.slug) {
        const isDraft = data.organization.projectStatus === 'draft' || data.organization.onboardingStage;
        return isDraft
          ? `/onboarding/${data.organization.slug}`
          : `/portal/${data.organization.slug}/media`;
      }
      return '/portal';
    }

    async function consumeToken() {
      try {
        const res = await fetch('/api/v1/portal/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token })
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          if (data?.code === 'NOT_PROVISIONED') {
            setNeedsWalletAccess(true);
          }

          // The link may have been consumed by a previous tab/reload while the
          // httpOnly cookie is already valid. Recover the existing session
          // instead of showing a false "already consumed" error.
          const message = String(data?.error || '');
          if (/already been consumed/i.test(message)) {
            const check = await fetch('/api/v1/portal/auth');
            const status = await check.json().catch(() => ({}));
            if (status?.authenticated) {
              window.location.href = await resolveTarget({ organization: null });
              return;
            }
          }

          throw new Error(data.error || tr('Token inválido o expirado.', 'Invalid or expired token.'));
        }

        const data = await res.json();

        if (data.sessionToken) {
          // La cookie httpOnly la fija el servidor en /api/v1/portal/auth.
          // No se guarda el token en localStorage (evita exposición por XSS).
          window.location.href = await resolveTarget(data);
        } else {
          throw new Error(tr('No se recibió token de sesión válido.', 'No valid session token received.'));
        }
      } catch (err: any) {
        setError(err.message || tr('Error al autenticar con el enlace mágico.', 'Failed to authenticate with magic link.'));
        setLoading(false);
      }
    }

    consumeToken();
  }, [token, returnPath]);

  useEffect(() => {
    const onClickOutside = (ev: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(ev.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const rememberEmail = (value: string) => {
    const clean = value.trim().toLowerCase();
    if (!clean || !clean.includes('@')) return;
    const next = [clean, ...usedEmails.filter((e) => e !== clean)].slice(0, 8);
    setUsedEmails(next);
    try {
      localStorage.setItem(USED_EMAILS_KEY, JSON.stringify(next));
    } catch {
      // storage unavailable
    }
  };

  const suggestions = usedEmails.filter((e) =>
    !email || e.toLowerCase().startsWith(email.trim().toLowerCase())
  );

  const handleSubmit = async (e?: React.FormEvent, options?: { returnOverride?: string }) => {
    e?.preventDefault();
    if (!email || !email.includes('@')) {
      setError(tr('Por favor ingresa un correo electrónico válido.', 'Please enter a valid email address.'));
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const returnTarget = options?.returnOverride || (returnPath.startsWith('/') ? returnPath : '');

      const res = await fetch('/api/v1/portal/magic-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, return: returnTarget })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || tr('Error al generar el enlace de acceso', 'Failed to generate access link'));
      }

      if (data?.requiresOrganizationSelection && Array.isArray(data.organizations)) {
        const flattened = data.organizations.flatMap((org: any) =>
          (Array.isArray(org.projects) ? org.projects : []).map((project: any) => ({
            organizationName: String(org.organizationName || org.organizationSlug || ''),
            organizationSlug: String(org.organizationSlug || ''),
            slug: String(project.slug || ''),
            title: String(project.title || project.slug || ''),
          })),
        );
        setChoices(flattened);
        setSentSuccess(false);
        setGeneratedLink(null);
        rememberEmail(email);
        return;
      }

      setChoices([]);
      setSentSuccess(true);
      rememberEmail(email);
      if (data.magicLink) {
        setGeneratedLink(data.magicLink);
      }
    } catch (err: any) {
      setError(err.message || tr('Ocurrió un error inesperado', 'An unexpected error occurred'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#08080C] text-white font-sans flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-4 right-4 z-20">
        <PortalLanguageToggle />
      </div>
      {/* Background Glow */}
      <div 
        className="absolute w-full max-w-[500px] h-[500px] top-[15%] left-1/2 -translate-x-1/2 pointer-events-none rounded-full blur-[100px]"
        style={{ background: 'radial-gradient(circle, rgba(124,58,237,0.18) 0%, rgba(0,0,0,0) 70%)' }}
      />

      <div className="w-full max-w-[440px] bg-white/[0.03] backdrop-blur-xl border border-white/10 rounded-3xl p-7 shadow-[0_20px_50px_rgba(0,0,0,0.6)] relative z-10">
        
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-700 flex items-center justify-center shadow-lg mx-auto mb-5 border border-white/10">
            <span className="text-white text-lg font-bold">H</span>
          </div>
          <h1 className="text-2xl font-bold mb-2 tracking-tight">
            {tr('Acceso a tu Consola Hermes', 'Access your Hermes Console')}
          </h1>
          <p className="text-sm text-white/60 leading-relaxed max-w-sm mx-auto">
            {tr(
              'Ingresa el correo electrónico asociado a tu cuenta de Hermes para recibir tu enlace mágico de acceso directo.',
              'Enter the email associated with your Hermes account to receive your direct magic access link.',
            )}
          </p>
        </div>

        {/* Content Body */}
        {choices.length > 0 && !sentSuccess ? (
          <div className="space-y-3">
            <div className="rounded-2xl border border-violet-500/30 bg-violet-500/10 p-4 text-center">
              <p className="text-sm font-bold text-white">
                {tr('Elige con qué tenant entrar', 'Choose which tenant to enter')}
              </p>
              <p className="mt-1 text-xs text-white/60">
                {tr('Tu correo tiene acceso a varias organizaciones. El enlace mágico se enviará para el tenant que elijas.', 'Your email has access to several organizations. The magic link will be sent for the tenant you choose.')}
              </p>
            </div>
            <div className="space-y-2">
              {choices.map((choice) => (
                <button
                  key={`${choice.organizationSlug}-${choice.slug}`}
                  type="button"
                  disabled={loading}
                  onClick={() => void handleSubmit(undefined, { returnOverride: `/portal/${choice.slug}/agora` })}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-3 text-left transition hover:border-violet-400/50 hover:bg-white/[0.08] disabled:opacity-60"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-white">{choice.title}</span>
                    <span className="block truncate text-[11px] text-white/50">{choice.organizationName}</span>
                  </span>
                  <span className="shrink-0 text-[10px] font-bold uppercase tracking-widest text-violet-300">
                    {loading ? '...' : tr('Entrar →', 'Enter →')}
                  </span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => { setChoices([]); setError(null); }}
              className="w-full text-center text-xs text-white/50 underline hover:text-white"
            >
              {tr('Usar otro correo', 'Use another email')}
            </button>
          </div>
        ) : sentSuccess ? (
          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-5 text-center">
            <div className="text-3xl mb-2">📩</div>
            <div className="text-base font-bold text-emerald-400 mb-1.5">
              {tr('¡Enlace Mágico Enviado!', 'Magic Link Sent!')}
            </div>
            <div className="text-sm text-white/80 mb-4 leading-relaxed">
              {tr('Hemos procesado el acceso para', 'We processed access for')} <strong className="text-white font-bold">{email}</strong>.
            </div>

            {generatedLink ? (
              <div className="mt-4 pt-4 border-t border-white/10">
                <a
                  href={generatedLink}
                  className="flex items-center justify-center w-full min-h-[48px] bg-gradient-to-br from-violet-600 to-indigo-600 text-white font-bold text-sm px-4 rounded-xl shadow-[0_4px_18px_rgba(124,58,237,0.5)] hover:scale-[1.02] transition-transform"
                >
                  {tr('🚀 Entrar al Portal Ahora (Dev Mode)', '🚀 Enter Portal Now (Dev Mode)')}
                </a>
              </div>
            ) : (
              <p className="text-xs text-white/50 mt-3 leading-relaxed">
                {tr(
                  'Por seguridad, abre el enlace que enviamos a tu correo para iniciar sesión de forma segura.',
                  'For security, open the link we sent to your email to sign in safely.',
                )}
              </p>
            )}

            <button
              type="button"
              onClick={() => { setSentSuccess(false); setGeneratedLink(null); }}
              className="mt-5 inline-flex min-h-[44px] items-center text-sm text-white/50 hover:text-white underline transition-colors"
            >
              {tr('Usar otro correo', 'Use another email')}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            {error && (
              <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm p-3 rounded-xl mb-4.5 flex flex-col gap-2">
                <div className="flex items-start gap-2">
                  <span className="shrink-0">⚠️</span>
                  <span>{error}</span>
                </div>
                {needsWalletAccess && (
                  <a
                    href="/auth"
                    className="ml-6 inline-flex w-fit items-center rounded-full border border-zinc-700 bg-zinc-900/70 px-4 py-2 text-[11px] font-black uppercase tracking-widest text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white"
                  >
                    Entrar con wallet →
                  </a>
                )}
              </div>
            )}

            <div className="mb-5 relative" ref={wrapperRef}>
              <label htmlFor="portal-login-email" className="block text-sm font-semibold text-white/80 mb-2">
                {tr('Correo Electrónico de Cliente', 'Client Email Address')}
              </label>
              <input
                id="portal-login-email"
                name="email"
                ref={inputRef}
                type="email"
                required
                placeholder="ejemplo@tuempresa.com"
                autoComplete="email"
                value={email}
                onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                onChange={(e) => { setEmail(e.target.value); setShowSuggestions(true); }}
                className="w-full min-h-[48px] bg-white/[0.05] border border-white/[0.16] rounded-xl px-4 text-white text-base outline-none focus:border-violet-500/50 focus:ring-1 focus:ring-violet-500/50 transition-all placeholder:text-white/30"
              />
              
              {showSuggestions && suggestions.length > 0 && (
                <div className="mt-2 bg-[#0C0C12] border border-white/10 rounded-xl overflow-hidden shadow-2xl max-h-44 overflow-y-auto">
                  <div className="px-3.5 py-2 text-[11px] font-bold text-white/40 uppercase tracking-wider">
                    {tr('Usados recientemente', 'Recently used')}
                  </div>
                  {suggestions.map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => {
                        setEmail(sug);
                        setShowSuggestions(false);
                        inputRef.current?.focus();
                      }}
                      className="block w-full text-left bg-transparent text-white/90 text-sm px-3.5 py-3 min-h-[44px] hover:bg-violet-500/15 transition-colors"
                    >
                      {sug}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`w-full min-h-[48px] rounded-xl text-sm font-bold flex items-center justify-center transition-all ${
                loading 
                  ? 'bg-violet-600/50 text-white cursor-not-allowed'
                  : 'bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-[0_4px_18px_rgba(124,58,237,0.45)] hover:shadow-[0_4px_24px_rgba(124,58,237,0.6)]'
              }`}
            >
              {loading
                ? tr('Generando Enlace...', 'Generating Link...')
                : tr('✨ Enviar Magic Link de Acceso', '✨ Send Magic Access Link')}
            </button>
          </form>
        )}

        {!token && (
          <div className="mt-4 space-y-3">
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-white/10" />
              <span className="text-[10px] uppercase tracking-[0.2em] text-white/35">
                {tr('o con biometría', 'or with biometrics')}
              </span>
              <div className="h-px flex-1 bg-white/10" />
            </div>
            <PortalPasskeyLoginButton />
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-[11px] leading-relaxed text-white/50">
              {tr(
                'Apple y Google usan el inicio social de la consola (wallet embebida) en /auth. El portal de tenants usa enlace mágico o biometría para mantener la autoridad por organización.',
                'Apple and Google use the console social login (embedded wallet) at /auth. The tenant portal uses magic link or biometrics to keep per-organization authority.',
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="mt-6 text-center border-t border-white/10 pt-4">
          <span className="text-xs text-white/50 leading-relaxed">
            {tr('¿Solo usas Hermes OS? Sin descargas ni registros complejos.', 'Only using Hermes OS? No downloads or complex signup.')}
          </span>
        </div>
      </div>
    </main>
  );
}
