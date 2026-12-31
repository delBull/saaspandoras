import { NextResponse } from 'next/server';
import {
  db,
  marketplaceListings,
  projects,
  governanceProposals,
  eq,
  and,
  inArray,
  desc,
} from '@saasfly/db-core';
import { isPublicListing } from '@/lib/marketplace/listings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PROPOSAL_STATUS: Record<number, string> = {
  0: 'Pending',
  1: 'Active',
  2: 'Canceled',
  3: 'Defeated',
  4: 'Succeeded',
  5: 'Queued',
  6: 'Expired',
  7: 'Executed',
};

const CHAIN_META: Record<number, { name: string; explorerBaseUrl: string }> = {
  8453: { name: 'Base', explorerBaseUrl: 'https://basescan.org' },
  84532: { name: 'Base Sepolia', explorerBaseUrl: 'https://sepolia.basescan.org' },
  11155111: { name: 'Ethereum Sepolia', explorerBaseUrl: 'https://sepolia.etherscan.io' },
  137: { name: 'Polygon', explorerBaseUrl: 'https://polygonscan.com' },
};

/**
 * GET /api/v1/agora/governance
 *
 * Lectura pública de los espacios de gobernanza y propuestas de tenants con
 * listing PUBLISHED en Agora. No expone targets/calldatas ni tenants privados,
 * demos o tests. Si no hay propuestas responde lista vacía honesta (no inventa).
 */
export async function GET() {
  try {
    const listingRows = await db
      .select({
        slug: marketplaceListings.slug,
        tenantSlug: marketplaceListings.tenantSlug,
        status: marketplaceListings.status,
        projectId: marketplaceListings.projectId,
      })
      .from(marketplaceListings)
      .where(eq(marketplaceListings.status, 'PUBLISHED'));

    const publicListings = listingRows.filter((row) => isPublicListing(row));
    const projectIds = Array.from(
      new Set(
        publicListings
          .map((row) => Number(row.projectId))
          .filter((id) => Number.isInteger(id) && id > 0),
      ),
    );

    if (projectIds.length === 0) {
      return NextResponse.json(
        {
          success: true,
          timestamp: new Date().toISOString(),
          total: 0,
          spaces: [],
          proposals: [],
        },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const projectRows = await db
      .select({
        id: projects.id,
        slug: projects.slug,
        title: projects.title,
        logoUrl: projects.logoUrl,
        governorContractAddress: projects.governorContractAddress,
        chainId: projects.chainId,
      })
      .from(projects)
      .where(and(eq(projects.isDeleted, false), inArray(projects.id, projectIds)));

    const projectsById = new Map(projectRows.map((p) => [p.id, p]));

    const spaces = projectRows
      .filter((p) => typeof p.governorContractAddress === 'string' && /^0x[a-fA-F0-9]{40}$/.test(p.governorContractAddress))
      .map((p) => {
        const chainId = Number(p.chainId ?? 0);
        const chain = CHAIN_META[chainId];
        return {
          projectSlug: p.slug,
          title: p.title,
          logoUrl: p.logoUrl ?? null,
          governorAddress: p.governorContractAddress,
          chainId,
          chainName: chain?.name ?? `chain-${chainId}`,
          explorerUrl: chain
            ? `${chain.explorerBaseUrl}/address/${p.governorContractAddress}`
            : null,
        };
      });

    const proposalRows = await db
      .select({
        proposalId: governanceProposals.proposalId,
        protocolId: governanceProposals.protocolId,
        description: governanceProposals.description,
        status: governanceProposals.status,
        forVotes: governanceProposals.forVotes,
        againstVotes: governanceProposals.againstVotes,
        abstainVotes: governanceProposals.abstainVotes,
        quorum: governanceProposals.quorum,
        participationRate: governanceProposals.participationRate,
        quorumReached: governanceProposals.quorumReached,
        isExecuted: governanceProposals.isExecuted,
        isCanceled: governanceProposals.isCanceled,
        startBlock: governanceProposals.startBlock,
        endBlock: governanceProposals.endBlock,
        chainId: governanceProposals.chainId,
        createdAt: governanceProposals.createdAt,
      })
      .from(governanceProposals)
      .where(inArray(governanceProposals.protocolId, projectIds))
      .orderBy(desc(governanceProposals.createdAt))
      .limit(50);

    const proposals = proposalRows.map((p) => {
      const project = projectsById.get(p.protocolId);
      const statusCode = Number(p.status ?? 0);
      return {
        proposalId: p.proposalId,
        projectSlug: project?.slug ?? null,
        projectTitle: project?.title ?? null,
        description: p.description,
        status: statusCode,
        statusName: PROPOSAL_STATUS[statusCode] ?? 'Unknown',
        forVotes: String(p.forVotes ?? '0'),
        againstVotes: String(p.againstVotes ?? '0'),
        abstainVotes: String(p.abstainVotes ?? '0'),
        quorum: String(p.quorum ?? '0'),
        participationRate: String(p.participationRate ?? '0'),
        quorumReached: Boolean(p.quorumReached),
        isExecuted: Boolean(p.isExecuted),
        isCanceled: Boolean(p.isCanceled),
        startBlock: Number(p.startBlock ?? 0),
        endBlock: Number(p.endBlock ?? 0),
        chainId: Number(p.chainId ?? 0),
        createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : String(p.createdAt ?? ''),
      };
    });

    return NextResponse.json(
      {
        success: true,
        timestamp: new Date().toISOString(),
        total: proposals.length,
        spaces,
        proposals,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('[agora/governance] fail-closed error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'SERVICE_UNAVAILABLE',
        message: 'No fue posible consultar la gobernanza en este momento.',
        spaces: [],
        proposals: [],
      },
      { status: 503 },
    );
  }
}
