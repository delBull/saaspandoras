import { NextRequest, NextResponse } from 'next/server';
import {
  requireNexusAdmin,
  assertCanManageCollaborator,
  assertCanGrantRole,
} from '@saasfly/hermes-core';
import { db } from '@saasfly/db';
import { nexusCollaborators } from '@saasfly/db/schema';
import { eq } from "@saasfly/db-core";

function getCorsHeaders(req: NextRequest) {
  const origin = req.headers.get('origin') || '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-wallet-address, x-thirdweb-address',
    'Access-Control-Allow-Credentials': 'true',
  };
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(req) });
}

export async function POST(req: NextRequest) {
  const cors = getCorsHeaders(req);
  try {
    const isAdmin = await requireNexusAdmin(req);
    if (!isAdmin) {
      return NextResponse.json({ error: 'Unauthorized. Requires SUPER_ADMIN' }, { status: 401, headers: cors });
    }

    const { email } = await req.json();
    if (!email) {
      return NextResponse.json({ error: 'Email required' }, { status: 400, headers: cors });
    }

    const { getNexusAuthContext } = await import('@saasfly/shared');
    const { and } = await import('@saasfly/db-core');
    const auth = await getNexusAuthContext(req.headers);
    const orgId = auth.canonicalOrgId || 'pandoras';

    // Promover también es conceder autoridad: mismas reglas que el PATCH.
    const [target] = await db
      .select({ email: nexusCollaborators.email, role: nexusCollaborators.role })
      .from(nexusCollaborators)
      .where(and(
        eq(nexusCollaborators.email, email.toLowerCase()),
        eq(nexusCollaborators.canonicalOrgId, orgId)
      ))
      .limit(1);

    if (!target) {
      return NextResponse.json({ error: 'Collaborator not found in this organization' }, { status: 404, headers: cors });
    }

    const actor = {
      email: auth.email ?? null,
      role: auth.role ?? null,
      permissions: (auth.permissions ?? {}) as unknown as Record<string, boolean | undefined>,
    };
    for (const guard of [
      assertCanManageCollaborator(actor, target),
      assertCanGrantRole(actor, 'ADMIN'),
    ]) {
      if (!guard.ok) {
        return NextResponse.json({ error: guard.code, message: guard.message }, { status: 403, headers: cors });
      }
    }

    const [updated] = await db.update(nexusCollaborators)
      .set({ role: 'ADMIN' })
      .where(and(
        eq(nexusCollaborators.email, email.toLowerCase()),
        eq(nexusCollaborators.canonicalOrgId, orgId)
      ))
      .returning({ id: nexusCollaborators.id, email: nexusCollaborators.email, role: nexusCollaborators.role });

    if (!updated) {
      return NextResponse.json({ error: 'Collaborator not found in this organization' }, { status: 404, headers: cors });
    }

    return NextResponse.json({ ok: true, updated }, { headers: cors });
  } catch (err: any) {
    console.error('Error promoting collaborator:', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500, headers: cors });
  }
}
