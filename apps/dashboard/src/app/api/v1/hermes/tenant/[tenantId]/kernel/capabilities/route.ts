import { validateAdminSession } from '@/lib/admin-auth';
import { NextResponse } from 'next/server';
import { db } from '@saasfly/db';
import { installedProducts } from '@saasfly/db/schema';
import { eq, and } from "@saasfly/db-core";

export async function GET(request: Request, context: { params: Promise<{ tenantId: string }> }) {
    const admin = await validateAdminSession(request.headers);
    if (!admin.session) return admin.errorResponse ?? NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { tenantId } = await context.params;
    const tenantIdNum = Number(tenantId);

    const [hermesDb] = await db.select()
        .from(installedProducts)
        .where(and(
            eq(installedProducts.projectId, tenantIdNum),
            eq(installedProducts.product, 'HERMES')
        ));

    if (!hermesDb) {
        return NextResponse.json({ error: 'HERMES_NOT_CONFIGURED', tenantId: tenantIdNum }, { status: 404 });
    }

    const caps = ((hermesDb as any).capabilities || (hermesDb as any).runtimeManifest?.capabilities || {}) as Record<string, any>;
    return NextResponse.json(Object.entries(caps).map(([id, value]) => ({
        id,
        status: value && typeof value === 'object' && typeof value.status === 'string'
            ? value.status
            : (value ? 'ACTIVE' : 'INACTIVE'),
        provider: value && typeof value === 'object' ? (value.provider ?? null) : null,
    })));
}
