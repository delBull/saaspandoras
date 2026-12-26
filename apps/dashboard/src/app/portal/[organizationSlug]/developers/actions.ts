'use server';

import { revalidatePath } from 'next/cache';
import { resolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { DeveloperDomainService } from '@/lib/platform/developers.service';
import { checkRateLimit } from '@/lib/deal-signing/rate-limit';
import type { DevHubActionResult, DevHubEnvironment } from '@/lib/platform/developer-hub-types';

function fail(error: unknown): DevHubActionResult {
  return {
    success: false,
    error: error instanceof Error && error.message ? error.message : 'No se pudo completar la operación.',
  };
}

function revalidate(organizationSlug: string) {
  revalidatePath(`/portal/${organizationSlug}/developers`);
  revalidatePath(`/ecosystem/${organizationSlug}/developers`);
  revalidatePath(`/growth-os/organizations/${organizationSlug}/developer`);
}

async function serviceFor(organizationSlug: string): Promise<DeveloperDomainService> {
  const portalCtx = await resolvePortalContext(organizationSlug);
  return new DeveloperDomainService(portalCtx.tenant);
}

async function enforceRateLimit(
  organizationSlug: string,
  action: string,
  limit: number,
): Promise<DevHubActionResult | null> {
  const result = await checkRateLimit(
    `devhub:${action}:${organizationSlug}`,
    limit,
    60_000,
    { failClosed: true },
  );
  if (result.allowed) return null;
  const retryAfter = Math.max(1, Math.ceil(result.retryAfterMs / 1000));
  return {
    success: false,
    error: `RATE_LIMITED: demasiadas solicitudes para ${action}. Reintenta en ${retryAfter}s.`,
  };
}

export async function generateKeyAction(
  organizationSlug: string,
  name: string,
  environment: DevHubEnvironment,
): Promise<DevHubActionResult> {
  try {
    const service = await serviceFor(organizationSlug);
    const limited = await enforceRateLimit(organizationSlug, 'generate-key', 15);
    if (limited) return limited;
    const result = await service.generateKey(name, environment);
    revalidate(organizationSlug);
    return {
      success: true,
      rawSecret: result.rawSecret,
      key: result.client,
      message: `Llave ${result.client.keyType === 'secret' ? 'secreta' : 'pública'} creada para ${result.client.environment}.`,
    };
  } catch (error) {
    console.error('[developers] generateKeyAction falló:', error);
    return fail(error);
  }
}

export async function revokeKeyAction(
  organizationSlug: string,
  keyId: string,
): Promise<DevHubActionResult> {
  try {
    const service = await serviceFor(organizationSlug);
    const limited = await enforceRateLimit(organizationSlug, 'revoke-key', 20);
    if (limited) return limited;
    await service.revokeKey(keyId);
    revalidate(organizationSlug);
    return { success: true, message: 'Llave revocada. Las aplicaciones que la usaban perdieron acceso.' };
  } catch (error) {
    console.error('[developers] revokeKeyAction falló:', error);
    return fail(error);
  }
}

export async function ensurePublicKeyAction(
  organizationSlug: string,
): Promise<DevHubActionResult> {
  try {
    const service = await serviceFor(organizationSlug);
    const limited = await enforceRateLimit(organizationSlug, 'public-key', 10);
    if (limited) return limited;
    const result = await service.ensurePublicKey();
    revalidate(organizationSlug);
    return {
      success: true,
      publicKey: result.key,
      message: result.isNew
        ? 'Llave pública generada para el snippet de intake web.'
        : 'La llave pública ya existía; se reutiliza la existente.',
    };
  } catch (error) {
    console.error('[developers] ensurePublicKeyAction falló:', error);
    return fail(error);
  }
}

export async function activateSandboxAction(
  organizationSlug: string,
): Promise<DevHubActionResult> {
  try {
    const service = await serviceFor(organizationSlug);
    const limited = await enforceRateLimit(organizationSlug, 'activate-sandbox', 5);
    if (limited) return limited;
    const entitlement = await service.activateSandbox();
    revalidate(organizationSlug);
    return {
      success: true,
      message: entitlement.active
        ? `Paquete Developer activado en plan ${entitlement.plan}.`
        : 'El paquete Developer quedó registrado pero no está activo; revisa el estado.',
    };
  } catch (error) {
    console.error('[developers] activateSandboxAction falló:', error);
    return fail(error);
  }
}

export async function connectTenantChannelAction(
  organizationSlug: string,
  input: {
    channel: string;
    accountName: string;
    accountHandle: string;
    credentials: Record<string, unknown>;
    supportedCapabilities?: string[];
  },
): Promise<DevHubActionResult> {
  try {
    const service = await serviceFor(organizationSlug);
    const limited = await enforceRateLimit(organizationSlug, 'connect-channel', 5);
    if (limited) return limited;
    const connected = await service.connectTenantChannel(input);
    revalidate(organizationSlug);
    return {
      success: true,
      message: `Canal ${connected.channel} conectado y credenciales cifradas (${connected.accountHandle}).`,
    };
  } catch (error) {
    console.error('[developers] connectTenantChannelAction falló:', error);
    return fail(error);
  }
}

export async function revokeTenantChannelAction(
  organizationSlug: string,
  integrationId: string,
): Promise<DevHubActionResult> {
  try {
    const service = await serviceFor(organizationSlug);
    const limited = await enforceRateLimit(organizationSlug, 'revoke-channel', 10);
    if (limited) return limited;
    await service.revokeTenantChannel(integrationId);
    revalidate(organizationSlug);
    return { success: true, message: 'Canal revocado y credenciales destruidas criptográficamente.' };
  } catch (error) {
    console.error('[developers] revokeTenantChannelAction falló:', error);
    return fail(error);
  }
}

export async function rotateTenantChannelAction(
  organizationSlug: string,
  integrationId: string,
  input: {
    credentials: Record<string, unknown>;
    accountName?: string;
    accountHandle?: string;
    supportedCapabilities?: string[];
  },
): Promise<DevHubActionResult> {
  try {
    const service = await serviceFor(organizationSlug);
    const limited = await enforceRateLimit(organizationSlug, 'rotate-channel', 5);
    if (limited) return limited;
    const rotated = await service.rotateTenantChannel(integrationId, input);
    revalidate(organizationSlug);
    return {
      success: true,
      message: `Credencial de ${rotated.channel} rotada. La anterior quedó revocada y destruida; la nueva ya está activa.`,
    };
  } catch (error) {
    console.error('[developers] rotateTenantChannelAction falló:', error);
    return fail(error);
  }
}

export async function verifyTenantChannelAction(
  organizationSlug: string,
  integrationId: string,
): Promise<DevHubActionResult> {
  try {
    const service = await serviceFor(organizationSlug);
    const limited = await enforceRateLimit(organizationSlug, 'verify-channel', 10);
    if (limited) return limited;
    const result = await service.verifyTenantChannel(integrationId);
    revalidate(organizationSlug);
    if (!result.ok) {
      return {
        success: false,
        error:
          result.detail ??
          'NEEDS_REAUTH: el proveedor rechazó la credencial. Rota el canal para reconectar.',
      };
    }
    return {
      success: true,
      message: `Canal ${result.channel.channel} verificado contra el proveedor y activo.`,
    };
  } catch (error) {
    console.error('[developers] verifyTenantChannelAction falló:', error);
    return fail(error);
  }
}

export async function createTenantA2AAgentAction(
  organizationSlug: string,
  input: {
    agentId: string;
    name: string;
    walletAddress: string;
    capabilities: string[];
    days?: number;
  },
): Promise<DevHubActionResult> {
  try {
    const service = await serviceFor(organizationSlug);
    const limited = await enforceRateLimit(organizationSlug, 'create-a2a-agent', 5);
    if (limited) return limited;
    const result = await service.createTenantA2AAgent({
      agentId: input.agentId,
      name: input.name,
      walletAddress: input.walletAddress,
      capabilities: input.capabilities,
      days: input.days,
    });
    revalidate(organizationSlug);
    return {
      success: true,
      rawSecret: result.secret,
      message: `Agente A2A ${result.agent.agentId} creado (auto-aprobado por owner). Copia el secreto AGENT_SECRET ahora.`,
    };
  } catch (error) {
    console.error('[developers] createTenantA2AAgentAction falló:', error);
    return fail(error);
  }
}

export async function rotateTenantA2AAgentSecretAction(
  organizationSlug: string,
  agentId: string,
): Promise<DevHubActionResult> {
  try {
    const service = await serviceFor(organizationSlug);
    const limited = await enforceRateLimit(organizationSlug, 'rotate-a2a-agent', 5);
    if (limited) return limited;
    const result = await service.rotateTenantA2AAgentSecret(agentId);
    revalidate(organizationSlug);
    return {
      success: true,
      rawSecret: result.secret,
      message: `Secreto del agente ${result.agentId} rotado. El anterior deja de funcionar al instante.`,
    };
  } catch (error) {
    console.error('[developers] rotateTenantA2AAgentSecretAction falló:', error);
    return fail(error);
  }
}

export async function revokeTenantA2AAgentAction(
  organizationSlug: string,
  agentId: string,
): Promise<DevHubActionResult> {
  try {
    const service = await serviceFor(organizationSlug);
    const limited = await enforceRateLimit(organizationSlug, 'revoke-a2a-agent', 5);
    if (limited) return limited;
    const result = await service.revokeTenantA2AAgent(agentId, 'Revocado desde Developer Hub del tenant');
    revalidate(organizationSlug);
    return {
      success: true,
      message: `Agente ${result.agentId} revocado. Su siguiente petición será rechazada.`,
    };
  } catch (error) {
    console.error('[developers] revokeTenantA2AAgentAction falló:', error);
    return fail(error);
  }
}

export async function requestPlanUpgradeAction(
  organizationSlug: string,
  plan: string,
): Promise<DevHubActionResult> {
  try {
    const service = await serviceFor(organizationSlug);
    const limited = await enforceRateLimit(organizationSlug, 'request-plan', 5);
    if (limited) return limited;
    const result = await service.requestPlanUpgrade(plan);
    revalidate(organizationSlug);
    revalidatePath(`/portal/${organizationSlug}/billing`);
    return {
      success: true,
      message: `Plan ${result.plan} solicitado. Completa el pago en Plan y facturación para activarlo.`,
    };
  } catch (error) {
    console.error('[developers] requestPlanUpgradeAction falló:', error);
    return fail(error);
  }
}

export async function activateProductionAction(
  organizationSlug: string,
): Promise<DevHubActionResult> {
  try {
    const service = await serviceFor(organizationSlug);
    const limited = await enforceRateLimit(organizationSlug, 'activate-production', 5);
    if (limited) return limited;
    const result = await service.activateProduction();
    revalidate(organizationSlug);
    return {
      success: true,
      rawSecret: result.rawSecret ?? undefined,
      publicKey: result.publicKey,
      message: result.isNew
        ? 'Producción activada. Copia la llave secreta ahora: no volverá a mostrarse.'
        : 'Producción ya estaba activa; las llaves live existentes se conservan.',
    };
  } catch (error) {
    console.error('[developers] activateProductionAction falló:', error);
    return fail(error);
  }
}

export async function configureWebhookAction(
  organizationSlug: string,
  environment: DevHubEnvironment,
  callbackUrl: string,
  rotateSecret = false,
): Promise<DevHubActionResult> {
  try {
    const service = await serviceFor(organizationSlug);
    const limited = await enforceRateLimit(organizationSlug, 'configure-webhook', 10);
    if (limited) return limited;
    const result = await service.configureWebhook(environment, callbackUrl, rotateSecret);
    revalidate(organizationSlug);
    return {
      success: true,
      webhookSecret: result.webhookSecret ?? undefined,
      environment: result.environment,
      message: result.webhookSecret
        ? 'Webhook guardado. Copia el secreto HMAC ahora: no volverá a mostrarse.'
        : 'URL de webhook actualizada.',
    };
  } catch (error) {
    console.error('[developers] configureWebhookAction falló:', error);
    return fail(error);
  }
}

export async function testWebhookAction(
  organizationSlug: string,
  environment: DevHubEnvironment,
): Promise<DevHubActionResult> {
  try {
    const service = await serviceFor(organizationSlug);
    const limited = await enforceRateLimit(organizationSlug, 'test-webhook', 5);
    if (limited) return limited;
    const ping = await service.testWebhook(environment);
    return {
      success: ping.success,
      ping,
      message: ping.success
        ? `Ping entregado (HTTP ${ping.statusCode ?? 200}, ${ping.latencyMs} ms).`
        : `El receptor respondió ${ping.statusCode ?? 'sin 2xx'}: ${ping.error ?? 'fallo de entrega'}.`,
      ...(ping.success ? {} : { error: ping.error ?? 'El webhook receptor no respondió 2xx.' }),
    };
  } catch (error) {
    console.error('[developers] testWebhookAction falló:', error);
    return fail(error);
  }
}
