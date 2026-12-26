'use client';

import React, { useState } from 'react';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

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

const VIEWS: Array<{ id: View; labelEs: string; labelEn: string }> = [
  { id: 'crear', labelEs: 'Crear pieza', labelEn: 'Create piece' },
  { id: 'biblioteca', labelEs: 'Biblioteca', labelEn: 'Library' },
  { id: 'cuenta', labelEs: 'Cuenta y GPU', labelEn: 'Account & GPU' },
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
  const { tr } = usePortalI18n();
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
            {tr(item.labelEs, item.labelEn)}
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
