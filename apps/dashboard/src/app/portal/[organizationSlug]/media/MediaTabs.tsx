'use client';

import React, { useState } from 'react';

/**
 * Selector de vistas del Media Studio del tenant.
 *
 * El problema no era la falta de funciones, era que todas se veían a la vez:
 * compositor + biblioteca + estudio GPU + recarga de saldo, todo apilado. Aquí
 * se muestra **una** cosa a la vez y el resto queda a un clic.
 *
 * Es sólo presentación: cada vista conserva sus permisos y sus llamadas. Nada de
 * autorización vive en este componente.
 */
type View = 'crear' | 'biblioteca' | 'cuenta';

const VIEWS: Array<{ id: View; label: string }> = [
  { id: 'crear', label: 'Crear pieza' },
  { id: 'biblioteca', label: 'Biblioteca' },
  { id: 'cuenta', label: 'Cuenta y GPU' },
];

export function MediaTabs({
  composer,
  library,
  account,
}: {
  composer: React.ReactNode;
  library: React.ReactNode;
  account: React.ReactNode;
}) {
  const [view, setView] = useState<View>('crear');

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/30 p-1 w-full sm:w-fit">
        {VIEWS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setView(item.id)}
            className={
              view === item.id
                ? 'flex-1 sm:flex-none rounded-lg bg-white/[0.08] px-3 py-1.5 text-[11px] font-mono uppercase tracking-wider text-white'
                : 'flex-1 sm:flex-none rounded-lg px-3 py-1.5 text-[11px] font-mono uppercase tracking-wider text-zinc-500 hover:text-zinc-300'
            }
          >
            {item.label}
          </button>
        ))}
      </div>

      <div>
        {view === 'crear' && composer}
        {view === 'biblioteca' && library}
        {view === 'cuenta' && account}
      </div>
    </div>
  );
}
