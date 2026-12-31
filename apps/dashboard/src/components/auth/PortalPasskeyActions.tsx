'use client';

import React, { useEffect, useState } from 'react';
import { inAppWallet } from 'thirdweb/wallets';
import { hasStoredPasskey } from 'thirdweb/wallets/in-app';
import { client } from '@saasfly/shared/thirdweb-client';
import { config } from '@/config';
import { Fingerprint, Loader2 } from 'lucide-react';
import { usePasskeySupport } from './PasskeyLoginButton';

async function connectPasskeyWallet(mode: 'login' | 'enroll') {
  const wallet = inAppWallet({
    auth: { options: ['passkey'], mode: 'popup' },
    executionMode: { mode: 'EIP7702', sponsorGas: true },
  });
  const type = mode === 'enroll' ? 'sign-up' : (await hasStoredPasskey(client)) ? 'sign-in' : 'sign-up';
  await wallet.connect({
    client,
    chain: config.chain,
    strategy: 'passkey',
    type,
    ...(mode === 'enroll' ? { passkeyName: "Pandora's Portal" } : {}),
  });
  const account = wallet.getAccount();
  if (!account?.address) throw new Error('No se pudo obtener la cuenta passkey.');
  return account;
}

async function signPortalChallenge(address: string, purpose: string) {
  const nonceRes = await fetch(`/api/auth/nonce?address=${encodeURIComponent(address)}`, {
    cache: 'no-store',
  });
  const nonceJson = await nonceRes.json().catch(() => ({}));
  if (!nonceRes.ok || !nonceJson?.nonce) throw new Error('No se pudo generar el reto de passkey.');
  const domain = window.location.hostname;
  const uri = window.location.origin;
  const expirationTime = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  const message = [
    `${domain} wants you to sign in with your Ethereum account:`,
    address,
    '',
    "Pandora's passkey link",
    '',
    `URI: ${uri}`,
    'Version: 1',
    `Chain ID: ${config.chain.id}`,
    `Nonce: ${nonceJson.nonce}`,
    `Issued At: ${new Date().toISOString()}`,
    `Expiration Time: ${expirationTime}`,
  ].join('\n');
  const nonce = nonceJson.nonce;
  return { nonce, message, domain, uri, expirationTime, purpose };
}

export function PortalPasskeyLoginButton() {
  const { available, label } = usePasskeySupport();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasPasskey, setHasPasskey] = useState<boolean | null>(null);

  useEffect(() => {
    if (available !== true) return;
    hasStoredPasskey(client).then((ok) => setHasPasskey(Boolean(ok))).catch(() => setHasPasskey(false));
  }, [available]);

  if (available !== true || hasPasskey !== true) return null;

  const handleLogin = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const account = await connectPasskeyWallet('login');
      const challenge = await signPortalChallenge(account.address, 'portal-login');
      const signature = await account.signMessage({ message: challenge.message });
      const res = await fetch('/api/v1/portal/passkey/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          address: account.address,
          payload: {
            domain: challenge.domain,
            address: account.address,
            uri: challenge.uri,
            chainId: config.chain.id,
            nonce: challenge.nonce,
            message: challenge.message,
            expirationTime: challenge.expirationTime,
          },
          signature,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) throw new Error(data?.error || 'No se pudo entrar con passkey.');
      window.location.href = '/portal';
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'No se pudo entrar con passkey.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full space-y-1.5">
      <button
        type="button"
        onClick={handleLogin}
        disabled={busy}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-3 text-[11px] font-bold uppercase tracking-widest text-white transition-colors hover:border-white/30 disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Fingerprint className="h-4 w-4" />}
        {busy ? 'Abriendo passkey...' : label}
      </button>
      {error ? <p className="text-center text-[10px] text-rose-400">{error}</p> : null}
    </div>
  );
}

export function PortalPasskeyEnrollCard({ onEnrolled }: { onEnrolled?: () => void } = {}) {
  const { available, label } = usePasskeySupport();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (available !== true) return null;

  const handleEnroll = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const account = await connectPasskeyWallet('enroll');
      const challenge = await signPortalChallenge(account.address, 'portal-enroll');
      const signature = await account.signMessage({ message: challenge.message });
      const res = await fetch('/api/v1/portal/passkey/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          address: account.address,
          payload: {
            domain: challenge.domain,
            address: account.address,
            uri: challenge.uri,
            chainId: config.chain.id,
            nonce: challenge.nonce,
            message: challenge.message,
            expirationTime: challenge.expirationTime,
          },
          signature,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) throw new Error(data?.error || 'No se pudo activar la passkey.');
      setMessage('Passkey activada. Ya puedes entrar al portal con biometría desde este dispositivo.');
      onEnrolled?.();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'No se pudo activar la passkey.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-white space-y-3">
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] text-white/50">Acceso biométrico</p>
        <h3 className="text-base font-bold mt-1">Entrar con Face ID / huella</h3>
        <p className="text-xs text-white/50 mt-1">
          Activa una passkey para este portal. Se sincroniza con iCloud Keychain o Google Password Manager.
        </p>
      </div>
      <button
        type="button"
        onClick={handleEnroll}
        disabled={busy}
        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-[11px] font-bold uppercase tracking-widest text-white transition-colors hover:border-white/30 disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Fingerprint className="h-4 w-4" />}
        {busy ? 'Creando passkey...' : `Activar ${label.replace('Entrar con ', '')}`}
      </button>
      {message ? <p className="text-xs text-emerald-400">{message}</p> : null}
      {error ? <p className="text-xs text-rose-400">{error}</p> : null}
    </div>
  );
}
