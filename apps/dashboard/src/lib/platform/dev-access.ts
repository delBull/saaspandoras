import { db } from '@saasfly/db-core';
import { installedProducts } from '@saasfly/db-core';
import { and, eq } from '@saasfly/db-core';
import {
  PRODUCT_REGISTRY,
  getDefaultCapabilities,
  getDefaultConnectors,
  type PlanKey,
} from '@saasfly/shared';
import { normalizeDevAccessPlanName } from './dev-access-plan';

/**
 * Paquete DEV_ACCESS — resolución canónica de entitlement.
 *
 * Fuentes de verdad:
 * - `installed_products` (projectId, productFamily='DEVELOPER', product='DEV_ACCESS')
 * - `PRODUCT_REGISTRY.DEV_ACCESS` para capacidades y conectores por plan
 *
 * Normalización comercial: `pro` es el nombre legado de `growth`
 * (mismo criterio que `lib/billing/subscription.ts`). Sin esta normalización,
 * un tenant con `plan='pro'` activo quedaba bloqueado para llaves live.
 */

export type DevAccessPlan = PlanKey | 'none';
export type DevAccessStatus =
  | 'trial'
  | 'active'
  | 'pending_payment'
  | 'suspended'
  | 'churned'
  | 'missing';

export interface DevAccessEntitlement {
  installed: boolean;
  status: DevAccessStatus;
  rawPlan: string | null;
  /** Plan normalizado a las claves del Product Registry. */
  plan: DevAccessPlan;
  /** Hay fila instalada y en estado operativo (trial/active). */
  active: boolean;
  /** Puede emitir llaves de prueba y usar sandbox. */
  canUseSandbox: boolean;
  /** Puede emitir llaves live y activar producción (requiere plan comercial). */
  canUseLive: boolean;
  /** Plan comercial solicitado pendiente de pago en facturación. */
  pendingPlan: Exclude<DevAccessPlan, 'none' | 'sandbox'> | null;
  capabilities: Record<string, boolean>;
  connectors: Record<string, boolean>;
}

const LIVE_PLANS: ReadonlyArray<DevAccessPlan> = ['starter', 'growth', 'enterprise'];

function normalizeStatus(status: string | null | undefined): DevAccessStatus {
  const s = (status ?? '').toLowerCase().trim();
  if (
    s === 'active' ||
    s === 'trial' ||
    s === 'pending_payment' ||
    s === 'suspended' ||
    s === 'churned'
  ) {
    return s;
  }
  return 'missing';
}

function normalizePendingPlan(value: unknown): Exclude<DevAccessPlan, 'none' | 'sandbox'> | null {
  if (typeof value !== 'string') return null;
  const p = value.toLowerCase().trim();
  if (p === 'starter' || p === 'growth' || p === 'enterprise') return p;
  return null;
}

export function normalizeDevAccessPlan(plan: string | null | undefined, installed = true): DevAccessPlan {
  return normalizeDevAccessPlanName(plan, installed);
}

export function entitlementFromRow(
  row:
    | {
        plan?: string | null;
        status?: string | null;
        capabilities?: unknown;
        connectors?: unknown;
        config?: unknown;
      }
    | null
    | undefined,
): DevAccessEntitlement {
  if (!row) {
    return {
      installed: false,
      status: 'missing',
      rawPlan: null,
      plan: 'none',
      active: false,
      canUseSandbox: false,
      canUseLive: false,
      pendingPlan: null,
      capabilities: {},
      connectors: {},
    };
  }

  const status = normalizeStatus(row.status);
  const plan = normalizeDevAccessPlan(row.plan, true);
  const config =
    row.config && typeof row.config === 'object'
      ? (row.config as Record<string, unknown>)
      : {};
  const pendingPlan = normalizePendingPlan(config.pendingPlan);
  const registryPlan: PlanKey = plan === 'none' ? 'sandbox' : plan;
  const defaultCaps = getDefaultCapabilities('DEV_ACCESS', registryPlan);
  const defaultConnectors = getDefaultConnectors('DEV_ACCESS', registryPlan);

  const installedCaps =
    row.capabilities && typeof row.capabilities === 'object'
      ? (row.capabilities as Record<string, unknown>)
      : {};
  const installedConnectors =
    row.connectors && typeof row.connectors === 'object'
      ? (row.connectors as Record<string, unknown>)
      : {};

  // Precedencia: el valor booleano explícito de la fila manda sobre el default
  // del plan; claves desconocidas (p. ej. `fullAccess` legado) se ignoran.
  const capabilities: Record<string, boolean> = {};
  for (const [key, defaultValue] of Object.entries(defaultCaps)) {
    capabilities[key] =
      typeof installedCaps[key] === 'boolean' ? Boolean(installedCaps[key]) : defaultValue;
  }
  const connectors: Record<string, boolean> = {};
  for (const [key, defaultValue] of Object.entries(defaultConnectors)) {
    connectors[key] =
      typeof installedConnectors[key] === 'boolean' ? Boolean(installedConnectors[key]) : defaultValue;
  }

  const active = status === 'trial' || status === 'active';
  return {
    installed: true,
    status,
    rawPlan: row.plan ?? null,
    plan,
    active,
    canUseSandbox: active,
    canUseLive: active && LIVE_PLANS.includes(plan),
    pendingPlan,
    capabilities,
    connectors,
  };
}

export async function resolveDevAccessEntitlement(projectId: number): Promise<DevAccessEntitlement> {
  const row = await db.query.installedProducts.findFirst({
    where: and(
      eq(installedProducts.projectId, projectId),
      eq(installedProducts.productFamily, 'DEVELOPER'),
      eq(installedProducts.product, 'DEV_ACCESS'),
    ),
    columns: {
      plan: true,
      status: true,
      capabilities: true,
      connectors: true,
      config: true,
    },
  });

  return entitlementFromRow(row ?? null);
}

/** Definición del paquete para mostrar nombre/pricing sin hardcodear. */
export function devAccessProductDefinition() {
  return PRODUCT_REGISTRY.DEV_ACCESS;
}
