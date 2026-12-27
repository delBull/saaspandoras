/**
 * 📡 Hermes Tenant Social Channels Domain Service
 * apps/dashboard/src/lib/hermes/channels/tenant-channel.service.ts
 *
 * Manages tenant-owned social channels for sovereign distribution.
 *
 * MANDATORY INVARIANTS:
 * 1. `canonicalOrgId` MUST originate from authenticated server-side context.
 * 2. Strict tenant isolation on every read, write, and deletion.
 * 3. Never returns decrypted credentials, ciphertext, IVs, or auth tags in DTOs.
 * 4. Revocation performs logical status update AND cryptographic shredding (`encryptedPayload = null`).
 * 5. Deletion/revocation is permanently logged in the tamper-evident SecurityAuditLogger.
 * 6. `supportedCapabilities` remains distinct and independent from connection `status`.
 */

import crypto from 'crypto';
import { db } from '@saasfly/db-core';
import { tenantSocialIntegrations, type TenantSocialIntegration } from '@saasfly/db-core/schema';
import { eq, and, desc, ne, isNotNull, isNull } from "@saasfly/db-core";
import { channelVaultAdapter } from './channel-vault.service';
import type { ChannelType } from './channel-types';
import { SecurityAuditLogger } from "../runtime/security-audit-logger";

export interface ChannelCapabilityCatalogItem {
  channel: ChannelType;
  displayName: string;
  description: string;
  defaultCapabilities: string[];
  connectionType: 'DIRECT_SECRET' | 'OAUTH2_SCAFFOLD';
}

export const CHANNEL_CATALOG: ChannelCapabilityCatalogItem[] = [
  {
    channel: 'telegram',
    displayName: 'Telegram Channel / Group',
    description: 'Difusión y distribución directa en canales o grupos de Telegram operados por el bot del tenant.',
    defaultCapabilities: ['text', 'image', 'video'],
    connectionType: 'DIRECT_SECRET',
  },
  {
    channel: 'x',
    displayName: 'X (Twitter)',
    description: 'Publicación programada y threads en cuentas corporativas de X / Twitter.',
    defaultCapabilities: ['text', 'image'],
    connectionType: 'OAUTH2_SCAFFOLD',
  },
  {
    channel: 'newsletter',
    displayName: 'Newsletter / Email Dispatch',
    description: 'Distribución editorial proactiva hacia listas de suscriptores vía SMTP / Resend.',
    defaultCapabilities: ['text', 'markdown'],
    connectionType: 'DIRECT_SECRET',
  },
  {
    channel: 'instagram',
    displayName: 'Instagram (cuenta profesional)',
    description:
      'Publicación de piezas y respuesta privada a comentarios/DMs desde la cuenta profesional del tenant.',
    defaultCapabilities: ['text', 'image'],
    connectionType: 'DIRECT_SECRET',
  },
];

export interface SanitizedChannelDTO {
  id: string;
  channel: ChannelType;
  accountName: string;
  accountHandle: string;
  status: string; // 'CONNECTED' | 'REVOKED' | 'ERROR' | 'CONNECTING'
  supportedCapabilities: string[];
  credentialFingerprint: string | null;
  metadata: Record<string, unknown>;
  lastVerifiedAt: string | null;
  createdAt: string;
  revokedAt?: string | null;
}

export interface ConnectChannelInput {
  channel: ChannelType;
  accountName: string;
  accountHandle: string;
  credentials: Record<string, unknown>;
  supportedCapabilities?: string[];
  metadata?: Record<string, unknown>;
}

export interface RotateChannelInput {
  credentials: Record<string, unknown>;
  accountName?: string;
  accountHandle?: string;
  supportedCapabilities?: string[];
  metadata?: Record<string, unknown>;
}

const FORBIDDEN_METADATA_KEYS = new Set([
  'token', 'secret', 'key', 'password', 'bottoken', 'apikey',
  'accesstoken', 'refreshtoken', 'privatekey', 'credentials', 'auth',
]);

function sanitizeChannelMetadata(
  metadata: Record<string, unknown> | undefined,
  channel: ChannelType,
  credentials: Record<string, unknown>,
): Record<string, unknown> {
  const sanitizedMetadata: Record<string, unknown> = {};
  if (metadata && typeof metadata === 'object') {
    for (const [k, v] of Object.entries(metadata)) {
      if (!FORBIDDEN_METADATA_KEYS.has(k.toLowerCase()) && typeof v !== 'function') {
        sanitizedMetadata[k] = v;
      }
    }
  }
  // El webhook de Instagram identifica la cuenta por `entry[0].id`, así que el
  // `igUserId` debe quedar en metadata (dato público de enrutamiento, no
  // secreto) para resolver el tenant sin descifrar credenciales de todos.
  if (channel === 'instagram') {
    sanitizedMetadata.igUserId = String(credentials?.igUserId || '').trim();
  }
  return sanitizedMetadata;
}

/**
 * Validaciones de forma por canal (no llamadas a red; la verificación contra
 * el proveedor vive en la capa de portal que usa este servicio).
 */
function validateChannelCredentials(channel: ChannelType, credentials: Record<string, unknown>): 'CONNECTED' | 'CONNECTING' {
  if (channel === 'telegram') {
    const botToken = credentials?.botToken as string;
    const chatId = credentials?.chatId as string;

    if (!botToken || typeof botToken !== 'string') {
      throw new Error('[TenantChannelService] Telegram botToken is required.');
    }
    if (!chatId || typeof chatId !== 'string') {
      throw new Error('[TenantChannelService] Telegram chatId is required.');
    }
    if (!/^\d+:[A-Za-z0-9_-]{30,}$/.test(botToken.trim())) {
      throw new Error('[TenantChannelService] Invalid Telegram botToken format.');
    }
    return 'CONNECTED';
  }

  if (channel === 'x') {
    // OAuth pendiente (scaffold histórico): X permanece CONNECTING.
    return 'CONNECTING';
  }

  if (channel === 'newsletter') {
    const provider = String(credentials?.provider || '').trim().toLowerCase();
    if (provider === 'platform_resend' || provider === 'platform_email') {
      const fromEmail = String(credentials?.fromEmail || '').trim();
      if (!fromEmail || !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(fromEmail)) {
        throw new Error('[TenantChannelService] Newsletter platform fromEmail is required.');
      }
      return 'CONNECTED';
    }
    const apiKey = credentials?.apiKey as string;
    if (!apiKey || typeof apiKey !== 'string' || apiKey.trim().length < 8) {
      throw new Error('[TenantChannelService] Newsletter API key is required and must be valid.');
    }
    return 'CONNECTED';
  }

  if (channel === 'instagram') {
    const igUserId = String(credentials?.igUserId || '').trim();
    const accessToken = String(credentials?.accessToken || '').trim();

    if (!/^\d{5,}$/.test(igUserId)) {
      throw new Error('[TenantChannelService] Instagram igUserId is required and must be numeric.');
    }
    if (accessToken.length < 20) {
      throw new Error('[TenantChannelService] Instagram accessToken is required.');
    }
    return 'CONNECTED';
  }

  return 'CONNECTED';
}

export class TenantChannelService {
  /**
   * Sanitizes a database record to guarantee NO encrypted material, keys, or secrets are exposed.
   */
  public static sanitizeRecord(record: TenantSocialIntegration): SanitizedChannelDTO {
    return {
      id: record.id,
      channel: record.channel as ChannelType,
      accountName: record.accountName,
      accountHandle: record.accountHandle,
      status: record.status,
      supportedCapabilities: (record.supportedCapabilities as string[]) || [],
      credentialFingerprint: record.credentialFingerprint,
      metadata: (record.metadata as Record<string, unknown>) || {},
      lastVerifiedAt: record.lastVerifiedAt ? record.lastVerifiedAt.toISOString() : null,
      createdAt: record.createdAt.toISOString(),
      revokedAt: record.revokedAt ? record.revokedAt.toISOString() : null,
    };
  }

  /**
   * Lists all configured channels for a tenant.
   * Strips all secrets; returns channels + capability catalog.
   */
  async listChannels(canonicalOrgId: string): Promise<{
    channels: SanitizedChannelDTO[];
    catalog: ChannelCapabilityCatalogItem[];
  }> {
    if (!canonicalOrgId) {
      throw new Error('[TenantChannelService] canonicalOrgId is required to list channels.');
    }

    const records = await db.query.tenantSocialIntegrations.findMany({
      where: eq(tenantSocialIntegrations.tenantId, canonicalOrgId),
      orderBy: [desc(tenantSocialIntegrations.createdAt)],
    });

    const channels = records.map(TenantChannelService.sanitizeRecord);

    return {
      channels,
      catalog: CHANNEL_CATALOG,
    };
  }

  /**
   * Connects and securely envelopes a new social channel.
   * Encrypts secrets with AES-256-GCM via KnowledgeEnvelopeVault adapter,
   * binding canonicalOrgId as AAD.
   */
  async connectChannel(
    canonicalOrgId: string,
    actorId: string,
    input: ConnectChannelInput
  ): Promise<SanitizedChannelDTO> {
    if (!canonicalOrgId) {
      throw new Error('[TenantChannelService] canonicalOrgId is required to connect a channel.');
    }

    const catalogItem = CHANNEL_CATALOG.find((c) => c.channel === input.channel);
    if (!catalogItem) {
      throw new Error(`[TenantChannelService] Unsupported channel: '${input.channel}'.`);
    }

    if (!input.accountName || !input.accountName.trim()) {
      throw new Error('[TenantChannelService] accountName is required.');
    }

    if (!input.accountHandle || !input.accountHandle.trim()) {
      throw new Error('[TenantChannelService] accountHandle is required.');
    }

    // Channel-specific validations & status assignment
    const initialStatus = validateChannelCredentials(input.channel, input.credentials ?? {});

    const integrationId = crypto.randomUUID();
    const supportedCapabilities = input.supportedCapabilities && input.supportedCapabilities.length > 0
      ? input.supportedCapabilities
      : catalogItem.defaultCapabilities;

    // Strict metadata sanitization: metadata is for public display only (e.g. channel name, chat title).
    // Sensitive credentials MUST be placed in credentials, never metadata.
    const sanitizedMetadata = sanitizeChannelMetadata(input.metadata, input.channel, input.credentials ?? {});

    // Encrypt secrets using certified KnowledgeEnvelopeVault primitive
    const { encryptedArtifact, credentialFingerprint } = await channelVaultAdapter.encryptCredentials(
      canonicalOrgId,
      integrationId,
      input.channel,
      {
        channel: input.channel,
        credentials: input.credentials,
      }
    );

    const now = new Date();
    const newRecord: typeof tenantSocialIntegrations.$inferInsert = {
      id: integrationId,
      tenantId: canonicalOrgId, // Authority strictly derived from session
      channel: input.channel,
      accountName: input.accountName.trim(),
      accountHandle: input.accountHandle.trim(),
      status: initialStatus,
      supportedCapabilities,
      encryptedPayload: encryptedArtifact,
      credentialFingerprint,
      metadata: sanitizedMetadata,
      lastVerifiedAt: initialStatus === 'CONNECTED' ? now : null,
      createdAt: now,
      updatedAt: now,
    };

    /**
     * Una sola integración activa por tenant y canal: conectar de nuevo el mismo
     * canal rota atómicamente (revoca + destruye la anterior e inserta la nueva).
     */
    const replacedIds = await db.transaction(async (tx) => {
      const revoked = await tx
        .update(tenantSocialIntegrations)
        .set({
          status: 'REVOKED',
          encryptedPayload: null,
          revokedAt: now,
          revokedBy: actorId || 'portal_user',
          updatedAt: now,
        })
        .where(and(
          eq(tenantSocialIntegrations.tenantId, canonicalOrgId),
          eq(tenantSocialIntegrations.channel, input.channel),
          ne(tenantSocialIntegrations.status, 'REVOKED'),
        ))
        .returning({ id: tenantSocialIntegrations.id });

      await tx.insert(tenantSocialIntegrations).values(newRecord);
      return Array.isArray(revoked) ? revoked.map((row: { id: string }) => row.id) : [];
    });

    if (replacedIds.length > 0) {
      try {
        await SecurityAuditLogger.logEvent({
          organizationId: canonicalOrgId,
          actorId: actorId || 'portal_user',
          eventType: 'CREDENTIAL_REVOKED',
          severity: 'WARN',
          policyDecision: 'ALLOW',
          correlationId: `rotation_${integrationId}_${Date.now()}`,
          artifactId: `channel_cred_${input.channel}_${integrationId}`,
          metadata: {
            channel: input.channel,
            action: 'CHANNEL_REPLACED_ON_CONNECT',
            replacedIntegrationIds: replacedIds,
            integrationId,
          },
        });
      } catch (auditErr) {
        console.warn('[TenantChannelService] Security audit logging warning:', auditErr);
      }
    }

    return {
      id: integrationId,
      channel: input.channel,
      accountName: newRecord.accountName,
      accountHandle: newRecord.accountHandle,
      status: initialStatus,
      supportedCapabilities,
      credentialFingerprint,
      metadata: newRecord.metadata as Record<string, unknown>,
      lastVerifiedAt: newRecord.lastVerifiedAt ? newRecord.lastVerifiedAt.toISOString() : null,
      createdAt: now.toISOString(),
      revokedAt: null,
    };
  }

  /**
   * Rotación atómica: nueva credencial cifrada + REVOKED de la anterior (con
   * destrucción criptográfica) + evento de auditoría. Falla cerrado si el
   * canal no pertenece al tenant o ya fue revocado.
   */
  async rotateChannel(
    canonicalOrgId: string,
    integrationId: string,
    actorId: string,
    input: RotateChannelInput,
  ): Promise<SanitizedChannelDTO> {
    if (!canonicalOrgId || !integrationId) {
      throw new Error('[TenantChannelService] canonicalOrgId and integrationId are required for rotation.');
    }

    const existing = await db.query.tenantSocialIntegrations.findFirst({
      where: and(
        eq(tenantSocialIntegrations.id, integrationId),
        eq(tenantSocialIntegrations.tenantId, canonicalOrgId),
      ),
    });

    if (!existing) {
      throw new Error(`[TenantChannelService] Integration '${integrationId}' not found for tenant.`);
    }
    if (existing.status === 'REVOKED') {
      throw new Error('[TenantChannelService] Cannot rotate a REVOKED channel; connect a new channel.');
    }

    const channel = existing.channel as ChannelType;
    const catalogItem = CHANNEL_CATALOG.find((c) => c.channel === channel);
    if (!catalogItem) {
      throw new Error(`[TenantChannelService] Unsupported channel: '${channel}'.`);
    }

    const credentials = input.credentials ?? {};
    const initialStatus = validateChannelCredentials(channel, credentials);
    if (initialStatus !== 'CONNECTED') {
      throw new Error(`[TenantChannelService] Channel '${channel}' cannot be rotated in its current connection type.`);
    }

    const accountName = (input.accountName ?? existing.accountName ?? '').trim();
    const accountHandle = (input.accountHandle ?? existing.accountHandle ?? '').trim();
    if (!accountName || !accountHandle) {
      throw new Error('[TenantChannelService] accountName and accountHandle are required for rotation.');
    }

    const newIntegrationId = crypto.randomUUID();
    const supportedCapabilities =
      input.supportedCapabilities && input.supportedCapabilities.length > 0
        ? input.supportedCapabilities
        : ((existing.supportedCapabilities as string[]) ?? catalogItem.defaultCapabilities);

    const baseMetadata = sanitizeChannelMetadata(
      existing.metadata as Record<string, unknown> | undefined,
      channel,
      credentials,
    );
    const extraMetadata = sanitizeChannelMetadata(input.metadata, channel, credentials);
    const sanitizedMetadata: Record<string, unknown> = { ...baseMetadata, ...extraMetadata };
    delete sanitizedMetadata.needsReauthAt;
    delete sanitizedMetadata.needsReauthReason;

    const { encryptedArtifact, credentialFingerprint } = await channelVaultAdapter.encryptCredentials(
      canonicalOrgId,
      newIntegrationId,
      channel,
      {
        channel,
        credentials,
      },
    );

    const now = new Date();
    const newRecord: typeof tenantSocialIntegrations.$inferInsert = {
      id: newIntegrationId,
      tenantId: canonicalOrgId,
      channel,
      accountName,
      accountHandle,
      status: 'CONNECTED',
      supportedCapabilities,
      encryptedPayload: encryptedArtifact,
      credentialFingerprint,
      metadata: sanitizedMetadata,
      lastVerifiedAt: now,
      createdAt: now,
      updatedAt: now,
    };

    const revokedIds = await db.transaction(async (tx) => {
      const revoked = await tx
        .update(tenantSocialIntegrations)
        .set({
          status: 'REVOKED',
          encryptedPayload: null,
          revokedAt: now,
          revokedBy: actorId || 'portal_user',
          updatedAt: now,
        })
        .where(and(
          eq(tenantSocialIntegrations.tenantId, canonicalOrgId),
          eq(tenantSocialIntegrations.channel, channel),
          ne(tenantSocialIntegrations.status, 'REVOKED'),
        ))
        .returning({ id: tenantSocialIntegrations.id });

      await tx.insert(tenantSocialIntegrations).values(newRecord);
      return Array.isArray(revoked) ? revoked.map((row: { id: string }) => row.id) : [];
    });

    try {
      await SecurityAuditLogger.logEvent({
        organizationId: canonicalOrgId,
        actorId: actorId || 'portal_user',
        eventType: 'CREDENTIAL_REVOKED',
        severity: 'WARN',
        policyDecision: 'ALLOW',
        correlationId: `rotation_${newIntegrationId}_${Date.now()}`,
        artifactId: `channel_cred_${channel}_${newIntegrationId}`,
        metadata: {
          channel,
          action: 'CHANNEL_ROTATED',
          previousIntegrationId: integrationId,
          newIntegrationId,
          revokedIntegrationIds: revokedIds,
          accountHandle,
        },
      });
      await SecurityAuditLogger.logEvent({
        organizationId: canonicalOrgId,
        actorId: actorId || 'portal_user',
        eventType: 'CREDENTIAL_ISSUED',
        severity: 'INFO',
        policyDecision: 'ALLOW',
        correlationId: `rotation_issued_${newIntegrationId}_${Date.now()}`,
        artifactId: `channel_cred_${channel}_${newIntegrationId}`,
        metadata: {
          channel,
          action: 'CHANNEL_ROTATED',
          previousIntegrationId: integrationId,
          newIntegrationId,
          accountHandle,
        },
      });
    } catch (auditErr) {
      console.warn('[TenantChannelService] Security audit logging warning:', auditErr);
    }

    return {
      id: newIntegrationId,
      channel,
      accountName,
      accountHandle,
      status: 'CONNECTED',
      supportedCapabilities,
      credentialFingerprint,
      metadata: sanitizedMetadata,
      lastVerifiedAt: now.toISOString(),
      createdAt: now.toISOString(),
      revokedAt: null,
    };
  }

  /** Lectura sanitizada de un canal del tenant (sin secretos). */
  async getChannel(canonicalOrgId: string, integrationId: string): Promise<SanitizedChannelDTO | null> {
    if (!canonicalOrgId || !integrationId) return null;
    const existing = await db.query.tenantSocialIntegrations.findFirst({
      where: and(
        eq(tenantSocialIntegrations.id, integrationId),
        eq(tenantSocialIntegrations.tenantId, canonicalOrgId),
      ),
    });
    return existing ? TenantChannelService.sanitizeRecord(existing) : null;
  }

  /**
   * Credenciales descifradas para verificación server-side (nunca devolver al
   * cliente). Exige ownership y material cifrado vigente.
   */
  async getDecryptedCredentialsForServer(
    canonicalOrgId: string,
    integrationId: string,
  ): Promise<{ channel: SanitizedChannelDTO; credentials: Record<string, unknown> }> {
    if (!canonicalOrgId || !integrationId) {
      throw new Error('[TenantChannelService] canonicalOrgId and integrationId are required.');
    }
    const existing = await db.query.tenantSocialIntegrations.findFirst({
      where: and(
        eq(tenantSocialIntegrations.id, integrationId),
        eq(tenantSocialIntegrations.tenantId, canonicalOrgId),
      ),
    });
    if (!existing) {
      throw new Error(`[TenantChannelService] Integration '${integrationId}' not found for tenant.`);
    }
    if (existing.status === 'REVOKED' || !existing.encryptedPayload) {
      throw new Error(
        `[TenantChannelService] Channel '${integrationId}' has no encrypted credentials (status=${existing.status}).`,
      );
    }
    const channel = existing.channel as ChannelType;
    const decrypted = await channelVaultAdapter.decryptCredentials(
      canonicalOrgId,
      integrationId,
      channel,
      existing.encryptedPayload as any,
    );
    return {
      channel: TenantChannelService.sanitizeRecord(existing),
      credentials: (decrypted?.credentials ?? {}) as Record<string, unknown>,
    };
  }

  /** Lista mínima de canales cifrados CONNECTED para verificación periódica. */
  async listVerifiableChannels(limit = 20): Promise<Array<{ id: string; tenantId: string; channel: ChannelType }>> {
    const capped = Math.min(50, Math.max(1, Math.floor(limit)));
    const records = await db.query.tenantSocialIntegrations.findMany({
      where: and(
        eq(tenantSocialIntegrations.status, 'CONNECTED'),
        isNotNull(tenantSocialIntegrations.encryptedPayload),
      ),
      limit: capped,
    });
    return records.map((record) => ({
      id: record.id,
      tenantId: record.tenantId,
      channel: record.channel as ChannelType,
    }));
  }

  /**
   * Filas legadas CONNECTED sin payload cifrado (p. ej. `tsi_snarai_instagram`),
   * candidatas a migrar desde env al vault en server-side.
   */
  async listLegacyChannelsForMigration(limit = 20): Promise<Array<{
    id: string;
    tenantId: string;
    channel: ChannelType;
    metadata: Record<string, unknown>;
  }>> {
    const capped = Math.min(50, Math.max(1, Math.floor(limit)));
    const records = await db.query.tenantSocialIntegrations.findMany({
      where: and(
        eq(tenantSocialIntegrations.status, 'CONNECTED'),
        isNull(tenantSocialIntegrations.encryptedPayload),
      ),
      limit: capped,
    });
    return records.map((record) => ({
      id: record.id,
      tenantId: record.tenantId,
      channel: record.channel as ChannelType,
      metadata: (record.metadata as Record<string, unknown>) || {},
    }));
  }

  /**
   * Migra una fila legada al vault sin cambiar su id ni su metadata de
   * enrutamiento. Idempotente: si ya tiene payload cifrado no lo sobrescribe.
   * Sólo debe llamarla código server-side que ya verificó la credencial de
   * entorno contra el proveedor.
   */
  async attachEncryptedCredentialToLegacyChannel(
    canonicalOrgId: string,
    integrationId: string,
    actorId: string,
    credentials: Record<string, unknown>,
  ): Promise<SanitizedChannelDTO> {
    if (!canonicalOrgId || !integrationId) {
      throw new Error('[TenantChannelService] canonicalOrgId and integrationId are required.');
    }
    const existing = await db.query.tenantSocialIntegrations.findFirst({
      where: and(
        eq(tenantSocialIntegrations.id, integrationId),
        eq(tenantSocialIntegrations.tenantId, canonicalOrgId),
      ),
    });
    if (!existing) {
      throw new Error(`[TenantChannelService] Integration '${integrationId}' not found for tenant.`);
    }
    if (existing.status !== 'CONNECTED') {
      throw new Error(`[TenantChannelService] Cannot migrate a channel in '${existing.status}' state.`);
    }
    if (existing.encryptedPayload) {
      return TenantChannelService.sanitizeRecord(existing);
    }

    const channel = existing.channel as ChannelType;
    const { encryptedArtifact, credentialFingerprint } = await channelVaultAdapter.encryptCredentials(
      canonicalOrgId,
      integrationId,
      channel,
      {
        channel,
        credentials,
      },
    );

    const now = new Date();
    const metadata: Record<string, unknown> = {
      ...((existing.metadata as Record<string, unknown>) || {}),
      credentialSource: 'vault',
      migratedFromEnvAt: now.toISOString(),
    };

    await db
      .update(tenantSocialIntegrations)
      .set({
        encryptedPayload: encryptedArtifact,
        credentialFingerprint,
        metadata,
        lastVerifiedAt: now,
        updatedAt: now,
      })
      .where(and(
        eq(tenantSocialIntegrations.id, integrationId),
        eq(tenantSocialIntegrations.tenantId, canonicalOrgId),
      ));

    try {
      await SecurityAuditLogger.logEvent({
        organizationId: canonicalOrgId,
        actorId: actorId || 'system_env_migration',
        eventType: 'CREDENTIAL_ISSUED',
        severity: 'INFO',
        policyDecision: 'ALLOW',
        correlationId: `legacy_migration_${integrationId}_${Date.now()}`,
        artifactId: `channel_cred_${channel}_${integrationId}`,
        metadata: {
          channel,
          integrationId,
          accountHandle: existing.accountHandle,
          action: 'LEGACY_ENV_MIGRATED_TO_VAULT',
        },
      });
    } catch (auditErr) {
      console.warn('[TenantChannelService] Security audit logging warning:', auditErr);
    }

    return TenantChannelService.sanitizeRecord({
      ...existing,
      encryptedPayload: encryptedArtifact,
      credentialFingerprint,
      metadata,
      lastVerifiedAt: now,
      updatedAt: now,
    } as TenantSocialIntegration);
  }

  /**
   * Marca el canal como NEEDS_REAUTH (sin destruir la credencial cifrada) para
   * que el Hub lo muestre y el publisher/webhook fallen con error explícito.
   */
  async markChannelNeedsReauth(
    canonicalOrgId: string,
    integrationId: string,
    reason?: string,
  ): Promise<SanitizedChannelDTO> {
    if (!canonicalOrgId || !integrationId) {
      throw new Error('[TenantChannelService] canonicalOrgId and integrationId are required.');
    }
    const existing = await db.query.tenantSocialIntegrations.findFirst({
      where: and(
        eq(tenantSocialIntegrations.id, integrationId),
        eq(tenantSocialIntegrations.tenantId, canonicalOrgId),
      ),
    });
    if (!existing) {
      throw new Error(`[TenantChannelService] Integration '${integrationId}' not found for tenant.`);
    }
    if (existing.status === 'REVOKED') {
      return TenantChannelService.sanitizeRecord(existing);
    }

    const now = new Date();
    const metadata = {
      ...((existing.metadata as Record<string, unknown>) || {}),
      needsReauthAt: now.toISOString(),
      needsReauthReason: String(reason || 'PROVIDER_AUTH_INVALID').slice(0, 120),
    };

    await db
      .update(tenantSocialIntegrations)
      .set({
        status: 'NEEDS_REAUTH',
        metadata,
        updatedAt: now,
      })
      .where(and(
        eq(tenantSocialIntegrations.id, integrationId),
        eq(tenantSocialIntegrations.tenantId, canonicalOrgId),
      ));

    try {
      await SecurityAuditLogger.logEvent({
        organizationId: canonicalOrgId,
        actorId: 'system',
        eventType: 'CREDENTIAL_REAUTH_REQUIRED',
        severity: 'WARN',
        policyDecision: 'ALLOW',
        correlationId: `reauth_${integrationId}_${Date.now()}`,
        artifactId: `channel_cred_${existing.channel}_${integrationId}`,
        metadata: {
          channel: existing.channel,
          integrationId,
          accountHandle: existing.accountHandle,
          reason: metadata.needsReauthReason,
        },
      });
    } catch (auditErr) {
      console.warn('[TenantChannelService] Security audit logging warning:', auditErr);
    }

    return TenantChannelService.sanitizeRecord({
      ...existing,
      status: 'NEEDS_REAUTH',
      metadata,
      updatedAt: now,
    } as TenantSocialIntegration);
  }

  /** Confirma verificación exitosa contra el proveedor y limpia NEEDS_REAUTH. */
  async markChannelConnected(canonicalOrgId: string, integrationId: string): Promise<SanitizedChannelDTO> {
    if (!canonicalOrgId || !integrationId) {
      throw new Error('[TenantChannelService] canonicalOrgId and integrationId are required.');
    }
    const existing = await db.query.tenantSocialIntegrations.findFirst({
      where: and(
        eq(tenantSocialIntegrations.id, integrationId),
        eq(tenantSocialIntegrations.tenantId, canonicalOrgId),
      ),
    });
    if (!existing) {
      throw new Error(`[TenantChannelService] Integration '${integrationId}' not found for tenant.`);
    }
    if (existing.status === 'REVOKED') {
      throw new Error('[TenantChannelService] Cannot verify a REVOKED channel.');
    }

    const now = new Date();
    const metadata = { ...((existing.metadata as Record<string, unknown>) || {}) };
    delete metadata.needsReauthAt;
    delete metadata.needsReauthReason;

    await db
      .update(tenantSocialIntegrations)
      .set({
        status: 'CONNECTED',
        metadata,
        lastVerifiedAt: now,
        updatedAt: now,
      })
      .where(and(
        eq(tenantSocialIntegrations.id, integrationId),
        eq(tenantSocialIntegrations.tenantId, canonicalOrgId),
      ));

    try {
      await SecurityAuditLogger.logEvent({
        organizationId: canonicalOrgId,
        actorId: 'system',
        eventType: 'CREDENTIAL_VERIFIED',
        severity: 'INFO',
        policyDecision: 'ALLOW',
        correlationId: `verify_${integrationId}_${Date.now()}`,
        artifactId: `channel_cred_${existing.channel}_${integrationId}`,
        metadata: {
          channel: existing.channel,
          integrationId,
          accountHandle: existing.accountHandle,
        },
      });
    } catch (auditErr) {
      console.warn('[TenantChannelService] Security audit logging warning:', auditErr);
    }

    return TenantChannelService.sanitizeRecord({
      ...existing,
      status: 'CONNECTED',
      metadata,
      lastVerifiedAt: now,
      updatedAt: now,
    } as TenantSocialIntegration);
  }

  /**
   * Revokes a channel:
   * 1. Validates strict tenant ownership (`tenantId = canonicalOrgId`).
   * 2. Sets status to 'REVOKED'.
   * 3. Performs cryptographic shredding: wipes `encryptedPayload = null`.
   * 4. Emits tamper-evident hash-chained audit event.
   */
  async revokeChannel(
    canonicalOrgId: string,
    integrationId: string,
    actorId: string
  ): Promise<{ success: boolean; integrationId: string }> {
    if (!canonicalOrgId || !integrationId) {
      throw new Error('[TenantChannelService] canonicalOrgId and integrationId are required for revocation.');
    }

    // 1. Verify existence and tenant isolation
    const existing = await db.query.tenantSocialIntegrations.findFirst({
      where: and(
        eq(tenantSocialIntegrations.id, integrationId),
        eq(tenantSocialIntegrations.tenantId, canonicalOrgId)
      ),
    });

    if (!existing) {
      throw new Error(`[TenantChannelService] Integration '${integrationId}' not found for tenant.`);
    }

    if (existing.status === 'REVOKED' && existing.encryptedPayload === null) {
      return { success: true, integrationId };
    }

    const now = new Date();

    // 2. Perform logical revocation + cryptographic shredding of secret payload
    await db
      .update(tenantSocialIntegrations)
      .set({
        status: 'REVOKED',
        encryptedPayload: null, // Cryptographic destruction of secret material
        revokedAt: now,
        revokedBy: actorId || 'portal_user',
        updatedAt: now,
      })
      .where(
        and(
          eq(tenantSocialIntegrations.id, integrationId),
          eq(tenantSocialIntegrations.tenantId, canonicalOrgId)
        )
      );

    // 3. Emit immutable security audit event
    try {
      await SecurityAuditLogger.logEvent({
        organizationId: canonicalOrgId,
        actorId: actorId || 'portal_user',
        eventType: 'CREDENTIAL_REVOKED',
        severity: 'WARN',
        policyDecision: 'ALLOW',
        correlationId: `revocation_${integrationId}_${Date.now()}`,
        artifactId: `channel_cred_${existing.channel}_${integrationId}`,
        metadata: {
          channel: existing.channel,
          integrationId,
          accountHandle: existing.accountHandle,
          action: 'LOGICAL_REVOCATION_AND_CRYPTOGRAPHIC_SHREDDING',
          timestamp: now.toISOString(),
        },
      });
    } catch (auditErr) {
      console.warn('[TenantChannelService] Security audit logging warning:', auditErr);
    }

    return { success: true, integrationId };
  }
}

// Global singleton instance
export const tenantChannelService = new TenantChannelService();
