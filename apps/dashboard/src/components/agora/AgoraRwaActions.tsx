'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import useSWR from 'swr';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Loader2,
  ShieldCheck,
  Ticket,
  Wallet,
  X,
} from 'lucide-react';
import { ConnectButton, useActiveAccount, useReadContract } from 'thirdweb/react';
import { getContract } from 'thirdweb';
import { chainWithOwnRpc } from '@/lib/web3/rpc-chains';
import { client } from '@saasfly/shared/thirdweb-client';
import { wallets } from '@/lib/wallets';
import { getProjectPhasesWithStats } from '@saasfly/shared/phase-utils';
import AccessCardPurchaseModal from '@/components/modals/AccessCardPurchaseModal';
import { useAgoraWeb } from '@/components/agora/AgoraWebProvider';

const ZERO = '0x0000000000000000000000000000000000000000';

function isValidAddress(addr: unknown): addr is string {
  return typeof addr === 'string' && /^0x[a-fA-F0-9]{40}$/.test(addr) && addr !== ZERO;
}

const fetcher = async (url: string) => {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP_${res.status}`);
  return res.json();
};

export function AgoraRwaActions({ tenantSlug, title }: { tenantSlug: string; title: string }) {
  const { t, theme } = useAgoraWeb();
  const slug = String(tenantSlug || '').toLowerCase();
  const { data: project, error, isLoading } = useSWR(
    slug ? `/api/projects/${encodeURIComponent(slug)}` : null,
    fetcher,
  );

  const account = useActiveAccount();
  const [mounted, setMounted] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [isAccessOpen, setIsAccessOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!panelOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [panelOpen]);

  const rawChainId = Number(project?.chainId);
  const safeChainId = Number.isFinite(rawChainId) && rawChainId > 0 ? rawChainId : 8453;
  const chain = useMemo(() => chainWithOwnRpc(safeChainId), [safeChainId]);
  const dummyContract = useMemo(() => getContract({ client, chain, address: ZERO }), [chain]);

  const resolvedAccessCard = [
    project?.w2eConfig?.accessCardAddress,
    project?.w2eConfig?.access_card_address,
    project?.licenseContractAddress,
  ].find(isValidAddress);
  const resolvedArtifact = [
    project?.w2eConfig?.artifactAddress,
    project?.w2eConfig?.artifact_address,
    project?.licenseContractAddress,
  ].find(isValidAddress);
  const licenseContract = useMemo(
    () => (resolvedAccessCard ? getContract({ client, chain, address: resolvedAccessCard }) : undefined),
    [chain, resolvedAccessCard],
  );
  const artifactContract = useMemo(
    () => (resolvedArtifact ? getContract({ client, chain, address: resolvedArtifact }) : undefined),
    [chain, resolvedArtifact],
  );

  const { data: licenseBalance } = useReadContract({
    contract: licenseContract || dummyContract,
    method: 'function balanceOf(address) view returns (uint256)',
    params: [account?.address || ZERO],
    queryOptions: { enabled: !!licenseContract && !!account?.address },
  });
  const { data: totalSupply } = useReadContract({
    contract: artifactContract || dummyContract,
    method: 'function totalSupply() view returns (uint256)',
    params: [],
    queryOptions: { enabled: !!artifactContract },
  });

  const rawCount = licenseBalance ? Number(licenseBalance) : 0;
  const tokenType = (project as any)?.tokenType || 'erc20';
  const normalizedArtifactCount = tokenType === 'erc721' ? (rawCount > 0 ? 1 : 0) : rawCount;
  const hasAccess = rawCount > 0;

  const phases = useMemo(() => {
    if (!project) return [];
    try {
      return getProjectPhasesWithStats(project, totalSupply ? Number(totalSupply) : 0);
    } catch {
      return [];
    }
  }, [project, totalSupply]);

  const activePhase = useMemo(
    () => phases.find((p: any) => p.status === 'active' && !p.stats?.isSoldOut) || null,
    [phases],
  );

  // Deep-link desde app nativa / campañas: ?action=panel|access|artifacts
  useEffect(() => {
    if (!project || typeof window === 'undefined') return;
    const action = new URLSearchParams(window.location.search).get('action');
    if (action === 'panel') {
      setPanelOpen(true);
    }
    if (action === 'access') {
      setPanelOpen(true);
      if (!hasAccess) setIsAccessOpen(true);
    }
    if (action === 'artifacts') {
      setPanelOpen(true);
    }
  }, [project, activePhase, hasAccess]);

  const currencySymbol = safeChainId === 8453 || safeChainId === 84532 ? 'USDC' : 'ETH';

  function formatPhasePrice(phase: any): string {
    // Mismo precio/fase que sincroniza el checkout legacy de Pandora's.
    const raw = Number(phase?.tokenPrice || phase?.price || 0);
    if (!raw) return t('Gratis', 'Free');
    const maxDigits = raw < 1 ? 6 : 2;
    return `${raw.toLocaleString(undefined, { maximumFractionDigits: maxDigits })} ${currencySymbol}`;
  }

  if (!mounted) return null;

  const trigger = (
    <AnimatePresence>
      {!panelOpen ? (
        <motion.button
          key="rwa-tab"
          type="button"
          onClick={() => setPanelOpen(true)}
          aria-label={t('Abrir acceso, tickets y DAO', 'Open access, tickets and DAO')}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          whileHover={{ y: -3 }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          className="agora-rwa-tab group flex w-full items-center gap-3 rounded-3xl px-4 py-4 text-left"
        >
          <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#20F2D5]/15 text-[#20F2D5]">
            <Ticket className="h-4 w-4" />
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 animate-pulse rounded-full bg-[#20F2D5] shadow-[0_0_12px_#20F2D5]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[9px] font-black uppercase tracking-[0.18em] text-[#20F2D5]">
              {title} · RWA
            </span>
            <span className="mt-0.5 block text-[13px] font-black italic uppercase leading-tight tracking-tight text-white">
              {t('Acceso · Tickets · DAO', 'Access · Tickets · DAO')}
            </span>
            <span className="mt-1 flex items-center gap-1 text-[8px] font-bold uppercase tracking-[0.14em] text-white/50 group-hover:text-white/80">
              {t('Abrir panel', 'Open panel')} <ArrowRight className="h-3 w-3" />
            </span>
          </span>
        </motion.button>
      ) : null}
    </AnimatePresence>
  );

  const drawer = createPortal(
    <div className={theme === 'dark' ? 'agora-theme agora-dark' : 'agora-theme'}>
      {/* Drawer lateral premium — adaptativo light/dark con transición spring */}
      <AnimatePresence>
        {panelOpen ? (
          <motion.div
            key="rwa-panel"
            className="fixed inset-0 z-50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            <motion.button
              type="button"
              aria-label={t('Cerrar panel', 'Close panel')}
              onClick={() => setPanelOpen(false)}
              className="absolute inset-0 h-full w-full cursor-default bg-black/55 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label={t('Acceso, tickets y DAO', 'Access, tickets and DAO')}
              initial={{ x: '100%', opacity: 0.7 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '100%', opacity: 0.7 }}
              transition={{ type: 'spring', stiffness: 300, damping: 32, mass: 0.9 }}
              className="absolute right-0 top-0 flex h-[100dvh] w-full max-w-[720px] flex-col overflow-hidden border-l border-[var(--ag-border)] bg-[var(--ag-surface)] text-[var(--ag-text)] shadow-[0_0_120px_-24px_rgba(0,0,0,0.45)]"
            >
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08, duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="relative shrink-0 overflow-hidden border-b border-[var(--ag-border)] bg-gradient-to-br from-[var(--ag-surface)] via-[var(--ag-surface)] to-[var(--ag-cyan-soft)] px-6 py-6 sm:px-8"
              >
                <span className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#20F2D5]/20 blur-3xl" />
                <span className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-[var(--ag-action-solid)]/15 blur-3xl" />
                <button
                  type="button"
                  onClick={() => setPanelOpen(false)}
                  aria-label={t('Cerrar', 'Close')}
                  className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--ag-border-strong)] bg-[var(--ag-surface)]/70 text-[var(--ag-muted)] backdrop-blur transition hover:text-[var(--ag-text)]"
                >
                  <X className="h-4 w-4" />
                </button>
                <div className="relative">
                  <p className="text-[10px] font-black italic uppercase tracking-[0.2em] text-[var(--ag-cyan-text)]">
                    {t('ACTIVO REAL · RWA VERIFICADO', 'REAL-WORLD ASSET · VERIFIED RWA')} · BASE
                  </p>
                  <h2 className="mt-2 max-w-md text-3xl font-black italic uppercase leading-none tracking-tighter">
                    {t('ACCESO, TICKETS Y GOBERNANZA', 'ACCESS, TICKETS & GOVERNANCE')}
                  </h2>
                  <p className="mt-3 max-w-lg text-xs leading-relaxed text-[var(--ag-muted)]">
                    {t(
                      'Obtén primero tu acceso/membresía, adquiere artefactos en las fases activas y entra al DAO con tu wallet conectada. Todo desde Agora.',
                      'First get your access/membership, acquire artifacts in active phases and enter the DAO with your wallet connected. All from Agora.',
                    )}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-2">
                    <ConnectButton
                      client={client}
                      wallets={wallets}
                      theme={theme}
                      connectModal={{ showThirdwebBranding: false }}
                      connectButton={{
                        label: t('Conectar wallet', 'Connect wallet'),
                        style: {
                          background: 'var(--ag-action-solid)',
                          color: '#FFFFFF',
                          borderRadius: 16,
                          fontWeight: 800,
                        },
                      }}
                    />
                    {account?.address ? (
                      <span className="inline-flex items-center gap-1.5 rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] px-3.5 py-2 text-[10px] text-[var(--ag-muted)]">
                        <Wallet className="h-3.5 w-3.5 text-[var(--ag-cyan-text)]" />
                        <span className="font-mono">{account.address.slice(0, 6)}…{account.address.slice(-4)}</span>
                      </span>
                    ) : (
                      <span className="text-[10px] text-[var(--ag-subtle)]">
                        {t('Conecta tu wallet para firmar transacciones on-chain.', 'Connect your wallet to sign on-chain transactions.')}
                      </span>
                    )}
                  </div>
                </div>
              </motion.div>

              <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6 sm:px-8">
                {isLoading ? (
                  <div className="flex items-center gap-2 rounded-3xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] p-5 text-xs text-[var(--ag-muted)]">
                    <Loader2 className="h-4 w-4 animate-spin text-[var(--ag-cyan-text)]" /> {t('Cargando protocolo…', 'Loading protocol…')}
                  </div>
                ) : error || !project ? (
                  <div className="rounded-3xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] p-5 text-xs text-[var(--ag-muted)]">
                    {t(
                      'No fue posible cargar el protocolo on-chain en este momento. Intenta de nuevo.',
                      'Could not load the on-chain protocol right now. Please try again.',
                    )}
                  </div>
                ) : (
                  <>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="flex flex-col rounded-3xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] p-5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[9px] font-black uppercase tracking-[0.16em] text-[var(--ag-subtle)]">{t('PASO 1', 'STEP 1')}</span>
                          {hasAccess ? (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--ag-cyan-border)] bg-[var(--ag-cyan-soft)] px-2 py-0.5 text-[8px] font-black uppercase tracking-wide text-[var(--ag-cyan-text)]">
                              <CheckCircle2 className="h-3 w-3" /> {t('VERIFICADO', 'VERIFIED')}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-3 text-sm font-black italic uppercase tracking-tight">{t('Acceso / membresía', 'Access / membership')}</p>
                        <p className="mt-1 flex-1 text-[11px] leading-relaxed text-[var(--ag-muted)]">
                          {hasAccess
                            ? t('Tu wallet ya tiene el acceso de este protocolo.', 'Your wallet already holds access to this protocol.')
                            : t('Access Card del protocolo. Requisito para beneficios y participación.', 'Protocol Access Card. Required for perks and participation.')}
                        </p>
                        {hasAccess ? (
                          <div className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-[var(--ag-cyan-border)] bg-[var(--ag-cyan-soft)] px-4 py-3 text-[10px] font-black uppercase tracking-wider text-[var(--ag-cyan-text)]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {t('ACCESO VERIFICADO · 1 POR USUARIO', 'ACCESS VERIFIED · 1 PER USER')}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setIsAccessOpen(true)}
                            disabled={!licenseContract}
                            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--ag-action-solid)] px-4 py-3 text-[10px] font-black uppercase tracking-wider text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Ticket className="h-3.5 w-3.5" />
                            {t('OBTENER ACCESO', 'GET ACCESS')}
                          </button>
                        )}
                      </div>

                      <div className="flex flex-col rounded-3xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] p-5">
                        <span className="text-[9px] font-black uppercase tracking-[0.16em] text-[var(--ag-subtle)]">{t('PASO 2', 'STEP 2')}</span>
                        <p className="mt-3 text-sm font-black italic uppercase tracking-tight">{t('Tickets / artefactos', 'Tickets / artifacts')}</p>
                        <p className="mt-1 flex-1 text-[11px] leading-relaxed text-[var(--ag-muted)]">
                          {phases.length > 0
                            ? t(`${phases.length} fase(s) configurada(s) en el protocolo.`, `${phases.length} phase(s) configured on the protocol.`)
                            : t('Sin fases de venta configuradas.', 'No sale phases configured.')}
                        </p>
                        {activePhase ? (
                          <Link
                            href={`/pay/${encodeURIComponent(slug)}/${encodeURIComponent(String(activePhase.id || activePhase.name || 'default'))}`}
                            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-[var(--ag-border-strong)] bg-[var(--ag-surface)] px-4 py-3 text-[10px] font-black uppercase tracking-wider text-[var(--ag-text)] transition hover:border-[var(--ag-action-solid)]"
                          >
                            <Coins className="h-3.5 w-3.5 text-[var(--ag-action)]" />
                            {t('ADQUIRIR ARTEFACTOS', 'BUY ARTIFACTS')}
                          </Link>
                        ) : (
                          <div className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-[var(--ag-border-strong)] bg-[var(--ag-surface)] px-4 py-3 text-[10px] font-black uppercase tracking-wider text-[var(--ag-text)] opacity-40">
                            <Coins className="h-3.5 w-3.5 text-[var(--ag-action)]" />
                            {t('SIN FASE ACTIVA', 'NO ACTIVE PHASE')}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col rounded-3xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] p-5">
                        <span className="text-[9px] font-black uppercase tracking-[0.16em] text-[var(--ag-subtle)]">{t('PASO 3', 'STEP 3')}</span>
                        <p className="mt-3 text-sm font-black italic uppercase tracking-tight">{t('DAO y votación', 'DAO & voting')}</p>
                        <p className="mt-1 flex-1 text-[11px] leading-relaxed text-[var(--ag-muted)]">
                          {t('Propuestas on-chain, miembros, tesorería y voto con tu wallet.', 'On-chain proposals, members, treasury and voting with your wallet.')}
                        </p>
                        <Link
                          href={`/marketplace/daos/${encodeURIComponent(slug)}`}
                          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--ag-action-solid)] px-4 py-3 text-[10px] font-black uppercase tracking-wider text-white transition hover:opacity-90"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {t('ENTRAR AL DAO', 'ENTER THE DAO')}
                        </Link>
                      </div>
                    </div>

                    {phases.length > 0 ? (
                      <div>
                        <div className="mb-3 px-1">
                          <p className="text-[10px] font-black italic uppercase tracking-[0.18em] text-[var(--ag-subtle)]">
                            {t('FASES DE VENTA', 'SALE PHASES')}
                          </p>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          {phases.map((phase: any) => {
                            const isActive = phase.status === 'active' && !phase.stats?.isSoldOut;
                            return (
                              <div key={phase.id || `${phase.name}-${phase.phaseIndex}`} className="rounded-3xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] p-5">
                                <div className="flex items-start justify-between gap-2">
                                  <p className="text-sm font-black italic uppercase tracking-tight">{phase.name}</p>
                                  <span
                                    className={`shrink-0 rounded-lg border px-2 py-0.5 text-[8px] font-black uppercase tracking-wide ${
                                      isActive
                                        ? 'border-[var(--ag-cyan-border)] bg-[var(--ag-cyan-soft)] text-[var(--ag-cyan-text)]'
                                        : 'border-[var(--ag-border)] bg-[var(--ag-surface)] text-[var(--ag-subtle)]'
                                    }`}
                                  >
                                    {phase.statusLabel || phase.status}
                                  </span>
                                </div>
                                <p className="mt-2 text-[11px] leading-relaxed text-[var(--ag-muted)]">
                                  {phase.description || t('Fase de adquisición del protocolo.', 'Protocol acquisition phase.')}
                                </p>
                                <div className="mt-4 flex items-end justify-between gap-3">
                                  <div>
                                    <p className="text-[8px] font-black uppercase tracking-wider text-[var(--ag-subtle)]">{t('PRECIO', 'PRICE')}</p>
                                    <p className="mt-0.5 font-mono text-lg font-black text-[var(--ag-text)]">{formatPhasePrice(phase)}</p>
                                  </div>
                                  <div className="text-right">
                                    <p className="text-[8px] font-black uppercase tracking-wider text-[var(--ag-subtle)]">{t('DISPONIBLE', 'AVAILABLE')}</p>
                                    <p className="mt-0.5 font-mono text-xs text-[var(--ag-muted)]">{Number(phase.stats?.remainingTokens || 0).toLocaleString()}</p>
                                  </div>
                                </div>
                                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[var(--ag-border)]">
                                  <div
                                    className="h-full rounded-full bg-gradient-to-r from-[#20F2D5] to-[#5B5BFF]"
                                    style={{ width: `${Math.min(100, Math.max(0, Number(phase.stats?.percent || 0)))}%` }}
                                  />
                                </div>
                                {isActive ? (
                                  <Link
                                    href={`/pay/${encodeURIComponent(slug)}/${encodeURIComponent(String(phase.id || phase.name || 'default'))}`}
                                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--ag-action-solid)] px-3 py-3 text-[9px] font-black uppercase tracking-wider text-white transition hover:opacity-90"
                                  >
                                    {t('ADQUIRIR ARTEFACTOS', 'BUY ARTIFACTS')}
                                  </Link>
                                ) : (
                                  <button
                                    type="button"
                                    disabled
                                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--ag-surface)] px-3 py-3 text-[9px] font-black uppercase tracking-wider text-[var(--ag-subtle)] disabled:cursor-not-allowed"
                                  >
                                    {phase.status === 'sold_out' ? t('AGOTADO', 'SOLD OUT') : t('PRÓXIMAMENTE', 'COMING SOON')}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}

                    <p className="rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] p-4 text-[10px] leading-relaxed text-[var(--ag-subtle)]">
                      {t(
                        'La adquisición se completa en el checkout de Pandora\'s (mismo flujo del portal S\'Narai). Agora presenta la evidencia y el acceso; no hay promesas de rendimiento ni precio.',
                        'Transactions execute on-chain on S\'Narai protocol (Base). Agora only presents the interface and shows evidence; no return or price promises.',
                      )}
                    </p>
                  </>
                )}
              </div>
            </motion.aside>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {project ? (
        <div className="agora-legacy-scope agora-modal-premium">
          <AccessCardPurchaseModal
            isOpen={isAccessOpen}
            onClose={() => setIsAccessOpen(false)}
            project={project}
            licenseContract={licenseContract}
          />
        </div>
      ) : null}
    </div>,
    document.body,
  ) as unknown as React.ReactElement;

  return (
    <>
      {trigger}
      {drawer}
    </>
  );
}
