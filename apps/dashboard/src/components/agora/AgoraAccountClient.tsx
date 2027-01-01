'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useAgoraWeb } from '@/components/agora/AgoraWebProvider';

function short(addr: string | null | undefined, size = 6): string {
  if (!addr) return '—';
  return addr.length <= size * 2 + 2 ? addr : `${addr.slice(0, size + 2)}…${addr.slice(-size)}`;
}

function Toggle({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className={`flex items-start justify-between gap-4 py-4 ${disabled ? 'opacity-50' : ''}`}>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-[var(--ag-text)]">{label}</span>
        {hint ? <span className="mt-1 block text-[11px] leading-relaxed text-[var(--ag-subtle)]">{hint}</span> : null}
      </span>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-5 w-9 shrink-0 cursor-pointer accent-[#16A34A]"
      />
    </label>
  );
}

export function AgoraAccountClient() {
  const {
    t,
    language,
    preferences,
    updatePreferences,
    preferencesError,
    profile,
    authenticated,
    avatarUrl,
    currencyOptions,
    refreshProfile,
  } = useAgoraWeb();
  const [username, setUsername] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [passkey, setPasskey] = useState<'loading' | 'yes' | 'no' | 'error'>('loading');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!authenticated) return;
    fetch('/api/profile', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.username === 'string') setUsername(data.username);
      })
      .catch(() => undefined);
    fetch('/api/auth/passkey-link/status', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setPasskey(data?.hasPasskey ? 'yes' : 'no'))
      .catch(() => setPasskey('error'));
  }, [authenticated]);

  async function uploadAvatar(file: File) {
    setUploading(true);
    setPhotoError(null);
    try {
      const form = new FormData();
      form.append('avatar', file);
      const res = await fetch('/api/profile/upload-avatar', { method: 'POST', body: form, credentials: 'include' });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) throw new Error(data?.error || t('No se pudo actualizar tu foto.', 'Could not update your photo.'));
      await refreshProfile();
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : t('No se pudo actualizar tu foto.', 'Could not update your photo.'));
    } finally {
      setUploading(false);
    }
  }

  function clearAgoraLocalData(all: boolean) {
    try {
      if (all) {
        for (const key of ['agora.web.prefs.v1', 'agora.web.favorites.v1', 'agora.web.contacts.v1', 'agora.web.theme']) {
          window.localStorage.removeItem(key);
        }
      } else {
        window.localStorage.removeItem('agora.web.favorites.v1');
        window.localStorage.removeItem('agora.web.contacts.v1');
      }
    } catch {
      // localStorage no disponible
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      clearAgoraLocalData(false);
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
      window.location.href = '/marketplace';
    } finally {
      setBusy(false);
    }
  }

  async function deleteAccount() {
    if (!window.confirm(t('Se borrarán tus datos personales y se revocarán tus sesiones. ¿Continuar?', 'Your personal data will be deleted and sessions revoked. Continue?'))) return;
    if (!window.confirm(t('¿Confirmas eliminar tu cuenta? Esta acción no se puede deshacer.', 'Confirm deleting your account? This cannot be undone.'))) return;
    setBusy(true);
    try {
      const res = await fetch('/api/v1/me/account/delete', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: 'DELETE' }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) throw new Error(data?.message || t('No se pudo eliminar la cuenta.', 'Could not delete the account.'));
      clearAgoraLocalData(true);
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => undefined);
      window.location.href = '/marketplace';
    } catch (err) {
      window.alert(err instanceof Error ? err.message : t('No se pudo eliminar la cuenta.', 'Could not delete the account.'));
    } finally {
      setBusy(false);
    }
  }

  if (!authenticated) {
    return (
      <div className="mx-auto max-w-3xl px-4 pb-16 pt-14 sm:px-6 lg:px-8">
        <div className="rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-8 text-center shadow-[0_24px_48px_-12px_rgba(0,0,0,0.06)] sm:p-12">
          <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#18181B] text-3xl font-black italic text-[#20F2D5]">A</span>
          <h1 className="mt-5 text-3xl font-black italic uppercase leading-none tracking-tighter">
            {t('TU PERFIL EN AGORA.', 'YOUR PROFILE ON AGORA.')}
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--ag-muted)]">
            {t(
              'Inicia sesión para personalizar tu avatar, ver tu wallet, referidos, historial y preferencias.',
              'Sign in to customize your avatar and see your wallet, referrals, history and preferences.',
            )}
          </p>
          <Link
            href="/auth?project=pandoras&origin=/marketplace/account"
            className="mt-6 inline-flex rounded-2xl bg-[#18181B] px-6 py-3 text-[10px] font-black uppercase tracking-wider text-white"
          >
            {t('INICIAR SESIÓN', 'SIGN IN')}
          </Link>
        </div>
      </div>
    );
  }

  const displayName = profile?.name?.trim() || username?.trim() || short(profile?.walletAddress, 6);
  const syncNote = preferencesError
    ? preferencesError
    : t('Preferencias sincronizadas con tu cuenta y guardadas en este dispositivo.', 'Preferences synced with your account and saved on this device.');

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      <div className="space-y-2 pb-6">
        <p className="text-[10px] font-black italic uppercase tracking-[0.18em] text-[var(--ag-subtle)]">{t('TU CUENTA', 'YOUR ACCOUNT')}</p>
        <h1 className="text-4xl font-black italic uppercase leading-none tracking-tighter sm:text-5xl">PERFIL</h1>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_1.25fr]">
        <section className="relative overflow-hidden rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-7 text-center shadow-[0_24px_48px_-12px_rgba(0,0,0,0.06)]">
          <div className="pointer-events-none absolute -right-12 -top-14 h-44 w-44 rounded-full bg-[#5B5BFF]/10 blur-2xl" />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="relative mx-auto block h-24 w-24 rounded-full"
            aria-label={t('Cambiar foto de perfil', 'Change profile photo')}
          >
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt="" className="h-full w-full rounded-full object-cover" />
            ) : (
              <span className="flex h-full w-full items-center justify-center rounded-full bg-[#18181B] text-4xl font-black italic text-[#20F2D5]">A</span>
            )}
            <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#18181B] text-xs text-white">+</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void uploadAvatar(file);
              e.target.value = '';
            }}
          />
          <p className="mt-4 text-xl font-black italic uppercase tracking-tight">{displayName}</p>
          {username ? (
            <p className="text-xs font-semibold text-[var(--ag-action)]">
              @{username}{preferences.usernamePrivate ? ` · ${t('Privado', 'Private')}` : ''}
            </p>
          ) : null}
          {profile?.email ? <p className="mt-1 text-xs text-[var(--ag-muted)]">{profile.email}</p> : null}
          <p className="mt-1 font-mono text-[10px] text-[var(--ag-subtle)]">{short(profile?.walletAddress, 6)}</p>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="mt-5 w-full rounded-2xl bg-[#18181B] px-4 py-3 text-[10px] font-black uppercase tracking-wider text-white disabled:opacity-50"
          >
            {uploading ? t('SUBIENDO FOTO…', 'UPLOADING PHOTO…') : t('CAMBIAR FOTO DE PERFIL', 'CHANGE PROFILE PHOTO')}
          </button>
          {photoError ? <p className="mt-2 text-[11px] text-red-600">{photoError}</p> : null}
          <p className="mt-3 text-[10px] leading-relaxed text-[var(--ag-subtle)]">
            {t('Tu foto reemplaza la letra A en Agora. Sin foto se muestra la A.', 'Your photo replaces the A on Agora. Without a photo, the A is shown.')}
          </p>

          <div className="mt-6 grid grid-cols-2 gap-2 text-left">
            <Link href="/marketplace/wallet" className="rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] p-3 text-[11px] font-semibold hover:border-[#18181B]">{t('Wallet y PBOX', 'Wallet & PBOX')}</Link>
            <Link href="/marketplace/referrals" className="rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] p-3 text-[11px] font-semibold hover:border-[#18181B]">{t('Referir amigos', 'Refer friends')}</Link>
            <Link href="/marketplace/transactions" className="rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] p-3 text-[11px] font-semibold hover:border-[#18181B]">{t('Historial', 'History')}</Link>
            <Link href="/marketplace/favorites" className="rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] p-3 text-[11px] font-semibold hover:border-[#18181B]">{t('Favoritos', 'Favorites')}</Link>
            <Link href="/marketplace/contacts" className="rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] p-3 text-[11px] font-semibold hover:border-[#18181B]">{t('Contactos', 'Contacts')}</Link>
            <Link href="/support" className="rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] p-3 text-[11px] font-semibold hover:border-[#18181B]">{t('Ayuda', 'Help')}</Link>
          </div>
        </section>

        <div className="space-y-5">
          <section className="rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-6 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.06)] sm:p-7">
            <p className="text-[10px] font-black italic uppercase tracking-[0.16em] text-[var(--ag-subtle)]">{t('PREFERENCIAS', 'PREFERENCES')}</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-[10px] font-black uppercase tracking-wider text-[var(--ag-muted)]">{t('Idioma', 'Language')}</span>
                <select
                  value={preferences.language}
                  onChange={(e) => void updatePreferences({ language: e.target.value === 'en' ? 'en' : 'es' })}
                  className="mt-1.5 w-full rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] px-3 py-3 text-sm outline-none focus:border-[#18181B]"
                >
                  <option value="es">Español</option>
                  <option value="en">English</option>
                </select>
              </label>
              <label className="block">
                <span className="text-[10px] font-black uppercase tracking-wider text-[var(--ag-muted)]">{t('Moneda predeterminada', 'Default currency')}</span>
                <select
                  value={preferences.defaultCurrency}
                  onChange={(e) => void updatePreferences({ defaultCurrency: e.target.value })}
                  className="mt-1.5 w-full rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] px-3 py-3 text-sm outline-none focus:border-[#18181B]"
                >
                  {currencyOptions.map((opt) => (
                    <option key={opt.code} value={opt.code}>{opt.label}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-4 divide-y divide-[#F1F1F3]">
              <Toggle
                label={t('Recuperación con correo', 'Email recovery')}
                hint={profile?.email ? t('Preferencia para recuperar el acceso con tu correo registrado cuando esté vinculado a tu cuenta.', 'Save your preference to recover access with your registered email when linked to your account.') : t('Tu cuenta no tiene correo vinculado.', 'Your account has no linked email.')}
                checked={preferences.emailRecoveryEnabled}
                disabled={!profile?.email}
                onChange={(v) => void updatePreferences({ emailRecoveryEnabled: v })}
              />
              <Toggle
                label={t('Usuario privado', 'Private username')}
                hint={t('Oculta tu nombre de usuario en superficies públicas donde el perfil sea visible.', 'Hide your username on public surfaces where a profile is visible.')}
                checked={preferences.usernamePrivate}
                onChange={(v) => void updatePreferences({ usernamePrivate: v })}
              />
              <Toggle
                label={t('Comunicaciones por correo', 'Email communications')}
                hint={t('Opcional. Novedades, ofertas y eventos de Agora por correo. Puedes retirarlo cuando quieras.', 'Optional. Agora news, offers and events by email. You can opt out anytime.')}
                checked={preferences.marketingConsent}
                onChange={(v) => void updatePreferences({ marketingConsent: v })}
              />
              <Toggle
                label={t('Analítica de uso', 'Usage analytics')}
                hint={t('Opcional. Métricas agregadas y anónimas para mejorar la app.', 'Optional. Aggregated, anonymous metrics to improve the app.')}
                checked={preferences.analyticsConsent}
                onChange={(v) => void updatePreferences({ analyticsConsent: v })}
              />
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-[var(--ag-subtle)]">{syncNote}</p>
          </section>

          <section className="rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-6 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.06)] sm:p-7">
            <p className="text-[10px] font-black italic uppercase tracking-[0.16em] text-[var(--ag-subtle)]">{t('RECUPERACIÓN Y SEGURIDAD', 'RECOVERY & SECURITY')}</p>
            <div className="mt-4 space-y-3 text-xs leading-relaxed text-[var(--ag-muted)]">
              <p>
                <span className="font-bold text-[var(--ag-text)]">{t('Frase de recuperación:', 'Recovery phrase:')}</span>{' '}
                {t('Agora usa wallet embebida de thirdweb; se recupera con tu método de acceso. No hay frase semilla en la app.', 'Agora uses a thirdweb embedded wallet; it is recovered with your sign-in method. There is no seed phrase in the app.')}
              </p>
              <p>
                <span className="font-bold text-[var(--ag-text)]">{t('Passkey:', 'Passkey:')}</span>{' '}
                {passkey === 'loading'
                  ? t('Consultando…', 'Checking…')
                  : passkey === 'yes'
                    ? t('Vinculada a tu cuenta.', 'Linked to your account.')
                    : passkey === 'error'
                      ? t('No disponible.', 'Unavailable.')
                      : t('No vinculada. Puedes vincularla desde la página de acceso.', 'Not linked. You can link one from the sign-in page.')}{' '}
                <Link href="/auth" className="font-semibold text-[var(--ag-action)] underline">{t('Gestionar acceso', 'Manage access')}</Link>
              </p>
              <p>
                <span className="font-bold text-[var(--ag-text)]">{t('Legal:', 'Legal:')}</span>{' '}
                <Link href="/privacy" className="text-[var(--ag-action)] underline">{t('Privacidad', 'Privacy')}</Link> ·{' '}
                <Link href="/support" className="text-[var(--ag-action)] underline">{t('Soporte', 'Support')}</Link>
              </p>
            </div>
          </section>

          <section className="rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-6 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.06)] sm:p-7">
            <p className="text-[10px] font-black italic uppercase tracking-[0.16em] text-[var(--ag-subtle)]">{t('SESIÓN', 'SESSION')}</p>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ag-muted)]">
              {t('Cierra sesión en este dispositivo o elimina tu cuenta de Agora. La eliminación borra tus datos personales y conserva el ledger PBOX anonimizado.', 'Sign out on this device or delete your Agora account. Deletion erases your personal data and keeps the anonymized PBOX ledger.')}
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button type="button" disabled={busy} onClick={() => void signOut()} className="flex-1 rounded-2xl bg-[#18181B] px-4 py-3 text-[10px] font-black uppercase tracking-wider text-white disabled:opacity-50">
                {t('CERRAR SESIÓN', 'SIGN OUT')}
              </button>
              <button type="button" disabled={busy} onClick={() => void deleteAccount()} className="flex-1 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[10px] font-black uppercase tracking-wider text-red-700 disabled:opacity-50">
                {t('ELIMINAR MI CUENTA', 'DELETE MY ACCOUNT')}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
