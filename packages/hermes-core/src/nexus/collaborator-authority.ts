/**
 * 🛡️ Autoridad para gestionar colaboradores (anti-escalada)
 *
 * `requireNexusAdmin` responde "¿puede administrar colaboradores?" — no "¿a
 * quién?". Sin esta segunda pregunta, cualquier persona con `users.manage`
 * (hoy: ADMIN_OPERATIONS) podía editar **su propia** fila, ponerse
 * `SUPER_ADMIN`, concederse `finance.manage` o degradar a quien la vetó. En un
 * modelo donde el agente actúa como su dueño, eso es una toma de la cuenta.
 *
 * Reglas:
 *  1. nadie se modifica a sí mismo (ni rol, ni permisos, ni se borra);
 *  2. nadie toca a un SUPER_ADMIN salvo otro SUPER_ADMIN;
 *  3. nadie gestiona a un par o a un superior, salvo SUPER_ADMIN;
 *  4. sólo SUPER_ADMIN concede SUPER_ADMIN o ADMIN;
 *  5. no se concede un permiso que el actor no tiene (techo de privilegio).
 */
export interface ActorAuthority {
  email: string | null;
  role: string | null;
  permissions: Record<string, boolean | undefined>;
}

export interface TargetCollaborator {
  email: string;
  role: string;
}

export type AuthorityResult =
  | { ok: true }
  | {
      ok: false;
      code:
        | 'ACTOR_UNIDENTIFIED'
        | 'SELF_MODIFICATION_DENIED'
        | 'TARGET_IMMUTABLE'
        | 'ROLE_NOT_GRANTABLE'
        | 'PERMISSION_NOT_GRANTABLE';
      message: string;
    };

const RANKS: Record<string, number> = {
  VIEWER: 0,
  MARKETING: 1,
  COMMUNITY_MANAGER: 1,
  OPERATOR: 2,
  TENANT_ADMIN: 3,
  ADMIN_MARKETING: 3,
  ADMIN_COMPLIANCE: 3,
  ADMIN_OPERATIONS: 4,
  ADMIN: 5,
  SUPER_ADMIN: 6,
};

function rank(role: string | null | undefined): number {
  return RANKS[String(role ?? '').toUpperCase()] ?? -1;
}

function isSuperAdmin(actor: ActorAuthority): boolean {
  return String(actor.role ?? '').toUpperCase() === 'SUPER_ADMIN';
}

/** ¿Puede el actor editar o borrar a este colaborador? */
export function assertCanManageCollaborator(
  actor: ActorAuthority,
  target: TargetCollaborator,
): AuthorityResult {
  const actorEmail = String(actor.email ?? '').trim().toLowerCase();
  const targetEmail = String(target.email ?? '').trim().toLowerCase();

  if (!actorEmail) {
    return {
      ok: false,
      code: 'ACTOR_UNIDENTIFIED',
      message: 'La sesión no tiene un correo verificado: no puede administrar colaboradores.',
    };
  }

  if (actorEmail === targetEmail) {
    return {
      ok: false,
      code: 'SELF_MODIFICATION_DENIED',
      message: 'Nadie puede cambiar su propio rol, permisos o registro.',
    };
  }

  if (String(target.role ?? '').toUpperCase() === 'SUPER_ADMIN' && !isSuperAdmin(actor)) {
    return {
      ok: false,
      code: 'TARGET_IMMUTABLE',
      message: 'Sólo un SUPER_ADMIN puede modificar a otro SUPER_ADMIN.',
    };
  }

  if (!isSuperAdmin(actor) && rank(target.role) >= rank(actor.role)) {
    return {
      ok: false,
      code: 'TARGET_IMMUTABLE',
      message: `El rol '${actor.role}' no puede gestionar a '${target.role}': es par o superior.`,
    };
  }

  return { ok: true };
}

/** ¿Puede el actor asignar este rol? */
export function assertCanGrantRole(actor: ActorAuthority, role: string): AuthorityResult {
  const wanted = String(role ?? '').trim().toUpperCase();
  if (!(wanted in RANKS)) {
    return {
      ok: false,
      code: 'ROLE_NOT_GRANTABLE',
      message: `El rol '${role}' no existe.`,
    };
  }

  if ((wanted === 'SUPER_ADMIN' || wanted === 'ADMIN') && !isSuperAdmin(actor)) {
    return {
      ok: false,
      code: 'ROLE_NOT_GRANTABLE',
      message: `Sólo un SUPER_ADMIN puede asignar el rol '${wanted}'.`,
    };
  }

  if (!isSuperAdmin(actor) && rank(wanted) > rank(actor.role)) {
    return {
      ok: false,
      code: 'ROLE_NOT_GRANTABLE',
      message: `El rol '${actor.role}' no puede crear '${wanted}': sería una escalada.`,
    };
  }

  return { ok: true };
}

/**
 * ¿Puede el actor conceder estos permisos? Sólo lo que ya tiene.
 * Un SUPER_ADMIN puede conceder cualquiera.
 */
export function assertCanGrantPermissions(
  actor: ActorAuthority,
  permissions: Record<string, unknown>,
): AuthorityResult {
  if (isSuperAdmin(actor)) return { ok: true };

  for (const [key, value] of Object.entries(permissions ?? {})) {
    if (value !== true) continue;
    if (actor.permissions?.[key] !== true) {
      return {
        ok: false,
        code: 'PERMISSION_NOT_GRANTABLE',
        message: `No puedes conceder '${key}': no lo tienes.`,
      };
    }
  }
  return { ok: true };
}
