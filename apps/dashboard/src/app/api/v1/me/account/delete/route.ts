import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuth } from '@saasfly/auth-sdk';
import {
  db,
  users,
  sessions,
  pushDevices,
  userIdentities,
  verifiedIdentities,
  accountRecoveryTokens,
  telegramBindings,
  marketingLeads,
  securityEvents,
  eq,
  and,
  isNull,
  sql,
} from '@saasfly/db-core';
import { normalizePboxWallet } from '@/lib/pbox/config';
import { resolveCoreUser } from '@/lib/pbox/ledger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  confirm: z.literal('DELETE'),
});

/**
 * POST /api/v1/me/account/delete
 *
 * Eliminación de cuenta in-app (App Store Guideline 5.1.1(v)):
 * - Autoridad: sesión verificada (`getAuth`), wallet de sesión.
 * - Revoca sesiones, borra tokens push e identidades vinculadas.
 * - Anonimiza PII del usuario y de leads asociados; desvincula wallet de la fila de usuario.
 * - Conserva el ledger/claims PBOX y registros de auditoría por integridad (pseudónimos).
 * - Deja evento `ACCOUNT_DELETED` en security_events (sin PII).
 */
export async function POST(request: Request) {
  const auth = await getAuth(request.headers);
  if (!auth.isVerified || !auth.session?.address) {
    return NextResponse.json(
      { ok: false, error: 'UNAUTHORIZED', message: 'Inicia sesión para eliminar tu cuenta.' },
      { status: 401 },
    );
  }
  const wallet = normalizePboxWallet(auth.session.address);
  if (!wallet) {
    return NextResponse.json({ ok: false, error: 'INVALID_WALLET' }, { status: 401 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: 'CONFIRM_REQUIRED', message: 'Debes confirmar la eliminación con {"confirm":"DELETE"}.' },
      { status: 400 },
    );
  }

  try {
    const user = await resolveCoreUser({ walletAddress: wallet });
    if (!user) {
      // Sesión vieja de una cuenta ya eliminada: idempotente.
      return NextResponse.json({ ok: true, deleted: true, alreadyDeleted: true });
    }

    const now = new Date();
    const oldEmail = user.email ?? null;

    await db.transaction(async (tx) => {
      // 1. Revocar sesiones activas (se conservan para auditoría).
      await tx
        .update(sessions)
        .set({ revokedAt: now, revokedReason: 'ACCOUNT_DELETED' })
        .where(and(eq(sessions.userId, String(user.id)), isNull(sessions.revokedAt)));

      // 2. Borrar tokens push e identidades vinculadas.
      await tx.delete(pushDevices).where(eq(pushDevices.userId, String(user.id)));
      await tx.delete(userIdentities).where(eq(userIdentities.userId, String(user.id)));
      await tx.delete(verifiedIdentities).where(eq(verifiedIdentities.userId, String(user.id)));
      await tx.delete(accountRecoveryTokens).where(eq(accountRecoveryTokens.userId, String(user.id)));
      await tx
        .delete(telegramBindings)
        .where(sql`lower(${telegramBindings.walletAddress}) = ${wallet}`);

      // 3. Anonimizar leads del CRM asociados al usuario/wallet/email.
      await tx
        .update(marketingLeads)
        .set({
          userId: null,
          name: null,
          email: null,
          phoneNumber: null,
          walletAddress: null,
          fingerprint: null,
          identityHash: null,
          consent: false,
          metadata: { redacted: true, reason: 'account_deletion' },
          updatedAt: now,
        })
        .where(
          oldEmail
            ? sql`${marketingLeads.userId} = ${String(user.id)} OR lower(${marketingLeads.walletAddress}) = ${wallet} OR lower(${marketingLeads.email}) = ${oldEmail.toLowerCase()}`
            : sql`${marketingLeads.userId} = ${String(user.id)} OR lower(${marketingLeads.walletAddress}) = ${wallet}`,
        );

      // 4. Anonimizar la fila de usuario y desvincular la wallet.
      await tx
        .update(users)
        .set({
          name: null,
          email: null,
          image: null,
          walletAddress: null,
          telegramId: null,
          telegramUsername: null,
          telegramLanguage: null,
          telegramJoinedAt: null,
          username: null,
          firstName: null,
          lastName: null,
          kycData: null,
          kycCompleted: false,
          kycLevel: 'basic',
          discordWebhookUrl: null,
          tags: [],
          status: 'DELETED',
          isFrozen: true,
          walletVerified: false,
          hasPandorasKey: false,
          updatedAt: now,
        })
        .where(eq(users.id, String(user.id)));

      // 5. Auditoría sin PII.
      await tx.insert(securityEvents).values({
        userId: String(user.id),
        type: 'ACCOUNT_DELETED',
        metadata: { source: 'agora_app', walletUnlinked: true, leadsRedacted: true },
        ip: request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()?.slice(0, 45) ?? null,
        userAgent: request.headers.get('user-agent')?.slice(0, 300) ?? null,
      });
    });

    return NextResponse.json({ ok: true, deleted: true, deletedAt: now.toISOString() });
  } catch (error) {
    console.error('[me/account/delete] error:', error);
    return NextResponse.json(
      { ok: false, error: 'INTERNAL_SERVER_ERROR', message: 'No se pudo eliminar la cuenta. Intenta de nuevo o escribe a privacy@pandoras.finance.' },
      { status: 500 },
    );
  }
}
