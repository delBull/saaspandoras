import { ethers } from 'ethers';
import {
  db,
  projects,
  daoMembers,
  eq,
  and,
  isNotNull,
} from '@saasfly/db-core';
import { BASE_MAINNET_RPC, BASE_SEPOLIA_RPC } from '@/lib/web3/rpc-chains';
import { createNotification } from '@/lib/agora-notifications';
import { resolveCoreUser } from '@/lib/pbox/ledger';

const GOVERNOR_ABI = [
  'function proposalCount() view returns (uint256)',
  'function proposals(uint256) view returns (uint256 id, address proposer, string description, uint256 startTime, uint256 endTime, uint256 forVotes, uint256 againstVotes, uint8 state, uint8 proposalType, bool executed)',
];

const NOTIFY_WINDOW_SECONDS = 14 * 24 * 60 * 60;

function providerForChain(chainId: number): ethers.providers.StaticJsonRpcProvider {
  const rpc = chainId === 84532 || chainId === 11155111 ? BASE_SEPOLIA_RPC : BASE_MAINNET_RPC;
  return new ethers.providers.StaticJsonRpcProvider(rpc, chainId);
}

function shortDescription(text: string): string {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return 'Nueva actividad en la gobernanza del tenant.';
  return clean.length > 160 ? `${clean.slice(0, 157)}…` : clean;
}

/**
 * Sincroniza propuestas del W2EGovernor por proyecto publicado con DAO y crea
 * notificaciones idempotentes para los miembros registrados en `dao_members`.
 * No es autoridad de voto ni escribe estado de propuestas: sólo notifica.
 */
export async function syncGovernanceNotifications(options?: { dryRun?: boolean; now?: number }) {
  const dryRun = options?.dryRun === true;
  const now = options?.now ?? Math.floor(Date.now() / 1000);

  const projectRows = await db
    .select({
      id: projects.id,
      slug: projects.slug,
      title: projects.title,
      governorContractAddress: projects.governorContractAddress,
      chainId: projects.chainId,
    })
    .from(projects)
    .where(
      and(
        eq(projects.isDeleted, false),
        isNotNull(projects.governorContractAddress),
      ),
    );

  const summary = {
    dryRun,
    projects: 0,
    proposalsChecked: 0,
    notificationsCreated: 0,
    duplicatesOrSkipped: 0,
    errors: [] as string[],
  };

  for (const project of projectRows) {
    const governorAddress = String(project.governorContractAddress || '');
    if (!/^0x[a-fA-F0-9]{40}$/.test(governorAddress)) continue;
    const chainId = Number(project.chainId || 8453) || 8453;
    summary.projects += 1;

    try {
      const provider = providerForChain(chainId);
      const governor = new ethers.Contract(governorAddress, GOVERNOR_ABI, provider);
      const total = Number(await governor.proposalCount());
      const maxToCheck = Math.min(total, 20);

      const memberRows = await db
        .select({ wallet: daoMembers.wallet })
        .from(daoMembers)
        .where(eq(daoMembers.projectId, project.id))
        .limit(1000);
      const wallets = Array.from(new Set(memberRows.map((m) => String(m.wallet || '').toLowerCase()).filter(Boolean)));
      if (wallets.length === 0) continue;

      const recipients: string[] = [];
      for (const wallet of wallets) {
        try {
          const user = await resolveCoreUser({ walletAddress: wallet });
          if (user?.id) recipients.push(String(user.id));
        } catch {
          // Un miembro sin usuario Core no bloquea al resto.
        }
      }
      const userIds = Array.from(new Set(recipients));
      if (userIds.length === 0) continue;

      for (let i = Math.max(1, total - maxToCheck + 1); i <= total; i++) {
        summary.proposalsChecked += 1;
        const p = await governor.proposals(i);
        const proposalId = String(p.id ?? p[0] ?? i);
        const description = String(p.description ?? p[2] ?? '');
        const startTime = Number(p.startTime ?? p[3] ?? 0);
        const endTime = Number(p.endTime ?? p[4] ?? 0);
        const executed = Boolean(p.executed ?? p[9] ?? false);

        const isFresh = startTime > 0 && now - startTime <= NOTIFY_WINDOW_SECONDS;
        const executedFresh = executed && endTime > 0 && now - endTime <= NOTIFY_WINDOW_SECONDS;

        if (!isFresh && !executedFresh) continue;

        for (const userId of userIds) {
          const jobs: Array<{
            type: string;
            title: string;
            body: string;
            dedupeKey: string;
            data: Record<string, unknown>;
          }> = [];

          if (isFresh) {
            jobs.push({
              type: 'proposal_created',
              title: `Nueva propuesta · ${project.title}`,
              body: shortDescription(description),
              dedupeKey: `gov:${chainId}:${governorAddress.toLowerCase()}:${proposalId}:created`,
              data: { proposalId, chainId, governorAddress, projectSlug: project.slug },
            });
          }
          if (executedFresh) {
            jobs.push({
              type: 'proposal_executed',
              title: `Propuesta ejecutada · ${project.title}`,
              body: shortDescription(description),
              dedupeKey: `gov:${chainId}:${governorAddress.toLowerCase()}:${proposalId}:executed`,
              data: { proposalId, chainId, governorAddress, projectSlug: project.slug },
            });
          }

          for (const job of jobs) {
            if (dryRun) {
              summary.notificationsCreated += 1;
              continue;
            }
            const res = await createNotification({
              userId,
              category: 'governance',
              type: job.type,
              title: job.title,
              body: job.body,
              deepLink: `/marketplace/daos/${encodeURIComponent(project.slug || '')}`,
              data: job.data,
              dedupeKey: job.dedupeKey,
            });
            if (res.id) summary.notificationsCreated += 1;
            else summary.duplicatesOrSkipped += 1;
          }
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      summary.errors.push(`${project.slug}: ${message}`);
    }
  }

  return summary;
}
