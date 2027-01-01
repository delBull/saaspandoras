'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { RefreshCw, Vote, ArrowUpRight } from 'lucide-react';
import { useAgoraWeb } from '@/components/agora/AgoraWebProvider';

interface GovernanceSpace {
  projectSlug: string;
  title: string;
  logoUrl?: string | null;
  chainName: string;
  governorAddress: string;
  explorerUrl: string | null;
}
interface GovernanceProposal {
  proposalId: string;
  projectSlug: string | null;
  projectTitle: string | null;
  description: string;
  statusName: string;
  forVotes: string;
  againstVotes: string;
  abstainVotes: string;
  isExecuted: boolean;
}

function short(addr: string) {
  return addr.length > 12 ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : addr;
}

export function AgoraDaosClient() {
  const { t } = useAgoraWeb();
  const [spaces, setSpaces] = useState<GovernanceSpace[]>([]);
  const [proposals, setProposals] = useState<GovernanceProposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/v1/agora/governance', { cache: 'no-store', headers: { Accept: 'application/json' } });
        const data = (await res.json().catch(() => null)) as { success?: boolean; spaces?: GovernanceSpace[]; proposals?: GovernanceProposal[] } | null;
        if (!res.ok || !data?.success) throw new Error(t('Gobernanza no disponible.', 'Governance unavailable.'));
        if (!active) return;
        setSpaces(Array.isArray(data.spaces) ? data.spaces : []);
        setProposals(Array.isArray(data.proposals) ? data.proposals : []);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : t('No se pudo cargar la gobernanza.', 'Could not load governance.'));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [reloadKey, t]);

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      <div className="space-y-2 pb-8">
        <p className="flex items-center gap-2 text-[10px] font-black italic uppercase tracking-[0.18em] text-[var(--ag-subtle)]">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--ag-action-solid)]" />
          ON-CHAIN
        </p>
        <h1 className="text-4xl font-black italic uppercase leading-none tracking-tighter sm:text-5xl">
          {t('GOBERNANZA', 'GOVERNANCE')}
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[var(--ag-muted)]">
          {t(
            'Espacios DAO de tenants publicados en Agora y sus propuestas on-chain.',
            'DAO spaces of tenants published on Agora and their on-chain proposals.',
          )}
        </p>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[0, 1].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-[2rem] border border-[var(--ag-border)] bg-[var(--ag-surface)]" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-[2rem] border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
          {error}
          <button onClick={() => setReloadKey((k) => k + 1)} className="mx-auto mt-3 flex items-center gap-1.5 rounded-full bg-[#18181B] px-4 py-2 text-[10px] font-bold text-white">
            <RefreshCw className="h-3.5 w-3.5" /> {t('Reintentar', 'Retry')}
          </button>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
          <div className="space-y-3">
            <p className="px-1 text-xs font-black italic uppercase tracking-[0.16em] text-[var(--ag-muted)]">
              {t('ESPACIOS DE GOBERNANZA', 'GOVERNANCE SPACES')}
            </p>
            {spaces.length === 0 ? (
              <div className="rounded-[2rem] border border-dashed border-[var(--ag-border-strong)] p-8 text-center text-xs text-[var(--ag-muted)]">
                {t('Sin espacios DAO publicados.', 'No published DAO spaces.')}
              </div>
            ) : (
              spaces.map((space) => (
                <div key={space.projectSlug} className="rounded-[2rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-5 shadow-sm transition hover:border-[var(--ag-border-strong)]">
                  <div className="flex items-start justify-between gap-3">
                    <Link href={`/marketplace/daos/${encodeURIComponent(space.projectSlug)}`} className="group flex min-w-0 flex-1 items-center gap-3">
                      {space.logoUrl && /^https?:\/\//.test(space.logoUrl) ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={space.logoUrl} alt="" className="h-11 w-11 shrink-0 rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] object-cover" />
                      ) : (
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#090B10] text-[#20F2D5]">
                          <Vote className="h-5 w-5" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-lg font-black italic uppercase tracking-tight group-hover:text-[var(--ag-action)]">{space.title}</p>
                        <p className="mt-1 font-mono text-[10px] text-[var(--ag-muted)]">
                          {space.chainName} · {short(space.governorAddress)}
                        </p>
                      </div>
                    </Link>
                    <span className="shrink-0 rounded-lg border border-[var(--ag-cyan-border)] bg-[var(--ag-cyan-soft)] px-2.5 py-1 text-[8px] font-black uppercase tracking-wide text-[var(--ag-cyan-text)]">
                      DAO
                    </span>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Link
                      href={`/marketplace/daos/${encodeURIComponent(space.projectSlug)}`}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#090B10] px-4 py-3 text-[10px] font-black uppercase tracking-wider text-white transition hover:bg-[#1A2230]"
                    >
                      {t('ENTRAR AL DAO', 'ENTER DAO')}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                    {space.explorerUrl ? (
                      <a
                        href={space.explorerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center rounded-2xl border border-[var(--ag-border-strong)] bg-[var(--ag-surface-alt)] px-4 py-3 text-[10px] font-black uppercase tracking-wider text-[var(--ag-text)] transition hover:border-[#090B10]"
                      >
                        {t('CONTRATO ↗', 'CONTRACT ↗')}
                      </a>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="space-y-3">
            <p className="px-1 text-xs font-black italic uppercase tracking-[0.16em] text-[var(--ag-muted)]">
              {t('PROPUESTAS', 'PROPOSALS')}
            </p>
            {proposals.length === 0 ? (
              <div className="rounded-[2rem] border border-dashed border-[var(--ag-border-strong)] p-8 text-center">
                <p className="text-sm font-black italic uppercase">{t('AÚN NO HAY PROPUESTAS PUBLICADAS', 'NO PUBLISHED PROPOSALS YET')}</p>
                <p className="mt-2 text-xs leading-relaxed text-[var(--ag-muted)]">
                  {t(
                    'Cuando un espacio DAO publique propuestas, las verás aquí con su estado y participación.',
                    'When a DAO space publishes proposals, you will see them here with status and participation.',
                  )}
                </p>
              </div>
            ) : (
              proposals.map((p) => (
                <div key={`${p.proposalId}-${p.projectSlug}`} className="rounded-[2rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-5 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    {p.projectSlug ? (
                      <Link href={`/marketplace/daos/${encodeURIComponent(p.projectSlug)}?tab=proposals`} className="text-lg font-black italic uppercase tracking-tight hover:text-[var(--ag-action)]">
                        {p.projectTitle || p.projectSlug}
                      </Link>
                    ) : (
                      <p className="text-lg font-black italic uppercase tracking-tight">{p.projectTitle || p.projectSlug || 'Proyecto'}</p>
                    )}
                    <span className="rounded-lg border border-[var(--ag-cyan-border)] bg-[var(--ag-cyan-soft)] px-2.5 py-1 text-[8px] font-black uppercase tracking-wide text-[var(--ag-cyan-text)]">{p.statusName}</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--ag-muted)]">{p.description}</p>
                  <p className="mt-2 text-[10px] text-[var(--ag-subtle)]">
                    {t('A favor', 'For')}: {p.forVotes} · {t('En contra', 'Against')}: {p.againstVotes} · {t('Abstención', 'Abstain')}: {p.abstainVotes}
                  </p>
                  {p.projectSlug ? (
                    <Link href={`/marketplace/daos/${encodeURIComponent(p.projectSlug)}?tab=proposals`} className="mt-3 inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[var(--ag-cyan-text)]">
                      {t('VER EN EL DAO', 'VIEW IN DAO')} <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
