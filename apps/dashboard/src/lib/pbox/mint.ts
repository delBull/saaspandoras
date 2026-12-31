import { ethers } from 'ethers';
import { PBOX_MINT_REASON_REWARD, resolvePboxConfig } from './config';
import {
  PboxError,
  confirmPboxClaim,
  failPboxClaim,
  getPboxClaimById,
  markClaimSubmitting,
  recordClaimAttemptError,
} from './ledger';

/**
 * ABI mínima de PBOXToken: `mint(to, amount, reason)` (reason 0 = REWARD).
 * No se usa `simulated_tx_hash`: un claim sólo pasa a CONFIRMED con receipt
 * on-chain status 1.
 */
export const PBOX_ABI = [
  'function mint(address to, uint256 amount, uint8 reason)',
  'function balanceOf(address account) view returns (uint256)',
] as const;

// Debe caber dentro de maxDuration (60s) del cron de Vercel: si no hay receipt
// en 20s se relanza y el siguiente ciclo reconcilia el mismo txHash.
const RECEIPT_TIMEOUT_MS = 20_000;
const RECEIPT_POLL_MS = 3_000;

/**
 * JSON-RPC sobre `fetch` (sin JsonRpcProvider): en serverless/edge evita
 * `could not detect network` de ethers v5 y funciona igual con cualquier RPC.
 */
async function rpcCall<T = unknown>(
  rpcUrl: string,
  method: string,
  params: unknown[],
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params }),
      signal: controller.signal,
    });
    const body = (await res.json().catch(() => null)) as
      | { result?: T; error?: { code?: number; message?: string } }
      | null;
    if (!res.ok) {
      throw new Error(`RPC_HTTP_${res.status}`);
    }
    if (!body || body.error) {
      throw new Error(`RPC_ERROR: ${body?.error?.message || 'invalid response'}`);
    }
    return body.result as T;
  } finally {
    clearTimeout(timer);
  }
}

function receiptSucceeded(receipt: any): boolean {
  return receipt && (receipt.status === '0x1' || receipt.status === 1);
}

async function getReceipt(rpcUrl: string, txHash: string): Promise<any | null> {
  return rpcCall<any | null>(rpcUrl, 'eth_getTransactionReceipt', [txHash]);
}

async function waitReceipt(rpcUrl: string, txHash: string): Promise<any> {
  const deadline = Date.now() + RECEIPT_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const receipt = await getReceipt(rpcUrl, txHash);
    if (receipt) return receipt;
    await new Promise((resolve) => setTimeout(resolve, RECEIPT_POLL_MS));
  }
  throw new Error('TX_RECEIPT_PENDING');
}

async function sendMintTransaction(
  config: Extract<ReturnType<typeof resolvePboxConfig>, { configured: true }>,
  claim: { walletAddress: string; amount: number },
): Promise<string> {
  const wallet = new ethers.Wallet(config.minterPrivateKey);
  const iface = new ethers.utils.Interface(PBOX_ABI);
  const amountWei = ethers.utils.parseUnits(String(claim.amount), 18);
  const data = iface.encodeFunctionData('mint', [
    claim.walletAddress,
    amountWei,
    PBOX_MINT_REASON_REWARD,
  ]);

  const rpc = config.rpcUrl;
  const [nonceHex, gasHex, block, priorityHex, rpcGasPriceHex] = await Promise.all([
    rpcCall<string>(rpc, 'eth_getTransactionCount', [wallet.address, 'pending']),
    rpcCall<string>(rpc, 'eth_estimateGas', [
      { from: wallet.address, to: config.tokenAddress, data, value: '0x0' },
    ]),
    rpcCall<any>(rpc, 'eth_getBlockByNumber', ['latest', false]).catch(() => null),
    rpcCall<string>(rpc, 'eth_maxPriorityFeePerGas', []).catch(() => '0x0'),
    rpcCall<string>(rpc, 'eth_gasPrice', []).catch(() => '0x0'),
  ]);

  const nonce = parseInt(nonceHex, 16);
  const baseFee = block?.baseFeePerGas
    ? ethers.BigNumber.from(block.baseFeePerGas)
    : ethers.BigNumber.from(0);
  const priority = ethers.BigNumber.from(priorityHex || '0x0');
  const suggested = baseFee.mul(2).add(priority);
  const rpcGasPrice = ethers.BigNumber.from(rpcGasPriceHex || '0x0');
  // Nunca por debajo de 0.001 gwei: algunos RPC de testnet reportan gasPrice
  // por debajo de la baseFee y la tx queda atascada sin minar.
  const minGasPrice = ethers.utils.parseUnits('0.001', 'gwei');
  let gasPrice = suggested.gt(rpcGasPrice) ? suggested : rpcGasPrice;
  if (gasPrice.lt(minGasPrice)) gasPrice = minGasPrice;
  const gasLimit = ethers.BigNumber.from(gasHex).mul(120).div(100);

  const rawTx = await wallet.signTransaction({
    nonce,
    gasPrice,
    gasLimit,
    to: config.tokenAddress,
    data,
    value: 0,
    chainId: config.chainId,
  });

  return rpcCall<string>(rpc, 'eth_sendRawTransaction', [rawTx]);
}

/**
 * Ejecuta (o reconcilia) el mint on-chain de un claim PBOX ya encolado en el
 * outbox. Idempotente:
 * - si el claim ya está CONFIRMED/FAILED no hace nada;
 * - si ya tiene `txHash` (SUBMITTING) sólo verifica el receipt, no reenvía;
 * - si falta configuración falla explícitamente y deja el claim pendiente.
 */
export async function executePboxMint(input: { claimId: string }): Promise<{ claimId: string; status: string; txHash?: string | null }> {
  const claimId = String(input.claimId ?? '').trim();
  if (!claimId) throw new PboxError('MISSING_CLAIM_ID', 400, 'claimId requerido');

  const claim = await getPboxClaimById(claimId);
  if (!claim) throw new PboxError('CLAIM_NOT_FOUND', 404, 'Claim no encontrado');

  const currentStatus = String(claim.status).toUpperCase();
  if (currentStatus === 'CONFIRMED' || currentStatus === 'FAILED') {
    return { claimId, status: currentStatus, txHash: claim.txHash ?? null };
  }

  const config = resolvePboxConfig();
  if (!config.configured) {
    const message = `PBOX_NOT_CONFIGURED: faltan ${config.missing.join(', ')}`;
    await recordClaimAttemptError(claimId, message);
    throw new PboxError('PBOX_NOT_CONFIGURED', 503, message, { missing: config.missing });
  }

  try {
    // Reintento/reconciliación: ya hay tx enviada, verificar receipt.
    if (currentStatus === 'SUBMITTING' && claim.txHash && /^0x[a-fA-F0-9]{64}$/.test(claim.txHash)) {
      const receipt = await waitReceipt(config.rpcUrl, claim.txHash);
      if (receiptSucceeded(receipt)) {
        await confirmPboxClaim(claimId, claim.txHash);
        return { claimId, status: 'CONFIRMED', txHash: claim.txHash };
      }
      await failPboxClaim(claimId, 'TX_REVERTED');
      return { claimId, status: 'FAILED', txHash: claim.txHash };
    }

    const txHash = await sendMintTransaction(config, {
      walletAddress: claim.walletAddress,
      amount: Number(claim.amount),
    });
    await markClaimSubmitting(claimId, txHash);

    const receipt = await waitReceipt(config.rpcUrl, txHash);
    if (receiptSucceeded(receipt)) {
      await confirmPboxClaim(claimId, txHash);
      return { claimId, status: 'CONFIRMED', txHash };
    }
    await failPboxClaim(claimId, 'TX_REVERTED');
    return { claimId, status: 'FAILED', txHash };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (error instanceof PboxError) throw error;
    await recordClaimAttemptError(claimId, message);
    // Se relanza para que el outbox reintente (o marque failed tras max retries).
    throw new Error(`PBOX_MINT_RETRYABLE: ${message}`.slice(0, 500));
  }
}
