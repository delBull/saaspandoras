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

    if (!Number.isInteger(tenantIdNum) || tenantIdNum <= 0) {
        return NextResponse.json({ error: 'Invalid tenantId' }, { status: 400 });
    }

    // Fetch tenant's hermes product installation
    const [hermes] = await db.select()
        .from(installedProducts)
        .where(and(
            eq(installedProducts.projectId, tenantIdNum),
            eq(installedProducts.product, 'HERMES')
        ));

    if (!hermes) {
        return NextResponse.json({
            tenantId: tenantIdNum,
            product: 'HERMES',
            status: 'NOT_CONFIGURED',
            health: 'UNKNOWN'
        }, { status: 404 });
    }

    return NextResponse.json({
        tenantId: hermes.projectId,
        product: hermes.product,
        status: hermes.status,
        health: hermes.status === 'active' || hermes.status === 'trial' ? 'HEALTHY' : 'SUSPENDED',
        bindingMode: (hermes as any).bindingMode ?? null,
        packId: (hermes as any).packId ?? null
    });
}
