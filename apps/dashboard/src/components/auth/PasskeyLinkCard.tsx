'use client';

import React, { useState } from 'react';
import { inAppWallet } from 'thirdweb/wallets';
import { client } from '@saasfly/shared/thirdweb-client';
import { config } from '@/config';
import { Fingerprint, Loader2 } from 'lucide-react';
import { usePasskeySupport } from './PasskeyLoginButton';

/**
 * Vincula una passkey nueva a la cuenta dashboard ya autenticada.
 * La cuenta conserva su walletAddress/roles/tenant; la passkey queda como
 * método de acceso adicional mapeado en `passkey_identity_links`.
 */
export function PasskeyLinkCard({ onLinked }: { onLinked?: () => void } = {}) {
  const { available, label } = usePasskeySupport();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (available !== true) return null;

  const handleLink = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const wallet = inAppWallet({
        auth: { options: ['passkey'], mode: 'popup' },
        executionMode: { mode: 'EIP7702', sponsorGas: true },
      });
      await wallet.connect({
        client,
        chain: config.chain,
        strategy: 'passkey',
        type: 'sign-up',
        passkeyName: "Pandora's",
      });
      const account = wallet.getAccount();
      if (!account?.address) throw new Error('No se pudo obtener la cuenta passkey.');

      const nonceRes = await fetch(`/api/auth/nonce?address=${encodeURIComponent(account.address)}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const nonceJson = await nonceRes.json().catch(() => ({}));
      if (!nonceRes.ok || !nonceJson?.nonce) throw new Error('No se pudo generar el reto de vinculación.');

      const domain = window.location.hostname;
      const uri = window.location.origin;
      const expirationTime = new Date(Date.now() + 5 * 60 * 1000).toISOString();
      const siwe = [
        `${domain} wants you to sign in with your Ethereum account:`,
        account.address,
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
      const signature = await account.signMessage({ message: siwe });

      const res = await fetch('/api/auth/passkey-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          address: account.address,
          payload: {
            domain,
            address: account.address,
            uri,
            chainId: config.chain.id,
            nonce: nonceJson.nonce,
            message: siwe,
            expirationTime,
          },
          signature,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) throw new Error(data?.error || 'No se pudo vincular la passkey.');
      setMessage('Passkey vinculada. La próxima vez puedes entrar con biometría a esta misma cuenta.');
      onLinked?.();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'No se pudo vincular la passkey.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 text-center space-y-2">
      <p className="text-[10px] uppercase tracking-[0.2em] text-zinc-500">Seguridad de la cuenta</p>
      <button
        type="button"
        onClick={handleLink}
        disabled={busy}
        className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-white transition-colors hover:border-zinc-500 disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Fingerprint className="h-4 w-4" />}
        {busy ? 'Creando passkey...' : `Vincular ${label.replace('Entrar con ', '')} a mi cuenta`}
      </button>
      {message ? <p className="text-[10px] text-emerald-400">{message}</p> : null}
      {error ? <p className="text-[10px] text-rose-400">{error}</p> : null}
    </div>
  );
}
