/**
 * PBOX — configuración fail-closed y helpers puros.
 *
 * Regla dura: sin configuración completa NO se reserva ni se mintea; nunca se
 * simula una transacción exitosa. Los nombres de variables faltantes se
 * reportan, los valores nunca se imprimen.
 */

export const PBOX_MINT_REASON_REWARD = 0;

export const PBOX_DEFAULT_MAX_CLAIM_PER_TX = 10_000;
export const PBOX_DEFAULT_STALE_CLAIM_MINUTES = 30;

export interface PboxMintConfig {
  configured: true;
  tokenAddress: string;
  minterPrivateKey: string;
  rpcUrl: string;
  chainId: number;
}

export interface PboxMintConfigMissing {
  configured: false;
  missing: string[];
}

export type PboxMintConfigResult = PboxMintConfig | PboxMintConfigMissing;

const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;
const PRIVATE_KEY_RE = /^0x[a-fA-F0-9]{64}$/;
export const PBOX_WALLET_RE = ADDRESS_RE;

export function isValidPboxWallet(value: unknown): value is string {
  return typeof value === 'string' && ADDRESS_RE.test(value.trim());
}

export function normalizePboxWallet(value: unknown): string | null {
  if (!isValidPboxWallet(value)) return null;
  return value.trim().toLowerCase();
}

function pickEnv(env: Record<string, string | undefined>, keys: string[]): string {
  for (const key of keys) {
    const value = env[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

/**
 * Resuelve la configuración de mint desde entorno con alias compatibles.
 * `chainId`, contrato, llave y RPC son obligatorios: si falta cualquiera se
 * devuelve `configured: false` con los nombres de variables (nunca valores).
 */
export function resolvePboxConfig(
  env: Record<string, string | undefined> = process.env,
): PboxMintConfigResult {
  const missing: string[] = [];

  const tokenAddress = pickEnv(env, [
    'PBOX_TOKEN_ADDRESS',
    'NEXT_PUBLIC_PBOX_TOKEN_ADDRESS',
    'PBOX_CONTRACT_ADDRESS',
  ]);
  if (!addressOk(tokenAddress)) missing.push('PBOX_TOKEN_ADDRESS');

  const minterPrivateKey = pickEnv(env, ['PBOX_MINTER_PRIVATE_KEY', 'MINTER_PRIVATE_KEY']);
  if (!PRIVATE_KEY_RE.test(minterPrivateKey)) missing.push('PBOX_MINTER_PRIVATE_KEY');

  const rpcUrl = pickEnv(env, ['PBOX_RPC_URL', 'RPC_URL', 'NEXT_PUBLIC_RPC_URL']);
  if (!isHttpsUrl(rpcUrl) && !/^http:\/\/localhost(:\d+)?$/i.test(rpcUrl)) {
    missing.push('PBOX_RPC_URL');
  }

  const chainIdRaw = pickEnv(env, ['PBOX_CHAIN_ID', 'CHAIN_ID']);
  const chainId = /^\d+$/.test(chainIdRaw) ? Number(chainIdRaw) : 0;
  if (!Number.isSafeInteger(chainId) || chainId <= 0) missing.push('PBOX_CHAIN_ID');

  if (missing.length > 0) {
    return { configured: false, missing: Array.from(new Set(missing)) };
  }

  return {
    configured: true,
    tokenAddress: tokenAddress.toLowerCase(),
    minterPrivateKey,
    rpcUrl,
    chainId,
  };
}

function addressOk(value: string): boolean {
  return ADDRESS_RE.test(value);
}

function isHttpsUrl(value: string): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getPboxMaxClaimPerTx(env: Record<string, string | undefined> = process.env): number {
  const raw = Number(env.PBOX_MAX_CLAIM_PER_TX ?? PBOX_DEFAULT_MAX_CLAIM_PER_TX);
  return Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : PBOX_DEFAULT_MAX_CLAIM_PER_TX;
}

export function getPboxStaleClaimMinutes(env: Record<string, string | undefined> = process.env): number {
  const raw = Number(env.PBOX_STALE_CLAIM_MINUTES ?? PBOX_DEFAULT_STALE_CLAIM_MINUTES);
  return Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : PBOX_DEFAULT_STALE_CLAIM_MINUTES;
}

export interface PboxBalanceView {
  totalEarned: number;
  reserved: number;
  claimed: number;
  available: number;
}

export function availablePbox(balance: {
  totalEarned: number;
  reserved: number;
  claimed: number;
}): number {
  return Math.max(0, Number(balance.totalEarned) - Number(balance.reserved) - Number(balance.claimed));
}

/** Monto a reclamar: disponible acotado por el tope por transacción, entero >= 0. */
export function computeClaimAmount(available: number, maxPerTx: number): number {
  const a = Number.isFinite(available) ? Math.floor(available) : 0;
  const cap = Number.isFinite(maxPerTx) && maxPerTx > 0 ? Math.floor(maxPerTx) : 0;
  if (a <= 0 || cap <= 0) return 0;
  return Math.min(a, cap);
}

/** Remanente del tope diario por wallet; `cap <= 0` significa sin límite. */
export function remainingDailyCap(cap: number, usedToday: number): number | null {
  const parsedCap = Number.isFinite(cap) ? Math.floor(cap) : 0;
  if (parsedCap <= 0) return null;
  const used = Number.isFinite(usedToday) ? Math.max(0, Math.floor(usedToday)) : 0;
  return Math.max(0, parsedCap - used);
}

export function parseDailyCap(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/**
 * Tope diario de GANANCIA (EARN) por wallet, leído del entorno
 * (`PBOX_DAILY_EARN_CAP_PER_WALLET`). El override de `platform_settings`
 * (`pbox_daily_earn_cap_per_wallet`) se aplica en el ledger. `0` = ilimitado.
 */
export function getPboxDailyEarnCapPerWallet(
  env: Record<string, string | undefined> = process.env,
): number {
  return parseDailyCap(env.PBOX_DAILY_EARN_CAP_PER_WALLET);
}
