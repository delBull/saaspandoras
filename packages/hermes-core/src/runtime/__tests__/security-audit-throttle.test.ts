import { describe, it, expect } from 'vitest';
import { SecurityAuditLogger } from '../security-audit-logger';

describe('SecurityAuditLogger — throttle de DISCLOSURE_BLOCKED rutinario INFO', () => {
  const base = {
    organizationId: 'test_throttle_org',
    eventType: 'DISCLOSURE_BLOCKED' as const,
    severity: 'INFO' as const,
    policyDecision: 'DENY' as const,
    correlationId: 'corr_test',
    classification: 'INTERNAL_OPERATIONAL' as const,
    metadata: {
      channelType: 'WHATSAPP',
      requiredClearance: 'INTERNAL_OPERATIONAL',
      reason: 'Attempted to disclose [INTERNAL_OPERATIONAL] artifact over [WHATSAPP] channel with maximum ceiling [INTERNAL_OPERATIONAL].',
    },
  };

  it('colapsa repeticiones INFO dentro de la ventana y deja pasar la primera', async () => {
    const first = await SecurityAuditLogger.logEvent({ ...base, correlationId: 'corr_first' });
    expect((first.metadata as any)?.throttled).toBeUndefined();

    const second = await SecurityAuditLogger.logEvent({ ...base, correlationId: 'corr_second' });
    expect((second.metadata as any)?.throttled).toBe(true);
    expect(second.sequenceNumber).toBe(0);
  });

  it('nunca throttlea WARN ni CRITICAL', async () => {
    const warn = await SecurityAuditLogger.logEvent({ ...base, severity: 'WARN', correlationId: 'corr_warn' });
    expect((warn.metadata as any)?.throttled).toBeUndefined();
    const critical = await SecurityAuditLogger.logEvent({ ...base, severity: 'CRITICAL', correlationId: 'corr_crit' });
    expect((critical.metadata as any)?.throttled).toBeUndefined();
  });
});
