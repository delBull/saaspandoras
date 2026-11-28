/**
 * 🔎 ¿Hay sesión de Portal en ESTE host?
 *
 * Sirve sólo para **mostrar u ocultar** funciones de portal dentro de Nexus. La
 * autorización real la sigue haciendo cada API (`resolvePortalContext`), esto no
 * concede nada: evita ofrecer un botón que sólo puede responder NO_SESSION.
 *
 * Por qué hace falta: `pandoras_portal_session` es una cookie **host-only**. Un
 * operador con sesión en `nexus.pandoras.finance` no la envía a
 * `dash.pandoras.finance` ni al revés, aunque su identidad de colaborador sea la
 * misma (`nexus_collaborators`).
 *
 * Acepta las dos credenciales que el portal emite:
 *  - sesión de colaborador (multiusuario, firmada);
 *  - sesión de producto (token virtual con `projectId`).
 */
import { cookies } from 'next/headers';
import { validatePortalSession } from '@saasfly/shared';
import { resolveCollaboratorSessionToken } from './collaborator-session';

const PORTAL_SESSION_COOKIE = 'pandoras_portal_session';

export async function hasPortalSessionOnThisHost(): Promise<boolean> {
  let token: string | undefined;
  try {
    token = (await cookies()).get(PORTAL_SESSION_COOKIE)?.value;
  } catch {
    // Sin contexto de request (p. ej. llamada fuera de un handler): no hay sesión.
    return false;
  }
  if (!token) return false;

  try {
    const collaborator = await resolveCollaboratorSessionToken(token);
    if (collaborator) return true;
  } catch {
    // Credencial no-canónica: se prueba la de producto antes de descartar.
  }

  try {
    const session = await validatePortalSession(token);
    return Boolean(session);
  } catch {
    return false;
  }
}
