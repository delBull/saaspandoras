import { NextResponse } from 'next/server';
import { getNexusAuthContext } from '@saasfly/shared';
import { getAuth } from '@saasfly/auth-sdk';
import {
  catalogForRole,
  createA2ARequest,
  approveA2ARequest,
  listA2AState,
  listPendingA2ARequests,
  findCollaboratorById,
  maybeAutoApprove,
} from '@/lib/nexus/a2a-provisioning';
import { a2aLimitsForRole } from '@saasfly/shared';
import { notifyA2AAgentRequest } from '@/lib/nexus/provisioning';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Identidad A2A del Developer Hub (ADR-021 fase 4).
 *
 *   GET  → catálogo permitido para MI rol, wallet detectada de la sesión,
 *          mis solicitudes, mis agentes y (si soy admin) la cola pendiente.
 *   POST → pide un agente. Un admin lo crea directo y recibe el secreto; el resto
 *          queda PENDING hasta que un admin apruebe.
 *
 * Requiere `developer` (o rol ADMIN/SUPER_ADMIN), igual que las claves `nxk_`.
 */
async function requireDeveloper(req: Request) {
  const auth = await getNexusAuthContext(req.headers);
  if (!auth.isAuthenticated || !auth.email || !auth.collaboratorId) return null;

  const collaborator = await findCollaboratorById(auth.collaboratorId);
  if (!collaborator || collaborator.status !== 'ACTIVE') return null;

  const role = String(collaborator.role ?? '').toUpperCase();
  const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN';
  const perms = (collaborator.permissions ?? {}) as Record<string, boolean>;
  if (!isAdmin && perms.developer !== true) return null;

  return { auth, collaborator, isAdmin };
}

/** Wallet conectada en el navegador, verificada en servidor (no viene del body). */
async function detectedWallet(req: Request): Promise<string | null> {
  try {
    const session = await getAuth(req.headers);
    const address = session?.session?.address;
    return typeof address === 'string' ? address.toLowerCase() : null;
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  const ctx = await requireDeveloper(req);
  if (!ctx) return NextResponse.json({ ok: false, error: 'FORBIDDEN' }, { status: 403 });

  const [wallet, state, pending] = await Promise.all([
    detectedWallet(req),
    listA2AState(ctx.collaborator.id),
    ctx.isAdmin ? listPendingA2ARequests() : Promise.resolve([]),
  ]);

  return NextResponse.json({
    ok: true,
    detectedWallet: wallet,
    role: ctx.collaborator.role,
    isAdmin: ctx.isAdmin,
    catalog: catalogForRole(ctx.collaborator.role),
    limits: a2aLimitsForRole(ctx.collaborator.role),
    requests: state.requests,
    agents: state.agents,
    wallet: state.wallet,
    quota: state.quota,
    pending,
  });
}

export async function POST(req: Request) {
  const ctx = await requireDeveloper(req);
  if (!ctx) return NextResponse.json({ ok: false, error: 'FORBIDDEN' }, { status: 403 });

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: 'INVALID_BODY' }, { status: 400 });
  }

  // La wallet puede venir del formulario (p. ej. una wallet dedicada del bot);
  // si no viene, se usa la sesión SIEMPRE que exista.
  const walletFromBody = typeof body.walletAddress === 'string' ? body.walletAddress.trim() : '';
  const wallet = walletFromBody || (await detectedWallet(req)) || '';
  if (!wallet) {
    return NextResponse.json({ ok: false, error: 'WALLET_REQUIRED' }, { status: 400 });
  }

  const created = await createA2ARequest({
    collaborator: {
      id: ctx.collaborator.id,
      email: ctx.collaborator.email,
      name: ctx.collaborator.name,
      role: ctx.collaborator.role,
      canonicalOrgId: ctx.collaborator.canonicalOrgId,
    },
    agentId: body.agentId,
    name: body.name,
    walletAddress: wallet,
    capabilities: body.capabilities,
  });

  if (!created.ok) {
    const status =
      created.error === 'AGENT_ID_TAKEN'
        ? 409
        : created.error === 'REQUEST_ALREADY_PENDING'
          ? 409
          : created.error === 'TENANT_UNRESOLVED'
            ? 422
            : 400;
    return NextResponse.json({ ...created, ok: false }, { status });
  }

  // Un admin no necesita esperar su propia aprobación; queda registrado igual.
  if (ctx.isAdmin) {
    const approved = await approveA2ARequest({
      requestId: created.request.id,
      decidedBy: ctx.auth.email!,
      limitsRole: ctx.collaborator.role,
    });
    if (!approved.ok) {
      return NextResponse.json({ ok: false, error: approved.error }, { status: 500 });
    }
    return NextResponse.json(
      {
        ok: true,
        autoApproved: true,
        agent: approved.agent,
        limits: approved.limits,
        secret: approved.secret,
        warning: 'Guarda el secreto ahora: no se vuelve a mostrar.',
      },
      { status: 201 },
    );
  }

  /**
   * Política de auto-aprobación (variante A). Devuelve la decisión SIEMPRE para
   * poder decirle al usuario por qué entró o por qué espera, y sólo aprueba si
   * cumple todas las condiciones. Un humano ya lo vetó (permiso `developer`), la
   * wallet está verificada por firma y nunca es su segundo agente.
   */
  const policy = await maybeAutoApprove({
    requestId: created.request.id,
    collaboratorId: ctx.collaborator.id,
    role: ctx.collaborator.role,
    walletAddress: wallet,
    capabilities: created.request.capabilities as string[],
  });

  if (policy?.allow && (policy as any).approved?.ok) {
    const approved = (policy as any).approved;
    return NextResponse.json(
      {
        ok: true,
        autoApproved: true,
        policyVersion: policy.policyVersion,
        agent: approved.agent,
        limits: approved.limits,
        secret: approved.secret,
        warning: 'Guarda el secreto ahora: no se vuelve a mostrar.',
        message: `Aprobado automáticamente por la política ${policy.policyVersion}: ${policy.reason}`,
      },
      { status: 201 },
    );
  }

  // Aviso al equipo sin bloquear la respuesta: si Discord cae, la solicitud ya está.
  void notifyA2AAgentRequest({
    agentId: created.request.agentId,
    name: created.request.name,
    requestedBy: created.request.requestedBy,
    walletAddress: created.request.walletAddress,
    capabilities: created.request.capabilities as string[],
  });

  return NextResponse.json(
    {
      ok: true,
      pending: true,
      request: {
        id: created.request.id,
        agentId: created.request.agentId,
        capabilities: created.request.capabilities,
        status: created.request.status,
      },
      message: 'Solicitud enviada. Un administrador debe aprobarla.',
      policy: policy ? { code: policy.code, reason: policy.reason, version: policy.policyVersion } : null,
    },
    { status: 201 },
  );
}
