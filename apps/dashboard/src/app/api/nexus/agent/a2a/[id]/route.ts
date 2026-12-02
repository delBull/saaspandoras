import { NextResponse } from 'next/server';
import { getNexusAuthContext } from '@saasfly/shared';
import { requireNexusAdmin } from '@saasfly/hermes-core';
import { db, and, eq } from '@saasfly/db-core';
import { agentA2aRequests } from '@saasfly/db/schema';
import {
  approveA2ARequest,
  applyEscalation,
  rejectA2ARequest,
  revokeA2AAgent,
  rotateA2AAgentSecret,
  findCollaboratorById,
} from '@/lib/nexus/a2a-provisioning';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * `POST /api/nexus/agent/a2a/[id]` — decisión sobre una solicitud o revocación.
 *
 *   { action: 'approve' }  → admin. Materializa `hermes_agents` y devuelve el
 *                            secreto UNA vez (nunca se guarda en claro).
 *   { action: 'reject', note? } → admin.
 *   { action: 'revoke', agentId, reason? } → admin, o el propio solicitante
 *                            (apagar su agente no necesita permiso de nadie).
 *
 * El `[id]` es el id de la SOLICITUD; para revocar se usa `agentId` en el body,
 * porque un agente puede sobrevivir a la solicitud que lo creó.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getNexusAuthContext(req.headers);
  if (!auth.isAuthenticated || !auth.collaboratorId || !auth.email) {
    return NextResponse.json({ ok: false, error: 'UNAUTHORIZED' }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: 'INVALID_BODY' }, { status: 400 });
  }

  const action = String(body.action ?? '');
  const isAdmin = await requireNexusAdmin(req);
  const { id } = await params;

  if (action === 'rotate') {
    const agentId = String(body.agentId ?? '').trim().toLowerCase();
    if (!agentId) return NextResponse.json({ ok: false, error: 'AGENT_ID_REQUIRED' }, { status: 400 });

    // Igual que revocar: el dueño rota su agente; un admin, cualquiera.
    const [owned] = await db
      .select({ id: agentA2aRequests.id })
      .from(agentA2aRequests)
      .where(
        and(
          eq(agentA2aRequests.agentId, agentId),
          eq(agentA2aRequests.collaboratorId, auth.collaboratorId),
          eq(agentA2aRequests.status, 'APPROVED'),
        ),
      )
      .limit(1);

    if (!isAdmin && !owned) {
      return NextResponse.json({ ok: false, error: 'FORBIDDEN' }, { status: 403 });
    }

    const rotated = await rotateA2AAgentSecret({ agentId });
    if (!rotated.ok) {
      return NextResponse.json({ ok: false, error: rotated.error }, { status: 409 });
    }
    return NextResponse.json({
      ok: true,
      agentId: rotated.agentId,
      secret: rotated.secret,
      warning: 'Guarda el secreto ahora: no se vuelve a mostrar. El anterior deja de funcionar.',
    });
  }

  if (action === 'revoke') {
    const agentId = String(body.agentId ?? '').trim().toLowerCase();
    if (!agentId) return NextResponse.json({ ok: false, error: 'AGENT_ID_REQUIRED' }, { status: 400 });

    // El dueño puede apagar su agente; nadie más que un admin puede tocar otro.
    const [owned] = await db
      .select({ id: agentA2aRequests.id })
      .from(agentA2aRequests)
      .where(
        and(
          eq(agentA2aRequests.agentId, agentId),
          eq(agentA2aRequests.collaboratorId, auth.collaboratorId),
          eq(agentA2aRequests.status, 'APPROVED'),
        ),
      )
      .limit(1);

    if (!isAdmin && !owned) {
      return NextResponse.json({ ok: false, error: 'FORBIDDEN' }, { status: 403 });
    }

    const revoked = await revokeA2AAgent({
      agentId,
      reason: typeof body.reason === 'string' ? body.reason : null,
    });
    return NextResponse.json(revoked, { status: revoked.ok ? 200 : 404 });
  }

  if (!isAdmin) {
    return NextResponse.json({ ok: false, error: 'FORBIDDEN' }, { status: 403 });
  }

  if (action === 'reject') {
    const rejected = await rejectA2ARequest({
      requestId: id,
      decidedBy: auth.email,
      note: typeof body.note === 'string' ? body.note : null,
    });
    return NextResponse.json(rejected, { status: rejected.ok ? 200 : 409 });
  }

  if (action === 'approve') {
    // Los límites se toman del rol del SOLICITANTE, no del admin que aprueba.
    const [request] = await db
      .select({ collaboratorId: agentA2aRequests.collaboratorId, kind: agentA2aRequests.kind })
      .from(agentA2aRequests)
      .where(eq(agentA2aRequests.id, id))
      .limit(1);

    // Una ampliación no crea agente: sube el cupo o extiende la caducidad.
    if (request?.kind === 'EXPANSION') {
      const applied = await applyEscalation(id);
      if (!applied.ok) return NextResponse.json({ ok: false, error: applied.error }, { status: 409 });

      await db
        .update(agentA2aRequests)
        .set({ status: 'APPROVED', decidedBy: auth.email, decidedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(agentA2aRequests.id, id), eq(agentA2aRequests.status, 'PENDING')));

      return NextResponse.json({ ok: true, escalation: true, applied: applied.applied });
    }

    const requester = request ? await findCollaboratorById(request.collaboratorId) : null;

    const approved = await approveA2ARequest({
      requestId: id,
      decidedBy: auth.email,
      limitsRole: requester?.role ?? null,
    });

    if (!approved.ok) {
      return NextResponse.json({ ok: false, error: approved.error }, { status: 409 });
    }

    return NextResponse.json({
      ok: true,
      agent: approved.agent,
      limits: approved.limits,
      secret: approved.secret,
      warning: 'Guarda el secreto ahora: no se vuelve a mostrar.',
    });
  }

  return NextResponse.json({ ok: false, error: 'UNKNOWN_ACTION' }, { status: 400 });
}
