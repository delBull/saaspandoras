import { describe, expect, it } from 'vitest';
import {
  entitlementFromRow,
  normalizeDevAccessPlan,
} from '../dev-access';

describe('DEV_ACCESS entitlement', () => {
  it('normaliza el plan legado pro a growth', () => {
    expect(normalizeDevAccessPlan('pro', true)).toBe('growth');
    expect(normalizeDevAccessPlan('PRO', true)).toBe('growth');
    expect(normalizeDevAccessPlan('enterprise', true)).toBe('enterprise');
    expect(normalizeDevAccessPlan('sandbox', true)).toBe('sandbox');
    expect(normalizeDevAccessPlan(null, false)).toBe('none');
  });

  it('sin fila instalada no hay paquete activo', () => {
    const ent = entitlementFromRow(null);
    expect(ent.installed).toBe(false);
    expect(ent.active).toBe(false);
    expect(ent.canUseSandbox).toBe(false);
    expect(ent.canUseLive).toBe(false);
  });

  it('sandbox activo permite pruebas pero no llaves live', () => {
    const ent = entitlementFromRow({ plan: 'sandbox', status: 'trial' });
    expect(ent.active).toBe(true);
    expect(ent.canUseSandbox).toBe(true);
    expect(ent.canUseLive).toBe(false);
    expect(ent.capabilities.api_access).toBe(true);
    expect(ent.capabilities.hermes_a2a).toBe(false);
  });

  it('plan pro activo de Coffree habilita live con capacidades de growth', () => {
    const ent = entitlementFromRow({
      plan: 'pro',
      status: 'active',
      capabilities: { fullAccess: true },
    });
    expect(ent.plan).toBe('growth');
    expect(ent.canUseLive).toBe(true);
    expect(ent.capabilities.api_access).toBe(true);
    expect(ent.capabilities.webhooks).toBe(true);
    expect(ent.capabilities.commerce_api).toBe(true);
    expect(ent.capabilities.hermes_a2a).toBe(false);
  });

  it('enterprise activo habilita hermes_a2a y respeta overrides booleanos de la fila', () => {
    const ent = entitlementFromRow({
      plan: 'enterprise',
      status: 'active',
      capabilities: { hermes_a2a: true, webhooks: false },
    });
    expect(ent.canUseLive).toBe(true);
    expect(ent.capabilities.hermes_a2a).toBe(true);
    expect(ent.capabilities.webhooks).toBe(false);
  });

  it('estado suspendido o churned no está activo aunque tenga plan comercial', () => {
    expect(entitlementFromRow({ plan: 'growth', status: 'suspended' }).canUseLive).toBe(false);
    expect(entitlementFromRow({ plan: 'enterprise', status: 'churned' }).active).toBe(false);
  });

  it('pendingPlan no activa el plan destino antes de pagar', () => {
    const ent = entitlementFromRow({
      plan: 'sandbox',
      status: 'trial',
      config: { pendingPlan: 'growth' },
    });
    expect(ent.pendingPlan).toBe('growth');
    expect(ent.plan).toBe('sandbox');
    expect(ent.canUseLive).toBe(false);
    expect(ent.active).toBe(true);
  });

  it('pending_payment sin plan activo no habilita llaves', () => {
    const ent = entitlementFromRow({
      plan: 'starter',
      status: 'pending_payment',
      config: { pendingPlan: 'starter' },
    });
    expect(ent.active).toBe(false);
    expect(ent.canUseSandbox).toBe(false);
    expect(ent.canUseLive).toBe(false);
    expect(ent.pendingPlan).toBe('starter');
  });
});
