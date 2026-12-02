/**
 * 🧪 Permisos efectivos de Nexus
 *
 * Regresión concreta: la bandeja de aprobaciones escribe
 * `nexus_collaborators.permissions.developer = true`, pero
 * `resolveEffectivePermissions` NO copiaba esa clave al objeto efectivo. El
 * colaborador quedaba aprobado en la base y, aun así, seguía viendo
 * "solicita acceso" en /nexus/developers, y el módulo no aparecía ni en el
 * sidebar ni en el header (sólo ADMIN/SUPER_ADMIN).
 *
 * Estas pruebas fallan si la propagación desaparece.
 */
import { describe, it, expect } from 'vitest';
import { resolveEffectivePermissions } from '../nexus-rbac';

describe('resolveEffectivePermissions · developer', () => {
  it('respeta el permiso explícito del colaborador (el que otorga la aprobación)', () => {
    const perms = resolveEffectivePermissions('ADMIN_OPERATIONS', { developer: true }, 'NEXUS');
    expect(perms.developer).toBe(true);
  });

  it('un VIEWER con el permiso explícito entra al Developer Hub', () => {
    const perms = resolveEffectivePermissions('VIEWER', { developer: true }, 'NEXUS');
    expect(perms.developer).toBe(true);
  });

  it('sin permiso explícito, sólo ADMIN y SUPER_ADMIN lo tienen por rol', () => {
    expect(resolveEffectivePermissions('SUPER_ADMIN', {}, 'NEXUS').developer).toBe(true);
    expect(resolveEffectivePermissions('ADMIN', null, 'NEXUS').developer).toBe(true);
    expect(resolveEffectivePermissions('ADMIN_OPERATIONS', {}, 'NEXUS').developer).toBe(false);
    expect(resolveEffectivePermissions('VIEWER', {}, 'NEXUS').developer).toBe(false);
  });

  it('un rechazo explícito manda sobre el rol', () => {
    const perms = resolveEffectivePermissions('ADMIN', { developer: false }, 'NEXUS');
    expect(perms.developer).toBe(false);
  });

  it('el permiso se resuelve igual en la superficie NEXUS y ACADEMY', () => {
    expect(resolveEffectivePermissions('OPERATOR', { developer: true }, 'ACADEMY').developer).toBe(true);
  });
});
