/**
 * 🧪 Catálogo A2A por perfil
 *
 * La regla que se protege: lo que un rol no tiene, no se puede pedir ni aprobar.
 * Si alguien borra una entrada de la matriz, estas pruebas fallan.
 */
import { describe, it, expect } from 'vitest';
import {
  A2A_CAPABILITY_IDS,
  a2aCapabilitiesForRole,
  a2aLimitsForRole,
  filterRequestedCapabilities,
  isValidAgentId,
} from '../a2a-capabilities';

describe('catálogo A2A', () => {
  it('operaciones agenda e investiga, pero no reparte conocimiento a otros agentes', () => {
    const caps = a2aCapabilitiesForRole('ADMIN_OPERATIONS');
    expect(caps).toContain('agenda.meeting.create');
    expect(caps).toContain('hermes.deals.read');
    expect(caps).not.toContain('hermes.knowledge.grant');
  });

  it('un VIEWER sólo puede consultar estado', () => {
    expect(a2aCapabilitiesForRole('VIEWER')).toEqual(['hermes.status.read']);
  });

  it('ADMIN y SUPER_ADMIN tienen el catálogo completo', () => {
    expect(a2aCapabilitiesForRole('ADMIN').sort()).toEqual([...A2A_CAPABILITY_IDS].sort());
    expect(a2aCapabilitiesForRole('SUPER_ADMIN').sort()).toEqual([...A2A_CAPABILITY_IDS].sort());
  });

  it('recorta lo pedido y explica lo denegado', () => {
    const result = filterRequestedCapabilities('OPERATOR', [
      'hermes.knowledge.query',
      'hermes.knowledge.grant',
      'no.existe',
    ]);
    expect(result.accepted).toEqual(['hermes.knowledge.query']);
    expect(result.denied).toEqual(['hermes.knowledge.grant']);
    expect(result.unknown).toEqual(['no.existe']);
  });

  it('los límites bajan con el rol', () => {
    expect(a2aLimitsForRole('SUPER_ADMIN').perHour).toBeGreaterThan(a2aLimitsForRole('ADMIN_OPERATIONS').perHour);
    expect(a2aLimitsForRole('ADMIN_OPERATIONS').perHour).toBeGreaterThan(a2aLimitsForRole('VIEWER').perHour);
  });
});

describe('agentId', () => {
  it('acepta identificadores normales', () => {
    expect(isValidAgentId('lionfish')).toBe(true);
    expect(isValidAgentId('dev-pablo.02')).toBe(true);
  });

  it('no permite suplantar agentes fijos ni formatos raros', () => {
    expect(isValidAgentId('sofia')).toBe(false);
    expect(isValidAgentId('hermes')).toBe(false);
    expect(isValidAgentId('community')).toBe(false);
    expect(isValidAgentId('a')).toBe(false);
    expect(isValidAgentId('con espacio')).toBe(false);
    expect(isValidAgentId(123)).toBe(false);
  });
});
