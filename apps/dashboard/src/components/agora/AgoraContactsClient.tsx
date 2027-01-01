'use client';

import React, { useEffect, useState } from 'react';
import { useAgoraWeb } from '@/components/agora/AgoraWebProvider';

interface Contact {
  id: string;
  name: string;
  email?: string;
  wallet?: string;
  note?: string;
}

const KEY = 'agora.web.contacts.v1';

export function AgoraContactsClient() {
  const { t } = useAgoraWeb();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [wallet, setWallet] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setContacts(Array.isArray(JSON.parse(raw)) ? JSON.parse(raw) : []);
    } catch {
      // noop
    }
  }, []);

  function persist(next: Contact[]) {
    setContacts(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      setError(t('No se pudo guardar en este dispositivo.', 'Could not save on this device.'));
    }
  }

  function add() {
    setError(null);
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanWallet = wallet.trim();
    if (!cleanName) return setError(t('Escribe el nombre del contacto.', 'Enter the contact name.'));
    if (!cleanEmail && !cleanWallet) return setError(t('Agrega un correo o una wallet.', 'Add an email or wallet.'));
    if (cleanWallet && !/^0x[a-fA-F0-9]{40}$/.test(cleanWallet)) return setError(t('La wallet debe tener formato 0x… de 42 caracteres.', 'Wallet must be 0x… with 42 characters.'));
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return setError(t('Escribe un correo válido.', 'Enter a valid email.'));
    persist([{ id: `${Date.now()}`, name: cleanName, email: cleanEmail || undefined, wallet: cleanWallet || undefined, note: note.trim() || undefined }, ...contacts]);
    setName('');
    setEmail('');
    setWallet('');
    setNote('');
  }

  const input = 'w-full rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] px-4 py-3 text-sm outline-none focus:border-[#18181B]';

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      <div className="space-y-2 pb-6">
        <p className="text-[10px] font-black italic uppercase tracking-[0.18em] text-[var(--ag-subtle)]">{t('AGENDA LOCAL', 'LOCAL ADDRESS BOOK')}</p>
        <h1 className="text-4xl font-black italic uppercase leading-none tracking-tighter sm:text-5xl">{t('CONTACTOS', 'CONTACTS')}</h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[var(--ag-muted)]">
          {t(
            'Guarda personas de confianza con su correo o wallet. Los contactos se guardan sólo en este dispositivo; no se sincronizan ni se envían a ningún servidor.',
            'Save trusted people with their email or wallet. Contacts are stored only on this device; they are never synced or sent to any server.',
          )}
        </p>
      </div>
      <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-3 rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-6 shadow-sm">
          <p className="text-[10px] font-black italic uppercase tracking-[0.16em] text-[var(--ag-subtle)]">{t('NUEVO CONTACTO', 'NEW CONTACT')}</p>
          <input className={input} placeholder={t('Nombre', 'Name')} value={name} onChange={(e) => setName(e.target.value)} />
          <input className={input} placeholder={t('Correo (opcional)', 'Email (optional)')} value={email} onChange={(e) => setEmail(e.target.value)} />
          <input className={input} placeholder={t('Wallet 0x… (opcional)', 'Wallet 0x… (optional)')} value={wallet} onChange={(e) => setWallet(e.target.value)} />
          <input className={input} placeholder={t('Nota (opcional)', 'Note (optional)')} value={note} onChange={(e) => setNote(e.target.value)} />
          {error ? <p className="text-xs text-red-600">{error}</p> : null}
          <button type="button" onClick={add} className="w-full rounded-2xl bg-[#18181B] px-4 py-3 text-[10px] font-black uppercase tracking-wider text-white">
            {t('GUARDAR CONTACTO', 'SAVE CONTACT')}
          </button>
        </div>
        <div className="rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-5 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.06)] sm:p-6">
          {contacts.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--ag-muted)]">{t('Aún no tienes contactos guardados.', 'You have no saved contacts yet.')}</p>
          ) : (
            <div className="divide-y divide-[#F1F1F3]">
              {contacts.map((c) => (
                <div key={c.id} className="flex items-center gap-3 py-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#18181B] text-sm font-black italic text-[#20F2D5]">
                    {c.name.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{c.name}</p>
                    {c.email ? <p className="text-[11px] text-[var(--ag-muted)]">{c.email}</p> : null}
                    {c.wallet ? <p className="truncate font-mono text-[10px] text-[var(--ag-subtle)]">{c.wallet}</p> : null}
                    {c.note ? <p className="text-[11px] text-[var(--ag-muted)]">{c.note}</p> : null}
                  </div>
                  <button type="button" onClick={() => persist(contacts.filter((x) => x.id !== c.id))} className="px-2 text-xl text-[var(--ag-subtle)] hover:text-red-600" aria-label={t('Eliminar contacto', 'Delete contact')}>×</button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
