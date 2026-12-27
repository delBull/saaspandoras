"use client";

import {useState, useTransition} from 'react';

type Item = {
    id: string;
    series: string;
    title: string;
    kind: string;
    scheduled_at: string;
    status: string;
    approved: boolean;
    ig_audio: string | null;
};

/**
 * Lista de próximas piezas de Instagram con su interruptor de aprobación.
 * La UI sólo propone: el servidor valida la sesión y actualiza el registro.
 */
export function ApprovalList({organizationSlug, initial}: {organizationSlug: string; initial: Item[]}) {
    const [items, setItems] = useState(initial);
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);

    const toggle = (series: string, approved: boolean) => {
        setError(null);
        startTransition(async () => {
            const response = await fetch(
                `/api/v1/portal/${encodeURIComponent(organizationSlug)}/content/approve`,
                {
                    method: 'POST',
                    headers: {'Content-Type': 'application/json'},
                    credentials: 'include',
                    body: JSON.stringify({series, approved}),
                },
            );
            if (!response.ok) {
                setError('No se pudo cambiar la aprobación.');
                return;
            }
            setItems((current) =>
                current.map((item) => (item.series === series ? {...item, approved} : item)),
            );
        });
    };

    if (!items.length) return null;

    return (
        <section className="rounded-2xl border border-white/10 bg-black/40 p-6">
            <header className="mb-4 flex items-center justify-between">
                <h2 className="text-sm uppercase tracking-[0.3em] text-[#C5A059]">Instagram · aprobación</h2>
                <span className="text-xs text-white/40">{items.length} pendientes</span>
            </header>
            {error ? <p className="mb-3 text-xs text-red-300">{error}</p> : null}
            <ul className="space-y-3">
                {items.map((item) => (
                    <li key={item.id} className="flex items-center gap-4 border-b border-white/5 pb-3 last:border-0">
                        <span className="w-28 shrink-0 text-xs text-white/40">
                            {new Date(item.scheduled_at).toLocaleString('es-MX', {
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                                timeZone: 'America/Mexico_City',
                            })}
                        </span>
                        <span className="w-14 shrink-0 text-xs uppercase tracking-widest text-white/50">{item.kind}</span>
                        <span className="flex-1 truncate text-sm text-white/80">{item.title}</span>
                        {item.ig_audio ? (
                            <span className="text-xs text-white/30">audio: {item.ig_audio}</span>
                        ) : null}
                        <span
                            className={
                                item.status === 'failed' ? 'text-xs text-red-300' : 'text-xs text-white/40'
                            }
                        >
                            {item.status}
                        </span>
                        <button
                            type="button"
                            disabled={pending}
                            onClick={() => toggle(item.series, !item.approved)}
                            className={
                                item.approved
                                    ? 'rounded-sm border border-[#C5A059]/60 bg-[#C5A059]/15 px-3 py-1 text-xs uppercase tracking-widest text-[#C5A059] disabled:opacity-40'
                                    : 'rounded-sm border border-white/15 px-3 py-1 text-xs uppercase tracking-widest text-white/60 hover:border-white/40 disabled:opacity-40'
                            }
                        >
                            {item.approved ? 'aprobada' : 'aprobar'}
                        </button>
                    </li>
                ))}
            </ul>
        </section>
    );
}
