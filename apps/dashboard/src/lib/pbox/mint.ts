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

const RECEIPT_TIMEOUT_MS = 60_000;

function createProvider(rpcUrl: string, chainId: number) {
  return new ethers.providers.JsonRpcProvider({ url: rpcUrl }, chainId);
}

async function waitReceipt(provider: ethers.providers.JsonRpcProvider, txHash: string) {
  const receipt = await provider.waitForTransaction(txHash, 1, RECEIPT_TIMEOUT_MS);
  if (!receipt) {
    throw new Error('TX_RECEIPT_PENDING');
  }
  return receipt;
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

  const provider = createProvider(config.rpcUrl, config.chainId);

  try {
    // Reintento/reconciliación: ya hay tx enviada, verificar receipt.
    if (currentStatus === 'SUBMITTING' && claim.txHash && /^0x[a-fA-F0-9]{64}$/.test(claim.txHash)) {
      const receipt = await waitReceipt(provider, claim.txHash);
      if (receipt.status === 1) {
        await confirmPboxClaim(claimId, claim.txHash);
        return { claimId, status: 'CONFIRMED', txHash: claim.txHash };
      }
      await failPboxClaim(claimId, 'TX_REVERTED');
      return { claimId, status: 'FAILED', txHash: claim.txHash };
    }

    const signer = new ethers.Wallet(config.minterPrivateKey, provider);
    const contract = new ethers.Contract(config.tokenAddress, PBOX_ABI, signer);
    const amountWei = ethers.utils.parseUnits(String(claim.amount), 18);

    // Enviar mint (reason REWARD = 0).
    const tx = await contract.mint(claim.walletAddress, amountWei, PBOX_MINT_REASON_REWARD);
    const txHash = String(tx.hash);
    await markClaimSubmitting(claimId, txHash);

    const receipt = await waitReceipt(provider, txHash);
    if (receipt.status === 1) {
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
