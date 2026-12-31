import {
  db,
  users,
  pboxBalances,
  pboxClaims,
  pboxLedgerEntries,
  outboxEvents,
  platformSettings,
  eq,
  and,
  inArray,
  sql,
} from '@saasfly/db-core';
import { getBridgeFlags } from '@/lib/alerts/flags';
import {
  availablePbox,
  computeClaimAmount,
  getPboxDailyEarnCapPerWallet,
  getPboxMaxClaimPerTx,
  getPboxStaleClaimMinutes,
  normalizePboxWallet,
  parseDailyCap,
  remainingDailyCap,
  resolvePboxConfig,
} from './config';

export class PboxError extends Error {
  code: string;
  status: number;
  details?: Record<string, unknown>;

  constructor(code: string, status: number, message?: string, details?: Record<string, unknown>) {
    super(message ?? code);
    this.name = 'PboxError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export type PboxClaimStatus = 'PENDING' | 'SUBMITTING' | 'CONFIRMED' | 'FAILED';

export interface PboxClaimPublic {
  id: string;
  amount: number;
  status: PboxClaimStatus;
  txHash: string | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
  confirmedAt: string | null;
}

function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? new Date(0).toISOString() : parsed.toISOString();
}

function mapClaim(row: typeof pboxClaims.$inferSelect): PboxClaimPublic {
  return {
    id: String(row.id),
    amount: Number(row.amount),
    status: String(row.status).toUpperCase() as PboxClaimStatus,
    txHash: row.txHash ?? null,
    error: row.error ?? null,
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
    confirmedAt: row.confirmedAt ? toIso(row.confirmedAt) : null,
  };
}

export interface ResolveCoreUserInput {
  userId?: string | null;
  telegramUserId?: string | null;
  walletAddress?: string | null;
}

export async function resolveCoreUser(input: ResolveCoreUserInput) {
  const userId = input.userId?.trim();
  const telegramUserId = input.telegramUserId?.trim();
  const wallet = normalizePboxWallet(input.walletAddress);

  if (userId) {
    const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (rows[0]) return rows[0];
  }
  if (telegramUserId) {
    const rows = await db.select().from(users).where(eq(users.telegramId, telegramUserId)).limit(1);
    if (rows[0]) return rows[0];
  }
  if (wallet) {
    const rows = await db
      .select()
      .from(users)
      .where(sql`lower(${users.walletAddress}) = ${wallet}`)
      .limit(1);
    if (rows[0]) return rows[0];
  }
  return null;
}

async function getDailyCapPerWallet(): Promise<number> {
  let configured: unknown = process.env.PBOX_DAILY_CAP_PER_WALLET;
  try {
    const rows = await db
      .select({ value: platformSettings.value })
      .from(platformSettings)
      .where(eq(platformSettings.key, 'pbox_daily_cap_per_wallet'))
      .limit(1);
    if (rows[0]?.value !== undefined && rows[0]?.value !== null) {
      configured = rows[0].value;
    }
  } catch (error) {
    console.warn('[pbox] daily cap setting unavailable, using env:', error instanceof Error ? error.message : error);
  }
  return parseDailyCap(configured);
}

async function getDailyEarnCapPerWallet(): Promise<number> {
  let configured: unknown = process.env.PBOX_DAILY_EARN_CAP_PER_WALLET;
  try {
    const rows = await db
      .select({ value: platformSettings.value })
      .from(platformSettings)
      .where(eq(platformSettings.key, 'pbox_daily_earn_cap_per_wallet'))
      .limit(1);
    if (rows[0]?.value !== undefined && rows[0]?.value !== null) {
      configured = rows[0].value;
    }
  } catch (error) {
    console.warn('[pbox] daily earn cap setting unavailable, using env:', error instanceof Error ? error.message : error);
  }
  return parseDailyCap(configured);
}

async function loadBalance(walletAddress: string) {
  const rows = await db
    .select()
    .from(pboxBalances)
    .where(eq(pboxBalances.walletAddress, walletAddress))
    .limit(1);
  const row = rows[0];
  return {
    totalEarned: Number(row?.totalEarned ?? 0),
    reserved: Number(row?.reserved ?? 0),
    claimed: Number(row?.claimed ?? 0),
  };
}

/**
 * Acredita PBOX verificado desde servidor. Idempotente por `idempotencyKey`:
 * un reintento no duplica `total_earned` ni la entrada del ledger.
 */
export async function creditPbox(input: {
  walletAddress: string;
  amount: number;
  source: string;
  idempotencyKey: string;
  userId?: string | null;
  reference?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<{ applied: boolean; balance: ReturnType<typeof loadBalance> extends Promise<infer T> ? T & { available: number } : never }> {
  const wallet = normalizePboxWallet(input.walletAddress);
  if (!wallet) throw new PboxError('INVALID_WALLET', 400, 'walletAddress inválida');
  const amount = Math.floor(Number(input.amount));
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new PboxError('INVALID_AMOUNT', 400, 'amount debe ser entero positivo');
  }
  const idempotencyKey = String(input.idempotencyKey ?? '').trim();
  if (!idempotencyKey) throw new PboxError('MISSING_IDEMPOTENCY_KEY', 400, 'idempotencyKey requerido');
  const source = String(input.source ?? '').trim() || 'unknown';

  return db.transaction(async (tx) => {
    // Serializa créditos concurrentes del mismo wallet para que el tope diario
    // de ganancia no se pueda saltar con dos requests en paralelo.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`pbox_earn:${wallet}`}))`);

    const existing = await tx
      .select({ id: pboxLedgerEntries.id })
      .from(pboxLedgerEntries)
      .where(eq(pboxLedgerEntries.idempotencyKey, idempotencyKey))
      .limit(1);
    let applied = false;

    if (existing.length === 0) {
      // Tope diario de GANANCIA por wallet (platform_settings
      // pbox_daily_earn_cap_per_wallet o env). 0 = ilimitado.
      const dailyEarnCap = await getDailyEarnCapPerWallet();
      if (dailyEarnCap > 0) {
        const startOfDay = new Date();
        startOfDay.setUTCHours(0, 0, 0, 0);
        const usedRows = await tx
          .select({ total: sql<string>`coalesce(sum(${pboxLedgerEntries.amount}), 0)` })
          .from(pboxLedgerEntries)
          .where(
            and(
              eq(pboxLedgerEntries.walletAddress, wallet),
              eq(pboxLedgerEntries.entryType, 'EARN'),
              sql`${pboxLedgerEntries.createdAt} >= ${startOfDay}`,
            ),
          );
        const usedToday = Number(usedRows[0]?.total ?? 0);
        const remaining = remainingDailyCap(dailyEarnCap, usedToday);
        if (remaining !== null && amount > remaining) {
          throw new PboxError('DAILY_EARN_CAP_REACHED', 429, 'Tope diario de ganancia alcanzado.', {
            dailyCap: dailyEarnCap,
            usedToday,
            remaining,
            requested: amount,
          });
        }
      }

      const inserted = await tx
        .insert(pboxLedgerEntries)
        .values({
          walletAddress: wallet,
          userId: input.userId ?? null,
          entryType: 'EARN',
          amount,
          source,
          reference: input.reference ?? null,
          idempotencyKey,
          metadata: input.metadata ?? {},
        })
        .onConflictDoNothing({ target: pboxLedgerEntries.idempotencyKey })
        .returning({ id: pboxLedgerEntries.id });

      if (inserted.length > 0) {
        applied = true;
        await tx
          .insert(pboxBalances)
          .values({ walletAddress: wallet, totalEarned: amount, reserved: 0, claimed: 0 })
          .onConflictDoUpdate({
            target: pboxBalances.walletAddress,
            set: {
              totalEarned: sql`${pboxBalances.totalEarned} + ${amount}`,
              updatedAt: new Date(),
            },
          });
      }
    }

    const [row] = await tx
      .select()
      .from(pboxBalances)
      .where(eq(pboxBalances.walletAddress, wallet))
      .limit(1);
    const base = {
      totalEarned: Number(row?.totalEarned ?? 0),
      reserved: Number(row?.reserved ?? 0),
      claimed: Number(row?.claimed ?? 0),
    };
    return { applied, balance: { ...base, available: availablePbox(base) } };
  });
}

/**
 * Devuelve el estado canónico PBOX (saldo + claims recientes) para un wallet o
 * usuario. Ausencia de fila = saldo cero (no es error).
 */
export async function getPboxStatus(input: {
  walletAddress?: string | null;
  userId?: string | null;
  telegramUserId?: string | null;
  includeClaims?: boolean;
}) {
  let wallet = input.walletAddress ? normalizePboxWallet(input.walletAddress) : null;
  if (input.walletAddress && !wallet) {
    throw new PboxError('INVALID_WALLET', 400, 'walletAddress inválida');
  }
  if (!wallet) {
    const user = await resolveCoreUser({
      userId: input.userId,
      telegramUserId: input.telegramUserId,
    });
    if (user?.walletAddress) wallet = normalizePboxWallet(user.walletAddress);
  }

  if (!wallet) {
    return {
      walletAddress: null,
      balance: { totalEarned: 0, reserved: 0, claimed: 0, available: 0 },
      claims: [] as PboxClaimPublic[],
      configured: resolvePboxConfig().configured,
    };
  }

  await reconcileStalePendingClaims(wallet);

  const base = await loadBalance(wallet);
  let claims: PboxClaimPublic[] = [];
  if (input.includeClaims !== false) {
    const rows = await db
      .select()
      .from(pboxClaims)
      .where(eq(pboxClaims.walletAddress, wallet))
      .orderBy(sql`${pboxClaims.createdAt} desc`)
      .limit(20);
    claims = rows.map(mapClaim);
  }

  return {
    walletAddress: wallet,
    balance: { ...base, available: availablePbox(base) },
    claims,
    configured: resolvePboxConfig().configured,
  };
}

/**
 * Libera reservas de claims PENDING viejos que no tienen evento activo en el
 * outbox (por ejemplo, si el worker agotó reintentos). Nunca libera claims
 * SUBMITTING con txHash: esos requieren verificación on-chain.
 */
export async function reconcileStalePendingClaims(walletAddress: string): Promise<number> {
  const wallet = normalizePboxWallet(walletAddress);
  if (!wallet) return 0;
  const staleMinutes = getPboxStaleClaimMinutes();
  const cutoff = new Date(Date.now() - staleMinutes * 60_000);

  const stale = await db
    .select()
    .from(pboxClaims)
    .where(
      and(
        eq(pboxClaims.walletAddress, wallet),
        eq(pboxClaims.status, 'PENDING'),
        sql`${pboxClaims.txHash} is null`,
        sql`${pboxClaims.createdAt} < ${cutoff}`,
      ),
    );

  let released = 0;
  for (const claim of stale) {
    const activeOutbox = await db
      .select({ id: outboxEvents.id })
      .from(outboxEvents)
      .where(
        and(
          eq(outboxEvents.aggregateType, 'pbox_claim'),
          eq(outboxEvents.aggregateId, String(claim.id)),
          inArray(outboxEvents.status, ['pending', 'processing']),
        ),
      )
      .limit(1);
    if (activeOutbox.length > 0) continue;

    await db.transaction(async (tx) => {
      const updated = await tx
        .update(pboxClaims)
        .set({
          status: 'FAILED',
          error: 'STALE_CLAIM_RELEASED',
          updatedAt: new Date(),
        })
        .where(and(eq(pboxClaims.id, claim.id), eq(pboxClaims.status, 'PENDING')))
        .returning({ id: pboxClaims.id });
      if (updated.length === 0) return;
      await tx
        .update(pboxBalances)
        .set({
          reserved: sql`GREATEST(${pboxBalances.reserved} - ${claim.amount}, 0)`,
          updatedAt: new Date(),
        })
        .where(eq(pboxBalances.walletAddress, wallet));
      await tx
        .insert(pboxLedgerEntries)
        .values({
          walletAddress: wallet,
          userId: claim.userId,
          entryType: 'CLAIM_FAILED',
          amount: Number(claim.amount),
          source: 'reconcile',
          reference: String(claim.id),
          idempotencyKey: `claim-fail:${claim.id}`,
          metadata: { reason: 'STALE_CLAIM_RELEASED' },
        })
        .onConflictDoNothing({ target: pboxLedgerEntries.idempotencyKey });
    });
    released += 1;
  }
  return released;
}

/**
 * Solicita un claim PBOX: valida flags/config, bloquea el saldo del wallet,
 * reserva atómicamente, crea `pbox_claims` PENDING y encola el mint on-chain en
 * `outbox_events` para el worker background. La request HTTP nunca firma ni
 * espera la blockchain.
 */
export async function requestPboxClaim(input: {
  userId: string;
  walletAddress: string;
  source?: string;
}): Promise<{
  claim: PboxClaimPublic;
  balance: { totalEarned: number; reserved: number; claimed: number; available: number };
}> {
  const flags = await getBridgeFlags();
  if (!flags.claimsEnabled) {
    throw new PboxError('PBOX_CLAIMS_DISABLED', 403, 'Los reclamos PBOX están pausados.');
  }
  if (flags.paranoiaMode) {
    throw new PboxError('PBOX_PARANOIA_MODE', 403, 'Modo paranoia activo: reclamos bloqueados.');
  }

  const config = resolvePboxConfig();
  if (!config.configured) {
    throw new PboxError(
      'PBOX_NOT_CONFIGURED',
      503,
      'PBOX no está configurado para mintear; no se reservó saldo.',
      { missing: config.missing },
    );
  }

  const wallet = normalizePboxWallet(input.walletAddress);
  if (!wallet) throw new PboxError('INVALID_WALLET', 400, 'walletAddress inválida');
  const userId = String(input.userId ?? '').trim();
  if (!userId) throw new PboxError('MISSING_USER', 400, 'userId requerido');

  const userRows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const user = userRows[0];
  if (!user) throw new PboxError('USER_NOT_FOUND', 404, 'Usuario no encontrado en Core');
  if (user.status !== 'ACTIVE' || user.isFrozen) {
    throw new PboxError('ACCOUNT_RESTRICTED', 403, 'Cuenta restringida o congelada.');
  }

  await reconcileStalePendingClaims(wallet);

  const maxPerTx = getPboxMaxClaimPerTx();
  const dailyCap = await getDailyCapPerWallet();
  const source = String(input.source ?? 'core').slice(0, 40);

  return db.transaction(async (tx) => {
    const [locked] = await tx
      .select()
      .from(pboxBalances)
      .where(eq(pboxBalances.walletAddress, wallet))
      .for('update');

    const base = {
      totalEarned: Number(locked?.totalEarned ?? 0),
      reserved: Number(locked?.reserved ?? 0),
      claimed: Number(locked?.claimed ?? 0),
    };
    const available = availablePbox(base);
    if (!locked || available <= 0) {
      throw new PboxError('NO_PBOX_AVAILABLE', 400, 'No hay PBOX disponible para reclamar.', {
        available,
      });
    }

    // Tope diario por wallet (platform_settings pbox_daily_cap_per_wallet o env).
    let dailyRemaining: number | null = null;
    if (dailyCap > 0) {
      const startOfDay = new Date();
      startOfDay.setUTCHours(0, 0, 0, 0);
      const usedRows = await tx
        .select({ amount: pboxClaims.amount })
        .from(pboxClaims)
        .where(
          and(
            eq(pboxClaims.walletAddress, wallet),
            inArray(pboxClaims.status, ['PENDING', 'SUBMITTING', 'CONFIRMED']),
            sql`${pboxClaims.createdAt} >= ${startOfDay}`,
          ),
        );
      const usedToday = usedRows.reduce((sum, row) => sum + Number(row.amount ?? 0), 0);
      dailyRemaining = remainingDailyCap(dailyCap, usedToday);
      if (dailyRemaining === 0) {
        throw new PboxError('DAILY_CAP_REACHED', 429, 'Tope diario de reclamo alcanzado.', {
          dailyCap,
          usedToday,
        });
      }
    }

    const effectiveCap = dailyRemaining === null ? maxPerTx : Math.min(maxPerTx, dailyRemaining);
    const amount = computeClaimAmount(available, effectiveCap);
    if (amount <= 0) {
      throw new PboxError('NO_PBOX_AVAILABLE', 400, 'No hay PBOX disponible para reclamar.', {
        available,
        dailyCap,
      });
    }

    const activeClaims = await tx
      .select()
      .from(pboxClaims)
      .where(
        and(
          eq(pboxClaims.walletAddress, wallet),
          inArray(pboxClaims.status, ['PENDING', 'SUBMITTING']),
        ),
      )
      .limit(1);
    if (activeClaims[0]) {
      throw new PboxError('CLAIM_IN_PROGRESS', 409, 'Ya hay un reclamo en progreso.', {
        claimId: String(activeClaims[0].id),
        status: activeClaims[0].status,
        amount: Number(activeClaims[0].amount),
      });
    }

    await tx
      .update(pboxBalances)
      .set({
        reserved: sql`${pboxBalances.reserved} + ${amount}`,
        updatedAt: new Date(),
      })
      .where(eq(pboxBalances.walletAddress, wallet));

    const [claim] = await tx
      .insert(pboxClaims)
      .values({
        userId,
        walletAddress: wallet,
        amount,
        status: 'PENDING',
        source,
      })
      .returning();
    if (!claim) {
      throw new PboxError('CLAIM_CREATE_FAILED', 500, 'No se pudo registrar el claim.');
    }

    await tx.insert(pboxLedgerEntries).values({
      walletAddress: wallet,
      userId,
      entryType: 'RESERVE',
      amount,
      source,
      reference: String(claim.id),
      idempotencyKey: `claim-reserve:${claim.id}`,
      metadata: { maxPerTx },
    });

    await tx.insert(outboxEvents).values({
      organizationId: null,
      aggregateType: 'pbox_claim',
      aggregateId: String(claim.id),
      eventType: 'pbox.mint',
      payload: {
        claimId: String(claim.id),
        userId,
        walletAddress: wallet,
        amount,
        chainId: config.chainId,
      },
      status: 'pending',
    });

    return {
      claim: mapClaim(claim),
      balance: {
        totalEarned: base.totalEarned,
        reserved: base.reserved + amount,
        claimed: base.claimed,
        available: available - amount,
      },
    };
  });
}

export async function getPboxClaimById(claimId: string) {
  const rows = await db.select().from(pboxClaims).where(eq(pboxClaims.id, claimId)).limit(1);
  return rows[0] ?? null;
}

export async function markClaimSubmitting(claimId: string, txHash: string): Promise<void> {
  await db
    .update(pboxClaims)
    .set({
      status: 'SUBMITTING',
      txHash,
      submittedAt: new Date(),
      error: null,
      updatedAt: new Date(),
    })
    .where(and(eq(pboxClaims.id, claimId), inArray(pboxClaims.status, ['PENDING', 'SUBMITTING'])));
}

export async function recordClaimAttemptError(claimId: string, error: string): Promise<void> {
  await db
    .update(pboxClaims)
    .set({
      error: String(error).slice(0, 500),
      attempts: sql`${pboxClaims.attempts} + 1`,
      updatedAt: new Date(),
    })
    .where(and(eq(pboxClaims.id, claimId), inArray(pboxClaims.status, ['PENDING', 'SUBMITTING'])));
}

export async function confirmPboxClaim(claimId: string, txHash: string): Promise<boolean> {
  const changed = await db.transaction(async (tx) => {
    const [claim] = await tx
      .select()
      .from(pboxClaims)
      .where(eq(pboxClaims.id, claimId))
      .for('update');
    if (!claim) return false;
    if (claim.status === 'CONFIRMED') return false;
    if (claim.status !== 'PENDING' && claim.status !== 'SUBMITTING') return false;

    await tx
      .update(pboxClaims)
      .set({
        status: 'CONFIRMED',
        txHash,
        error: null,
        confirmedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(pboxClaims.id, claimId));

    await tx
      .update(pboxBalances)
      .set({
        reserved: sql`GREATEST(${pboxBalances.reserved} - ${claim.amount}, 0)`,
        claimed: sql`${pboxBalances.claimed} + ${claim.amount}`,
        updatedAt: new Date(),
      })
      .where(eq(pboxBalances.walletAddress, claim.walletAddress));

    await tx
      .insert(pboxLedgerEntries)
      .values({
        walletAddress: claim.walletAddress,
        userId: claim.userId,
        entryType: 'CLAIM_CONFIRMED',
        amount: Number(claim.amount),
        source: 'worker',
        reference: claimId,
        idempotencyKey: `claim-confirm:${claimId}`,
        metadata: { txHash },
      })
      .onConflictDoNothing({ target: pboxLedgerEntries.idempotencyKey });

    return true;
  });

  if (changed) {
    const { recordActionEvent } = await import('@/lib/governance/action-ledger');
    await recordActionEvent({
      orgId: 'pandoras',
      actionType: 'payment.execute',
      status: 'EXECUTED',
      resourceScope: `pbox_claim:${claimId}`,
      proposedBy: 'system:pbox-worker',
      proposal: { claimId, txHash },
      approvedBy: 'system:policy:pbox-release',
      result: { claimId, txHash, status: 'CONFIRMED' },
      correlationId: `pbox-claim:${claimId}`,
    });
  }
  return changed;
}

export async function failPboxClaim(claimId: string, error: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [claim] = await tx
      .select()
      .from(pboxClaims)
      .where(eq(pboxClaims.id, claimId))
      .for('update');
    if (!claim) return false;
    if (claim.status !== 'PENDING' && claim.status !== 'SUBMITTING') return false;

    await tx
      .update(pboxClaims)
      .set({
        status: 'FAILED',
        error: String(error).slice(0, 500),
        updatedAt: new Date(),
      })
      .where(eq(pboxClaims.id, claimId));

    await tx
      .update(pboxBalances)
      .set({
        reserved: sql`GREATEST(${pboxBalances.reserved} - ${claim.amount}, 0)`,
        updatedAt: new Date(),
      })
      .where(eq(pboxBalances.walletAddress, claim.walletAddress));

    await tx
      .insert(pboxLedgerEntries)
      .values({
        walletAddress: claim.walletAddress,
        userId: claim.userId,
        entryType: 'CLAIM_FAILED',
        amount: Number(claim.amount),
        source: 'worker',
        reference: claimId,
        idempotencyKey: `claim-fail:${claimId}`,
        metadata: { reason: String(error).slice(0, 200) },
      })
      .onConflictDoNothing({ target: pboxLedgerEntries.idempotencyKey });

    return true;
  });
}
