import { NextResponse } from "next/server";
import { db } from "@saasfly/db-core";
import { deploymentJobs } from "@saasfly/db-core";
import { eq } from "@saasfly/db-core";
import { getAuth, isAdmin, SUPER_ADMIN_WALLET } from "@saasfly/auth-sdk";
import { headers } from "next/headers";

export const runtime = "nodejs";

export async function GET(
    req: Request,
    { params }: { params: Promise<{ jobId: string }> }
) {
    const { jobId } = await params;

    try {
        const headersObj = await headers();
        const { session, isVerified } = await getAuth(headersObj);

        const address = isVerified ? session?.address?.toLowerCase() : null;

        if (!address) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const isUserAdmin = address === SUPER_ADMIN_WALLET.toLowerCase() || (await isAdmin(address));
        if (!isUserAdmin) {
            return NextResponse.json({ error: "Forbidden: admin access required" }, { status: 403 });
        }

        const job = await db.query.deploymentJobs.findFirst({
            where: eq(deploymentJobs.id, Number(jobId))
        });

        if (!job) {
            return NextResponse.json({ error: "Job not found" }, { status: 404 });
        }

        return NextResponse.json({
            success: true,
            job: {
                id: job.id,
                status: job.status,
                step: job.step,
                error: job.error,
                result: job.result,
                updatedAt: job.updatedAt
            }
        });

    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
