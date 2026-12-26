import { tenantChannelService } from '@saasfly/hermes-core';
import type { DevHubChannel, DevHubChannels } from '@/lib/platform/developer-hub-types';

const CONNECTABLE_CHANNELS = ['telegram', 'newsletter', 'instagram'] as const;
type ConnectableChannel = (typeof CONNECTABLE_CHANNELS)[number];

function isConnectable(channel: unknown): channel is ConnectableChannel {
  return typeof channel === 'string' && CONNECTABLE_CHANNELS.includes(channel as ConnectableChannel);
}

function assertIntegrationId(integrationId: string): void {
  if (!/^[A-Za-z0-9._:-]{4,120}$/.test(integrationId)) {
    throw new Error('VALIDATION_ERROR: integrationId inválido.');
  }
}

async function verifyTelegramBotToken(botToken: string): Promise<void> {
  if (!/^\d+:[A-Za-z0-9_-]{30,}$/.test(botToken)) {
    throw new Error('VALIDATION_ERROR: Formato de botToken de Telegram inválido.');
  }
  let res: Response | null = null;
  try {
    res = await fetch(`https://api.telegram.org/bot${botToken}/getMe`, {
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new Error('PROVIDER_UNAVAILABLE: Telegram no respondió; no se guardó la credencial.');
  }
  if (res.status === 401 || res.status === 404) {
    throw new Error('INVALID_CREDENTIALS: Telegram rechazó el botToken (getMe falló).');
  }
  if (!res.ok) {
    throw new Error(`PROVIDER_UNAVAILABLE: Telegram respondió HTTP ${res.status}; no se guardó la credencial.`);
  }
  const data = await res.json().catch(() => null);
  if (!data?.ok) {
    throw new Error('INVALID_CREDENTIALS: Telegram rechazó el botToken (getMe falló).');
  }
}

async function verifyInstagramCredentials(igUserId: string, accessToken: string): Promise<void> {
  if (!/^\d{5,}$/.test(igUserId)) {
    throw new Error('VALIDATION_ERROR: igUserId de Instagram inválido.');
  }
  if (accessToken.length < 20) {
    throw new Error('VALIDATION_ERROR: accessToken de Instagram inválido.');
  }
  const hosts = ['graph.facebook.com', 'graph.instagram.com'];
  let lastError: string | null = null;
  let sawNetworkError = false;
  for (const host of hosts) {
    const url = new URL(`https://${host}/v21.0/${encodeURIComponent(igUserId)}`);
    url.searchParams.set('fields', 'username,account_type');
    url.searchParams.set('access_token', accessToken);
    let res: Response | null = null;
    try {
      res = await fetch(url.toString(), {
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      sawNetworkError = true;
      continue;
    }
    const data = await res.json().catch(() => null);
    if (res.ok && data?.id) return;
    lastError = data?.error?.message ?? `HTTP ${res.status}`;
    const errorCode = Number(data?.error?.code ?? 0);
    if (res.status === 401 || res.status === 403 || errorCode === 190) {
      throw new Error(`INVALID_CREDENTIALS: Instagram/Meta rechazó las credenciales (${lastError}).`);
    }
    sawNetworkError = false;
  }
  if (sawNetworkError && !lastError) {
    throw new Error('PROVIDER_UNAVAILABLE: Instagram/Meta no respondió; no se guardó la credencial.');
  }
  throw new Error(`INVALID_CREDENTIALS: Instagram/Meta rechazó las credenciales (${lastError ?? 'error'}).`);
}

/**
 * Verifica la API key de Newsletter contra Resend antes de cifrarla.
 *
 * Usa `GET /domains` (lectura, sin efectos) con la llave del tenant. Un 401/403
 * es credencial inválida; un fallo de red o 5xx es PROVIDER_UNAVAILABLE y no se
 * guarda nada (fail-closed, sin fingir que quedó validada).
 */
async function verifyNewsletterApiKey(apiKey: string): Promise<void> {
  if (apiKey.length < 8) {
    throw new Error('VALIDATION_ERROR: API key de Newsletter inválida.');
  }
  let res: Response | null = null;
  try {
    res = await fetch('https://api.resend.com/domains', {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new Error('PROVIDER_UNAVAILABLE: Resend no respondió; no se guardó la API key.');
  }
  if (res.status === 401 || res.status === 403) {
    throw new Error('INVALID_CREDENTIALS: Resend rechazó la API key.');
  }
  if (res.status >= 500) {
    throw new Error(`PROVIDER_UNAVAILABLE: Resend respondió HTTP ${res.status}; no se guardó la API key.`);
  }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(
      `INVALID_CREDENTIALS: Resend rechazó la API key (${data?.message ?? `HTTP ${res.status}`}).`,
    );
  }
}

function normalizeAndVerifyInput(
  channel: ConnectableChannel,
  inputCredentials: Record<string, unknown>,
): Promise<{ credentials: Record<string, unknown>; metadata?: Record<string, unknown> }> {
  if (channel === 'telegram') {
    const botToken = String(inputCredentials.botToken ?? '').trim();
    const chatId = String(inputCredentials.chatId ?? '').trim();
    if (!chatId) throw new Error('VALIDATION_ERROR: chatId de Telegram es obligatorio.');
    return verifyTelegramBotToken(botToken).then(() => ({
      credentials: { botToken, chatId },
      metadata: { chatId },
    }));
  }
  if (channel === 'instagram') {
    const igUserId = String(inputCredentials.igUserId ?? '').trim();
    const accessToken = String(inputCredentials.accessToken ?? '').trim();
    return verifyInstagramCredentials(igUserId, accessToken).then(() => {
      const apiBase = String(inputCredentials.apiBase ?? '').trim();
      return {
        credentials: {
          igUserId,
          accessToken,
          ...(apiBase ? { apiBase } : {}),
        },
      };
    });
  }
  const apiKey = String(inputCredentials.apiKey ?? '').trim();
  return verifyNewsletterApiKey(apiKey).then(() => ({ credentials: { apiKey } }));
}

export async function verifyChannelCredentials(
  channel: ConnectableChannel,
  credentials: Record<string, unknown>,
): Promise<void> {
  await normalizeAndVerifyInput(channel, credentials);
}

function toDevHubChannel(dto: {
  id: string;
  channel: string;
  accountName: string;
  accountHandle: string;
  status: string;
  supportedCapabilities: string[];
  credentialFingerprint: string | null;
  metadata: Record<string, unknown>;
  lastVerifiedAt: string | null;
  createdAt: string;
  revokedAt?: string | null;
}): DevHubChannel {
  return {
    id: dto.id,
    channel: dto.channel,
    accountName: dto.accountName,
    accountHandle: dto.accountHandle,
    status: dto.status,
    supportedCapabilities: dto.supportedCapabilities,
    credentialFingerprint: dto.credentialFingerprint,
    lastVerifiedAt: dto.lastVerifiedAt,
    createdAt: dto.createdAt,
    revokedAt: dto.revokedAt ?? null,
  };
}

export async function listTenantChannelsState(canonicalOrgId: string): Promise<DevHubChannels> {
  const { channels, catalog } = await tenantChannelService.listChannels(canonicalOrgId);
  return {
    channels: channels
      .filter((channel) => channel.status !== 'REVOKED')
      .map(toDevHubChannel),
    catalog: catalog.map((item) => ({
      channel: item.channel,
      displayName: item.displayName,
      description: item.description,
      defaultCapabilities: item.defaultCapabilities,
      connectionType: item.connectionType,
    })),
  };
}

export async function connectTenantChannel(input: {
  canonicalOrgId: string;
  actorId: string;
  channel: unknown;
  accountName: unknown;
  accountHandle: unknown;
  credentials: unknown;
  supportedCapabilities?: unknown;
}): Promise<DevHubChannel> {
  if (!isConnectable(input.channel)) {
    throw new Error(
      'VALIDATION_ERROR: Canal no soportado en esta fase (telegram | newsletter | instagram). X queda pendiente de OAuth.',
    );
  }
  const channel = input.channel;
  const accountName = typeof input.accountName === 'string' ? input.accountName.trim() : '';
  const accountHandle = typeof input.accountHandle === 'string' ? input.accountHandle.trim() : '';
  if (accountName.length < 2 || accountName.length > 120) {
    throw new Error('VALIDATION_ERROR: accountName debe tener entre 2 y 120 caracteres.');
  }
  if (accountHandle.length < 2 || accountHandle.length > 80) {
    throw new Error('VALIDATION_ERROR: accountHandle es obligatorio.');
  }
  const creds =
    input.credentials && typeof input.credentials === 'object'
      ? (input.credentials as Record<string, unknown>)
      : {};

  const normalized = await normalizeAndVerifyInput(channel, creds);

  const supportedCapabilities = Array.isArray(input.supportedCapabilities)
    ? input.supportedCapabilities.map((value) => String(value)).filter(Boolean)
    : undefined;

  const connected = await tenantChannelService.connectChannel(
    input.canonicalOrgId,
    input.actorId,
    {
      channel,
      accountName,
      accountHandle,
      credentials: normalized.credentials,
      supportedCapabilities,
      metadata: normalized.metadata,
    },
  );
  return toDevHubChannel(connected);
}

/**
 * Rotación de credenciales del canal: verifica contra el proveedor, cifra la
 * nueva credencial y el servicio revoca atómicamente la anterior.
 */
export async function rotateTenantChannel(input: {
  canonicalOrgId: string;
  integrationId: string;
  actorId: string;
  credentials: unknown;
  accountName?: unknown;
  accountHandle?: unknown;
  supportedCapabilities?: unknown;
}): Promise<DevHubChannel> {
  assertIntegrationId(input.integrationId);
  const existing = await tenantChannelService.getChannel(input.canonicalOrgId, input.integrationId);
  if (!existing) {
    throw new Error('NOT_FOUND: Canal no encontrado para este tenant.');
  }
  if (!isConnectable(existing.channel)) {
    throw new Error('VALIDATION_ERROR: Este canal no admite rotación en esta fase.');
  }
  const channel = existing.channel;
  const creds =
    input.credentials && typeof input.credentials === 'object'
      ? (input.credentials as Record<string, unknown>)
      : {};
  const normalized = await normalizeAndVerifyInput(channel, creds);

  const accountName =
    typeof input.accountName === 'string' && input.accountName.trim()
      ? input.accountName.trim()
      : existing.accountName;
  const accountHandle =
    typeof input.accountHandle === 'string' && input.accountHandle.trim()
      ? input.accountHandle.trim()
      : existing.accountHandle;
  if (accountName.length < 2 || accountName.length > 120) {
    throw new Error('VALIDATION_ERROR: accountName debe tener entre 2 y 120 caracteres.');
  }
  if (accountHandle.length < 2 || accountHandle.length > 80) {
    throw new Error('VALIDATION_ERROR: accountHandle es obligatorio.');
  }
  const supportedCapabilities = Array.isArray(input.supportedCapabilities)
    ? input.supportedCapabilities.map((value) => String(value)).filter(Boolean)
    : undefined;

  const rotated = await tenantChannelService.rotateChannel(
    input.canonicalOrgId,
    input.integrationId,
    input.actorId,
    {
      credentials: normalized.credentials,
      accountName,
      accountHandle,
      supportedCapabilities,
      metadata: normalized.metadata,
    },
  );
  return toDevHubChannel(rotated);
}

/**
 * Verifica un canal contra su proveedor (botón del Hub o cron de salud).
 * - Credencial válida: CONNECTED + lastVerifiedAt.
 * - Credencial rechazada: NEEDS_REAUTH visible y error explícito.
 * - Proveedor caído: no degrada el estado (PROVIDER_UNAVAILABLE).
 */
export async function verifyTenantChannel(input: {
  canonicalOrgId: string;
  integrationId: string;
}): Promise<{ ok: boolean; channel: DevHubChannel; detail?: string }> {
  assertIntegrationId(input.integrationId);
  let decrypted: Awaited<ReturnType<typeof tenantChannelService.getDecryptedCredentialsForServer>>;
  try {
    decrypted = await tenantChannelService.getDecryptedCredentialsForServer(
      input.canonicalOrgId,
      input.integrationId,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    if (/no encrypted credentials/i.test(message)) {
      throw new Error(
        'NEEDS_REAUTH: este canal no tiene credencial cifrada en el vault (fila legada). Rota la credencial para migrarlo y verificarlo.',
      );
    }
    throw error;
  }
  const { channel: current, credentials } = decrypted;
  if (!isConnectable(current.channel)) {
    throw new Error('VALIDATION_ERROR: Este canal no admite verificación en esta fase.');
  }
  try {
    await verifyChannelCredentials(current.channel, credentials);
    const updated = await tenantChannelService.markChannelConnected(
      input.canonicalOrgId,
      input.integrationId,
    );
    return { ok: true, channel: toDevHubChannel(updated) };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    if (message.startsWith('INVALID_CREDENTIALS')) {
      const updated = await tenantChannelService.markChannelNeedsReauth(
        input.canonicalOrgId,
        input.integrationId,
        message.slice(0, 120),
      );
      return { ok: false, channel: toDevHubChannel(updated), detail: message };
    }
    throw error;
  }
}

export async function revokeTenantChannel(input: {
  canonicalOrgId: string;
  integrationId: string;
  actorId: string;
}): Promise<{ integrationId: string }> {
  assertIntegrationId(input.integrationId);
  await tenantChannelService.revokeChannel(
    input.canonicalOrgId,
    input.integrationId,
    input.actorId,
  );
  return { integrationId: input.integrationId };
}
