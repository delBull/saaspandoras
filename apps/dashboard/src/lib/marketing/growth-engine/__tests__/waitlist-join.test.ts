/**
 * 🧪 `resolveGrowthAction('WAITLIST_JOIN')`
 *
 * El formulario de acceso (`/api/access-requests`) dispara `WAITLIST_JOIN`. Sin
 * rama en el motor, el evento se registraba y `actions` quedaba vacío: ninguna
 * persona del equipo recibía el alta. El test falla si la rama desaparece.
 */

import { describe, expect, it } from 'vitest';
import { resolveGrowthAction } from '../engine';
import type { LeadContextPayload, ProjectContextPayload } from '../types';

const lead = {
  id: 'lead-1',
  email: 'nuevo@example.com',
  name: 'Nuevo Prospecto',
  phoneNumber: '5215500000000',
  intent: 'explore',
  scope: 'b2c',
  metadata: {},
} as unknown as LeadContextPayload;

const project = {
  id: 148,
  slug: 'pandoras',
  name: 'Pandoras Growth OS',
  businessCategory: 'tech_startup',
} as unknown as ProjectContextPayload;

describe('WAITLIST_JOIN', () => {
  it('avisa al equipo con la acción canónica NOTIFY_TEAM', () => {
    const result = resolveGrowthAction('WAITLIST_JOIN', { ...lead }, project);

    expect(result).not.toBeNull();
    expect(result!.actions).toContain('NOTIFY_TEAM');
  });

  it('mueve el lead a AWARE y no enciende secuencias de correo', () => {
    const result = resolveGrowthAction('WAITLIST_JOIN', { ...lead }, project);

    expect(result!.nextState).toBe('AWARE');
    expect(result!.actions.filter((action) => action.startsWith('SEND_'))).toEqual([]);
  });

  it('un lead ya calificado (HOT) no se degrada al inscribirse a la lista', () => {
    const hotLead = {
      ...lead,
      metadata: { growth: { state: 'HOT', executedActions: {} } },
    } as unknown as LeadContextPayload;

    const result = resolveGrowthAction('WAITLIST_JOIN', hotLead, project);

    expect(result!.nextState).toBe('HOT');
    expect(result!.actions).toContain('NOTIFY_TEAM');
  });
});
