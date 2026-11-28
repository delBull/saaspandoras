import { headers } from 'next/headers';
import { getNexusAuthContext, type NexusAuthContext, type NexusSurface } from '@saasfly/shared';

/**
 * 🛡️ Auth de Nexus con los headers REALES de la request.
 *
 * `getNexusAuthContext()` sin argumentos intenta resolver `next/headers` desde
 * una librería compartida con `require`. En el bundle de servidor de webpack ese
 * `require` no resuelve (es un alias de webpack, no un path), así que `headers()`
 * quedaba vacío y la sesión se resolvía como NO autenticada — sólo en producción.
 * Síntomas: la agenda decía "No Autorizado", /nexus/developers rebotaba al
 * Command Center y las APIs internas respondían 401, con la cookie perfectamente
 * válida.
 *
 * Este helper (server-only, en la app) pasa los headers de verdad. Úsalo en
 * páginas, server actions y route handlers en lugar de la llamada sin argumentos.
 */
export async function getNexusAuth(
  surface: NexusSurface = 'NEXUS',
  token?: string | null
): Promise<NexusAuthContext> {
  const requestHeaders = await headers();
  return getNexusAuthContext(requestHeaders, token ?? null, surface);
}
