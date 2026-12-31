import { AGORA_API_BASE_URL } from '@/src/config';

export class HermesApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message?: string) {
    super(message || code);
    this.name = 'HermesApiError';
    this.status = status;
    this.code = code;
  }
}

export interface HermesReply {
  ok: true;
  reply: string;
  conversationId: string;
  leadId: string | null;
}

/** POST /api/v1/me/hermes/chat — Hermes Concierge con sesión Core verificada. */
export async function sendHermesMessage(input: {
  message: string;
  conversationId?: string;
}): Promise<HermesReply> {
  const res = await fetch(`${AGORA_API_BASE_URL}/api/v1/me/hermes/chat`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(input),
  });
  const data = (await res.json().catch(() => null)) as
    | (Partial<HermesReply> & { error?: string; message?: string })
    | null;
  if (!res.ok || !data?.ok) {
    throw new HermesApiError(
      res.status,
      data?.error || 'HERMES_UNAVAILABLE',
      data?.message || 'Hermes no está disponible en este momento.',
    );
  }
  return {
    ok: true,
    reply: String(data.reply || ''),
    conversationId: String(data.conversationId || input.conversationId || ''),
    leadId: data.leadId ?? null,
  };
}
