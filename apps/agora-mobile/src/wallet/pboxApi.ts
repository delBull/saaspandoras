import { AGORA_API_BASE_URL } from '@/src/config';

export interface PboxClaimRow {
  id: string;
  amount: number;
  status: string;
  txHash: string | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
  confirmedAt: string | null;
}

export interface PboxSummary {
  ok: boolean;
  walletAddress: string;
  configured: boolean;
  balance: {
    totalEarned: number;
    reserved: number;
    claimed: number;
    available: number;
  };
  claims: PboxClaimRow[];
}

export class PboxApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message?: string) {
    super(message || code);
    this.name = 'PboxApiError';
    this.status = status;
    this.code = code;
  }
}

async function parseJson<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** GET /api/v1/me/pbox/summary — usa la sesión Core (cookie) de la app. */
export async function fetchPboxSummary(): Promise<PboxSummary> {
  const res = await fetch(`${AGORA_API_BASE_URL}/api/v1/me/pbox/summary`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  const data = await parseJson<PboxSummary & { error?: string; message?: string }>(res);
  if (!res.ok || !data?.ok) {
    throw new PboxApiError(
      res.status,
      data?.error || 'PBOX_UNAVAILABLE',
      data?.message || 'No se pudo cargar tu PBOX.',
    );
  }
  return data;
}

/** POST /api/v1/me/pbox/claim — encola el claim en Core (background). */
export async function requestPboxClaim(): Promise<{
  ok: true;
  claimId: string;
  amount: number;
  status: string;
  message?: string;
}> {
  const res = await fetch(`${AGORA_API_BASE_URL}/api/v1/me/pbox/claim`, {
    method: 'POST',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  const data = await parseJson<{
    ok?: boolean;
    claimId?: string;
    amount?: number;
    status?: string;
    message?: string;
    error?: string;
  }>(res);
  if (!res.ok || !data?.ok) {
    throw new PboxApiError(
      res.status,
      data?.error || 'CLAIM_FAILED',
      data?.message || 'No se pudo solicitar el reclamo.',
    );
  }
  return {
    ok: true,
    claimId: String(data.claimId || ''),
    amount: Number(data.amount || 0),
    status: String(data.status || 'PENDING'),
    message: data.message,
  };
}
