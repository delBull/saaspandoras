import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { countWorkableLeads } from '@/lib/marketing/growth-engine/engine-service';

export async function GET(req: NextRequest) {
    // 1. Authenticate Cron (Bearer token, x-cron-secret or URL secret param)
    const authHeader = req.headers.get('authorization');
    const xCronSecret = req.headers.get('x-cron-secret');
    const urlSecret = req.nextUrl.searchParams.get('secret');
    const cronSecret = process.env.CRON_SECRET;

    const isAuthorized =
        (cronSecret && (authHeader === `Bearer ${cronSecret}` || xCronSecret === cronSecret || urlSecret === cronSecret)) ||
        process.env.NODE_ENV !== 'production';

    if (!isAuthorized) {
        return new NextResponse('Unauthorized', { status: 401 });
    }

    try {
        /**
         * El motor legacy de campañas fue retirado junto con las landings
         * antiguas. Este cron conserva únicamente el heartbeat de Growth OS
         * (leads y acciones vigentes).
         */
        const workableLeads = await countWorkableLeads();

        if (workableLeads === 0) {
            return NextResponse.json({
                ok: true,
                skipped: 'sin trabajo pendiente',
                workableLeads,
            });
        }

        const { processHeartbeat } = await import("@/lib/marketing/growth-engine/engine-service");
        const growthResult = await processHeartbeat();

        return NextResponse.json({
            ok: true,
            growthOS: growthResult,
        });
    } catch (error) {
        console.error('❌ [CRON] Critical Error:', error);
        return NextResponse.json({ ok: false, error: String(error) }, { status: 500 });
    }
}
