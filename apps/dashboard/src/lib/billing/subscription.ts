import { db } from '@saasfly/db';
import { installedProducts, projects, tenantSubscriptions } from '@saasfly/db/schema';
import { and, eq } from '@saasfly/db-core';
import {
  PRODUCT_REGISTRY,
  getDefaultCapabilities,
  getDefaultConnectors,
} from '@saasfly/shared';
import { createTenantNotification } from '@/lib/notifications/tenant-notifications';
import { sendEmail } from '@/lib/email/client';

/**
 * Suscripción mensual del tenant (acceso a los productos instalados).
 *
 * Decisiones de negocio (actualizado 2026-12-18):
 *  - Hermes y Growth son un solo sistema: se contratan juntos en un plan único
 *    (bundle). Aunque el tenant tenga ambos productos instalados, se cobra UNA
 *    sola línea al precio del bundle (HERMES: starter 299 / growth 699 /
 *    enterprise se pacta). No se suman 299 + 249.
 *  - Nivel del bundle: el mayor entre los planes de HERMES y GROWTH_OS
 *    (starter < growth < enterprise).
 *  - Otros productos instalados sí se suman aparte.
 *  - Es INDEPENDIENTE de los créditos de media (esos siguen por consumo).
 *  - Impago ⇒ 7 días de gracia ⇒ suspensión (solo lectura).
 */

export const BILLING_PERIOD_DAYS = 30;
export const GRACE_DAYS = 7;

export interface ProductLine {
  product: string;
  plan: string;
  tier: 'starter' | 'growth' | 'enterprise';
  priceUsd: number;
}

export interface MonthlyFee {
  totalUsd: number;
  lines: ProductLine[];
}

function tierForPlan(plan: string): 'starter' | 'growth' | 'enterprise' {
  const p = (plan ?? '').toLowerCase();
  if (p === 'enterprise') return 'enterprise';
  if (p === 'growth' || p === 'pro') return 'growth';
  return 'starter'; // trial/sandbox/starter → entrada
}

function priceFor(product: string, tier: 'starter' | 'growth' | 'enterprise'): number {
  const def = (PRODUCT_REGISTRY as Record<string, any>)[product];
  if (!def?.pricing) return 0;
  if (tier === 'enterprise') {
    const price = def.pricing.enterprise?.price;
    return typeof price === 'number' ? price : 0; // custom ⇒ se pacta
  }
  const price = def.pricing[tier]?.price;
  return typeof price === 'number' ? price : 0;
}

const PLATFORM_BUNDLE_PRODUCTS = new Set(['HERMES', 'GROWTH_OS']);
const TIER_RANK: Record<'starter' | 'growth' | 'enterprise', number> = {
  starter: 0,
  growth: 1,
  enterprise: 2,
};

function higherTier(
  a: 'starter' | 'growth' | 'enterprise',
  b: 'starter' | 'growth' | 'enterprise',
): 'starter' | 'growth' | 'enterprise' {
  return TIER_RANK[b] > TIER_RANK[a] ? b : a;
}

/** Fee mensual a partir de los productos instalados (puro, testeable). */
export function monthlyFeeForProducts(products: Array<{ product: string; plan?: string | null }>): MonthlyFee {
  const lines: ProductLine[] = [];
  let bundleTier: 'starter' | 'growth' | 'enterprise' | null = null;

  for (const item of products) {
    const product = (item.product ?? '').toUpperCase();
    if (!product) continue;
    const tier = tierForPlan(item.plan ?? 'starter');

    // Hermes y Growth son un solo sistema: se colapsan en una sola línea.
    if (PLATFORM_BUNDLE_PRODUCTS.has(product)) {
      bundleTier = bundleTier ? higherTier(bundleTier, tier) : tier;
      continue;
    }

    const priceUsd = priceFor(product, tier);
    lines.push({ product, plan: item.plan ?? 'starter', tier, priceUsd });
  }

  if (bundleTier) {
    lines.unshift({
      product: 'PANDORAS',
      plan: bundleTier,
      tier: bundleTier,
      priceUsd: priceFor('HERMES', bundleTier),
    });
  }

  const totalUsd = Number(lines.reduce((sum, l) => sum + l.priceUsd, 0).toFixed(2));
  return { totalUsd, lines };
}

export type SubscriptionStatus = 'active' | 'grace' | 'suspended' | 'canceled';

export interface SubscriptionState {
  status: SubscriptionStatus;
  /** Días hasta el próximo cargo (si está al día). */
  daysToCharge: number | null;
  /** Días de gracia restantes (si está en gracia). */
  graceDaysLeft: number | null;
  isReadOnly: boolean;
}

/** Máquina de estados de la suscripción (puro, testeable). */
export function computeSubscriptionState(
  sub: {
    status?: string | null;
    currentPeriodEnd?: Date | string | null;
    graceEndsAt?: Date | string | null;
  },
  now: Date = new Date()
): SubscriptionState {
  const status = (sub.status ?? 'active') as SubscriptionStatus;
  if (status === 'canceled') {
    return { status: 'canceled', daysToCharge: null, graceDaysLeft: null, isReadOnly: true };
  }

  const periodEnd = sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd) : null;
  if (!periodEnd || Number.isNaN(periodEnd.getTime())) {
    // Sin periodo configurado: no se suspende (nadie debe quedar fuera por datos faltantes).
    return { status: 'active', daysToCharge: null, graceDaysLeft: null, isReadOnly: false };
  }

  const day = 86_400_000;
  const toPeriodEnd = periodEnd.getTime() - now.getTime();

  if (toPeriodEnd >= 0) {
    return {
      status: 'active',
      daysToCharge: Math.ceil(toPeriodEnd / day),
      graceDaysLeft: null,
      isReadOnly: false,
    };
  }

  const graceEnd = sub.graceEndsAt ? new Date(sub.graceEndsAt) : null;
  if (graceEnd && !Number.isNaN(graceEnd.getTime()) && graceEnd.getTime() >= now.getTime()) {
    return {
      status: 'grace',
      daysToCharge: 0,
      graceDaysLeft: Math.ceil((graceEnd.getTime() - now.getTime()) / day),
      isReadOnly: false,
    };
  }

  return { status: 'suspended', daysToCharge: 0, graceDaysLeft: 0, isReadOnly: true };
}

/**
 * Plan efectivo para facturación mensual. Si el tenant solicitó un upgrade de
 * DEV_ACCESS desde el Developer Hub (`config.pendingPlan`), el cargo del ciclo
 * refleja el plan destino mientras el entitlement actual sigue intacto hasta
 * que el pago se verifique y `applyPendingProductPlan` lo active.
 */
export function effectiveBillingPlan(
  product: string,
  plan: string | null | undefined,
  config: unknown,
): string {
  const current = plan ?? 'starter';
  if ((product ?? '').toUpperCase() !== 'DEV_ACCESS') return current;
  const cfg =
    config && typeof config === 'object' ? (config as Record<string, unknown>) : {};
  const pending = typeof cfg.pendingPlan === 'string' ? cfg.pendingPlan.toLowerCase().trim() : '';
  if (pending === 'starter' || pending === 'growth' || pending === 'enterprise') {
    return pending;
  }
  return current;
}

async function loadProductsForTenant(tenantId: string) {
  const [project] = await db
    .select({ id: projects.id, slug: projects.slug })
    .from(projects)
    .where(eq(projects.slug, tenantId))
    .limit(1);
  if (!project) return [];

  const rows = await db
    .select({
      product: installedProducts.product,
      plan: installedProducts.plan,
      config: installedProducts.config,
    })
    .from(installedProducts)
    .where(eq(installedProducts.projectId, project.id));

  return rows.map((row) => ({
    product: row.product,
    plan: effectiveBillingPlan(row.product, row.plan, row.config),
  }));
}

/**
 * Aplica un upgrade DEV_ACCESS pendiente tras verificar el pago del plan.
 * Idempotente: si no hay `config.pendingPlan` no hace nada. No toca otros
 * productos ni la suscripción.
 */
export async function applyPendingProductPlan(
  tenantId: string,
): Promise<{ applied: boolean; plan?: 'starter' | 'growth' }> {
  const normalized = tenantId.toLowerCase().trim();
  const [project] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(eq(projects.slug, normalized))
    .limit(1);
  if (!project) return { applied: false };

  const [row] = await db
    .select({
      id: installedProducts.id,
      plan: installedProducts.plan,
      config: installedProducts.config,
    })
    .from(installedProducts)
    .where(
      and(
        eq(installedProducts.projectId, project.id),
        eq(installedProducts.productFamily, 'DEVELOPER'),
        eq(installedProducts.product, 'DEV_ACCESS'),
      ),
    )
    .limit(1);

  const cfg =
    row?.config && typeof row.config === 'object'
      ? { ...(row.config as Record<string, unknown>) }
      : {};
  const pending = typeof cfg.pendingPlan === 'string' ? cfg.pendingPlan.toLowerCase().trim() : '';
  if (!row || (pending !== 'starter' && pending !== 'growth')) {
    return { applied: false };
  }

  const nextConfig = { ...cfg };
  delete nextConfig.pendingPlan;
  delete nextConfig.pendingRequestedAt;
  delete nextConfig.pendingRequestedBy;
  nextConfig.activatedPlanAt = new Date().toISOString();
  nextConfig.previousPlan = row.plan;

  await db
    .update(installedProducts)
    .set({
      plan: pending,
      status: 'active',
      capabilities: getDefaultCapabilities('DEV_ACCESS', pending),
      connectors: getDefaultConnectors('DEV_ACCESS', pending),
      config: nextConfig,
      updatedAt: new Date(),
    })
    .where(eq(installedProducts.id, row.id));

  return { applied: true, plan: pending };
}

export interface SubscriptionSnapshot {
  tenantId: string;
  status: SubscriptionStatus;
  amountUsd: number;
  lines: ProductLine[];
  currentPeriodEnd: Date | null;
  graceEndsAt: Date | null;
  lastPaymentTx: string | null;
  state: SubscriptionState;
}

/** Lee (o crea) la suscripción del tenant, recalculando el fee de sus productos. */
export async function getOrCreateSubscription(tenantId: string): Promise<SubscriptionSnapshot | null> {
  const normalized = tenantId.toLowerCase().trim();
  if (!db || !normalized) return null;

  const products = await loadProductsForTenant(normalized);
  const fee = monthlyFeeForProducts(products);
  const now = new Date();

  const [existing] = await db
    .select()
    .from(tenantSubscriptions)
    .where(eq(tenantSubscriptions.tenantId, normalized))
    .limit(1);

  if (!existing) {
    await db.insert(tenantSubscriptions).values({
      tenantId: normalized,
      status: 'active',
      amountUsd: fee.totalUsd.toFixed(2),
      currency: 'USD',
      currentPeriodStart: now,
      currentPeriodEnd: new Date(now.getTime() + BILLING_PERIOD_DAYS * 86_400_000),
      updatedAt: now,
    });
  } else if (Number(existing.amountUsd) !== fee.totalUsd) {
    // El fee cambia si cambian los productos/planes instalados.
    await db
      .update(tenantSubscriptions)
      .set({ amountUsd: fee.totalUsd.toFixed(2), updatedAt: now })
      .where(eq(tenantSubscriptions.tenantId, normalized));
  }

  const [row] = await db
    .select()
    .from(tenantSubscriptions)
    .where(eq(tenantSubscriptions.tenantId, normalized))
    .limit(1);

  if (!row) return null;

  return {
    tenantId: normalized,
    status: row.status as SubscriptionStatus,
    amountUsd: Number(row.amountUsd),
    lines: fee.lines,
    currentPeriodEnd: row.currentPeriodEnd ?? null,
    graceEndsAt: row.graceEndsAt ?? null,
    lastPaymentTx: row.lastPaymentTx ?? null,
    state: computeSubscriptionState(row, now),
  };
}

/**
 * Marca la suscripción como pagada por 30 días.
 * Idempotente por txHash. Devuelve `alreadyPaid` si el mismo pago se repite.
 */
export async function markSubscriptionPaid(params: {
  tenantId: string;
  txHash: string;
  amountUsd: number;
  paidAt?: Date;
}): Promise<{
  ok: boolean;
  alreadyPaid?: boolean;
  reason?: string;
  snapshot?: SubscriptionSnapshot;
  activatedPlan?: 'starter' | 'growth';
}> {
  const normalized = params.tenantId.toLowerCase().trim();
  const current = await getOrCreateSubscription(normalized);
  if (!current) return { ok: false, reason: 'SUBSCRIPTION_NOT_FOUND' };

  if (current.lastPaymentTx && current.lastPaymentTx.toLowerCase() === params.txHash.toLowerCase()) {
    return { ok: true, alreadyPaid: true, snapshot: current };
  }

  // Tolerancia de 1 centavo por redondeo on-chain.
  if (params.amountUsd + 0.01 < current.amountUsd) {
    return { ok: false, reason: 'AMOUNT_BELOW_PLAN_FEE' };
  }

  const paidAt = params.paidAt ?? new Date();
  await db
    .update(tenantSubscriptions)
    .set({
      status: 'active',
      currentPeriodStart: paidAt,
      currentPeriodEnd: new Date(paidAt.getTime() + BILLING_PERIOD_DAYS * 86_400_000),
      graceEndsAt: null,
      suspendedAt: null,
      lastPaymentTx: params.txHash.toLowerCase(),
      lastPaidAt: paidAt,
      lastPaidAmountUsd: params.amountUsd.toFixed(2),
      updatedAt: paidAt,
    })
    .where(eq(tenantSubscriptions.tenantId, normalized));

  const activated = await applyPendingProductPlan(normalized);
  const snapshot = await getOrCreateSubscription(normalized);
  return {
    ok: true,
    snapshot: snapshot ?? undefined,
    ...(activated.applied && activated.plan ? { activatedPlan: activated.plan } : {}),
  };
}

export type SubscriptionReminderStage = 'D3' | 'D0' | null;

/**
 * Recordatorios de cobro:
 *   · 3 días antes del vencimiento → D3
 *   · el último día (0 o menos)    → D0
 * Con redondeo: 2.6 días ⇒ 3; 0.4 ⇒ 0.
 */
export function computeSubscriptionReminderStage(
  currentPeriodEnd: Date | string | null | undefined,
  now: Date = new Date()
): SubscriptionReminderStage {
  if (!currentPeriodEnd) return null;
  const end = currentPeriodEnd instanceof Date ? currentPeriodEnd : new Date(currentPeriodEnd);
  if (Number.isNaN(end.getTime())) return null;

  const daysLeft = Math.round((end.getTime() - now.getTime()) / 86_400_000);
  if (daysLeft === 3) return 'D3';
  if (daysLeft <= 0) return 'D0';
  return null;
}

const REMINDER_COPY: Record<Exclude<SubscriptionReminderStage, null>, { title: string; body: string }> = {
  D3: {
    title: 'Tu plan vence en 3 días',
    body: 'Renueva tu plan para no entrar en el periodo de gracia (7 días) y evitar pasar a solo lectura.',
  },
  D0: {
    title: 'Hoy vence tu plan',
    body: 'Hoy es el último día del periodo. Tras la gracia de 7 días el portal queda en solo lectura (tus datos se conservan).',
  },
};

/**
 * Crea el aviso in-app y envía el email del recordatorio de cobro.
 * Idempotente por (periodo, etapa). Nunca lanza: un fallo de email no rompe el cron.
 */
export async function sendSubscriptionReminder(params: {
  tenantId: string;
  stage: Exclude<SubscriptionReminderStage, null>;
  amountUsd: number;
  currentPeriodEnd: Date | string;
  now?: Date;
}): Promise<{ notified: boolean; emailed: boolean }> {
  const tenantId = params.tenantId.toLowerCase().trim();
  const cycle = new Date(params.currentPeriodEnd).toISOString().slice(0, 10);
  const copy = REMINDER_COPY[params.stage];
  const link = `/portal/${tenantId}/billing`;

  const created = await createTenantNotification({
    tenantId,
    kind: 'SYSTEM',
    severity: params.stage === 'D0' ? 'critical' : 'warning',
    title: copy.title,
    body: copy.body,
    link,
    dedupeKey: `subscription:reminder:${params.stage}:${cycle}`,
    metadata: { stage: params.stage, amountUsd: params.amountUsd, currentPeriodEnd: cycle },
  });

  let emailed = false;
  try {
    const [project] = await db
      .select({ email: projects.applicantEmail, title: projects.title })
      .from(projects)
      .where(eq(projects.slug, tenantId))
      .limit(1);

    if (project?.email) {
      await sendEmail({
        to: project.email,
        from: "Pandora's Group <hello@pandoras.finance>",
        subject: `${copy.title} — ${project.title ?? tenantId}`,
        html: `
          <div style="font-family:Helvetica,Arial,sans-serif;background:#0b0b12;color:#e5e7eb;padding:28px;border-radius:14px">
            <p style="font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#a78bfa;margin:0 0 10px">Pandora's · Hermes</p>
            <h1 style="font-size:20px;margin:0 0 10px;color:#fff">${copy.title}</h1>
            <p style="font-size:14px;line-height:1.6;margin:0 0 14px">${copy.body}</p>
            <p style="font-size:14px;margin:0 0 18px">Plan mensual: <strong>$${params.amountUsd.toFixed(2)} USD</strong></p>
            <a href="https://dash.pandoras.finance${link}"
               style="display:inline-block;background:#7c3aed;color:#fff;text-decoration:none;padding:10px 18px;border-radius:999px;font-size:13px;font-weight:700">
              Pagar el plan
            </a>
            <p style="font-size:11px;color:#6b7280;margin-top:18px">El plan es independiente de los créditos de media.</p>
          </div>`,
      });
      emailed = true;
    }
  } catch (error: unknown) {
    console.error('[Subscription] Reminder email failed:', error);
  }

  return { notified: created, emailed };
}

/**
 * Aplica el ciclo de vida (activo → gracia → suspendido) y avisa al tenant.
 * Idempotente: los avisos usan dedupeKey por periodo.
 */
export async function applySubscriptionLifecycle(
  tenantId: string,
  now: Date = new Date()
): Promise<{ changed: boolean; status: SubscriptionStatus }> {
  const normalized = tenantId.toLowerCase().trim();
  const snapshot = await getOrCreateSubscription(normalized);
  if (!snapshot) return { changed: false, status: 'active' };

  const state = computeSubscriptionState(
    { status: snapshot.status, currentPeriodEnd: snapshot.currentPeriodEnd, graceEndsAt: snapshot.graceEndsAt },
    now
  );

  if (state.status === 'grace' && snapshot.status !== 'grace') {
    const graceEndsAt = new Date(now.getTime() + GRACE_DAYS * 86_400_000);
    await db
      .update(tenantSubscriptions)
      .set({ status: 'grace', graceEndsAt, updatedAt: now })
      .where(eq(tenantSubscriptions.tenantId, normalized));

    await createTenantNotification({
      tenantId: normalized,
      kind: 'SYSTEM',
      severity: 'warning',
      title: 'Tu plan está pendiente de pago',
      body: `Tienes ${GRACE_DAYS} días de gracia antes de pasar a solo lectura. Puedes pagar el plan desde Ajustes → Plan.`,
      link: `/portal/${normalized}/billing`,
      dedupeKey: `subscription:grace:${now.toISOString().slice(0, 10)}`,
    });
    return { changed: true, status: 'grace' };
  }

  if (state.status === 'suspended' && snapshot.status !== 'suspended') {
    await db
      .update(tenantSubscriptions)
      .set({ status: 'suspended', suspendedAt: now, updatedAt: now })
      .where(eq(tenantSubscriptions.tenantId, normalized));

    await createTenantNotification({
      tenantId: normalized,
      kind: 'SYSTEM',
      severity: 'critical',
      title: 'Cuenta en solo lectura',
      body: 'El periodo de gracia terminó. El portal queda en solo lectura hasta regularizar el plan (tus datos se conservan).',
      link: `/portal/${normalized}/billing`,
      dedupeKey: `subscription:suspended:${now.toISOString().slice(0, 10)}`,
    });
    return { changed: true, status: 'suspended' };
  }

  return { changed: false, status: state.status };
}
