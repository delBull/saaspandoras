'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useConnect } from 'thirdweb/react';
import { inAppWallet } from 'thirdweb/wallets';
import { hasStoredPasskey } from 'thirdweb/wallets/in-app';
import { Fingerprint, Loader2 } from 'lucide-react';
import { client } from '@saasfly/shared/thirdweb-client';
import { config } from '@/config';
import type { Chain } from 'thirdweb/chains';

/**
 * Acceso con passkey / biometría de plataforma.
 *
 * - Usa el autenticador del sistema (Face ID / Touch ID / huella / Windows Hello).
 * - La credencial se sincroniza con iCloud Keychain o Google Password Manager
 *   según el dispositivo y la cuenta del usuario.
 * - Es content-aware: sólo aparece si el navegador/equipo soporta un autenticador
 *   de plataforma y adapta la etiqueta al sistema operativo.
 */
function platformLabel(): string {
  if (typeof navigator === 'undefined') return 'Entrar con passkey';
  const ua = navigator.userAgent || '';
  const platform = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform || navigator.platform || '';
  const hint = `${ua} ${platform}`.toLowerCase();

  if (/iphone|ipad|ipod/.test(hint)) return 'Entrar con Face ID / Touch ID';
  if (/mac/.test(hint)) return 'Entrar con Touch ID';
  if (/android/.test(hint)) return 'Entrar con huella / rostro';
  if (/win/.test(hint)) return 'Entrar con Windows Hello';
  return 'Entrar con Face ID / huella';
}

export function usePasskeySupport(): { available: boolean | null; label: string } {
  const [available, setAvailable] = useState<boolean | null>(null);
  const label = useMemo(() => platformLabel(), []);

  useEffect(() => {
    let mounted = true;
    const check = async () => {
      try {
        const pkc = typeof window !== 'undefined' ? window.PublicKeyCredential : undefined;
        if (!pkc || typeof pkc.isUserVerifyingPlatformAuthenticatorAvailable !== 'function') {
          if (mounted) setAvailable(false);
          return;
        }
        const ok = await pkc.isUserVerifyingPlatformAuthenticatorAvailable();
        if (mounted) setAvailable(Boolean(ok));
      } catch {
        if (mounted) setAvailable(false);
      }
    };
    void check();
    return () => { mounted = false; };
  }, []);

  return { available, label };
}

interface PasskeyLoginButtonProps {
  chain?: Chain;
  className?: string;
  compact?: boolean;
}

export function PasskeyLoginButton({
  chain = config.chain,
  className = '',
  compact = false,
}: PasskeyLoginButtonProps) {
  const { available, label } = usePasskeySupport();
  const { connect } = useConnect();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (available !== true) return null;

  const handlePasskeyLogin = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const hasPasskey = await hasStoredPasskey(client);
      await connect(async () => {
        const passkeyWallet = inAppWallet({
          auth: { options: ['passkey'], mode: 'popup' },
          executionMode: { mode: 'EIP7702', sponsorGas: true },
        });
        await passkeyWallet.connect({
          client,
          chain,
          strategy: 'passkey',
          type: hasPasskey ? 'sign-in' : 'sign-up',
        });
        return passkeyWallet;
      });
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'No se pudo iniciar con passkey.';
      console.error('[Auth] Passkey login failed:', message);
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full space-y-1.5">
      <button
        type="button"
        onClick={handlePasskeyLogin}
        disabled={busy}
        className={
          className ||
          `w-full inline-flex items-center justify-center gap-2 rounded-full border border-zinc-700 bg-zinc-900/70 text-white font-black uppercase tracking-widest transition-colors hover:border-zinc-500 disabled:cursor-not-allowed disabled:opacity-60 ${compact ? 'px-4 py-2.5 text-[10px]' : 'px-5 py-3 text-[11px]'}`
        }
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Fingerprint className="h-4 w-4" />}
        {busy ? 'Abriendo autenticador...' : label}
      </button>
      {error ? (
        <p className="text-center text-[10px] leading-relaxed text-rose-400">{error}</p>
      ) : null}
    </div>
  );
}
