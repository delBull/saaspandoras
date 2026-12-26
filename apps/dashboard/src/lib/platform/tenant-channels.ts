import { tenantChannelService } from '@saasfly/hermes-core';
import type { DevHubChannel, DevHubChannels } from '@/lib/platform/developer-hub-types';

const CONNECTABLE_CHANNELS = ['telegram', 'newsletter', 'instagram'] as const;
type ConnectableChannel = (typeof CONNECTABLE_CHANNELS)[number];

function isConnectable(channel: unknown): channel is ConnectableChannel {
  return typeof channel === 'string' && CONNECTABLE_CHANNELS.includes(channel as ConnectableChannel);
}

async function verifyTelegramBotToken(botToken: string): Promise<void> {
  if (!/^\d+:[A-Za-z0-9_-]{30,}$/.test(botToken)) {
    throw new Error('VALIDATION_ERROR: Formato de botToken de Telegram inválido.');
  }
  const res = await fetch(`https://api.telegram.org/bot${botToken}/getMe`, {
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  const data = res ? await res.json().catch(() => null) : null;
  if (!res?.ok || !data?.ok) {
    throw new Error('INVALID_CREDENTIALS: Telegram rechazó el botToken (getMe falló).');
  }
}

async function verifyInstagramCredentials(igUserId: string, accessToken: string): Promise<void> {
  const hosts = ['graph.facebook.com', 'graph.instagram.com'];
  let lastError: string | null = null;
  for (const host of hosts) {
    const url = new URL(`https://${host}/v21.0/${encodeURIComponent(igUserId)}`);
    url.searchParams.set('fields', 'username,account_type');
    url.searchParams.set('access_token', accessToken);
    const res = await fetch(url.toString(), {
      signal: AbortSignal.timeout(8000),
    }).catch(() => null);
    const data = res ? await res.json().catch(() => null) : null;
    if (res?.ok && data?.id) return;
    lastError = data?.error?.message ?? `HTTP ${res?.status ?? 'network'}`;
  }
  throw new Error(`INVALID_CREDENTIALS: Instagram/Meta rechazó las credenciales (${lastError ?? 'error'}).`);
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

  let credentials: Record<string, unknown>;
  if (channel === 'telegram') {
    const botToken = String(creds.botToken ?? '').trim();
    const chatId = String(creds.chatId ?? '').trim();
    if (!chatId) throw new Error('VALIDATION_ERROR: chatId de Telegram es obligatorio.');
    await verifyTelegramBotToken(botToken);
    credentials = { botToken, chatId };
  } else if (channel === 'instagram') {
    const igUserId = String(creds.igUserId ?? '').trim();
    const accessToken = String(creds.accessToken ?? '').trim();
    if (!/^\d{5,}$/.test(igUserId)) {
      throw new Error('VALIDATION_ERROR: igUserId de Instagram inválido.');
    }
    if (accessToken.length < 20) {
      throw new Error('VALIDATION_ERROR: accessToken de Instagram inválido.');
    }
    await verifyInstagramCredentials(igUserId, accessToken);
    credentials = { igUserId, accessToken };
  } else {
    const apiKey = String(creds.apiKey ?? '').trim();
    if (apiKey.length < 8) {
      throw new Error('VALIDATION_ERROR: API key de Newsletter inválida.');
    }
    credentials = { apiKey };
  }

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
      credentials,
      supportedCapabilities,
      metadata: channel === 'telegram' ? { chatId: String(creds.chatId).trim() } : undefined,
    },
  );
  return toDevHubChannel(connected);
}

export async function revokeTenantChannel(input: {
  canonicalOrgId: string;
  integrationId: string;
  actorId: string;
}): Promise<{ integrationId: string }> {
  if (!/^[A-Za-z0-9._:-]{4,120}$/.test(input.integrationId)) {
    throw new Error('VALIDATION_ERROR: integrationId inválido.');
  }
  await tenantChannelService.revokeChannel(
    input.canonicalOrgId,
    input.integrationId,
    input.actorId,
  );
  return { integrationId: input.integrationId };
}
