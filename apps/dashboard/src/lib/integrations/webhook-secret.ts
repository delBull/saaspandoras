import crypto from 'crypto';

const ENVELOPE_PREFIX = 'enc:v1:';

function encryptionKey(): Buffer {
  const raw = process.env.WEBHOOK_SECRETS_ENC_KEY ||
    (process.env.NODE_ENV !== 'production' ? 'pandoras_webhook_dev_ephemeral_key_32bytes!!' : '');
  if (!raw || raw.trim().length < 16) {
    throw new Error('[webhook-secret] WEBHOOK_SECRETS_ENC_KEY is required in production. Failing closed.');
  }
  return crypto.createHash('sha256').update(raw, 'utf8').digest();
}

function aad(client: { id: string }): Buffer {
  return Buffer.from(`webhook-secret:v1:${client.id}`, 'utf8');
}

/**
 * Cifra el secreto HMAC del webhook con AES-256-GCM y el AAD del client.id.
 * El formato `enc:v1:<json>` queda en `integration_clients.callback_secret_hash`.
 * Usa una llave dedicada (`WEBHOOK_SECRETS_ENC_KEY`) para no acoplar la rotación
 * de webhooks a la KEK del vault de conocimiento.
 */
export async function sealWebhookSecret(rawSecret: string, client: { id: string }): Promise<string> {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
  cipher.setAAD(aad(client));
  const ct = Buffer.concat([cipher.update(rawSecret, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ENVELOPE_PREFIX + JSON.stringify({
    v: 1,
    iv: iv.toString('hex'),
    tag: tag.toString('hex'),
    ct: ct.toString('hex'),
  });
}

/**
 * Descifra el secreto del webhook. Compatibilidad: valores legacy (whsec_... o
 * hash) sin prefijo se devuelven tal cual hasta que se roten.
 */
export async function openWebhookSecret(
  stored: string | null | undefined,
  client: { id: string },
): Promise<string | null> {
  if (!stored) return null;
  if (!stored.startsWith(ENVELOPE_PREFIX)) return stored;
  try {
    const payload = JSON.parse(stored.slice(ENVELOPE_PREFIX.length));
    if (!payload?.iv || !payload?.tag || !payload?.ct) return null;
    const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(payload.iv, 'hex'));
    decipher.setAAD(aad(client));
    decipher.setAuthTag(Buffer.from(payload.tag, 'hex'));
    return Buffer.concat([decipher.update(Buffer.from(payload.ct, 'hex')), decipher.final()]).toString('utf8');
  } catch (err) {
    console.error('[webhook-secret] No se pudo descifrar el secreto del webhook:', err instanceof Error ? err.message : err);
    return null;
  }
}
