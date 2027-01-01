import { NextResponse } from 'next/server';
import { db } from '@saasfly/db';
import { daoMembers, projects } from '@saasfly/db/schema';
import { eq, desc } from "@saasfly/db-core";
import { readOnChainLicense } from "@/lib/dao/onchainLicense";
import { harmonizeProject } from "@/lib/projects/harmonizer";

export async function GET(req: Request) {
    const { searchParams } = new URL(req.url);
    const projectIdStr = searchParams.get('projectId');

    if (!projectIdStr) {
        return NextResponse.json({ error: 'Missing projectId' }, { status: 400 });
    }

    const projectId = Number(projectIdStr);

    try {
        // Fuente on-chain: si el proyecto tiene licence contract (W2ELicense),
        // derivamos holders reales en lugar de servir dao_members obsoletos.
        try {
            const projectRow = await db.query.projects.findFirst({ where: eq(projects.id, projectId) });
            const project: any = harmonizeProject(projectRow);
            const w2eCfg = project?.w2eConfig || {};
            const licenseAddress = w2eCfg?.artifactAddress || w2eCfg?.artifact_address || project?.licenseContractAddress || project?.license_contract_address;
            const chainId = Number(project?.chainId || project?.chain_id || 0);
            if (licenseAddress && chainId > 0) {
                const chainState = await readOnChainLicense(String(licenseAddress), chainId, { maxEnumerate: 500 });
                if (chainState?.holders && chainState.holders.length > 0) {
                    const onChainMembers = chainState.holders.map((holder, idx) => ({
                        id: idx + 1,
                        wallet: holder.wallet,
                        votingPower: String(holder.balance),
                        artifactsCount: holder.balance,
                        joinedAt: '',
                        lastActiveAt: '',
                    }));
                    return NextResponse.json(onChainMembers);
                }
            }
        } catch {
            // fallback a DB
        }

        const members = await db
            .select({
                id: daoMembers.id,
                wallet: daoMembers.wallet,
                votingPower: daoMembers.votingPower,
                artifactsCount: daoMembers.artifactsCount,
                joinedAt: daoMembers.joinedAt,
                lastActiveAt: daoMembers.lastActiveAt
            })
            .from(daoMembers)
            .where(eq(daoMembers.projectId, projectId))
            .orderBy(desc(daoMembers.votingPower))
            .limit(50);

        return NextResponse.json(members);

    } catch (error) {
        console.error('Error fetching DAO members:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
