import { describe, expect, it } from 'vitest';
import {
  TENANT_A2A_ALLOWED_CAPABILITY_IDS,
  TENANT_A2A_CATALOG,
  TENANT_A2A_LIMITS,
  filterTenantA2ACapabilities,
} from '../tenant-a2a';

describe('A2A de tenants · catálogo y filtro de capacidades', () => {
  it('permite capacidades operativas del tenant y excluye knowledge.grant', () => {
    expect(TENANT_A2A_ALLOWED_CAPABILITY_IDS).toContain('hermes.tasks.write');
    expect(TENANT_A2A_ALLOWED_CAPABILITY_IDS).toContain('agenda.meeting.create');
    expect(TENANT_A2A_ALLOWED_CAPABILITY_IDS).toContain('community.publish_post');
    expect(TENANT_A2A_ALLOWED_CAPABILITY_IDS).not.toContain('hermes.knowledge.grant');
    expect(TENANT_A2A_CATALOG.some((c) => c.id === 'hermes.knowledge.grant')).toBe(false);
  });

  it('filtra aceptadas, elevadas y desconocidas sin duplicados', () => {
    const result = filterTenantA2ACapabilities([
      'hermes.status.read',
      'hermes.status.read',
      'hermes.tasks.write',
      'hermes.knowledge.grant',
      'admin.platform.everything',
    ]);
    expect(result.accepted).toEqual(['hermes.status.read', 'hermes.tasks.write']);
    expect(result.denied).toEqual(['hermes.knowledge.grant']);
    expect(result.unknown).toEqual(['admin.platform.everything']);
  });

  it('payload no-array resulta en cero capacidades', () => {
    expect(filterTenantA2ACapabilities('hermes.tasks.write').accepted).toEqual([]);
  });

  it('límites de tenant: 3 agentes, 90 días máximo', () => {
    expect(TENANT_A2A_LIMITS.maxAgents).toBe(3);
    expect(TENANT_A2A_LIMITS.maxDays).toBe(90);
    expect(TENANT_A2A_LIMITS.perHour).toBeGreaterThan(0);
  });
});
