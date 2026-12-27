import { tenantChannelService, verifySmtpConnection } from '@saasfly/hermes-core';
import type { DevHubChannel, DevHubChannels } from '@/lib/platform/developer-hub-types';
import { resolveEmailIdentity } from '@/lib/email/identity';

const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;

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
  // Un token de Facebook Login y uno de Instagram Login viven en hosts
  // distintos: se prueban ambos antes de declarar credencial inválida. Un
  // rechazo de auth en el primer host no debe impedir probar el segundo.
  const hosts = ['graph.instagram.com', 'graph.facebook.com'];
  let lastError: string | null = null;
  let sawResponse = false;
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
      continue;
    }
    sawResponse = true;
    const data = await res.json().catch(() => null);
    if (res.ok && data?.id) return;
    lastError = data?.error?.message ?? `HTTP ${res.status}`;
  }
  if (sawResponse) {
    throw new Error(`INVALID_CREDENTIALS: Instagram/Meta rechazó las credenciales (${lastError ?? 'error'}).`);
  }
  throw new Error('PROVIDER_UNAVAILABLE: Instagram/Meta no respondió; no se guardó la credencial.');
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

async function verifySmtpCredentials(raw: Record<string, unknown>): Promise<void> {
  try {
    await verifySmtpConnection(raw, { timeoutMs: 8000 });
  } catch (error) {
    const code = (error as { code?: string }).code;
    const message = error instanceof Error ? error.message : 'error SMTP';
    if (code === 'VALIDATION_ERROR' || code === 'SMTP_SECURITY_ERROR') {
      throw new Error(`VALIDATION_ERROR: ${message}`);
    }
    if (code === 'INVALID_CREDENTIALS') {
      throw new Error(`INVALID_CREDENTIALS: ${message}`);
    }
    throw new Error(`PROVIDER_UNAVAILABLE: ${message}`);
  }
}

/**
 * Normaliza credenciales de Newsletter y las verifica antes de guardar:
 *  - Resend: `apiKey` (`re_…`) contra `GET /domains`.
 *  - SMTP: host/puerto/TLS/usuario/contraseña; handshake real + AUTH.
 * `{ apiKey }` sin campos extra conserva exactamente la forma histórica.
 */
async function normalizeNewsletterCredentials(
  raw: Record<string, unknown>,
  options: { tenantSlug?: string | null } = {},
): Promise<Record<string, unknown>> {
  const explicitProvider = String(raw.provider ?? '').trim().toLowerCase();
  const hostRaw = String(raw.host ?? '').trim();
  const rawFromEmail = String(raw.fromEmail ?? '').trim().toLowerCase();
  const rawFromName = String(raw.fromName ?? '').replace(/[\r\n<>]/g, ' ').trim().slice(0, 120);

  if (explicitProvider === 'platform_resend' || explicitProvider === 'platform_email') {
    const envKey = String(process.env.RESEND_API_KEY ?? '').trim();
    if (!envKey) {
      throw new Error('NOT_CONFIGURED: falta RESEND_API_KEY de la plataforma.');
    }
    let fromEmail = rawFromEmail;
    let fromName = rawFromName;
    let replyTo = '';
    if (options.tenantSlug) {
      const identity = await resolveEmailIdentity(options.tenantSlug);
      if (identity.status !== 'VERIFIED' || identity.source !== 'tenant') {
        throw new Error(
          `VALIDATION_ERROR: el tenant ${options.tenantSlug} no tiene emailIdentity verificado/autorizado.`,
        );
      }
      fromEmail = identity.address;
      fromName = identity.fromName ?? fromName;
      replyTo = identity.replyTo ?? '';
    }
    if (!fromEmail || !EMAIL_RE.test(fromEmail)) {
      throw new Error('VALIDATION_ERROR: fromEmail de plataforma inválido.');
    }
    await verifyNewsletterApiKey(envKey);
    return {
      provider: 'platform_resend',
      fromEmail,
      ...(fromName ? { fromName } : {}),
      ...(replyTo ? { replyTo } : {}),
    };
  }

  const looksSmtp = explicitProvider === 'smtp' || (explicitProvider !== 'resend' && hostRaw.length > 0);

  if (looksSmtp) {
    const host = hostRaw.toLowerCase();
    if (!host) throw new Error('VALIDATION_ERROR: host SMTP es obligatorio.');
    const rawPort = typeof raw.port === 'number' ? raw.port : Number(String(raw.port ?? '').trim());
    if (!Number.isInteger(rawPort) || rawPort < 1 || rawPort > 65535) {
      throw new Error('VALIDATION_ERROR: puerto SMTP inválido (1-65535).');
    }
    const secure =
      raw.secure === true ||
      String(raw.secure ?? '').toLowerCase() === 'true' ||
      String(raw.secure ?? '') === '1' ||
      (raw.secure === undefined && rawPort === 465);
    const username = String(raw.username ?? '').trim();
    const password = String(raw.password ?? '');
    if (!username) throw new Error('VALIDATION_ERROR: usuario SMTP es obligatorio.');
    if (!password) throw new Error('VALIDATION_ERROR: contraseña SMTP es obligatoria.');
    if (!rawFromEmail || !EMAIL_RE.test(rawFromEmail)) {
      throw new Error('VALIDATION_ERROR: fromEmail SMTP inválido.');
    }
    await verifySmtpCredentials({
      provider: 'smtp',
      host,
      port: rawPort,
      secure,
      username,
      password,
      fromEmail: rawFromEmail,
      ...(rawFromName ? { fromName: rawFromName } : {}),
    });
    return {
      provider: 'smtp',
      host,
      port: rawPort,
      secure,
      username,
      password,
      fromEmail: rawFromEmail,
      ...(rawFromName ? { fromName: rawFromName } : {}),
    };
  }

  const apiKey = String(raw.apiKey ?? '').trim();
  if (apiKey.length < 8) {
    throw new Error('VALIDATION_ERROR: API key de Newsletter inválida.');
  }
  if (rawFromEmail && !EMAIL_RE.test(rawFromEmail)) {
    throw new Error('VALIDATION_ERROR: fromEmail de Newsletter inválido.');
  }
  await verifyNewsletterApiKey(apiKey);
  return {
    apiKey,
    ...(rawFromEmail ? { fromEmail: rawFromEmail } : {}),
    ...(rawFromName ? { fromName: rawFromName } : {}),
  };
}

/**
 * `platform_resend` usa el alias verificado del tenant; sin `tenantSlug` no hay
 * forma de resolver `emailIdentity` y se rechaza (no se acepta un fromEmail
 * arbitrario bajo la llave de plataforma).
 */
function assertPlatformNewsletterTenant(
  channel: ConnectableChannel,
  credentials: Record<string, unknown>,
  tenantSlug?: string | null,
): void {
  if (channel !== 'newsletter') return;
  const provider = String(credentials.provider ?? '').trim().toLowerCase();
  if (provider !== 'platform_resend' && provider !== 'platform_email') return;
  if (!tenantSlug || !String(tenantSlug).trim()) {
    throw new Error(
      'VALIDATION_ERROR: platform_resend requiere tenantSlug para resolver emailIdentity.',
    );
  }
}

async function normalizeAndVerifyInput(
  channel: ConnectableChannel,
  inputCredentials: Record<string, unknown>,
  tenantSlug?: string | null,
): Promise<{ credentials: Record<string, unknown>; metadata?: Record<string, unknown> }> {
  if (channel === 'telegram') {
    const botToken = String(inputCredentials.botToken ?? '').trim();
    const chatId = String(inputCredentials.chatId ?? '').trim();
    if (!chatId) throw new Error('VALIDATION_ERROR: chatId de Telegram es obligatorio.');
    await verifyTelegramBotToken(botToken);
    return { credentials: { botToken, chatId }, metadata: { chatId } };
  }
  if (channel === 'instagram') {
    const igUserId = String(inputCredentials.igUserId ?? '').trim();
    const accessToken = String(inputCredentials.accessToken ?? '').trim();
    await verifyInstagramCredentials(igUserId, accessToken);
    const apiBase = String(inputCredentials.apiBase ?? '').trim();
    return {
      credentials: {
        igUserId,
        accessToken,
        ...(apiBase ? { apiBase } : {}),
      },
    };
  }
  const credentials = await normalizeNewsletterCredentials(inputCredentials, { tenantSlug });
  const provider =
    credentials.provider === 'platform_resend'
      ? 'platform_resend'
      : credentials.provider === 'smtp' || typeof credentials.host === 'string'
        ? 'smtp'
        : 'resend';
  return {
    credentials,
    metadata: {
      provider,
      ...(tenantSlug ? { tenantSlug: String(tenantSlug) } : {}),
      ...(typeof credentials.fromEmail === 'string' && credentials.fromEmail
        ? { fromEmail: credentials.fromEmail }
        : {}),
    },
  };
}

export async function verifyChannelCredentials(
  channel: ConnectableChannel,
  credentials: Record<string, unknown>,
): Promise<void> {
  await normalizeAndVerifyInput(channel, credentials, null);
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
  tenantSlug?: string;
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
  assertPlatformNewsletterTenant(channel, creds, input.tenantSlug);

  const normalized = await normalizeAndVerifyInput(channel, creds, input.tenantSlug);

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
  tenantSlug?: string;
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
  assertPlatformNewsletterTenant(channel, creds, input.tenantSlug);
  const normalized = await normalizeAndVerifyInput(channel, creds, input.tenantSlug);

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
    // `platform_resend` usa el alias del tenant: si el emailIdentity cambió o
    // dejó de estar verificado, el canal ya no es válido aunque la llave de
    // plataforma siga respondiendo. Se revalida antes de verificar la llave.
    const provider = String(credentials?.provider ?? '').trim().toLowerCase();
    if (current.channel === 'newsletter' && (provider === 'platform_resend' || provider === 'platform_email')) {
      const tenantSlug = String(current.metadata?.tenantSlug ?? '').trim();
      const identity = tenantSlug ? await resolveEmailIdentity(tenantSlug) : null;
      const storedFrom = String(credentials?.fromEmail ?? '').trim().toLowerCase();
      if (
        !tenantSlug ||
        !identity ||
        identity.status !== 'VERIFIED' ||
        identity.source !== 'tenant' ||
        identity.address.toLowerCase() !== storedFrom
      ) {
        throw new Error(
          'INVALID_CREDENTIALS: la identidad de correo del tenant cambió o ya no está verificada; reconecta el canal Newsletter.',
        );
      }
    }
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

function envSuffixForSlug(slug: string): string {
  return String(slug || '')
    .trim()
    .replace(/[^a-zA-Z0-9]/g, '_')
    .toUpperCase();
}

/**
 * Migra una fila legada CONNECTED sin payload cifrado (p. ej.
 * `tsi_snarai_instagram`, hoy resuelta por `META_IG_ACCESS_TOKEN_SNARAI`) al
 * vault del tenant. Verifica la credencial de entorno contra el proveedor antes
 * de cifrarla; nunca inventa credenciales si el env no está configurado.
 */
export async function migrateLegacyChannelFromEnv(input: {
  canonicalOrgId: string;
  tenantSlug: string;
  integrationId: string;
  channel: string;
  metadata?: Record<string, unknown>;
}): Promise<{ migrated: boolean; reason?: string; channel?: DevHubChannel }> {
  assertIntegrationId(input.integrationId);
  if (!isConnectable(input.channel)) {
    return { migrated: false, reason: 'UNSUPPORTED_CHANNEL' };
  }
  const channel = input.channel;
  const existing = await tenantChannelService.getChannel(input.canonicalOrgId, input.integrationId);
  if (!existing) return { migrated: false, reason: 'NOT_FOUND' };
  if (existing.channel !== channel) return { migrated: false, reason: 'CHANNEL_MISMATCH' };
  if (existing.status !== 'CONNECTED') return { migrated: false, reason: 'NOT_CONNECTED' };

  const suffix = envSuffixForSlug(input.tenantSlug);
  const metadata = input.metadata ?? {};
  let credentials: Record<string, unknown>;

  if (channel === 'instagram') {
    const token = String(process.env[`META_IG_ACCESS_TOKEN_${suffix}`] || '').trim();
    const igUserId = String(
      process.env[`META_IG_USER_ID_${suffix}`] || metadata.igUserId || '',
    ).trim();
    const apiBase = String(
      process.env[`META_IG_API_BASE_${suffix}`] ||
        metadata.apiBase ||
        'https://graph.instagram.com/v21.0',
    ).trim();
    if (!token || !igUserId) return { migrated: false, reason: 'ENV_NOT_CONFIGURED' };
    try {
      await verifyInstagramCredentials(igUserId, token);
    } catch (error) {
      return { migrated: false, reason: error instanceof Error ? error.message : 'VERIFY_FAILED' };
    }
    credentials = { igUserId, accessToken: token, apiBase };
  } else if (channel === 'telegram') {
    const token = String(
      process.env[`TELEGRAM_BOT_TOKEN_${suffix}`] ||
        process.env[`TELEGRAM_${suffix}_BOT_TOKEN`] ||
        '',
    ).trim();
    const chatId = String(metadata.chatId || '').trim();
    if (!token || !chatId) return { migrated: false, reason: 'ENV_NOT_CONFIGURED' };
    try {
      await verifyTelegramBotToken(token);
    } catch (error) {
      return { migrated: false, reason: error instanceof Error ? error.message : 'VERIFY_FAILED' };
    }
    credentials = { botToken: token, chatId };
  } else {
    return { migrated: false, reason: 'ENV_NOT_CONFIGURED' };
  }

  const migrated = await tenantChannelService.attachEncryptedCredentialToLegacyChannel(
    input.canonicalOrgId,
    input.integrationId,
    'system_env_migration',
    credentials,
  );
  return { migrated: true, channel: toDevHubChannel(migrated) };
}

/**
 * Barrido de filas legadas para el cron de salud de canales. Resuelve el slug
 * del tenant desde `projects` sólo si hay candidatas; nunca usa datos de
 * cliente/payload como autoridad.
 */
export async function migrateLegacyChannelsFromEnv(
  limit = 20,
): Promise<
  Array<{
    integrationId: string;
    channel: string;
    tenantSlug: string;
    migrated: boolean;
    reason?: string;
  }>
> {
  const legacy = await tenantChannelService.listLegacyChannelsForMigration(limit);
  if (!legacy.length) return [];

  const { db } = await import('@saasfly/db-core');
  const { projects } = await import('@saasfly/db-core/schema');
  const { inArray } = await import('@saasfly/db-core');

  const orgIds = Array.from(new Set(legacy.map((row) => row.tenantId)));
  const projectRows = await db
    .select({ organizationId: projects.organizationId, slug: projects.slug })
    .from(projects)
    .where(inArray(projects.organizationId, orgIds));
  const slugByOrg = new Map<string, string>();
  for (const row of projectRows) {
    if (row.organizationId && row.slug) slugByOrg.set(String(row.organizationId), String(row.slug));
  }

  const results: Array<{
    integrationId: string;
    channel: string;
    tenantSlug: string;
    migrated: boolean;
    reason?: string;
  }> = [];

  for (const row of legacy) {
    const slug = slugByOrg.get(String(row.tenantId));
    if (!slug) {
      results.push({
        integrationId: row.id,
        channel: row.channel,
        tenantSlug: '',
        migrated: false,
        reason: 'TENANT_NOT_FOUND',
      });
      continue;
    }
    let outcome: { migrated: boolean; reason?: string };
    try {
      outcome = await migrateLegacyChannelFromEnv({
        canonicalOrgId: row.tenantId,
        tenantSlug: slug,
        integrationId: row.id,
        channel: row.channel,
        metadata: row.metadata,
      });
    } catch (error) {
      outcome = { migrated: false, reason: error instanceof Error ? error.message : 'error' };
    }
    results.push({
      integrationId: row.id,
      channel: row.channel,
      tenantSlug: slug,
      migrated: outcome.migrated,
      ...(outcome.reason ? { reason: outcome.reason } : {}),
    });
  }
  return results;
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

/**
 * Conecta el canal Newsletter de plataforma (Resend + alias `emailIdentity`
 * verificado del tenant) cuando el tenant aún no tiene newsletter activo.
 * No inventa credenciales: exige `RESEND_API_KEY` y `emailIdentity` autorizado.
 * Pensado para correr en `/api/cron/channel-health`.
 */
export async function provisionPlatformNewsletterChannels(): Promise<
  Array<{ slug: string; created: boolean; integrationId?: string; reason?: string }>
> {
  const { db } = await import('@saasfly/db-core');
  const { projects } = await import('@saasfly/db-core/schema');
  const rows = await db
    .select({
      slug: projects.slug,
      organizationId: projects.organizationId,
      runtime: projects.tenantRuntimeConfig,
      extra: projects.extraConfig,
    })
    .from(projects);

  const results: Array<{ slug: string; created: boolean; integrationId?: string; reason?: string }> = [];
  for (const row of rows) {
    const slug = String(row.slug ?? '').trim().toLowerCase();
    const runtime = (row.runtime as Record<string, unknown> | null) ?? null;
    const extra = (row.extra as Record<string, unknown> | null) ?? null;
    if (!slug || (!runtime?.emailIdentity && !extra?.emailIdentity)) continue;

    try {
      const identity = await resolveEmailIdentity(slug);
      if (identity.status !== 'VERIFIED' || identity.source !== 'tenant') {
        results.push({ slug, created: false, reason: identity.note ?? 'EMAIL_IDENTITY_NOT_VERIFIED' });
        continue;
      }

      const { channels } = await tenantChannelService.listChannels(String(row.organizationId));
      const existingNewsletter = channels.find((channel) => channel.channel === 'newsletter');
      if (existingNewsletter) {
        // No se resucita un canal revocado por el tenant: si revocó Newsletter,
        // reconectarlo es una decisión explícita (UI/API), no efecto de un cron.
        results.push({
          slug,
          created: false,
          reason:
            existingNewsletter.status === 'REVOKED'
              ? 'REVOKED_REQUIRES_MANUAL_CONNECT'
              : 'ALREADY_CONNECTED',
        });
        continue;
      }

      const connected = await connectTenantChannel({
        canonicalOrgId: String(row.organizationId),
        actorId: 'system_platform_email',
        tenantSlug: slug,
        channel: 'newsletter',
        accountName: `${identity.fromName ?? identity.domain} Newsletter`,
        accountHandle: identity.address,
        credentials: { provider: 'platform_resend' },
      });
      results.push({ slug, created: true, integrationId: connected.id });
    } catch (error) {
      // Un tenant con error no debe impedir provisionar a los demás.
      results.push({
        slug,
        created: false,
        reason: error instanceof Error ? error.message : 'PROVISION_FAILED',
      });
    }
  }
  return results;
}
