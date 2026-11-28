import { NextResponse } from 'next/server';
import { getNexusAuthContext } from '@saasfly/shared';
import { ethers } from 'ethers';
import { db, and, eq } from '@saasfly/db-core';
import { agentA2aRequests, hermesAgents } from '@saasfly/db/schema';
import { findCollaboratorById } from '@/lib/nexus/a2a-provisioning';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * ✅ Prueba de llave del agente A2A
 *
 *   GET  → mensaje a firmar (texto plano, caducidad 10 min).
 *   POST → { agentId, signature } → recupera la dirección y la compara con
 *          `hermes_agents.wallet_address`.
 *
 * Por qué así: la firma EIP-191 es justo la capa que el servidor NO puede
 * fabricar (la llave privada vive en el cliente de quien desarrolla). Verificarla
 * demuestra que el `PRIVATE_KEY` que van a usar corresponde a la wallet registrada
 * — el error más común, y el que deja el agente en INVALID_WALLET_SIGNATURE sin
 * pista.
 *
 * El mensaje incluye agente + timestamp y se firma con `personal_sign`; no se
 * guarda estado, así que no hace falta tabla de desafíos.
 */
const MAX_SKEW_MS = 10 * 60 * 1000;

function buildChallenge(agentId: string, issuedAtMs: number) {
  return [
    'Pandoras Nexus · verificación de agente A2A',
    `agentId: ${agentId}`,
    `issuedAt: ${new Date(issuedAtMs).toISOString()}`,
    'Firmar este texto no autoriza ninguna operación.',
  ].join('\n');
}

export async function GET(req: Request) {
  const auth = await getNexusAuthContext(req.headers);
  if (!auth.isAuthenticated || !auth.collaboratorId) {
    return NextResponse.json({ ok: false, error: 'UNAUTHORIZED' }, { status: 401 });
  }

  const agentId = (new URL(req.url).searchParams.get('agentId') ?? '').trim().toLowerCase();
  if (!agentId) return NextResponse.json({ ok: false, error: 'AGENT_ID_REQUIRED' }, { status: 400 });

  const [agent] = await db
    .select({ agentId: hermesAgents.agentId, walletAddress: hermesAgents.walletAddress, isActive: hermesAgents.isActive })
    .from(hermesAgents)
    .where(eq(hermesAgents.agentId, agentId))
    .limit(1);

  if (!agent) return NextResponse.json({ ok: false, error: 'AGENT_NOT_FOUND' }, { status: 404 });

  const issuedAtMs = Date.now();
  return NextResponse.json({
    ok: true,
    agentId,
    walletAddress: agent.walletAddress,
    message: buildChallenge(agentId, issuedAtMs),
    issuedAt: new Date(issuedAtMs).toISOString(),
    expiresAt: new Date(issuedAtMs + MAX_SKEW_MS).toISOString(),
  });
}

export async function POST(req: Request) {
  const auth = await getNexusAuthContext(req.headers);
  if (!auth.isAuthenticated || !auth.collaboratorId) {
    return NextResponse.json({ ok: false, error: 'UNAUTHORIZED' }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: 'INVALID_BODY' }, { status: 400 });
  }

  const agentId = String(body.agentId ?? '').trim().toLowerCase();
  const signature = String(body.signature ?? '').trim();
  const message = String(body.message ?? '');
  if (!agentId || !signature || !message) {
    return NextResponse.json({ ok: false, error: 'MISSING_FIELDS' }, { status: 400 });
  }

  // 1. La persona sólo puede probar agentes que le pertenecen (o ser admin).
  const collaborator = await findCollaboratorById(auth.collaboratorId);
  const role = String(collaborator?.role ?? '').toUpperCase();
  const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN';

  if (!isAdmin) {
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
    if (!owned) return NextResponse.json({ ok: false, error: 'FORBIDDEN' }, { status: 403 });
  }

  // 2. El mensaje debe ser el desafío de ESTE agente y estar vigente.
  const issuedMatch = message.match(/issuedAt:\s*(.+)$/m);
  const issuedAtMs = issuedMatch ? new Date(issuedMatch[1]!.trim()).getTime() : NaN;
  if (
    !message.includes(`agentId: ${agentId}`) ||
    Number.isNaN(issuedAtMs) ||
    Math.abs(Date.now() - issuedAtMs) > MAX_SKEW_MS
  ) {
    return NextResponse.json({ ok: false, error: 'CHALLENGE_EXPIRED_OR_MISMATCH' }, { status: 400 });
  }

  const [agent] = await db
    .select({
      agentId: hermesAgents.agentId,
      walletAddress: hermesAgents.walletAddress,
      isActive: hermesAgents.isActive,
      capabilities: hermesAgents.capabilities,
    })
    .from(hermesAgents)
    .where(eq(hermesAgents.agentId, agentId))
    .limit(1);

  if (!agent) return NextResponse.json({ ok: false, error: 'AGENT_NOT_FOUND' }, { status: 404 });
  if (!agent.isActive) return NextResponse.json({ ok: false, error: 'AGENT_REVOKED' }, { status: 409 });
  if (!agent.walletAddress) {
    return NextResponse.json({ ok: false, error: 'AGENT_WITHOUT_WALLET' }, { status: 409 });
  }

  // 3. Recuperar la dirección de la firma y compararla (la prueba real).
  let recovered: string;
  try {
    recovered = ethers.utils.verifyMessage(message, signature).toLowerCase();
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: 'MALFORMED_SIGNATURE' }, { status: 400 });
  }

  const registered = agent.walletAddress.toLowerCase();
  if (recovered !== registered) {
    return NextResponse.json(
      {
        ok: false,
        error: 'WALLET_MISMATCH',
        recovered,
        registered,
        hint: 'El PRIVATE_KEY con el que firmaste no corresponde a la wallet del agente.',
      },
      { status: 409 },
    );
  }

  return NextResponse.json({
    ok: true,
    verified: true,
    agentId,
    walletAddress: registered,
    capabilities: ((agent.capabilities as string[] | null) ?? []).length,
    message: 'Llave correcta: el agente puede firmar sus mensajes ante Hermes.',
  });
}
