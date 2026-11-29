import { NextResponse } from 'next/server';
import { getNexusAuthContext } from '@saasfly/shared';
import { ethers } from 'ethers';
import { recordWalletVerification, findCollaboratorById } from '@/lib/nexus/a2a-provisioning';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * 🔑 Verificación de wallet **por dirección** (no por agente)
 *
 * La política de auto-aprobación exige prueba de que la persona controla la llave
 * privada de la wallet que va a firmar los mensajes. Esta prueba se hace una vez y
 * sirve para cualquier agente: se firma un desafío y el servidor compara la
 * dirección recuperada con la declarada.
 *
 * Distinto del `/verify` de agente (ese comprueba que la llave cuadra con el
 * agente ya creado). Este se hace ANTES de pedir el agente.
 *
 *   GET  ?address=0x…    → mensaje a firmar (10 min)
 *   POST { address, message, signature } → guarda la verificación (30 días)
 */
const MAX_SKEW_MS = 10 * 60 * 1000;

function buildChallenge(address: string, issuedAtMs: number) {
  return [
    'Pandoras Nexus · verificación de wallet para agente A2A',
    `address: ${address.toLowerCase()}`,
    `issuedAt: ${new Date(issuedAtMs).toISOString()}`,
    'Firmar este texto no autoriza ninguna operación ni mueve fondos.',
  ].join('\n');
}

export async function GET(req: Request) {
  const auth = await getNexusAuthContext(req.headers);
  if (!auth.isAuthenticated || !auth.collaboratorId) {
    return NextResponse.json({ ok: false, error: 'UNAUTHORIZED' }, { status: 401 });
  }

  const address = (new URL(req.url).searchParams.get('address') ?? '').trim();
  if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
    return NextResponse.json({ ok: false, error: 'INVALID_ADDRESS' }, { status: 400 });
  }

  const issuedAtMs = Date.now();
  return NextResponse.json({
    ok: true,
    address: address.toLowerCase(),
    message: buildChallenge(address, issuedAtMs),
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

  const address = String(body.address ?? '').trim().toLowerCase();
  const message = String(body.message ?? '');
  const signature = String(body.signature ?? '').trim();

  if (!/^0x[a-f0-9]{40}$/.test(address) || !message || !signature) {
    return NextResponse.json({ ok: false, error: 'MISSING_FIELDS' }, { status: 400 });
  }

  const issuedMatch = message.match(/issuedAt:\s*(.+)$/m);
  const issuedAtMs = issuedMatch ? new Date(issuedMatch[1]!.trim()).getTime() : NaN;
  if (
    !message.includes(`address: ${address}`) ||
    Number.isNaN(issuedAtMs) ||
    Math.abs(Date.now() - issuedAtMs) > MAX_SKEW_MS
  ) {
    return NextResponse.json({ ok: false, error: 'CHALLENGE_EXPIRED_OR_MISMATCH' }, { status: 400 });
  }

  let recovered: string;
  try {
    recovered = ethers.utils.verifyMessage(message, signature).toLowerCase();
  } catch {
    return NextResponse.json({ ok: false, error: 'MALFORMED_SIGNATURE' }, { status: 400 });
  }

  if (recovered !== address) {
    return NextResponse.json(
      { ok: false, error: 'ADDRESS_MISMATCH', recovered, declared: address },
      { status: 409 },
    );
  }

  const collaborator = await findCollaboratorById(auth.collaboratorId);
  if (!collaborator || collaborator.status !== 'ACTIVE') {
    return NextResponse.json({ ok: false, error: 'COLLABORATOR_INACTIVE' }, { status: 403 });
  }

  const saved = await recordWalletVerification({ collaboratorId: auth.collaboratorId, walletAddress: address });
  if (!saved) {
    return NextResponse.json({ ok: false, error: 'PERSIST_FAILED' }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    verified: true,
    address,
    validDays: 30,
    message: 'Wallet verificada. Ya puedes crear tu agente sin aprobación manual.',
  });
}
