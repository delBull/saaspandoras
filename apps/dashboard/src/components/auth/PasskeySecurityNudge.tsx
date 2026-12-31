'use client';

import React, { useEffect, useState } from 'react';
import { hasStoredPasskey } from 'thirdweb/wallets/in-app';
import { client } from '@saasfly/shared/thirdweb-client';
import { Fingerprint, X } from 'lucide-react';
import { usePasskeySupport } from './PasskeyLoginButton';
import { PasskeyLinkCard } from './PasskeyLinkCard';
import { PortalPasskeyEnrollCard } from './PortalPasskeyActions';

const DISMISS_KEY_PREFIX = 'pandoras.passkeyNudge.dismissed.v1';
/** Si el usuario elige "Ahora no", se vuelve a preguntar después de 7 días. */
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

interface PasskeyStatus {
  authenticated: boolean;
  hasPasskey: boolean;
  subject: string | null;
}

interface PasskeySecurityNudgeProps {
  /** `dashboard` = dash/admin/nexus; `portal` = portal de tenants (otra sesión/cookie). */
  mode?: 'dashboard' | 'portal';
  /** Ruta donde ya existe la tarjeta de activación (fallback además del modal). */
  settingsHref?: string;
}

/**
 * Alerta in-app para asegurar la cuenta con biometría (passkey).
 *
 * - Sólo aparece con sesión válida y sin passkey activa.
 * - Se puede posponer ("Ahora no" / cerrar): se recuerda por dispositivo 7 días.
 * - "Activar ahora" abre un modal con la tarjeta de vinculación aquí mismo,
 *   sin obligar a navegar; si se prefiere, ofrece el enlace a la ruta de ajustes.
 * - Al vincular la passkey desaparece y no vuelve a mostrarse.
 */
export function PasskeySecurityNudge({
  mode = 'dashboard',
  settingsHref,
}: PasskeySecurityNudgeProps) {
  const { available, label } = usePasskeySupport();
  const [status, setStatus] = useState<PasskeyStatus | null>(null);
  const [storedOnDevice, setStoredOnDevice] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [open, setOpen] = useState(false);
  const [linked, setLinked] = useState(false);

  // Si este dispositivo/origen ya tiene passkey (por ejemplo, cuenta creada con
  // passkey en /auth), no hace falta insistir con el enlace.
  useEffect(() => {
    if (mode !== 'dashboard' || available !== true) return;
    let active = true;
    hasStoredPasskey(client)
      .then((ok) => {
        if (active) setStoredOnDevice(Boolean(ok));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [mode, available]);

  // Estado real en servidor (sesión + vínculo activo de passkey).
  useEffect(() => {
    if (available !== true) return;
    let active = true;
    const endpoint =
      mode === 'portal' ? '/api/v1/portal/passkey/status' : '/api/auth/passkey-link/status';
    fetch(endpoint, { credentials: 'include', cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PasskeyStatus | null) => {
        if (active && data) setStatus(data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [mode, available, linked]);

  const subject = status?.subject ?? null;
  const dismissKey = subject ? `${DISMISS_KEY_PREFIX}:${mode}:${subject}` : null;

  useEffect(() => {
    if (!dismissKey || typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(dismissKey);
      if (!raw) {
        setDismissed(false);
        return;
      }
      if (raw === 'linked') {
        setDismissed(true);
        return;
      }
      const at = Number(raw);
      setDismissed(Number.isFinite(at) && Date.now() - at < SNOOZE_MS);
    } catch {
      setDismissed(false);
    }
  }, [dismissKey]);

  const snooze = () => {
    if (dismissKey) {
      try {
        window.localStorage.setItem(dismissKey, String(Date.now()));
      } catch {
        /* almacenamiento no disponible: sólo se oculta en esta sesión */
      }
    }
    setDismissed(true);
    setOpen(false);
  };

  const handleLinked = () => {
    if (dismissKey) {
      try {
        window.localStorage.setItem(dismissKey, 'linked');
      } catch {
        /* sin almacenamiento: el estado en servidor ya oculta la alerta */
      }
    }
    setLinked(true);
    window.setTimeout(() => setOpen(false), 1400);
  };

  const shouldShow =
    available === true &&
    status?.authenticated === true &&
    status?.hasPasskey === false &&
    !linked &&
    !(mode === 'dashboard' && storedOnDevice) &&
    !dismissed;

  if (available !== true) return null;
  if (!shouldShow && !open) return null;

  const biometricLabel = label.replace('Entrar con ', '');

  return (
    <>
      {shouldShow && !open ? (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-[95] w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 rounded-2xl border border-zinc-700/80 bg-zinc-950/95 p-4 text-white shadow-2xl backdrop-blur-xl md:bottom-6"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
              <Fingerprint className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold leading-snug">
                Asegura tu cuenta con {biometricLabel}
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-400">
                Activa tu passkey para entrar sin contraseña. Toma menos de un minuto.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white px-4 py-2 text-[11px] font-bold uppercase tracking-widest text-zinc-950 transition-colors hover:bg-zinc-200"
                >
                  <Fingerprint className="h-3.5 w-3.5" />
                  Activar ahora
                </button>
                <button
                  type="button"
                  onClick={snooze}
                  className="inline-flex items-center justify-center rounded-full border border-zinc-700 px-4 py-2 text-[11px] font-semibold uppercase tracking-widest text-zinc-300 transition-colors hover:border-zinc-500 hover:text-white"
                >
                  Ahora no
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={snooze}
              aria-label="Quitar aviso de biometría"
              className="-mr-1 -mt-1 rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-white/5 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : null}

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Activar biometría"
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <div className="relative w-full max-w-md space-y-4 rounded-3xl border border-zinc-700 bg-zinc-950 p-6 text-white shadow-2xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Cerrar"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-white/5 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="pr-8">
              <p className="text-[10px] uppercase tracking-[0.2em] text-zinc-500">
                Seguridad de la cuenta
              </p>
              <h2 className="mt-1 text-lg font-bold">Entrar con {biometricLabel}</h2>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                Crea una passkey vinculada a tu cuenta actual. Se guarda en iCloud Keychain o
                Google Password Manager según tu dispositivo.
              </p>
            </div>

            {mode === 'portal' ? (
              <PortalPasskeyEnrollCard onEnrolled={handleLinked} />
            ) : (
              <PasskeyLinkCard onLinked={handleLinked} />
            )}

            {settingsHref ? (
              <a
                href={settingsHref}
                className="block text-center text-[11px] text-zinc-400 underline underline-offset-2 transition-colors hover:text-white"
              >
                Abrir en ajustes
              </a>
            ) : null}

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-full rounded-full border border-zinc-800 px-4 py-2 text-[10px] font-semibold uppercase tracking-widest text-zinc-400 transition-colors hover:border-zinc-600 hover:text-white"
            >
              Más tarde
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
