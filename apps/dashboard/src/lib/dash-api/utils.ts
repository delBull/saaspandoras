/**
 * 🔌 Dash API Utilities
 * src/lib/dash-api/utils.ts
 *
 * Helper to resolve absolute origin and forward session headers in Server Components / Actions.
 */

export function resolveApiBaseUrl(): string {
  if (typeof window !== 'undefined') return '';
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '');
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return `http://localhost:${process.env.PORT || 3000}`;
}

export async function getServerAuthHeaders(): Promise<Record<string, string>> {
  if (typeof window !== 'undefined') return {};
  try {
    const { cookies, headers } = await import('next/headers');
    const cookieStore = await cookies();
    const reqHeaders = await headers();

    const headersToSend: Record<string, string> = {};
    const cookieParts: string[] = [];

    const sessionCookie = cookieStore.get('pandoras_portal_session')?.value;
    if (sessionCookie) cookieParts.push(`pandoras_portal_session=${sessionCookie}`);

    const walletCookie = cookieStore.get('wallet-address')?.value || cookieStore.get('thirdweb:wallet-address')?.value;
    if (walletCookie) {
      cookieParts.push(`wallet-address=${walletCookie}`);
      headersToSend['x-wallet-address'] = walletCookie;
    }

    const clientWallet = reqHeaders.get('x-wallet-address') || reqHeaders.get('x-thirdweb-address');
    if (clientWallet) {
      headersToSend['x-wallet-address'] = clientWallet;
    }

    // Reenviar IP real del cliente para que el rate limit del middleware no
    // colapse a todas las peticiones server-side en la IP de egress de Vercel.
    const forwardedFor = reqHeaders.get('x-forwarded-for');
    if (forwardedFor) headersToSend['x-forwarded-for'] = forwardedFor;
    const realIp = reqHeaders.get('x-real-ip');
    if (realIp) headersToSend['x-real-ip'] = realIp;

    if (cookieParts.length > 0) {
      headersToSend['cookie'] = cookieParts.join('; ');
    }

    return headersToSend;
  } catch {
    // Ignored in client components or test contexts
  }
  return {};
}

// ──────────────────────────────────────────────────────────────────────────────
// Server-side in-process route invocation (Fase 2 eficiencia)
//
// Antes cada Server Component / Server Action hacía un fetch HTTP a
// dash.pandoras.finance (doble invocación + middleware + cold start). En el
// servidor invocamos el route handler directamente con un NextRequest
// equivalente; en el cliente sigue usando fetch normal.
// ──────────────────────────────────────────────────────────────────────────────

const INTERNAL_ROUTE_LOADERS: Record<string, () => Promise<any>> = {
  '/api/v1/hermes/activity': () => import('@/app/api/v1/hermes/activity/route'),
  '/api/v1/hermes/addons': () => import('@/app/api/v1/hermes/addons/route'),
  '/api/v1/hermes/channels': () => import('@/app/api/v1/hermes/channels/route'),
  '/api/v1/hermes/conversations': () => import('@/app/api/v1/hermes/conversations/route'),
  '/api/v1/hermes/identity': () => import('@/app/api/v1/hermes/identity/route'),
  '/api/v1/hermes/journeys': () => import('@/app/api/v1/hermes/journeys/route'),
  '/api/v1/hermes/knowledge': () => import('@/app/api/v1/hermes/knowledge/route'),
  '/api/v1/hermes/overview': () => import('@/app/api/v1/hermes/overview/route'),
  '/api/v1/hermes/policies': () => import('@/app/api/v1/hermes/policies/route'),
  '/api/v1/hermes/settings': () => import('@/app/api/v1/hermes/settings/route'),
  '/api/v1/growth/analytics': () => import('@/app/api/v1/growth/analytics/route'),
  '/api/v1/growth/automations': () => import('@/app/api/v1/growth/automations/route'),
  '/api/v1/growth/capabilities': () => import('@/app/api/v1/growth/capabilities/route'),
  '/api/v1/growth/email': () => import('@/app/api/v1/growth/email/route'),
  '/api/v1/growth/nft-lab': () => import('@/app/api/v1/growth/nft-lab/route'),
  '/api/v1/growth/overview': () => import('@/app/api/v1/growth/overview/route'),
  '/api/v1/growth/pipeline': () => import('@/app/api/v1/growth/pipeline/route'),
  '/api/v1/growth/wallet': () => import('@/app/api/v1/growth/wallet/route'),
  '/api/v1/control-plane/overview': () => import('@/app/api/v1/control-plane/overview/route'),
  '/api/v1/control-plane/intents': () => import('@/app/api/v1/control-plane/intents/route'),
  '/api/v1/control-plane/tenant-project': () => import('@/app/api/v1/control-plane/tenant-project/route'),
};

export async function dashFetch(input: string | URL, init?: RequestInit): Promise<Response> {
  const rawUrl = typeof input === 'string' ? input : input.toString();
  if (typeof window !== 'undefined') return fetch(rawUrl, init);

  let parsed: URL;
  try {
    parsed = new URL(rawUrl, 'http://internal.local');
  } catch {
    return fetch(rawUrl, init);
  }
  const loader = INTERNAL_ROUTE_LOADERS[parsed.pathname];
  if (!loader) return fetch(rawUrl, init);

  const method = String(init?.method || 'GET').toUpperCase();
  const headers = new Headers((init?.headers as HeadersInit | undefined) ?? undefined);
  const authHeaders = await getServerAuthHeaders();
  for (const [key, value] of Object.entries(authHeaders)) {
    if (value && !headers.has(key)) headers.set(key, value);
  }

  const { NextRequest } = await import('next/server');
  const body = method === 'GET' || method === 'HEAD' ? undefined : (init?.body as BodyInit | undefined);
  const request = new NextRequest(parsed.toString(), { method, headers, body });
  const routeModule = await loader();
  const handler = routeModule[method] || routeModule.default;
  if (typeof handler !== 'function') {
    throw new Error(`[dashFetch] Handler ${method} no encontrado para ${parsed.pathname}`);
  }
  return (await handler(request, { params: Promise.resolve({}) })) as Response;
}
