import { getContract, prepareContractCall, readContract, sendTransaction, waitForReceipt } from 'thirdweb';
import { privateKeyToAccount } from 'thirdweb/wallets';
import { client } from '@saasfly/shared/thirdweb-client';
import { chainWithOwnRpc } from '@/lib/web3/rpc-chains';

export interface ArtifactMintResult {
  status: 'minted' | 'skipped' | 'failed';
  txHash?: string;
  artifactAddress?: string;
  phaseId?: number;
  quantity?: number;
  error?: string;
}

function parseW2e(project: any): any {
  const raw = project?.w2eConfig ?? project?.w2e_config ?? {};
  if (typeof raw === 'string') {
    try { return JSON.parse(raw); } catch { return {}; }
  }
  return raw || {};
}

export function resolveArtifactPhaseId(project: any, tier?: string | null): number {
  const w2e = parseW2e(project);
  const phases: any[] = Array.isArray(w2e.phases) ? w2e.phases : [];
  const needle = String(tier || '').toLowerCase().trim();
  if (needle) {
    const idx = phases.findIndex((p) => {
      const id = String(p?.id || '').toLowerCase().trim();
      const name = String(p?.name || '').toLowerCase().trim();
      return id === needle || name === needle;
    });
    if (idx >= 0) return idx + 1;
  }
  return 1;
}

export function resolveArtifactPriceUsd(project: any, tier?: string | null): number {
  const w2e = parseW2e(project);
  const phases: any[] = Array.isArray(w2e.phases) ? w2e.phases : [];
  const needle = String(tier || '').toLowerCase().trim();
  const phase = phases.find((p) => String(p?.id || '').toLowerCase().trim() === needle || String(p?.name || '').toLowerCase().trim() === needle)
    || phases[0];
  return Number(phase?.tokenPrice || phase?.price || 0);
}

export function getArtifactAddress(project: any): string | null {
  const w2e = parseW2e(project);
  const addr = w2e?.artifactAddress || w2e?.artifact_address || process.env.SNARAI_ARTIFACT_ADDRESS || '';
  return /^0x[a-fA-F0-9]{40}$/.test(String(addr)) ? String(addr) : null;
}

/**
 * Emite artefactos S'Narai (1 unidad = 1 voto) usando el minter de Pandora's.
 * Debe llamarse SOLO después de pago/orden confirmada (aprobación admin o pago crypto verificado).
 * Clave: SNARAI_V2_MINTER_PRIVATE_KEY o RELAY_PRIVATE_KEY (una de las wallets minter configuradas).
 */
export async function mintSnaraiArtifacts({
  project,
  wallet,
  quantity,
  tier,
  chainId,
}: {
  project: any;
  wallet: string;
  quantity: number;
  tier?: string | null;
  chainId?: number;
}): Promise<ArtifactMintResult> {
  try {
    if (!wallet || !/^0x[a-fA-F0-9]{40}$/.test(wallet)) {
      return { status: 'skipped', error: 'INVALID_WALLET' };
    }
    const amount = Math.floor(Number(quantity || 0));
    if (!Number.isFinite(amount) || amount <= 0) {
      return { status: 'skipped', error: 'INVALID_QUANTITY' };
    }
    const artifactAddress = getArtifactAddress(project);
    if (!artifactAddress) {
      return { status: 'skipped', error: 'ARTIFACT_NOT_CONFIGURED' };
    }
    const candidateKeys = [
      process.env.SNARAI_V2_MINTER_PRIVATE_KEY,
      process.env.RELAY_PRIVATE_KEY,
      process.env.RELAYER_PRIVATE_KEY,
      process.env.PBOX_MINTER_PRIVATE_KEY,
      process.env.PANDORA_ORACLE_PRIVATE_KEY,
      process.env.PROTOCOL_ADMIN_PRIVATE_KEY,
    ].filter((k): k is string => Boolean(k && /^(0x)?[0-9a-fA-F]{64}$/.test(k)));
    if (candidateKeys.length === 0) {
      return { status: 'failed', error: 'MINTER_KEY_NOT_CONFIGURED' };
    }

    const safeChainId = Number(chainId || project?.chainId || 8453) || 8453;
    const chain = chainWithOwnRpc(safeChainId);
    const contract = getContract({ client, chain, address: artifactAddress as `0x${string}` });

    let chosenAccount: ReturnType<typeof privateKeyToAccount> | null = null;
    for (const key of candidateKeys) {
      const candidate = privateKeyToAccount({
        client,
        privateKey: (key.startsWith('0x') ? key : `0x${key}`) as `0x${string}`,
      });
      try {
        const allowed = await readContract({
          contract,
          method: 'function minters(address) view returns (bool)',
          params: [candidate.address],
        });
        if (allowed) {
          chosenAccount = candidate;
          break;
        }
      } catch {
        // probar siguiente llave
      }
    }
    if (!chosenAccount) {
      return { status: 'failed', error: 'MINTER_KEY_NOT_AUTHORIZED', artifactAddress };
    }
    const account = chosenAccount;
    const phaseId = resolveArtifactPhaseId(project, tier);

    const transaction = prepareContractCall({
      contract,
      method: 'function mintArtifact(address to, uint256 amount, uint8 phaseId)',
      params: [wallet as `0x${string}`, BigInt(amount), phaseId],
    });
    const tx = await sendTransaction({ transaction, account });
    const receipt = await waitForReceipt({ client, chain, transactionHash: tx.transactionHash });
    if (!receipt || (receipt as any).status === 'reverted') {
      return { status: 'failed', error: 'MINT_TX_REVERTED', artifactAddress, phaseId, quantity: amount };
    }
    return {
      status: 'minted',
      txHash: tx.transactionHash,
      artifactAddress,
      phaseId,
      quantity: amount,
    };
  } catch (error: any) {
    return {
      status: 'failed',
      error: error?.message || 'MINT_FAILED',
    };
  }
}
