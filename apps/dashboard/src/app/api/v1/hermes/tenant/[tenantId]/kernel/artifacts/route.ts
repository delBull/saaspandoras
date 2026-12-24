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

    const manifest = ((hermesDb as any).runtimeManifest as any) || {};

    return NextResponse.json({
        storeId: `store_${tenantId}`,
        compiledArtifacts: manifest.artifacts || []
    });
}
