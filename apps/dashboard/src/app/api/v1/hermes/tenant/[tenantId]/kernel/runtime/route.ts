import { validateAdminSession } from '@/lib/admin-auth';
import { NextResponse } from 'next/server';
import { db } from '@saasfly/db';
import { hermesJobs, hermesJournal } from '@saasfly/db/schema';
import { eq, and, sql } from "@saasfly/db-core";

export async function GET(request: Request, context: { params: Promise<{ tenantId: string }> }) {
    const admin = await validateAdminSession(request.headers);
    if (!admin.session) return admin.errorResponse ?? NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { tenantId } = await context.params;

    // Fetch queued jobs for scheduler state
    const [queuedRes] = await db.select({ count: sql<number>`cast(count(*) as integer)` })
        .from(hermesJobs)
        .where(and(eq(hermesJobs.tenantId, tenantId), eq(hermesJobs.state, 'Queued')));
    
    // Fetch last hour events for event bus
    const lastHour = new Date(Date.now() - 60 * 60 * 1000);
    const [eventsRes] = await db.select({ count: sql<number>`cast(count(*) as integer)` })
        .from(hermesJournal)
        .where(and(eq(hermesJournal.tenantId, tenantId), sql`${hermesJournal.createdAt} >= ${lastHour}`));

    // Fetch active sessions based on distinct request users in Running jobs
    const [sessionsRes] = await db.select({
        count: sql<number>`cast(count(distinct ${hermesJobs.request}->>'requester') as integer)`
    })
    .from(hermesJobs)
    .where(and(eq(hermesJobs.tenantId, tenantId), eq(hermesJobs.state, 'Running')));

    const queued = queuedRes?.count || 0;
    
    return NextResponse.json({
        engineStatus: 'OK',
        scheduler: {
            state: queued > 0 ? 'PROCESSING' : 'IDLE',
            queuedJobs: queued
        },
        eventBus: {
            subscribers: null,
            eventsLastHour: eventsRes?.count ?? 0
        },
        sessions: {
            active: sessionsRes?.count ?? 0,
            peak: null
        },
        executors: []
    });
}
