'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { ArrowLeft, ExternalLink, ShieldCheck } from 'lucide-react';
import { ConnectButton, useActiveAccount, useReadContract } from 'thirdweb/react';
import { getContract } from 'thirdweb';
import { chainWithOwnRpc } from '@/lib/web3/rpc-chains';
import { client } from '@saasfly/shared/thirdweb-client';
import { wallets } from '@/lib/wallets';
import { DAODashboard } from '@/components/dao/DAODashboard';
import { DAOSidebar } from '@/components/dao/DAOSidebar';
import { useAgoraWeb } from '@/components/agora/AgoraWebProvider';

const ZERO = '0x0000000000000000000000000000000000000000';

function short(addr: string): string {
  return addr.length > 12 ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : addr;
}

const fetcher = async (url: string) => {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP_${res.status}`);
  return res.json();
};

const VALID_TABS = ['overview', 'proposals', 'members', 'chat', 'staking', 'activities', 'docs', 'info'] as const;

export function AgoraDaoClient({ tenantSlug, initialTab }: { tenantSlug: string; initialTab?: string }) {
  const { t, theme } = useAgoraWeb();
  const slug = String(tenantSlug || '').toLowerCase();
  const startTab = VALID_TABS.includes((initialTab || 'overview') as (typeof VALID_TABS)[number])
    ? (initialTab || 'overview')
    : 'overview';
  const [activeView, setActiveView] = useState(startTab);

  // Validación pública: solo listings PUBLISHED pueden exponer su DAO en Agora.
  const { data: listing, error: listingError, isLoading: listingLoading } = useSWR(
    slug ? `/api/v1/marketplace/listings/${encodeURIComponent(slug)}` : null,
    fetcher,
  );
  const { data: project, error: projectError, isLoading: projectLoading } = useSWR(
    listing ? `/api/projects/${encodeURIComponent(slug)}` : null,
    fetcher,
  );

  const account = useActiveAccount();
  const rawChainId = Number(project?.chainId);
  const safeChainId = Number.isFinite(rawChainId) && rawChainId > 0 ? rawChainId : 8453;
  const chain = useMemo(() => chainWithOwnRpc(safeChainId), [safeChainId]);
  const dummyContract = useMemo(
    () => getContract({ client, chain, address: ZERO }),
    [chain],
  );
  const artifactAddress = project?.w2eConfig?.artifactAddress || project?.w2eConfig?.artifact_address || project?.licenseContractAddress;
  const licenseAddress =
    typeof artifactAddress === 'string' &&
    /^0x[a-fA-F0-9]{40}$/.test(artifactAddress)
      ? artifactAddress
      : undefined;
  const licenseContract = useMemo(
    () => (licenseAddress ? getContract({ client, chain, address: licenseAddress }) : undefined),
    [chain, licenseAddress],
  );

  const { data: votingPowerRaw } = useReadContract({
    contract: licenseContract || dummyContract,
    method: 'function getVotes(address) view returns (uint256)',
    params: [account?.address || ZERO],
    queryOptions: { enabled: !!licenseContract && !!account?.address },
  });
  const { data: tokenBalanceRaw } = useReadContract({
    contract: licenseContract || dummyContract,
    method: 'function balanceOf(address) view returns (uint256)',
    params: [account?.address || ZERO],
    queryOptions: { enabled: !!licenseContract && !!account?.address },
  });
  const { data: decimalsRaw } = useReadContract({
    contract: licenseContract || dummyContract,
    method: 'function decimals() view returns (uint8)',
    params: [],
    queryOptions: { enabled: !!licenseContract && project?.token_type === 'erc20' },
  });
  const decimals =
    decimalsRaw !== undefined ? Number(decimalsRaw) : project?.token_type === 'erc20' ? 18 : 0;
  const divisor = Math.pow(10, decimals);
  const votingPower = votingPowerRaw ? Number(votingPowerRaw) / divisor : 0;
  const tokenBalance = tokenBalanceRaw ? Number(tokenBalanceRaw) / divisor : 0;

  const loading = listingLoading || (!!listing && projectLoading);
  const notFound = !!listingError || !!projectError || (!!listing && !project);
  const governor =
    project?.governorContractAddress ||
    project?.votingContractAddress ||
    project?.governor_contract_address ||
    project?.voting_contract_address ||
    null;

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        <div className="h-40 animate-pulse rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)]" />
        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="h-96 animate-pulse rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)]" />
          <div className="h-96 animate-pulse rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)]" />
        </div>
      </div>
    );
  }

  if (notFound || !listing || !project) {
    return (
      <div className="mx-auto max-w-4xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        <Link href="/marketplace/daos" className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[var(--ag-muted)] hover:text-[var(--ag-text)]">
          <ArrowLeft className="h-4 w-4" /> {t('VOLVER A DAOS', 'BACK TO DAOS')}
        </Link>
        <div className="mt-5 rounded-[2.5rem] border border-dashed border-[var(--ag-border-strong)] bg-[var(--ag-surface)] p-10 text-center">
          <p className="text-2xl font-black italic uppercase tracking-tighter">{t('DAO NO DISPONIBLE EN AGORA', 'DAO NOT AVAILABLE ON AGORA')}</p>
          <p className="mt-2 text-sm text-[var(--ag-muted)]">
            {t('Este tenant no está publicado o no tiene un espacio DAO activo.', 'This tenant is not published or has no active DAO space.')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      <Link href="/marketplace/daos" className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[var(--ag-muted)] hover:text-[var(--ag-text)]">
        <ArrowLeft className="h-4 w-4" /> {t('VOLVER A DAOS', 'BACK TO DAOS')}
      </Link>

      <div className="mt-4 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="order-1 overflow-hidden rounded-[2.5rem] lg:col-start-1 lg:row-start-1 border border-[var(--ag-border)] bg-[var(--ag-surface)] p-6 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.08)] sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            {project.logoUrl || project.logo_url || listing.iconUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={project.logoUrl || project.logo_url || listing.iconUrl}
                alt=""
                className="h-14 w-14 shrink-0 rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] object-cover"
              />
            ) : null}
            <div className="min-w-0">
              <p className="text-[10px] font-black italic uppercase tracking-[0.18em] text-[var(--ag-cyan-text)]">
                {t('GOBERNANZA ON-CHAIN', 'ON-CHAIN GOVERNANCE')}
              </p>
              <h1 className="mt-1 truncate text-3xl font-black italic uppercase leading-none tracking-tighter sm:text-4xl">
                {project.title}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-[var(--ag-muted)]">
                <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] px-2 py-1 font-mono">
                  <ShieldCheck className="h-3 w-3" /> {safeChainId}
                </span>
                {governor ? (
                  <span className="font-mono">{t('Gobernador', 'Governor')} {short(String(governor))}</span>
                ) : (
                  <span className="text-[var(--ag-subtle)]">{t('Sin gobernador configurado', 'No governor configured')}</span>
                )}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {typeof project.discordUrl === 'string' && /^https:\/\/(discord\.gg|discord\.com)\//i.test(project.discordUrl) ? (
              <a
                href={project.discordUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-2xl border border-[var(--ag-border-strong)] bg-[var(--ag-surface-alt)] px-4 py-3 text-[10px] font-black uppercase tracking-wider text-[var(--ag-text)] transition hover:border-[#5865F2]"
              >
                {t('DISCUSIONES EN DISCORD', 'DISCUSSIONS ON DISCORD')}
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : null}
            <Link
              href={`/marketplace/${encodeURIComponent(slug)}`}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-[var(--ag-border-strong)] bg-[var(--ag-surface-alt)] px-4 py-3 text-[10px] font-black uppercase tracking-wider text-[var(--ag-text)] transition hover:border-[#090B10]"
            >
              {t('VER FICHA', 'VIEW LISTING')}
              <ExternalLink className="h-3 w-3" />
            </Link>
            <ConnectButton
              client={client}
              wallets={wallets}
              theme={theme}
              connectModal={{ showThirdwebBranding: false }}
              connectButton={{
                label: t('Conectar wallet', 'Connect wallet'),
                style: {
                  background: theme === 'dark' ? '#20F2D5' : '#090B10',
                  color: theme === 'dark' ? '#042F2E' : '#FFFFFF',
                  borderRadius: 16,
                  fontWeight: 800,
                },
              }}
            />
          </div>
        </div>

        <p className="mt-4 rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] p-4 text-[11px] leading-relaxed text-[var(--ag-muted)]">
          {t(
            "1 artefacto = 1 voto. Los artefactos son transferibles: quien los tenga en su wallet al votar tiene el poder de voto. La Access Card es soulbound (1 por wallet) y no otorga votos.",
            "1 artifact = 1 vote. Artifacts are transferable: whoever holds them in their wallet when voting has the voting power. The Access Card is soulbound (1 per wallet) and grants no votes.",
          )}
        </p>
        {account?.address ? (
          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div className="rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] p-4">
              <p className="text-[9px] font-black uppercase tracking-wider text-[var(--ag-subtle)]">{t('TU PODER DE VOTO', 'YOUR VOTING POWER')}</p>
              <p className="mt-1 font-mono text-xl font-black text-[var(--ag-text)]">{votingPower.toLocaleString()}</p>
            </div>
            <div className="rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] p-4">
              <p className="text-[9px] font-black uppercase tracking-wider text-[var(--ag-subtle)]">{t('TU BALANCE', 'YOUR BALANCE')}</p>
              <p className="mt-1 font-mono text-xl font-black text-[var(--ag-text)]">{tokenBalance.toLocaleString()}</p>
            </div>
            <div className="col-span-2 rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] p-4 sm:col-span-1">
              <p className="text-[9px] font-black uppercase tracking-wider text-[var(--ag-subtle)]">{t('WALLET', 'WALLET')}</p>
              <p className="mt-1 truncate font-mono text-sm text-[var(--ag-text)]">{short(account.address)}</p>
            </div>
          </div>
        ) : (
          <p className="mt-5 rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] p-4 text-xs text-[var(--ag-muted)]">
            {t(
              'Conecta tu wallet para consultar tu poder de voto, delegar, votar propuestas, adquirir artefactos y participar en el DAO.',
              'Connect your wallet to check your voting power, delegate, vote on proposals, acquire artifacts and take part in the DAO.',
            )}
          </p>
        )}
        </section>


        <div className="agora-legacy-scope order-2 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-[calc(100dvh-7.5rem)] lg:self-start">
          <DAOSidebar
            project={project}
            activeView={activeView}
            onViewChange={setActiveView}
            isOwner={false}
            votingPower={votingPower}
            tokenBalance={tokenBalance}
            className="agora-dao-sidebar"
          />
        </div>
        <div className="agora-legacy-scope agora-dao-scope order-3 min-w-0 lg:col-start-1 lg:row-start-2">
          <DAODashboard project={project} activeView={activeView} isOwner={false} />
        </div>
      </div>
    </div>
  );
}
