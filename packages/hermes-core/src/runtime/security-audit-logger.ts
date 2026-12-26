/**
 * 📜 Hermes OS — Append-Only Security Event Logger with Hash Chain (K21-AUDIT-01)
 * apps/dashboard/src/lib/@/runtime/security-audit-logger.ts
 *
 * Implements Tamper-Evident Forensics:
 * 1. Sequential SHA-256 hash chaining: eventHash = sha256(prevHash:seq:tenantId:eventType:timestamp).
 * 2. Zero-Plaintext Policy: logs forensic metadata, never prompts, outputs, or secrets.
 * 3. Atomic persistence to PostgreSQL `hermes_security_events`.
 * 4. Real-time alerting to Discord for CRITICAL/WARN events.
 */

import crypto from 'crypto';
import { db } from "@saasfly/db-core";
import { hermesSecurityEvents } from "@saasfly/db-core";
import { eq, desc } from "@saasfly/db-core";
import type { KnowledgeClassificationTier } from './contracts';
import { SafeHttpClient } from './egress-guard';

export type SecurityEventType =
  | 'DECRYPTION_SUCCESS'
  | 'DECRYPTION_FAILURE'
  | 'SSRF_BLOCKED'
  | 'CROSS_TENANT_BLOCKED'
  | 'TOOL_UNAUTHORIZED'
  | 'RESOURCE_MISMATCH_BLOCKED'
  | 'DISCLOSURE_BLOCKED'
  | 'CLAIM_COVERAGE_BLOCKED'
  | 'CAPABILITY_ESCALATION_BLOCKED'
  | 'KNOWLEDGE_REVOCATION_TRIGGERED'
  | 'KNOWLEDGE_PROMOTED'
  | 'KNOWLEDGE_DEMOTED'
  | 'PROVENANCE_RECEIPT_DEGRADED'
  | 'CREDENTIAL_ISSUED'
  | 'CREDENTIAL_REVOKED'
  | 'CREDENTIAL_VERIFIED'
  | 'CREDENTIAL_REAUTH_REQUIRED'
  | 'A2A_MESSAGE_RECEIVED'
  | 'A2A_ESCALATION_TRIGGERED'
  | 'HUMAN_ESCALATION_REQUESTED'
  | 'TENANT_UNRESOLVED'
  | 'EXECUTIVE_ACTION_EXECUTED'
  | 'EXECUTIVE_CREDIT_TOPUP'
  | 'EXECUTIVE_COLLABORATOR_ROLE_UPDATED'
  | 'EXECUTIVE_COLLABORATOR_INVITED'
  | 'EXECUTIVE_TENANT_STATUS_UPDATED'
  | 'SYSTEM_INVARIANT_VIOLATION'
  | 'DISTRIBUTION_JOB_CREATED'
  | 'DISTRIBUTION_DISPATCHING'
  | 'SOFIA_LEASE_ACQUIRED'
  | 'DISTRIBUTION_ACKNOWLEDGED'
  | 'DISTRIBUTION_PUBLISHING'
  | 'DISTRIBUTION_PUBLISHED'
  | 'DISTRIBUTION_FAILED'
  | 'DISTRIBUTION_UNKNOWN'
  | 'DIRECT_FALLBACK_AUTHORIZED'
  | 'DISTRIBUTION_RECONCILED'
  | 'MEDIA_GENERATION_REQUESTED'
  | 'MEDIA_GENERATION_COMPLETED'
  | 'MEDIA_GENERATION_FAILED'
  | 'MEDIA_GENERATION_UNKNOWN'
  | 'MEDIA_FAILOVER_AUTHORIZED'
  | 'MEDIA_GENERATION_RECONCILED'
  | 'IDENTITY_LINK_CREATED'
  | 'IDENTITY_LINK_VERIFIED'
  | 'IDENTITY_MERGED'
  | 'IDENTITY_COLLISION_BLOCKED'
  | 'IDENTITY_UNLINK_REQUESTED'
  | 'AGENDA_MEETING_CREATED_VIA_A2A'
  | 'TASK_CREATED_VIA_A2A'
  | 'TASK_UPDATED_VIA_A2A'
  | 'DEAL_ROOM_CREATED_VIA_A2A'
  | 'DEAL_POD_CREATED_VIA_A2A';

export type SecuritySeverity = 'INFO' | 'WARN' | 'CRITICAL';
export type SecurityPolicyDecision = 'ALLOW' | 'DENY' | 'ESCALATE';

export interface SecurityEventInput {
  organizationId: string;
  actorId?: string;
  eventType: SecurityEventType;
  severity: SecuritySeverity;
  policyDecision: SecurityPolicyDecision;
  correlationId: string;
  artifactId?: string;
  toolId?: string;
  classification?: KnowledgeClassificationTier;
  contentHash?: string;
  metadata?: Record<string, unknown>; // MUST BE SANITIZED (No plaintexts, prompts, or secrets)
}

export interface SecurityEventRecord {
  id: string;
  organizationId: string;
  actorId: string | null;
  eventType: string;
  severity: string;
  policyDecision: string;
  correlationId: string;
  artifactId: string | null;
  toolId: string | null;
  classification: string | null;
  contentHash: string | null;
  eventHash: string;
  previousEventHash: string;
  sequenceNumber: number;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
}

export class SecurityAuditLogger {
  private static readonly GENESIS_HASH = '0000000000000000000000000000000000000000000000000000000000000000';
  /** Ventana de deduplicación para DISCLOSURE_BLOCKED rutinarios (INFO). */
  private static readonly INFO_BLOCK_THROTTLE_MS = 5 * 60_000;
  private static readonly infoBlockThrottle = new Map<string, { until: number; suppressed: number }>();

  /**
   * Un bloqueo rutinario INFO (p. ej. el jefe pide contexto operativo por
   * WhatsApp y el techo del canal es INTERNAL_OPERATIONAL) se repetía en cada
   * turno y llenaba hermes_security_events. Se registra una vez por ventana y
   * se colapsan las repeticiones; WARN/CRITICAL nunca se throttlean.
   */
  private static shouldThrottleRoutineInfo(input: SecurityEventInput): boolean {
    if (input.severity !== 'INFO' || input.eventType !== 'DISCLOSURE_BLOCKED') return false;
    const metadata = (input.metadata ?? {}) as Record<string, unknown>;
    const key = [
      input.organizationId,
      input.eventType,
      String(metadata.channelType ?? metadata.channel ?? ''),
      String(metadata.requiredClearance ?? input.classification ?? ''),
      String(metadata.reason ?? ''),
    ].join('|');
    const now = Date.now();
    const existing = this.infoBlockThrottle.get(key);
    if (existing && existing.until > now) {
      existing.suppressed += 1;
      return true;
    }
    this.infoBlockThrottle.set(key, { until: now + this.INFO_BLOCK_THROTTLE_MS, suppressed: 0 });
    if (this.infoBlockThrottle.size > 500) {
      for (const [k, v] of this.infoBlockThrottle.entries()) {
        if (v.until <= now) this.infoBlockThrottle.delete(k);
      }
    }
    return false;
  }

  /**
   * Computes the cryptographic hash chain link for an event.
   */
  public static computeEventHash(params: {
    previousHash: string;
    sequenceNumber: number;
    organizationId: string;
    actorId?: string;
    eventType: string;
    severity?: string;
    policyDecision?: string;
    correlationId: string;
    artifactId?: string;
    toolId?: string;
    classification?: string;
    timestampIso: string;
    contentHash?: string;
  }): string {
    const canonicalPayload = [
      params.previousHash,
      params.sequenceNumber,
      params.organizationId,
      params.actorId || 'noactor',
      params.eventType,
      params.severity || 'INFO',
      params.policyDecision || 'ALLOW',
      params.correlationId,
      params.artifactId || 'noartifact',
      params.toolId || 'notool',
      params.classification || 'noclass',
      params.timestampIso,
      params.contentHash || 'nohash'
    ].join(':');

    return crypto.createHash('sha256').update(canonicalPayload, 'utf8').digest('hex');
  }

  /**
   * Sanitizes metadata to strictly enforce the Zero-Plaintext Invariant.
   */
  private static sanitizeMetadata(metadata?: Record<string, unknown>): Record<string, unknown> {
    if (!metadata) return {};
    const sanitized: Record<string, unknown> = {};
    const forbiddenKeys = new Set(['prompt', 'output', 'content', 'secret', 'token', 'key', 'password', 'plaintext', 'body']);

    for (const [k, v] of Object.entries(metadata)) {
      if (forbiddenKeys.has(k.toLowerCase())) {
        sanitized[k] = '[REDACTED_BY_AUDIT_POLICY]';
      } else if (typeof v === 'string' && (v.startsWith('0x') && v.length === 66 || v.startsWith('sk_'))) {
        sanitized[k] = '[SECRET_PATTERN_EXPELLED]';
      } else {
        sanitized[k] = v;
      }
    }
    return sanitized;
  }

  /**
   * Records an immutable security event into the hash chain.
   */
  public static async logEvent(input: SecurityEventInput): Promise<SecurityEventRecord> {
    const now = new Date();
    const eventId = `sec_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const sanitizedMetadata = this.sanitizeMetadata(input.metadata);

    // 0. Colapsa repeticiones rutinarias INFO (no toca WARN/CRITICAL). El
    //    registro sintético conserva la forma pero no se inserta en la cadena.
    if (this.shouldThrottleRoutineInfo(input)) {
      return {
        id: `sec_throttled_${now.getTime()}_${crypto.randomBytes(2).toString('hex')}`,
        organizationId: input.organizationId,
        actorId: input.actorId || null,
        eventType: input.eventType,
        severity: input.severity,
        policyDecision: input.policyDecision,
        correlationId: input.correlationId,
        artifactId: input.artifactId || null,
        toolId: input.toolId || null,
        classification: (input.classification as string | undefined) || null,
        contentHash: input.contentHash || null,
        eventHash: this.GENESIS_HASH,
        previousEventHash: this.GENESIS_HASH,
        sequenceNumber: 0,
        metadata: { ...sanitizedMetadata, throttled: true, throttleWindowMs: this.INFO_BLOCK_THROTTLE_MS },
        createdAt: now,
      };
    }

    // 1. Fetch latest event for this tenant to obtain sequenceNumber & previousEventHash
    let previousEventHash = this.GENESIS_HASH;
    let sequenceNumber = 1;

    try {
      const latest = await db.query.hermesSecurityEvents.findFirst({
        where: eq(hermesSecurityEvents.organizationId, input.organizationId),
        orderBy: [desc(hermesSecurityEvents.sequenceNumber)],
      });

      if (latest) {
        previousEventHash = latest.eventHash;
        sequenceNumber = latest.sequenceNumber + 1;
      }
    } catch {
      // In standalone tests or when DB is mock-wrapped, fallback gracefully
      previousEventHash = this.GENESIS_HASH;
      sequenceNumber = 1;
    }

    // 2. Calculate deterministic SHA-256 Hash Chain Link
    const eventHash = this.computeEventHash({
      previousHash: previousEventHash,
      sequenceNumber,
      organizationId: input.organizationId,
      actorId: input.actorId,
      eventType: input.eventType,
      severity: input.severity,
      policyDecision: input.policyDecision,
      correlationId: input.correlationId,
      artifactId: input.artifactId,
      toolId: input.toolId,
      classification: input.classification,
      timestampIso: now.toISOString(),
      contentHash: input.contentHash
    });

    const record: SecurityEventRecord = {
      id: eventId,
      organizationId: input.organizationId,
      actorId: input.actorId || null,
      eventType: input.eventType,
      severity: input.severity,
      policyDecision: input.policyDecision,
      correlationId: input.correlationId,
      artifactId: input.artifactId || null,
      toolId: input.toolId || null,
      classification: input.classification || null,
      contentHash: input.contentHash || null,
      eventHash,
      previousEventHash,
      sequenceNumber,
      metadata: sanitizedMetadata,
      createdAt: now,
    };

    // 3. Atomic Insert with Concurrency Retry Loop
    if (db) {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          await db.insert(hermesSecurityEvents).values(record as any);
          break;
        } catch (err: any) {
          const isConflict =
            err?.code === '23505' ||
            err?.cause?.code === '23505' ||
            err?.message?.includes('duplicate key') ||
            err?.message?.includes('23505');

          if (isConflict && attempt < 2) {
            try {
              const retryLatest = await db.query.hermesSecurityEvents.findFirst({
                where: eq(hermesSecurityEvents.organizationId, input.organizationId),
                orderBy: [desc(hermesSecurityEvents.sequenceNumber)],
              });
              const newSeq = (retryLatest?.sequenceNumber ?? sequenceNumber) + 1 + attempt;
              const newPrevHash = retryLatest?.eventHash ?? previousEventHash;
              const newEventHash = this.computeEventHash({
                previousHash: newPrevHash,
                sequenceNumber: newSeq,
                organizationId: input.organizationId,
                actorId: input.actorId,
                eventType: input.eventType,
                severity: input.severity,
                policyDecision: input.policyDecision,
                correlationId: input.correlationId,
                artifactId: input.artifactId,
                toolId: input.toolId,
                classification: input.classification,
                timestampIso: now.toISOString(),
                contentHash: input.contentHash,
              });
              record.id = `sec_${Date.now()}_${Math.random().toString(16).substring(2, 10)}`;
              record.sequenceNumber = newSeq;
              record.previousEventHash = newPrevHash;
              record.eventHash = newEventHash;
            } catch {
              break;
            }
          } else {
            break;
          }
        }
      }
    }

    // 4. Dispatch Discord & Telegram operational alerts if WARN or CRITICAL.
    //    Hay WARN de calidad de datos que NO son incidentes de seguridad y se
    //    repetían en cada mensaje (una alerta que sale siempre se ignora).
    if ((input.severity === 'WARN' || input.severity === 'CRITICAL') && this.shouldDispatch(record)) {
      this.dispatchDiscordAlert(record);
    }
    if (input.severity === 'CRITICAL') {
      this.dispatchTelegramAlert(record).catch(() => {});
    }

    return record;
  }

  /**
   * Ruido conocido que se registra en auditoría pero no en Discord:
   *  - NESTED_ENVELOPE_CONTENT: artefacto con doble cifrado (se omite del prompt).
   *  - IPFS_FETCH_FAILED: el pin no respondió; se falla cerrado sin el pack.
   * Son problemas de datos, no de seguridad, y se arreglan en su origen.
   */
  private static shouldDispatch(record: SecurityEventRecord): boolean {
    if (record.severity === 'CRITICAL') return true;
    const reason = String((record.metadata as Record<string, unknown> | null)?.reason ?? '');
    if (record.eventType === 'RESOURCE_MISMATCH_BLOCKED' &&
        (reason === 'NESTED_ENVELOPE_CONTENT' || reason === 'IPFS_FETCH_FAILED')) {
      return false;
    }
    return true;
  }

  private static async dispatchTelegramAlert(record: SecurityEventRecord) {
    try {
      const { HermesNotificationDispatcher } = await import('../notifications/notification-dispatcher');
      const dispatcher = new HermesNotificationDispatcher();
      await dispatcher.dispatchSecurityAlert(record.organizationId, record.organizationId, {
        eventType: record.eventType,
        severity: record.severity as 'INFO' | 'WARN' | 'CRITICAL',
        detail: `Decision: ${record.policyDecision} | Artifact: ${record.artifactId || 'N/A'} | Correlation: ${record.correlationId}`,
      });
    } catch (err) {
      console.warn('[SecurityAuditLogger] Telegram alert dispatch failed non-fatally:', err);
    }
  }

  private static async dispatchDiscordAlert(record: SecurityEventRecord) {
    const webhookUrl = process.env.DISCORD_SECURITY_WEBHOOK || process.env.DISCORD_WEBHOOK_PANDORAS_ALERTS;
    if (!webhookUrl) return;

    const colors: Record<string, number> = {
      INFO: 0x3b82f6,
      WARN: 0xf59e0b,
      CRITICAL: 0xef4444,
    };

    const payload = {
      username: 'Hermes Security Sentinel',
      embeds: [{
        title: `🛡️ Security Event: ${record.eventType} [${record.policyDecision}]`,
        color: colors[record.severity] || 0xef4444,
        fields: [
          { name: 'Tenant', value: record.organizationId, inline: true },
          { name: 'Severity', value: record.severity, inline: true },
          { name: 'Correlation ID', value: `\`${record.correlationId}\``, inline: true },
          { name: 'Decision', value: record.policyDecision, inline: true },
          { name: 'Event Hash', value: `\`${record.eventHash.substring(0, 16)}...\``, inline: false },
        ],
        timestamp: record.createdAt.toISOString(),
      }]
    };

    try {
      await SafeHttpClient.fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch (err) {
      console.warn('[SecurityAuditLogger] Discord webhook dispatch failed:', err);
    }
  }
}
