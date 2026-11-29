import { NextResponse } from 'next/server';
import { getNexusAuthContext } from '@saasfly/shared';
import { createEscalation, findCollaboratorById } from '@/lib/nexus/a2a-provisioning';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * ⬆️ Pedir ampliación: más agentes o más días.
 *
 * La política (variante A) auto-aprueba sólo el primer agente con 90 días. Cuando
 * alguien necesita más, pide una ampliación **que siempre decide una persona** y
 * que queda en la misma bandeja que las altas.
 *
 * No cambia capacidades: eso es gobernanza y va por su propio camino.
 */
export async function POST(req: Request) {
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

  const collaborator = await findCollaboratorById(auth.collaboratorId);
  if (!collaborator || collaborator.status !== 'ACTIVE') {
    return NextResponse.json({ ok: false, error: 'COLLABORATOR_INACTIVE' }, { status: 403 });
  }

  const moreAgents = Math.max(0, Math.min(3, Number(body.moreAgents ?? 0) || 0));
  const extraDays = Math.max(0, Math.min(180, Number(body.extraDays ?? 0) || 0));
  const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 500) : '';
  const agentId = typeof body.agentId === 'string' && body.agentId.trim() ? body.agentId.trim().toLowerCase() : null;

  if (moreAgents < 1 && extraDays < 1) {
    return NextResponse.json({ ok: false, error: 'NOTHING_REQUESTED' }, { status: 400 });
  }

  const created = await createEscalation({
    collaborator: {
      id: collaborator.id,
      email: collaborator.email,
      name: collaborator.name,
      role: collaborator.role,
      canonicalOrgId: collaborator.canonicalOrgId,
    },
    moreAgents,
    extraDays,
    reason,
    agentId,
  });

  if (!created.ok) {
    const status = created.error === 'REQUEST_ALREADY_PENDING' ? 409 : 400;
    return NextResponse.json({ ok: false, error: created.error }, { status });
  }

  return NextResponse.json(
    {
      ok: true,
      pending: true,
      requestId: created.request.id,
      message: 'Ampliación registrada. La revisa un administrador.',
    },
    { status: 201 },
  );
}
