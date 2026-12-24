import { validateAdminSession } from '@/lib/admin-auth';
import { NextResponse } from 'next/server';
import { db } from '@saasfly/db';
import { hermesJobs, hermesJournal } from '@saasfly/db/schema';
import { eq, sql } from "@saasfly/db-core";

export async function GET(request: Request, context: { params: Promise<{ tenantId: string }> }) {
    const admin = await validateAdminSession(request.headers);
    if (!admin.session) return admin.errorResponse ?? NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { tenantId } = await context.params;
    const tenantIdNum = Number(tenantId);

    if (!Number.isInteger(tenantIdNum) || tenantIdNum <= 0) {
        return NextResponse.json({ error: 'Invalid tenantId' }, { status: 400 });
    }

    const strTenantId = tenantIdNum.toString();

    const [journalRes] = await db.select({
        requests: sql<number>`cast(count(*) as integer)`,
        denials: sql<number>`cast(count(*) filter (where ${hermesJournal.executionStatus} = 'failed') as integer)`
    })
        .from(hermesJournal)
        .where(eq(hermesJournal.tenantId, strTenantId));

    const [jobsRes] = await db.select({
        redirects: sql<number>`cast(count(*) filter (where ${hermesJobs.providerId} is not null) as integer)`,
        queued: sql<number>`cast(count(*) filter (where ${hermesJobs.state} = 'Queued') as integer)`
    })
        .from(hermesJobs)
        .where(eq(hermesJobs.tenantId, strTenantId));

    return NextResponse.json({
        metrics: {
            requests: journalRes?.requests || 0,
            denials: journalRes?.denials || 0,
            redirects: jobsRes?.redirects || 0,
            queued: jobsRes?.queued || 0,
            averageLatencyMs: null
        },
        healthCheck: 'OK'
    });
}
