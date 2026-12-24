import { KnowledgeEnvelopeVault } from '@saasfly/hermes-core';

const ENVELOPE_PREFIX = 'enc:v1:';

function secretContext(client: { id: string }) {
  return {
    tenantId: 'integration_clients',
    artifactId: `webhook-secret:${client.id}`,
    version: 1,
    classification: 'SECRET' as const,
  };
}

/**
 * Cifra el secreto HMAC del webhook con el envelope vault (AES-256-GCM + KEK).
 * El formato `enc:v1:<json>` queda en `integration_clients.callback_secret_hash`.
 */
export async function sealWebhookSecret(rawSecret: string, client: { id: string }): Promise<string> {
  const vault = new KnowledgeEnvelopeVault();
  const envelope = await vault.encryptArtifact(rawSecret, secretContext(client));
  return `${ENVELOPE_PREFIX}${JSON.stringify(envelope)}`;
}

/**
 * Descifra el secreto del webhook. Compatibilidad: valores legacy (whsec_... o
 * hash) sin prefijo se devuelven tal cual hasta que el tenant rote el secreto.
 */
export async function openWebhookSecret(
  stored: string | null | undefined,
  client: { id: string },
): Promise<string | null> {
  if (!stored) return null;
  if (!stored.startsWith(ENVELOPE_PREFIX)) return stored;
  try {
    const envelope = JSON.parse(stored.slice(ENVELOPE_PREFIX.length));
    const vault = new KnowledgeEnvelopeVault();
    return await vault.decryptArtifact(envelope, secretContext(client));
  } catch (err) {
    console.error('[webhook-secret] No se pudo descifrar el secreto del webhook:', err instanceof Error ? err.message : err);
    return null;
  }
}
