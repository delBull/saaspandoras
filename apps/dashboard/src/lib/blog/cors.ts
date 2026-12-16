/**
 * CORS de la API pública del blog.
 *
 * Sólo el blog (producción y dev local) puede leer desde navegador. Las
 * peticiones sin `Origin` (SSR del blog, curl, verificación) no necesitan
 * cabecera CORS y se dejan pasar sin ampliar la lista.
 */

export const BLOG_ALLOWED_ORIGINS = [
  'https://blog.pandoras.finance',
  'http://localhost:4321',
] as const;

export function blogCorsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('origin');
  const allowed = origin && (BLOG_ALLOWED_ORIGINS as readonly string[]).includes(origin);
  const headers: Record<string, string> = {
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
  if (allowed) headers['Access-Control-Allow-Origin'] = origin;
  return headers;
}
