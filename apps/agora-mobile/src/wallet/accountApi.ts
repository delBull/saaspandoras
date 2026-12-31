import { AGORA_API_BASE_URL } from '@/src/config';

/** POST /api/v1/me/account/delete — eliminación de cuenta (Apple 5.1.1(v)). */
export async function deleteAgoraAccount(): Promise<void> {
  const res = await fetch(`${AGORA_API_BASE_URL}/api/v1/me/account/delete`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ confirm: 'DELETE' }),
  });
  const data = (await res.json().catch(() => null)) as
    | { ok?: boolean; error?: string; message?: string }
    | null;
  if (!res.ok || !data?.ok) {
    throw new Error(data?.message || data?.error || 'No se pudo eliminar la cuenta.');
  }
}
