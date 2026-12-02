/**
 * 🧪 Anti-escalada: la diferencia entre "puede administrar" y "a quién".
 *
 * Estas pruebas existen porque el agujero era real: con `users.manage`, una
 * persona podía ponerse SUPER_ADMIN en su propia fila.
 */
import { describe, it, expect } from 'vitest';
import {
  assertCanManageCollaborator,
  assertCanGrantRole,
  assertCanGrantPermissions,
  type ActorAuthority,
} from '../collaborator-authority';

const pablo: ActorAuthority = {
  email: 'pablosegali@gmail.com',
  role: 'ADMIN_OPERATIONS',
  permissions: {
    'users.manage': true,
    'nexus.manage': true,
    'marketing.manage': true,
    'finance.manage': false,
    settings: false,
  },
};

const marco: ActorAuthority = {
  email: 'marco.munoz9@gmail.com',
  role: 'SUPER_ADMIN',
  permissions: { 'users.manage': true, 'finance.manage': true },
};

const otroAdmin: ActorAuthority = {
  email: 'admin2@pandoras.finance',
  role: 'ADMIN_OPERATIONS',
  permissions: { 'users.manage': true, 'finance.manage': false },
};

describe('assertCanManageCollaborator', () => {
  it('nadie se modifica a sí mismo', () => {
    const result = assertCanManageCollaborator(pablo, {
      email: 'Pablosegali@gmail.com',
      role: 'ADMIN_OPERATIONS',
    });
    expect(result).toMatchObject({ ok: false, code: 'SELF_MODIFICATION_DENIED' });
  });

  it('un ADMIN_OPERATIONS no puede tocar a un SUPER_ADMIN', () => {
    const result = assertCanManageCollaborator(pablo, {
      email: 'marco.munoz9@gmail.com',
      role: 'SUPER_ADMIN',
    });
    expect(result).toMatchObject({ ok: false, code: 'TARGET_IMMUTABLE' });
  });

  it('un ADMIN_OPERATIONS no puede tocar a un par', () => {
    const result = assertCanManageCollaborator(pablo, {
      email: 'admin2@pandoras.finance',
      role: 'ADMIN_OPERATIONS',
    });
    expect(result).toMatchObject({ ok: false, code: 'TARGET_IMMUTABLE' });
  });

  it('un ADMIN_OPERATIONS sí puede gestionar a un OPERATOR', () => {
    const result = assertCanManageCollaborator(pablo, {
      email: 'operador@pandoras.finance',
      role: 'OPERATOR',
    });
    expect(result.ok).toBe(true);
  });

  it('un SUPER_ADMIN puede gestionar a otro SUPER_ADMIN', () => {
    const result = assertCanManageCollaborator(marco, {
      email: 'otro@fundacion.com',
      role: 'SUPER_ADMIN',
    });
    expect(result.ok).toBe(true);
  });
});

describe('assertCanGrantRole', () => {
  it('un ADMIN_OPERATIONS no puede crear SUPER_ADMIN ni ADMIN', () => {
    for (const role of ['SUPER_ADMIN', 'ADMIN']) {
      expect(assertCanGrantRole(pablo, role)).toMatchObject({
        ok: false,
        code: 'ROLE_NOT_GRANTABLE',
      });
    }
  });

  it('un ADMIN_OPERATIONS puede crear roles por debajo suyo', () => {
    for (const role of ['OPERATOR', 'MARKETING', 'VIEWER']) {
      expect(assertCanGrantRole(pablo, role).ok).toBe(true);
    }
  });

  it('un rol inventado no se concede', () => {
    expect(assertCanGrantRole(pablo, 'ROOT')).toMatchObject({
      ok: false,
      code: 'ROLE_NOT_GRANTABLE',
    });
  });

  it('el SUPER_ADMIN conserva la facultad', () => {
    expect(assertCanGrantRole(marco, 'SUPER_ADMIN').ok).toBe(true);
  });
});

describe('assertCanGrantPermissions', () => {
  it('no se concede un permiso que el actor no tiene', () => {
    expect(assertCanGrantPermissions(pablo, { 'finance.manage': true })).toMatchObject({
      ok: false,
      code: 'PERMISSION_NOT_GRANTABLE',
    });
    expect(assertCanGrantPermissions(pablo, { settings: true })).toMatchObject({
      ok: false,
      code: 'PERMISSION_NOT_GRANTABLE',
    });
  });

  it('sí puede conceder lo que ya tiene', () => {
    expect(assertCanGrantPermissions(pablo, { 'marketing.manage': true }).ok).toBe(true);
  });

  it('revocar (false) no es escalada', () => {
    expect(assertCanGrantPermissions(pablo, { 'finance.manage': false }).ok).toBe(true);
  });

  it('el SUPER_ADMIN puede conceder cualquier permiso', () => {
    expect(assertCanGrantPermissions(marco, { institutionalBooks: true }).ok).toBe(true);
  });
});
