import type { DevAccessEntitlement } from './dev-access';

export type DevHubEnvironment = 'staging' | 'production';
export type DevHubKeyType = 'public' | 'secret' | 'legacy';

export interface DevHubKey {
  id: string;
  name: string;
  environment: DevHubEnvironment;
  keyType: DevHubKeyType;
  keyFingerprint: string;
  permissions: string[];
  isActive: boolean;
  lastUsedAt: string | null;
  createdAt: string;
  revokedAt: string | null;
  hasWebhookConfig: boolean;
}

export interface DevHubWebhook {
  environment: DevHubEnvironment;
  callbackUrl: string | null;
  hasSecret: boolean;
  activeSecretKeys: number;
}

export interface DevHubLog {
  id: string;
  event: string;
  status: string;
  attempts: number;
  createdAt: string;
  updatedAt: string;
  nextRetryAt: string | null;
  clientName: string;
  environment: string;
}

export interface DevHubUsage {
  plan: string;
  environment: string;
  monthlyEvents: {
    used: number;
    limit: number;
    remaining: number;
    resetDate: string;
  };
  rateLimit: {
    used: number;
    limit: number;
    remaining: number;
    resetSeconds: number;
  };
}

export interface TenantA2AAgentView {
  agentId: string;
  name: string;
  walletAddress: string | null;
  capabilities: string[];
  isActive: boolean;
  createdAt: string;
  expiresAt: string | null;
  limits: {
    perHour: number;
    perDay: number;
    usedThisHour: number;
    usedToday: number;
    suspendedAt: string | null;
  } | null;
}

export interface DevHubA2A {
  enabled: boolean;
  canonicalOrgId: string;
  agents: TenantA2AAgentView[];
  catalog: Array<{ id: string; label: string; detail: string }>;
  limits: { perHour: number; perDay: number; maxDays: number; maxAgents: number };
}

export interface DevHubChannel {
  id: string;
  channel: string;
  accountName: string;
  accountHandle: string;
  status: string;
  supportedCapabilities: string[];
  credentialFingerprint: string | null;
  lastVerifiedAt: string | null;
  createdAt: string;
  revokedAt: string | null;
}

export interface DevHubChannels {
  channels: DevHubChannel[];
  catalog: Array<{
    channel: string;
    displayName: string;
    description: string;
    defaultCapabilities: string[];
    connectionType: string;
  }>;
}

export interface DevHubErrors {
  keys?: string;
  webhook?: string;
  logs?: string;
  usage?: string;
  publicKey?: string;
  a2a?: string;
  channels?: string;
}

export interface DevHubData {
  organizationSlug: string;
  projectId: number;
  entitlement: DevAccessEntitlement;
  canManagePackage: boolean;
  isSimulationMode: boolean;
  activeEnvironment: DevHubEnvironment;
  keys: DevHubKey[];
  publicKey: string | null;
  widgetSnippet: string | null;
  webhook: DevHubWebhook | null;
  logs: DevHubLog[];
  usage: DevHubUsage | null;
  a2a: DevHubA2A;
  channels: DevHubChannels;
  errors: DevHubErrors;
}

export interface DevHubActionResult {
  success: boolean;
  error?: string;
  message?: string;
  rawSecret?: string;
  publicKey?: string;
  key?: DevHubKey;
  webhookSecret?: string;
  environment?: DevHubEnvironment;
  ping?: {
    success: boolean;
    statusCode?: number;
    latencyMs: number;
    error?: string;
  };
}
