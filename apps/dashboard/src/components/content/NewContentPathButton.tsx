'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, X } from 'lucide-react';

/**
 * “Nuevo camino”: crea 4 reels + 4 historias DRAFT en el calendario del tenant
 * a partir de una plantilla. No publica nada; el copy, keyword/entregable y la
 * aprobación humana siguen siendo obligatorios.
 */
export function NewContentPathButton({ organizationSlug }: { organizationSlug: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [vertical, setVertical] = useState('growth');
  const [startDate, setStartDate] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch('/api/v1/portal/content-paths', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          organizationSlug,
          name,
          vertical,
          ...(startDate ? { startDate } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) throw new Error(data?.error || 'No se pudo crear el camino.');
      setMessage(`Camino creado (${data.created} borradores). Revisa el calendario y completa copy/keyword.`);
      setName('');
      router.refresh();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'No se pudo crear el camino.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/30 bg-violet-500/10 px-3 py-1.5 text-zinc-100 hover:bg-violet-500/20"
      >
        <Plus className="h-3.5 w-3.5" />
        Nuevo camino
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="relative w-full max-w-md space-y-4 rounded-2xl border border-white/10 bg-[#0C0C12] p-5 text-white shadow-2xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Cerrar"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-zinc-500 hover:bg-white/5 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-violet-300">Camino de contenido</p>
              <h2 className="mt-1 text-base font-bold">Nuevo camino (borradores)</h2>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                Crea 4 reels + 4 historias semanales en DRAFT. No se publica nada hasta que definas copy,
                keyword/entregable y apruebes cada pieza.
              </p>
            </div>
            <label className="block space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">Nombre del camino</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Ruta storytelling · regalo al final"
                className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white outline-none focus:border-violet-400/50"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">Vertical</span>
                <select
                  value={vertical}
                  onChange={(e) => setVertical(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0F0F16] px-3 py-2 text-sm text-white outline-none focus:border-violet-400/50"
                >
                  <option value="growth">Growth</option>
                  <option value="rwa">RWA</option>
                  <option value="sistema">Sistema / Hermes</option>
                  <option value="filtro">Filtro</option>
                  <option value="historia">Historia</option>
                  <option value="general">General</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">Inicio</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0F0F16] px-3 py-2 text-sm text-white outline-none focus:border-violet-400/50"
                />
              </label>
            </div>
            {message ? <p className="text-xs text-emerald-300">{message}</p> : null}
            {error ? <p className="text-xs text-rose-300">{error}</p> : null}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-xl border border-white/10 px-4 py-2 text-xs text-zinc-300 hover:bg-white/5"
              >
                Cerrar
              </button>
              <button
                type="button"
                disabled={busy || name.trim().length < 3}
                onClick={submit}
                className="rounded-xl bg-violet-500 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-400 disabled:opacity-50"
              >
                {busy ? 'Creando…' : 'Crear borradores'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
