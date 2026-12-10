'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Botón «copiar» del calendario de lanzamientos.
 *
 * La agenda es de sólo lectura: lo único que este componente puede hacer es
 * poner el copy en el portapapeles. No publica, no marca nada y no habla con
 * el servidor. Publicar en LinkedIn es un acto humano, desde el perfil personal
 * (ver `docs/LINKEDIN-ESTRATEGIA-MANUAL.md`).
 */

type CopyState = 'idle' | 'copied' | 'error';

export function CopyButton({ text, label = 'Copiar' }: { text: string; label?: string }) {
  const [state, setState] = useState<CopyState>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const copy = useCallback(async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        // `navigator.clipboard` exige contexto seguro; el portal puede servirse
        // en http durante desarrollo y ahí no existe. Sin fallback, el botón
        // diría «copiado» sin haber copiado.
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.top = '-1000px';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(area);
        if (!ok) throw new Error('execCommand("copy") devolvió false');
      }
      setState('copied');
    } catch {
      setState('error');
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), 2500);
  }, [text]);

  return (
    <button
      type="button"
      onClick={copy}
      aria-live="polite"
      className={`shrink-0 rounded-full border px-3 py-1 text-[10px] font-mono uppercase tracking-wider transition ${
        state === 'copied'
          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
          : state === 'error'
            ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
            : 'border-white/15 bg-white/[0.03] text-zinc-300 hover:border-white/30 hover:text-white'
      }`}
    >
      {state === 'copied' ? 'Copiado' : state === 'error' ? 'No se pudo copiar' : label}
    </button>
  );
}
