import crypto from 'crypto';
import { db } from '@saasfly/db-core';
import {
  installedProducts,
  integrationClients,
  projects,
  webhookEvents,
} from '@saasfly/db-core';
import { and, desc, eq, inArray, isNotNull, isNull, like } from '@saasfly/db-core';
import {
  PortalTenantContext,
  assertPortalPermission,
  getDashboardDomain,
  getDefaultCapabilities,
  getDefaultConnectors,
} from '@saasfly/shared';
import { IntegrationKeyService } from '@/lib/integrations/auth';
import { QuotaMeteringService } from '@/lib/integrations/quota-metering';
import { validateWebhookDestinationUrl } from '@/lib/integrations/url-validator';
import { openWebhookSecret, sealWebhookSecret } from '@/lib/integrations/webhook-secret';
import { sendWebhook } from '@pandoras/core-webhooks';
import {
  resolveDevAccessEntitlement,
  type DevAccessEntitlement,
} from '@/lib/platform/dev-access';
import type {
  DevHubA2A,
  DevHubData,
  DevHubEnvironment,
  DevHubErrors,
  DevHubKey,
  DevHubKeyType,
  DevHubLog,
  DevHubUsage,
  DevHubWebhook,
} from '@/lib/platform/developer-hub-types';
import {
  TENANT_A2A_CATALOG,
  TENANT_A2A_LIMITS,
  createTenantA2AAgent,
  listTenantA2AAgents,
  revokeTenantA2AAgent,
  rotateTenantA2AAgentSecret,
} from '@/lib/platform/tenant-a2a';
import {
  connectTenantChannel,
  listTenantChannelsState,
  revokeTenantChannel,
  rotateTenantChannel,
  verifyTenantChannel,
} from '@/lib/platform/tenant-channels';

const ENVIRONMENTS: DevHubEnvironment[] = ['staging', 'production'];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_ACTIVE_SECRET_KEYS_PER_ENV = 12;
const SELF_SERVE_PLAN_KEYS = ['starter', 'growth'] as const;
type SelfServePlan = (typeof SELF_SERVE_PLAN_KEYS)[number];
const PLAN_RANK: Record<string, number> = {
  none: 0,
  sandbox: 0,
  starter: 1,
  growth: 2,
  enterprise: 3,
};

function isEnvironment(value: unknown): value is DevHubEnvironment {
  return value === 'staging' || value === 'production';
}

function keyTypeOf(fingerprint: string): DevHubKeyType {
  if (fingerprint.startsWith('pk_')) return 'public';
  if (fingerprint.startsWith('sk_')) return 'secret';
  return 'legacy';
}

function errorMessage(error: unknown, fallback = 'UNAVAILABLE'): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function cleanKeyName(name: unknown): string {
  if (typeof name !== 'string') throw new Error('VALIDATION_ERROR: El nombre de la llave es obligatorio.');
  const clean = name.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (clean.length < 2 || clean.length > 80) {
    throw new Error('VALIDATION_ERROR: El nombre debe tener entre 2 y 80 caracteres.');
  }
  return clean;
}

function toIso(value: unknown): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * Developer Hub del tenant — servicio de dominio.
 *
 * Toda autoridad viene de `PortalTenantContext` resuelto en servidor:
 * - La organización/proyecto se resuelve desde el contexto, nunca del cliente.
 * - Cada operación exige permiso `developer.api` y entitlement DEV_ACCESS activo.
 * - Las llaves live exigen plan comercial activo (starter/growth/pro→growth/enterprise).
 * - Los secretos (sk_, whsec_) se muestran una sola vez y nunca se leen de vuelta.
 */
export class DeveloperDomainService {
  private projectPromise: Promise<{
    id: number;
    slug: string;
    title: string;
    isSimulationMode: boolean;
  }> | null = null;
  private entitlementPromise: Promise<DevAccessEntitlement> | null = null;

  constructor(private context: PortalTenantContext) {
    if (!context.organizationId) {
      throw new Error('DeveloperDomainService requires a valid organizationId in context');
    }
  }

  private async loadProject(): Promise<{
    id: number;
    slug: string;
    title: string;
    isSimulationMode: boolean;
  }> {
    const [project] = await db
      .select({
        id: projects.id,
        slug: projects.slug,
        title: projects.title,
        isSimulationMode: projects.isSimulationMode,
      })
      .from(projects)
      .where(eq(projects.slug, this.context.organizationSlug))
      .limit(1);
    if (!project) throw new Error('Project not found for organization');
    return {
      id: project.id,
      slug: project.slug,
      title: project.title,
      isSimulationMode: Boolean(project.isSimulationMode),
    };
  }

  private getProject() {
    if (!this.projectPromise) this.projectPromise = this.loadProject();
    return this.projectPromise;
  }

  /** Entitlement del paquete DEV_ACCESS (sólo requiere permiso developer.api). */
  async getEntitlement(): Promise<DevAccessEntitlement> {
    assertPortalPermission(this.context.permissions, 'developer.api');
    if (!this.entitlementPromise) {
      this.entitlementPromise = this.getProject().then((project) =>
        resolveDevAccessEntitlement(project.id),
      );
    }
    return this.entitlementPromise;
  }

  private async audit(
    eventType: 'CREDENTIAL_ISSUED' | 'CREDENTIAL_REVOKED',
    severity: 'INFO' | 'WARN',
    metadata: Record<string, unknown>,
  ): Promise<void> {
    try {
      const { SecurityAuditLogger } = await import('@saasfly/hermes-core');
      await SecurityAuditLogger.logEvent({
        organizationId: this.context.organizationId,
        eventType,
        severity,
        policyDecision: 'ALLOW',
        correlationId: `devhub_${eventType}_${Date.now()}`,
        metadata,
      });
    } catch (error) {
      // La auditoría es defensa en profundidad: su fallo no revierte la
      // operación ya persistida, pero se registra para vigilancia.
      console.error(
        '[developers] No se pudo escribir evento de auditoría:',
        error instanceof Error ? error.message : error,
      );
    }
  }

  private async requireActiveDevAccess(): Promise<{
    project: {
      id: number;
      slug: string;
      title: string;
      isSimulationMode: boolean;
    };
    entitlement: DevAccessEntitlement;
  }> {
    assertPortalPermission(this.context.permissions, 'developer.api');
    const [project, entitlement] = await Promise.all([
      this.getProject(),
      this.getEntitlement(),
    ]);
    if (!entitlement.active) {
      throw new Error(
        'DEV_ACCESS_NOT_ACTIVE: El paquete Developer no está activo para esta organización.',
      );
    }
    return { project, entitlement };
  }

  private async getActiveEnvironmentFor(projectId: number): Promise<DevHubEnvironment> {
    const rows = await db
      .select({ environment: integrationClients.environment })
      .from(integrationClients)
      .where(
        and(
          eq(integrationClients.projectId, projectId),
          eq(integrationClients.isActive, true),
          isNull(integrationClients.revokedAt),
          like(integrationClients.keyFingerprint, 'sk_%'),
        ),
      );
    return rows.some((row) => row.environment === 'production') ? 'production' : 'staging';
  }

  private async getActiveSecretClients(
    projectId: number,
    environment: DevHubEnvironment,
  ) {
    return db
      .select({
        id: integrationClients.id,
        name: integrationClients.name,
        callbackUrl: integrationClients.callbackUrl,
        callbackSecretHash: integrationClients.callbackSecretHash,
      })
      .from(integrationClients)
      .where(
        and(
          eq(integrationClients.projectId, projectId),
          eq(integrationClients.environment, environment),
          eq(integrationClients.isActive, true),
          isNull(integrationClients.revokedAt),
          like(integrationClients.keyFingerprint, 'sk_%'),
        ),
      )
      .orderBy(desc(integrationClients.createdAt));
  }

  /**
   * Lista de llaves del proyecto (públicas y secretas), sin secretos crudos.
   */
  async getKeys(): Promise<DevHubKey[]> {
    const { project } = await this.requireActiveDevAccess();
    const rows = await db
      .select({
        id: integrationClients.id,
        name: integrationClients.name,
        environment: integrationClients.environment,
        keyFingerprint: integrationClients.keyFingerprint,
        permissions: integrationClients.permissions,
        isActive: integrationClients.isActive,
        lastUsedAt: integrationClients.lastUsedAt,
        createdAt: integrationClients.createdAt,
        revokedAt: integrationClients.revokedAt,
        callbackUrl: integrationClients.callbackUrl,
      })
      .from(integrationClients)
      .where(eq(integrationClients.projectId, project.id))
      .orderBy(desc(integrationClients.createdAt));

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      environment: row.environment === 'production' ? 'production' : 'staging',
      keyType: keyTypeOf(row.keyFingerprint),
      keyFingerprint: row.keyFingerprint,
      permissions: Array.isArray(row.permissions) ? (row.permissions as string[]) : [],
      isActive: Boolean(row.isActive) && !row.revokedAt,
      lastUsedAt: toIso(row.lastUsedAt),
      createdAt: toIso(row.createdAt) ?? new Date(0).toISOString(),
      revokedAt: toIso(row.revokedAt),
      hasWebhookConfig: Boolean(row.callbackUrl),
    }));
  }

  /**
   * Lee la llave pública de intake web existente sin escribir en GET.
   * Devuelve `null` si el tenant todavía no la generó (el hub ofrece crearla).
   */
  async getPublicKeyInfo(): Promise<string | null> {
    const { project } = await this.requireActiveDevAccess();
    const env: DevHubEnvironment = project.isSimulationMode ? 'staging' : 'production';
    const rows = await db
      .select({ keyFingerprint: integrationClients.keyFingerprint })
      .from(integrationClients)
      .where(
        and(
          eq(integrationClients.projectId, project.id),
          eq(integrationClients.environment, env),
          eq(integrationClients.isActive, true),
          isNull(integrationClients.revokedAt),
          like(integrationClients.keyFingerprint, 'pk_%'),
        ),
      )
      .orderBy(desc(integrationClients.createdAt))
      .limit(1);
    return rows[0]?.keyFingerprint ?? null;
  }

  /**
   * Garantiza la llave pública de intake web del tenant (acción explícita del
   * operador; para `pk_` el fingerprint guarda la llave completa).
   */
  async ensurePublicKey(): Promise<{ key: string; isNew: boolean }> {
    const { project } = await this.requireActiveDevAccess();
    const env: DevHubEnvironment = project.isSimulationMode ? 'staging' : 'production';
    const result = await IntegrationKeyService.ensureKeyForProject(
      project.id,
      env,
      `Website Intake (${project.title})`,
      'public',
    );
    await this.audit('CREDENTIAL_ISSUED', 'INFO', {
      action: 'PUBLIC_KEY_ENSURED',
      keyId: result.id,
      fingerprint: result.fingerprint,
      environment: env,
    });
    return { key: result.key || result.fingerprint, isNew: Boolean(result.isNew) };
  }

  /**
   * Genera una llave secreta (sk_test_ / sk_live_) para el proyecto.
   * La llave live exige entitlement comercial activo; si el proyecto estaba en
   * simulación, la emisión de la primera llave live activa producción.
   */
  async generateKey(nameInput: unknown, environmentInput: unknown): Promise<{
    success: true;
    client: DevHubKey;
    rawSecret: string;
  }> {
    const { project, entitlement } = await this.requireActiveDevAccess();
    const name = cleanKeyName(nameInput);
    if (!isEnvironment(environmentInput)) {
      throw new Error('VALIDATION_ERROR: Entorno inválido (staging | production).');
    }
    const environment = environmentInput;

    if (environment === 'production' && !entitlement.canUseLive) {
      throw new Error(
        'PAYMENT_REQUIRED: La llave live requiere un plan comercial DEV_ACCESS activo (starter/growth/enterprise).',
      );
    }
    if (environment === 'production' && project.isSimulationMode) {
      assertPortalPermission(this.context.permissions, 'settings.write');
    }

    const activeSecrets = await this.getActiveSecretClients(project.id, environment);
    if (activeSecrets.length >= MAX_ACTIVE_SECRET_KEYS_PER_ENV) {
      throw new Error(
        `LIMIT_REACHED: Máximo ${MAX_ACTIVE_SECRET_KEYS_PER_ENV} llaves secretas activas por entorno. Revoca una antes de crear otra.`,
      );
    }

    // Configuración de webhook vigente para heredarla a la nueva llave.
    const existingWebhook = await db
      .select({
        id: integrationClients.id,
        callbackUrl: integrationClients.callbackUrl,
        callbackSecretHash: integrationClients.callbackSecretHash,
      })
      .from(integrationClients)
      .where(
        and(
          eq(integrationClients.projectId, project.id),
          eq(integrationClients.environment, environment),
          eq(integrationClients.isActive, true),
          isNull(integrationClients.revokedAt),
          like(integrationClients.keyFingerprint, 'sk_%'),
          isNotNull(integrationClients.callbackUrl),
        ),
      )
      .limit(1);

    const rawSecret = `sk_${environment === 'production' ? 'live' : 'test'}_${crypto.randomBytes(32).toString('hex')}`;
    const apiKeyHash = crypto.createHash('sha256').update(rawSecret).digest('hex');
    const keyFingerprint = `${rawSecret.slice(0, 12)}...${rawSecret.slice(-4)}`;
    const permissions = ['read', 'deploy', 'events:write'];
    if (entitlement.capabilities.hermes_a2a) permissions.push('hermes_a2a');

    const [client] = await db
      .insert(integrationClients)
      .values({
        name,
        environment,
        projectId: project.id,
        apiKeyHash,
        keyFingerprint,
        isActive: true,
        permissions,
      })
      .returning();

    if (!client) {
      throw new Error('Failed to create key: insert did not return record.');
    }

    // Heredar URL + secreto de webhook sin exponer el secreto previo. Un fallo
    // al heredar no debe perder la llave recién creada (el secreto sólo se
    // muestra en esta respuesta): se registra y el tenant reconfigura webhook.
    const inherited = existingWebhook[0];
    if (inherited?.callbackUrl && inherited.callbackSecretHash) {
      try {
        const rawWebhookSecret = await openWebhookSecret(inherited.callbackSecretHash, {
          id: inherited.id,
        });
        if (rawWebhookSecret) {
          const sealed = await sealWebhookSecret(rawWebhookSecret, { id: client.id });
          await db
            .update(integrationClients)
            .set({ callbackUrl: inherited.callbackUrl, callbackSecretHash: sealed })
            .where(eq(integrationClients.id, client.id));
        }
      } catch (error) {
        console.error(
          '[developers] No se pudo heredar la configuración de webhook:',
          error instanceof Error ? error.message : error,
        );
      }
    }

    if (environment === 'production' && project.isSimulationMode) {
      await db
        .update(projects)
        .set({ isSimulationMode: false })
        .where(eq(projects.id, project.id));
      this.projectPromise = null;
    }

    await this.audit('CREDENTIAL_ISSUED', 'INFO', {
      action: 'API_KEY_GENERATED',
      keyId: client.id,
      keyFingerprint,
      name,
      environment,
      permissions,
    });

    return {
      success: true,
      client: {
        id: client.id,
        name: client.name,
        environment: client.environment === 'production' ? 'production' : 'staging',
        keyType: keyTypeOf(client.keyFingerprint),
        keyFingerprint: client.keyFingerprint,
        permissions: Array.isArray(client.permissions) ? (client.permissions as string[]) : permissions,
        isActive: true,
        lastUsedAt: null,
        createdAt: toIso(client.createdAt) ?? new Date().toISOString(),
        revokedAt: null,
        hasWebhookConfig: Boolean(inherited?.callbackUrl),
      },
      rawSecret,
    };
  }

  /**
   * Transición explícita simulación → producción: exige entitlement live,
   * actualiza `projects.isSimulationMode=false` y asegura llaves live.
   * Devuelve el secreto sólo si la llave se creó en esta llamada.
   */
  async activateProduction(): Promise<{
    environment: 'production';
    isNew: boolean;
    rawSecret: string | null;
    publicKey: string;
  }> {
    const { project, entitlement } = await this.requireActiveDevAccess();
    if (!entitlement.canUseLive) {
      throw new Error(
        'PAYMENT_REQUIRED: Activar producción requiere un plan comercial DEV_ACCESS activo (starter/growth/enterprise).',
      );
    }
    assertPortalPermission(this.context.permissions, 'settings.write');

    if (project.isSimulationMode) {
      await db
        .update(projects)
        .set({ isSimulationMode: false })
        .where(eq(projects.id, project.id));
      this.projectPromise = null;
    }

    const permissions = ['read', 'deploy', 'events:write'];
    if (entitlement.capabilities.hermes_a2a) permissions.push('hermes_a2a');

    const secretResult = await IntegrationKeyService.ensureKeyForProject(
      project.id,
      'production',
      `Dev Live: ${project.title} (Secret)`,
      'secret',
      { forceRotate: false, permissions },
    );
    const publicResult = await IntegrationKeyService.ensureKeyForProject(
      project.id,
      'production',
      `Dev Live: ${project.title} (Public)`,
      'public',
      { forceRotate: false },
    );

    await this.audit('CREDENTIAL_ISSUED', 'INFO', {
      action: secretResult.isNew ? 'ACTIVATE_PRODUCTION' : 'LIVE_ACTIVATED',
      environment: 'production',
      secretKeyId: secretResult.id,
      secretIsNew: Boolean(secretResult.isNew),
      publicKeyId: publicResult.id,
    });

    return {
      environment: 'production',
      isNew: Boolean(secretResult.isNew),
      rawSecret: secretResult.key ?? null,
      publicKey: publicResult.key || publicResult.fingerprint,
    };
  }

  /**
   * Revoca una llave permanentemente (debe pertenecer al proyecto autorizado).
   */
  async revokeKey(keyId: string): Promise<{ success: true }> {
    const { project } = await this.requireActiveDevAccess();
    if (typeof keyId !== 'string' || !UUID_RE.test(keyId)) {
      throw new Error('VALIDATION_ERROR: keyId inválido.');
    }

    const [updated] = await db
      .update(integrationClients)
      .set({ isActive: false, revokedAt: new Date() })
      .where(
        and(
          eq(integrationClients.id, keyId),
          eq(integrationClients.projectId, project.id),
        ),
      )
      .returning({ id: integrationClients.id });

    if (!updated) throw new Error('NOT_FOUND: Llave no encontrada en esta organización.');
    await this.audit('CREDENTIAL_REVOKED', 'WARN', {
      action: 'API_KEY_REVOKED',
      keyId: updated.id,
    });
    return { success: true };
  }

  /**
   * Configuración de webhook del entorno (la URL se aplica a las llaves secretas
   * activas de ese entorno; el secreto HMAC se cifra con AAD por client.id).
   */
  async getWebhookConfig(environment?: DevHubEnvironment): Promise<DevHubWebhook | null> {
    const { project } = await this.requireActiveDevAccess();
    const env = environment ?? (await this.getActiveEnvironmentFor(project.id));
    const clients = await this.getActiveSecretClients(project.id, env);
    if (clients.length === 0) return null;
    const primary = clients.find((client) => client.callbackUrl) ?? clients[0]!;
    return {
      environment: env,
      callbackUrl: primary.callbackUrl ?? null,
      hasSecret: Boolean(primary.callbackSecretHash),
      activeSecretKeys: clients.length,
    };
  }

  async configureWebhook(
    environmentInput: unknown,
    callbackUrlInput: unknown,
    rotateSecret = false,
  ): Promise<{
    success: true;
    environment: DevHubEnvironment;
    callbackUrl: string | null;
    webhookSecret: string | null;
    isSecretNew: boolean;
  }> {
    const { project, entitlement } = await this.requireActiveDevAccess();
    if (entitlement.capabilities.webhooks === false) {
      throw new Error('PLAN_LIMIT: Los webhooks no están incluidos en el plan actual.');
    }
    if (!isEnvironment(environmentInput)) {
      throw new Error('VALIDATION_ERROR: Entorno inválido (staging | production).');
    }
    const environment = environmentInput;
    const clients = await this.getActiveSecretClients(project.id, environment);
    if (clients.length === 0) {
      throw new Error(
        'NO_ACTIVE_SECRET_KEY: Crea primero una llave secreta en este entorno antes de configurar webhooks.',
      );
    }

    const callbackUrl = typeof callbackUrlInput === 'string' ? callbackUrlInput.trim() : '';
    if (!callbackUrl) {
      await db.transaction(async (tx) => {
        for (const client of clients) {
          await tx
            .update(integrationClients)
            .set({ callbackUrl: null })
            .where(eq(integrationClients.id, client.id));
        }
      });
      return {
        success: true,
        environment,
        callbackUrl: null,
        webhookSecret: null,
        isSecretNew: false,
      };
    }

    if (callbackUrl.length > 2048) {
      throw new Error('VALIDATION_ERROR: La URL de webhook excede 2048 caracteres.');
    }
    const ssrfCheck = await validateWebhookDestinationUrl(callbackUrl, {
      isProduction: environment === 'production',
      allowLocalhostInDev: false,
    });
    if (!ssrfCheck.isValid) {
      throw new Error(`SSRF_REJECTED: ${ssrfCheck.error ?? 'URL de destino no permitida.'}`);
    }

    const needsNewSecret = Boolean(rotateSecret) || clients.some((client) => !client.callbackSecretHash);
    const rawSecret = needsNewSecret
      ? `whsec_${crypto.randomBytes(24).toString('hex')}`
      : null;

    // Actualización atómica de todas las llaves secretas activas del entorno:
    // o se configura el webhook en todas, o no se cambia ninguna.
    const sealedSecrets = new Map<string, string>();
    if (rawSecret) {
      for (const client of clients) {
        sealedSecrets.set(client.id, await sealWebhookSecret(rawSecret, { id: client.id }));
      }
    }
    await db.transaction(async (tx) => {
      for (const client of clients) {
        const update: Record<string, unknown> = { callbackUrl };
        const sealed = sealedSecrets.get(client.id);
        if (sealed) update.callbackSecretHash = sealed;
        await tx
          .update(integrationClients)
          .set(update)
          .where(eq(integrationClients.id, client.id));
      }
    });

    await this.audit('CREDENTIAL_ISSUED', 'INFO', {
      action: rawSecret ? 'WEBHOOK_SECRET_ROTATED' : 'WEBHOOK_URL_UPDATED',
      environment,
      callbackUrl,
      clientsUpdated: clients.length,
      secretRotated: Boolean(rawSecret),
    });

    return {
      success: true,
      environment,
      callbackUrl,
      webhookSecret: rawSecret,
      isSecretNew: Boolean(rawSecret),
    };
  }

  /**
   * Envía un ping firmado al callbackUrl configurado (sin recibir la llave del
   * cliente en el navegador). Reutiliza el firmador real del dispatcher.
   */
  async testWebhook(environmentInput: unknown): Promise<{
    success: boolean;
    statusCode?: number;
    latencyMs: number;
    error?: string;
  }> {
    const { project, entitlement } = await this.requireActiveDevAccess();
    if (entitlement.capabilities.webhooks === false) {
      throw new Error('PLAN_LIMIT: Los webhooks no están incluidos en el plan actual.');
    }
    if (!isEnvironment(environmentInput)) {
      throw new Error('VALIDATION_ERROR: Entorno inválido (staging | production).');
    }
    const environment = environmentInput;
    const clients = await this.getActiveSecretClients(project.id, environment);
    const client = clients.find((item) => Boolean(item.callbackUrl));
    if (!client?.callbackUrl) {
      throw new Error('WEBHOOK_URL_NOT_CONFIGURED: Configura la URL del webhook antes de probar.');
    }

    const ssrfCheck = await validateWebhookDestinationUrl(client.callbackUrl, {
      isProduction: environment === 'production',
      allowLocalhostInDev: false,
    });
    if (!ssrfCheck.isValid) {
      throw new Error(`SSRF_REJECTED: ${ssrfCheck.error ?? 'URL de destino no permitida.'}`);
    }

    const secret = await openWebhookSecret(client.callbackSecretHash, { id: client.id });
    if (!secret) {
      throw new Error(
        'WEBHOOK_SECRET_MISSING: Rota el secreto del webhook para poder firmar el ping.',
      );
    }

    const startedAt = Date.now();
    const result = await sendWebhook(client.callbackUrl, secret, {
      id: crypto.randomUUID(),
      type: 'webhook.ping',
      version: 'v1',
      timestamp: Math.floor(Date.now() / 1000),
      data: {
        message: "Pandora's Growth OS — Webhook Connectivity Test Verified.",
        projectId: project.id,
        environment,
      },
    });
    return {
      success: result.success,
      statusCode: result.statusCode,
      latencyMs: Date.now() - startedAt,
      ...(result.error ? { error: result.error } : {}),
    };
  }

  /**
   * Historial de entregas de webhook del proyecto (todos sus clientes).
   * El filtro es por clientes del proyecto autorizado, nunca por body.
   */
  async getLogs(limit = 30): Promise<DevHubLog[]> {
    const { project } = await this.requireActiveDevAccess();
    const clients = await db
      .select({
        id: integrationClients.id,
        name: integrationClients.name,
        environment: integrationClients.environment,
      })
      .from(integrationClients)
      .where(eq(integrationClients.projectId, project.id));
    if (clients.length === 0) return [];

    const clientMap = new Map(clients.map((client) => [client.id, client]));
    const safeLimit = Math.min(100, Math.max(1, Math.floor(Number(limit) || 30)));
    const rows = await db
      .select({
        id: webhookEvents.id,
        clientId: webhookEvents.clientId,
        event: webhookEvents.event,
        status: webhookEvents.status,
        attempts: webhookEvents.attempts,
        nextRetryAt: webhookEvents.nextRetryAt,
        createdAt: webhookEvents.createdAt,
        updatedAt: webhookEvents.updatedAt,
      })
      .from(webhookEvents)
      .where(inArray(webhookEvents.clientId, clients.map((client) => client.id)))
      .orderBy(desc(webhookEvents.createdAt))
      .limit(safeLimit);

    return rows.map((row) => {
      const client = clientMap.get(row.clientId);
      return {
        id: row.id,
        event: row.event,
        status: String(row.status),
        attempts: Number(row.attempts ?? 0),
        createdAt: toIso(row.createdAt) ?? new Date(0).toISOString(),
        updatedAt: toIso(row.updatedAt) ?? new Date(0).toISOString(),
        nextRetryAt: toIso(row.nextRetryAt),
        clientName: client?.name ?? '—',
        environment: client?.environment ?? '—',
      };
    });
  }

  /**
   * Consumo real del entorno activo para QuotaMeteringService.
   * Sin llave secreta activa devuelve `null` (no ceros inventados).
   */
  async getUsage(environment?: DevHubEnvironment): Promise<DevHubUsage | null> {
    const { project, entitlement } = await this.requireActiveDevAccess();
    const env = environment ?? (await this.getActiveEnvironmentFor(project.id));
    const clients = await this.getActiveSecretClients(project.id, env);
    const client = clients[0];
    if (!client) return null;

    const plan = entitlement.plan === 'none' ? 'sandbox' : entitlement.plan;
    const metrics = await QuotaMeteringService.getUsageMetrics({
      clientId: client.id,
      projectId: project.id,
      environment: env,
      plan,
    });
    return metrics;
  }

  /**
   * Solicita un upgrade self-serve a Starter/Growth. NO activa el plan: deja
   * `config.pendingPlan` para que `getOrCreateSubscription` facture el plan
   * destino y `applyPendingProductPlan` lo active sólo tras verificar el pago
   * on-chain del plan. El entitlement actual sigue intacto hasta entonces.
   */
  async requestPlanUpgrade(planInput: unknown): Promise<{ plan: SelfServePlan; billingPath: string }> {
    assertPortalPermission(this.context.permissions, 'developer.api');
    assertPortalPermission(this.context.permissions, 'settings.write');
    if (typeof planInput !== 'string' || !SELF_SERVE_PLAN_KEYS.includes(planInput as SelfServePlan)) {
      throw new Error('VALIDATION_ERROR: Plan inválido. Opciones self-serve: starter | growth.');
    }
    const target = planInput as SelfServePlan;
    const project = await this.getProject();
    const entitlement = await this.getEntitlement();

    const currentRank = PLAN_RANK[entitlement.plan] ?? 0;
    const targetRank = PLAN_RANK[target] ?? 0;
    if (targetRank <= currentRank) {
      throw new Error(`PLAN_NOT_UPGRADE: El plan actual (${entitlement.plan}) ya cubre ${target} o es superior.`);
    }
    if (entitlement.pendingPlan && targetRank <= (PLAN_RANK[entitlement.pendingPlan] ?? 0)) {
      throw new Error(`PLAN_PENDING: Ya hay un pago pendiente para el plan ${entitlement.pendingPlan}.`);
    }

    const row = await db.query.installedProducts.findFirst({
      where: and(
        eq(installedProducts.projectId, project.id),
        eq(installedProducts.productFamily, 'DEVELOPER'),
        eq(installedProducts.product, 'DEV_ACCESS'),
      ),
      columns: { id: true, config: true },
    });
    const baseConfig =
      row?.config && typeof row.config === 'object'
        ? { ...(row.config as Record<string, unknown>) }
        : {};
    const nextConfig = {
      ...baseConfig,
      pendingPlan: target,
      pendingRequestedAt: new Date().toISOString(),
      pendingRequestedBy: this.context.actorId,
    };

    if (row) {
      await db
        .update(installedProducts)
        .set({ config: nextConfig, updatedAt: new Date() })
        .where(eq(installedProducts.id, row.id));
    } else {
      await db.insert(installedProducts).values({
        projectId: project.id,
        product: 'DEV_ACCESS',
        productFamily: 'DEVELOPER',
        plan: target,
        status: 'pending_payment',
        capabilities: getDefaultCapabilities('DEV_ACCESS', 'sandbox'),
        connectors: getDefaultConnectors('DEV_ACCESS', 'sandbox'),
        config: nextConfig,
      });
    }
    this.entitlementPromise = null;
    return { plan: target, billingPath: `/portal/${project.slug}/billing` };
  }

  private async requireTenantA2A(): Promise<{
    project: { id: number; slug: string; title: string; isSimulationMode: boolean };
    entitlement: DevAccessEntitlement;
  }> {
    const { project, entitlement } = await this.requireActiveDevAccess();
    assertPortalPermission(this.context.permissions, 'settings.write');
    if (entitlement.capabilities.hermes_a2a !== true) {
      throw new Error(
        'PLAN_REQUIRED: La identidad A2A de agentes está incluida en el plan Enterprise.',
      );
    }
    return { project, entitlement };
  }

  async getTenantA2AState(): Promise<DevHubA2A> {
    const { project, entitlement } = await this.requireActiveDevAccess();
    const enabled = entitlement.capabilities.hermes_a2a === true;
    const catalog = TENANT_A2A_CATALOG.map((capability) => ({
      id: capability.id,
      label: capability.label,
      detail: capability.detail,
    }));
    const limits = { ...TENANT_A2A_LIMITS };
    if (!enabled) {
      return { enabled: false, canonicalOrgId: project.slug, agents: [], catalog, limits };
    }
    const agents = await listTenantA2AAgents(project.slug);
    return { enabled: true, canonicalOrgId: project.slug, agents, catalog, limits };
  }

  async createTenantA2AAgent(input: {
    agentId: unknown;
    name: unknown;
    walletAddress: unknown;
    capabilities: unknown;
    days?: unknown;
  }): Promise<{
    agent: DevHubA2A['agents'][number];
    secret: string;
    limits: DevHubA2A['limits'];
  }> {
    const { project } = await this.requireTenantA2A();
    const result = await createTenantA2AAgent({
      canonicalOrgId: project.slug,
      agentId: input.agentId,
      name: input.name,
      walletAddress: input.walletAddress,
      capabilities: input.capabilities,
      days: input.days,
    });
    await this.audit('CREDENTIAL_ISSUED', 'INFO', {
      action: 'TENANT_A2A_AGENT_CREATED',
      agentId: result.agent.agentId,
      canonicalOrgId: project.slug,
      capabilities: result.agent.capabilities,
    });
    return result;
  }

  async rotateTenantA2AAgentSecret(agentId: string): Promise<{ agentId: string; secret: string }> {
    const { project } = await this.requireTenantA2A();
    const result = await rotateTenantA2AAgentSecret({
      canonicalOrgId: project.slug,
      agentId,
    });
    await this.audit('CREDENTIAL_ISSUED', 'INFO', {
      action: 'TENANT_A2A_AGENT_SECRET_ROTATED',
      agentId: result.agentId,
      canonicalOrgId: project.slug,
    });
    return result;
  }

  async revokeTenantA2AAgent(agentId: string, reason?: string): Promise<{ agentId: string }> {
    const { project } = await this.requireTenantA2A();
    const result = await revokeTenantA2AAgent({
      canonicalOrgId: project.slug,
      agentId,
      reason,
    });
    await this.audit('CREDENTIAL_REVOKED', 'WARN', {
      action: 'TENANT_A2A_AGENT_REVOKED',
      agentId: result.agentId,
      canonicalOrgId: project.slug,
    });
    return result;
  }

  async getTenantChannelsState() {
    const { entitlement } = await this.requireActiveDevAccess();
    assertPortalPermission(this.context.permissions, 'channels.read');
    // tenant_social_integrations.tenant_id guarda el UUID canónico de la org.
    return listTenantChannelsState(this.context.organizationId);
  }

  async connectTenantChannel(input: {
    channel: unknown;
    accountName: unknown;
    accountHandle: unknown;
    credentials: unknown;
    supportedCapabilities?: unknown;
  }) {
    const { entitlement } = await this.requireActiveDevAccess();
    if (entitlement.capabilities.api_access === false) {
      throw new Error('PLAN_LIMIT: Los canales requieren el paquete Developer activo.');
    }
    assertPortalPermission(this.context.permissions, 'channels.connect');
    const connected = await connectTenantChannel({
      canonicalOrgId: this.context.organizationId,
      actorId: this.context.actorId,
      tenantSlug: this.context.organizationSlug,
      ...input,
    });
    await this.audit('CREDENTIAL_ISSUED', 'INFO', {
      action: 'TENANT_CHANNEL_CONNECTED',
      channel: connected.channel,
      integrationId: connected.id,
      organizationId: this.context.organizationId,
    });
    return connected;
  }

  async revokeTenantChannel(integrationId: string) {
    await this.requireActiveDevAccess();
    assertPortalPermission(this.context.permissions, 'channels.disconnect');
    const result = await revokeTenantChannel({
      canonicalOrgId: this.context.organizationId,
      integrationId,
      actorId: this.context.actorId,
    });
    await this.audit('CREDENTIAL_REVOKED', 'WARN', {
      action: 'TENANT_CHANNEL_REVOKED',
      integrationId: result.integrationId,
      organizationId: this.context.organizationId,
    });
    return result;
  }

  async rotateTenantChannel(
    integrationId: string,
    input: {
      credentials: unknown;
      accountName?: unknown;
      accountHandle?: unknown;
      supportedCapabilities?: unknown;
    },
  ) {
    const { entitlement } = await this.requireActiveDevAccess();
    if (entitlement.capabilities.api_access === false) {
      throw new Error('PLAN_LIMIT: Los canales requieren el paquete Developer activo.');
    }
    assertPortalPermission(this.context.permissions, 'channels.connect');
    const rotated = await rotateTenantChannel({
      canonicalOrgId: this.context.organizationId,
      integrationId,
      actorId: this.context.actorId,
      tenantSlug: this.context.organizationSlug,
      ...input,
    });
    await this.audit('CREDENTIAL_ISSUED', 'INFO', {
      action: 'TENANT_CHANNEL_ROTATED',
      channel: rotated.channel,
      previousIntegrationId: integrationId,
      integrationId: rotated.id,
      organizationId: this.context.organizationId,
    });
    return rotated;
  }

  async verifyTenantChannel(integrationId: string) {
    await this.requireActiveDevAccess();
    assertPortalPermission(this.context.permissions, 'channels.write');
    const result = await verifyTenantChannel({
      canonicalOrgId: this.context.organizationId,
      integrationId,
    });
    await this.audit(result.ok ? 'CREDENTIAL_ISSUED' : 'CREDENTIAL_REVOKED', result.ok ? 'INFO' : 'WARN', {
      action: result.ok ? 'TENANT_CHANNEL_VERIFIED' : 'TENANT_CHANNEL_NEEDS_REAUTH',
      channel: result.channel.channel,
      integrationId,
      organizationId: this.context.organizationId,
    });
    return result;
  }

  /**
   * Activa el paquete DEV_ACCESS en plan sandbox/trial (gratis) para la
   * organización actual. Sólo el owner (`settings.write`) puede activarlo.
   * Idempotente: si ya está instalado no crea filas nuevas.
   */
  async activateSandbox(): Promise<DevAccessEntitlement> {
    assertPortalPermission(this.context.permissions, 'developer.api');
    assertPortalPermission(this.context.permissions, 'settings.write');
    const project = await this.getProject();
    const current = await resolveDevAccessEntitlement(project.id);
    if (current.installed) return current;

    await db
      .insert(installedProducts)
      .values({
        projectId: project.id,
        product: 'DEV_ACCESS',
        productFamily: 'DEVELOPER',
        plan: 'sandbox',
        status: 'trial',
        capabilities: getDefaultCapabilities('DEV_ACCESS', 'sandbox'),
        connectors: getDefaultConnectors('DEV_ACCESS', 'sandbox'),
        config: {
          activatedFrom: 'portal_developer_hub',
          activatedBy: this.context.actorId,
          activatedAt: new Date().toISOString(),
        },
      })
      .onConflictDoNothing();

    const updated = await resolveDevAccessEntitlement(project.id);
    this.entitlementPromise = Promise.resolve(updated);
    return updated;
  }

  /**
   * Carga completa del Developer Hub para SSR. Los errores de una sección no
   * se convierten en listas vacías silenciosas: se reportan en `errors`.
   */
  async getHubData(): Promise<DevHubData> {
    const entitlement = await this.getEntitlement();
    const project = await this.getProject();
    const errors: DevHubErrors = {};
    const activeEnvironment: DevHubEnvironment = entitlement.active
      ? await this.getActiveEnvironmentFor(project.id).catch(() => (project.isSimulationMode ? 'staging' : 'production'))
      : project.isSimulationMode
        ? 'staging'
        : 'production';

    const data: DevHubData = {
      organizationSlug: project.slug,
      projectId: project.id,
      entitlement,
      canManagePackage: this.context.permissions.includes('settings.write'),
      isSimulationMode: project.isSimulationMode,
      activeEnvironment,
      keys: [],
      publicKey: null,
      widgetSnippet: null,
      webhook: null,
      logs: [],
      usage: null,
      a2a: {
        enabled: false,
        canonicalOrgId: project.slug,
        agents: [],
        catalog: TENANT_A2A_CATALOG.map((capability) => ({
          id: capability.id,
          label: capability.label,
          detail: capability.detail,
        })),
        limits: { ...TENANT_A2A_LIMITS },
      },
      channels: { channels: [], catalog: [] },
      errors,
    };

    if (!entitlement.active) return data;

    // Las secciones son independientes y comparten el caché de proyecto/
    // entitlement del servicio: se cargan en paralelo para no sumar latencias.
    const [keysRes, publicKeyRes, webhookRes, logsRes, usageRes, a2aRes, channelsRes] = await Promise.allSettled([
      this.getKeys(),
      this.getPublicKeyInfo(),
      this.getWebhookConfig(activeEnvironment),
      this.getLogs(30),
      this.getUsage(activeEnvironment),
      this.getTenantA2AState(),
      this.getTenantChannelsState(),
    ]);

    if (keysRes.status === 'fulfilled') data.keys = keysRes.value;
    else errors.keys = errorMessage(keysRes.reason);

    if (publicKeyRes.status === 'fulfilled') {
      const publicKey = publicKeyRes.value;
      data.publicKey = publicKey;
      data.widgetSnippet = publicKey
        ? `<script>\n  window.PandorasConfig = {\n    projectId: '${project.id}',\n    apiKey: '${publicKey}'\n  };\n</script>\n<script src="https://${getDashboardDomain()}/js/hermes-intake.js" async></script>`
        : null;
    } else {
      errors.publicKey = errorMessage(publicKeyRes.reason);
    }

    if (webhookRes.status === 'fulfilled') data.webhook = webhookRes.value;
    else errors.webhook = errorMessage(webhookRes.reason);

    if (logsRes.status === 'fulfilled') data.logs = logsRes.value;
    else errors.logs = errorMessage(logsRes.reason);

    if (usageRes.status === 'fulfilled') data.usage = usageRes.value;
    else errors.usage = errorMessage(usageRes.reason);

    if (a2aRes.status === 'fulfilled') data.a2a = a2aRes.value;
    else errors.a2a = errorMessage(a2aRes.reason);

    if (channelsRes.status === 'fulfilled') data.channels = channelsRes.value;
    else errors.channels = errorMessage(channelsRes.reason);

    return data;
  }
}
