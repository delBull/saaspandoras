const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

const SELECTORS = {
  totalSupply: '0x18160ddd',
  ownerOf: '0x6352211e',
  licensePrice: '0x40010a7e',
  primaryOpen: '0x048edee6',
} as const;

function rpcCandidates(chainId: number): string[] {
  if (chainId === 8453) {
    return [
      process.env.BASE_RPC_URL || '',
      process.env.NEXT_PUBLIC_BASE_RPC_URL || '',
      'https://base-rpc.publicnode.com',
      'https://base.drpc.org',
      'https://1rpc.io/base',
      'https://mainnet.base.org',
    ].filter(Boolean);
  }
  return [
    process.env.BASE_SEPOLIA_RPC_URL || '',
    process.env.NEXT_PUBLIC_BASE_SEPOLIA_RPC_URL || '',
    'https://base-sepolia-rpc.publicnode.com',
  ].filter(Boolean);
}

async function rpc(url: string, method: string, params: unknown[]): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`RPC_HTTP_${res.status}`);
    const data = (await res.json()) as { result?: unknown; error?: { message?: string } };
    if (data.error || data.result === undefined) throw new Error(data.error?.message || 'RPC_ERROR');
    return data.result as any;
  } finally {
    clearTimeout(timer);
  }
}

async function call(url: string, to: string, data: string): Promise<string> {
  return rpc(url, 'eth_call', [{ to, data }, 'latest']);
}

function decodeUint(hex: string): number {
  if (!hex || hex === '0x') throw new Error('EMPTY_UINT');
  return Number(BigInt(hex));
}

export interface OnChainLicenseHolder {
  wallet: string;
  balance: number;
}

export interface OnChainLicenseState {
  contractAddress: string;
  chainId: number;
  totalSupply: number;
  licensePriceWei: string;
  primaryOpen: boolean;
  holders: OnChainLicenseHolder[] | null;
}

/**
 * Lee el estado real de W2ELicense (ERC-721A, 1 licencia = 1 voto) vía JSON-RPC.
 * Devuelve holders enumerados si el supply es pequeño (<= maxEnumerate).
 */
export async function readOnChainLicense(
  contractAddress: string,
  chainId: number,
  { maxEnumerate = 500 }: { maxEnumerate?: number } = {},
): Promise<OnChainLicenseState | null> {
  if (!contractAddress || !/^0x[a-fA-F0-9]{40}$/.test(contractAddress) || !chainId) return null;
  const candidates = rpcCandidates(chainId);
  for (const url of candidates) {
    try {
      const supplyRaw = await call(url, contractAddress, SELECTORS.totalSupply);
      const totalSupply = decodeUint(supplyRaw);
      if (!Number.isFinite(totalSupply) || totalSupply < 0) continue;

      let licensePriceWei = '';
      try {
        licensePriceWei = String(BigInt(await call(url, contractAddress, SELECTORS.licensePrice)));
      } catch {
        licensePriceWei = '';
      }
      let primaryOpen = false;
      try {
        const openRaw = await call(url, contractAddress, SELECTORS.primaryOpen);
        primaryOpen = BigInt(openRaw || '0x0') !== BigInt(0);
      } catch {
        primaryOpen = false;
      }

      let holders: OnChainLicenseHolder[] | null = null;
      if (totalSupply > 0 && totalSupply <= maxEnumerate) {
        const counts = new Map<string, number>();
        let enumerable = true;
        for (let tokenId = 1; tokenId <= totalSupply; tokenId++) {
          try {
            const tokenHex = tokenId.toString(16).padStart(64, '0');
            const ownerRaw = await call(url, contractAddress, `${SELECTORS.ownerOf}${tokenHex}`);
            if (!ownerRaw || ownerRaw.length < 42) {
              enumerable = false;
              break;
            }
            const owner = `0x${ownerRaw.slice(-40)}`.toLowerCase();
            counts.set(owner, (counts.get(owner) || 0) + 1);
          } catch {
            enumerable = false;
            break;
          }
        }
        if (enumerable && counts.size > 0) {
          holders = Array.from(counts.entries())
            .map(([wallet, balance]) => ({ wallet, balance }))
            .sort((a, b) => b.balance - a.balance);
        }
      }
      // Si no es ERC-721 enumerable (p. ej. SnaraiArtifact ERC-20), derivar holders
      // desde eventos Transfer recientes del contrato.
      if (!holders) {
        for (const logUrl of candidates) {
          try {
            const latestHex = await rpc(logUrl, 'eth_blockNumber', []);
            const latest = Number(BigInt(latestHex));
            const fromBlock = '0x' + Math.max(0, latest - 45000).toString(16);
            const logs = await rpc(logUrl, 'eth_getLogs', [{
              address: contractAddress,
              fromBlock,
              toBlock: 'latest',
              topics: [TRANSFER_TOPIC],
            }]);
            if (Array.isArray(logs)) {
              const balances = new Map<string, bigint>();
              for (const log of logs) {
                if (!log || !Array.isArray(log.topics) || log.topics.length < 3) continue;
                const from = (`0x${String(log.topics[1]).slice(-40)}`).toLowerCase();
                const to = (`0x${String(log.topics[2]).slice(-40)}`).toLowerCase();
                const value = BigInt(log.data && log.data !== '0x' ? log.data : '0x0');
                balances.set(from, (balances.get(from) || BigInt(0)) - value);
                balances.set(to, (balances.get(to) || BigInt(0)) + value);
              }
              const positive = Array.from(balances.entries())
                .filter(([wallet, bal]) => bal > BigInt(0) && !/^0x0{40}$/.test(wallet))
                .map(([wallet, bal]) => ({ wallet, balance: Number(bal) }))
                .sort((a, b) => b.balance - a.balance);
              if (positive.length > 0) {
                holders = positive;
                break;
              }
            }
          } catch {
            // probar siguiente RPC para logs
          }
        }
      }

      return {
        contractAddress,
        chainId,
        totalSupply,
        licensePriceWei,
        primaryOpen,
        holders,
      };
    } catch {
      // probar siguiente RPC
    }
  }
  return null;
}
