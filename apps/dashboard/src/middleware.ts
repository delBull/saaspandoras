import { NextResponse } from "next/server";
import { type NextRequest } from "next/server";
import {
  ATTRIBUTION_COOKIE,
  ATTRIBUTION_MAX_AGE,
  isAttributionEmpty,
  mergeAttribution,
  parseAttribution,
  readAttribution,
  serializeAttribution,
} from "@/lib/marketing/attribution";

const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

const API_RATE_LIMITS: Record<string, { requests: number; windowMs: number }> & { default: { requests: number; windowMs: number } } = {
  '/api/auth/login': { requests: 15, windowMs: 60 * 1000 },
  '/api/auth/link-wallet': { requests: 15, windowMs: 60 * 1000 },
  '/api/auth/telegram': { requests: 15, windowMs: 60 * 1000 },
  '/api/auth': { requests: 60, windowMs: 60 * 1000 },
  '/api/admin/whatsapp/multi-flow': { requests: 30, windowMs: 5 * 60 * 1000 },
  '/api/admin/whatsapp-preapply': { requests: 100, windowMs: 15 * 60 * 1000 },
  '/api/admin': { requests: 150, windowMs: 60 * 1000 },
  '/api/whatsapp/webhook': { requests: 5000, windowMs: 60 * 60 * 1000 },
  '/api/whatsapp/preapply': { requests: 5000, windowMs: 60 * 60 * 1000 },
  '/api/v1/external/instagram/webhook': { requests: 5000, windowMs: 60 * 60 * 1000 },
  '/api/v1/external/whatsapp/webhook': { requests: 5000, windowMs: 60 * 60 * 1000 },
  default: { requests: 200, windowMs: 15 * 60 * 1000 },
};

// Landings RWA antiguas → aplicación RWA canónica en el dominio principal.
// Se conserva el query original (UTM/gclid) y se añade `origen` para atribución.
const LEGACY_RWA_REDIRECTS: Record<string, string> = {
  "/apply": "/es/rwa/aplicar",
  "/apply/form": "/es/rwa/aplicar",
  "/apply/utility": "/es/rwa/aplicar",
  "/start": "/es/rwa",
  "/utility-protocol": "/es/rwa",
  "/protocol": "/es/rwa",
  "/protocol/apply": "/es/rwa/aplicar",
  "/founders": "/es/rwa",
  "/whitepaper/apply": "/es/rwa/aplicar",
};

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProdRuntime = process.env.VERCEL_ENV === 'production' || (process.env.VERCEL_ENV === undefined && process.env.NODE_ENV === 'production');

  // 0.0 Legacy RWA landings → pandoras.finance (sin paquetes, por due diligence).
  const legacyRwaTarget = LEGACY_RWA_REDIRECTS[pathname] ?? (pathname.startsWith("/apply/") ? "/es/rwa/aplicar" : null);
  if (legacyRwaTarget && !pathname.startsWith("/api")) {
    const target = new URL(legacyRwaTarget, "https://pandoras.finance");
    request.nextUrl.searchParams.forEach((value, key) => {
      if (!target.searchParams.has(key)) target.searchParams.set(key, value);
    });
    if (!target.searchParams.has("origen")) {
      target.searchParams.set("origen", pathname.replace(/^\//, "").replace(/\//g, "-") || "rwa");
    }
    return NextResponse.redirect(target, 308);
  }

  // 0.0.1 `/login` es residual del starter: el acceso real de plataforma es `/portal/login`.
  if (pathname === "/login" || pathname === "/login/") {
    return NextResponse.redirect(new URL("/portal/login", request.url), 308);
  }

  // 0. Global OPTIONS Handling (CORS Preflight)
  if (request.method === "OPTIONS") {
    const origin = request.headers.get("origin") || "*";
    const isPublicMarketingApi = pathname.startsWith('/api/v1/marketing') || pathname.startsWith('/api/public') || pathname.startsWith('/api/v1/deal-signing');
    const isAllowed = 
      origin === "https://pandoras.finance" || 
      origin === "http://pandoras.finance" || 
      origin.endsWith(".pandoras.finance") || 
      origin === "https://pandoras.org" ||
      origin.endsWith(".pandoras.org") || 
      (!isProdRuntime && (origin.startsWith("http://localhost:") || origin.startsWith("https://localhost:"))) ||
      isPublicMarketingApi;

    return new NextResponse(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": isAllowed ? origin : "https://dash.pandoras.finance",
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, x-api-key, x-thirdweb-address, x-wallet-address, x-user-address, x-stress-test, x-hermes-timestamp, x-hermes-signature",
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Max-Age": "86400",
      },
    });
  }

  // 0.1 Sovereign Sign Subdomain Routing (e.g. sign.pandoras.finance / firmas.pandoras.finance)
  const host = request.headers.get('x-forwarded-host') || request.headers.get("host") || "";
  const isSignSubdomain = host.startsWith("sign.") || host.startsWith("firmas.");

  if (isSignSubdomain && !pathname.startsWith("/api") && !pathname.startsWith("/_next")) {
    if (pathname === "/" || pathname === "") {
      return NextResponse.rewrite(new URL("/deal/sign", request.url));
    }
    if (pathname.startsWith("/envelopes/")) {
      return NextResponse.rewrite(new URL(`/deal${pathname}`, request.url));
    }
    // Direct envelope lookup: sign.pandoras.finance/<envelopeId> -> /deal/envelopes/<envelopeId>
    if (!pathname.startsWith("/deal/") && pathname.length > 1) {
      const cleanPath = pathname.startsWith("/") ? pathname.slice(1) : pathname;
      return NextResponse.rewrite(new URL(`/deal/envelopes/${cleanPath}`, request.url));
    }
  }

  // 0.2 Admin Subdomain Routing (e.g. admin.pandoras.finance or staging.admin.pandoras.finance)
  const isAdminSubdomain = host.startsWith("admin.") || host.startsWith("staging.admin.");

  if (isAdminSubdomain && !pathname.startsWith("/api") && !pathname.startsWith("/_next")) {
    if (pathname === "/" || pathname === "") {
      return NextResponse.rewrite(new URL("/admin", request.url));
    }
    // Exclude profile, portal, deal and nexus routes from the /admin rewrite:
    // - /profile/projects/[slug]/manage — founder dashboard accessible from admin
    // - /portal/ — portal layout has its own auth guard; prefixing breaks resolvePortalContext
    // - /deal/ — Sovereign Sign portals must work on any subdomain
    if (!pathname.startsWith("/admin/") && pathname !== "/admin"
        && pathname !== "/profile" && !pathname.startsWith("/profile/")
        && !pathname.startsWith("/portal/")
        && !pathname.startsWith("/deal/")
        && !pathname.startsWith("/nexus/") && pathname !== "/nexus") {
      return NextResponse.rewrite(new URL(`/admin${pathname}`, request.url));
    }
  }

  // 0.2.1 Nexus Subdomain Routing (e.g. nexus.pandoras.finance)
  const isNexusSubdomain = host.startsWith("nexus.") || host.startsWith("staging.nexus.");
  if (isNexusSubdomain && !pathname.startsWith("/api") && !pathname.startsWith("/_next")) {
    if (pathname === "/" || pathname === "") {
      return NextResponse.rewrite(new URL("/nexus", request.url));
    }
    // Only rewrite paths that are dedicated sub-modules of /nexus (rooms, settings, developers, print, etc.)
    // All top-level platform routes (/onboarding, /access, /growth-os, /admin, /deal, /portal, etc.)
    // must be served normally without appending /nexus prefix.
    //
    // IMPORTANT: every directory under app/nexus must be listed here, because rule 0.2.2 redirects
    // `/nexus/<x>` → `<nexus-host>/<x>`. A missing entry means the redirected URL 404s.
    const nexusSubmodules = [
      "/ops",
      "/rooms",
      "/agenda",
      "/presentations",
      "/settings",
      "/developers",
      "/print",
      "/checkout",
      "/invite",
      "/private-terminal",
      "/smav",
    ];
    const isNexusSubmodule = nexusSubmodules.some(sub => pathname === sub || pathname.startsWith(`${sub}/`));
    
    if (isNexusSubmodule && !pathname.startsWith("/nexus/")) {
      // Conservar la query (?tab=, ?deck=, ?meeting=…): sin esto, la URL del
      // hub se "comía" el estado al pasar por el rewrite del subdominio.
      return NextResponse.rewrite(new URL(`/nexus${pathname}${request.nextUrl.search}`, request.url));
    }
  }

  // 0.2.2 Hard Redirect for /nexus accessed outside of nexus subdomain
  if (!isNexusSubdomain && (pathname === "/nexus" || pathname.startsWith("/nexus/"))) {
    const isStaging = host.includes('staging');
    const targetHost = host.startsWith('localhost') || host.includes('127.0.0.1')
      ? 'nexus.localhost:3000'
      : (isStaging ? 'staging.nexus.pandoras.finance' : 'nexus.pandoras.finance');
    
    const targetUrl = new URL(request.url);
    targetUrl.host = targetHost;
    // Map /nexus -> / and /nexus/rooms -> /rooms
    targetUrl.pathname = pathname === '/nexus' ? '/' : pathname.replace('/nexus', '');
    
    return NextResponse.redirect(targetUrl, 301);
  }

  // 0.2.3 Academy Subdomain Routing (e.g. academy.pandoras.finance)
  const isAcademySubdomain = host.startsWith("academy.") || host.startsWith("staging.academy.");

  // Local dev only: Academy is a decoupled app (apps/academy, `next dev --port 3003`).
  // Proxy academy.localhost:3000 -> localhost:3003 so subdomain testing works locally.
  if (host.startsWith("academy.localhost") && process.env.NODE_ENV !== "production") {
    const academyTarget = new URL(`${pathname}${request.nextUrl.search}`, process.env.ACADEMY_LOCAL_URL || "http://localhost:3003");
    return NextResponse.rewrite(academyTarget);
  }

  if (isAcademySubdomain && !pathname.startsWith("/api") && !pathname.startsWith("/_next")) {
    if (pathname === "/" || pathname === "") {
      return NextResponse.rewrite(new URL("/academy", request.url));
    }
    // Only rewrite if it's not already prefixed
    if (!pathname.startsWith("/academy/") && pathname !== "/academy") {
      return NextResponse.rewrite(new URL(`/academy${pathname}`, request.url));
    }
  }

  // 0.2.4 Hard Redirect for /academy accessed outside of academy subdomain
  // DESACTIVADO TEMPORALMENTE para permitir acceso sin DNS:
  /*
  if (!isAcademySubdomain && (pathname === "/academy" || pathname.startsWith("/academy/"))) {
    const isStaging = host.includes('staging');
    const targetHost = host.startsWith('localhost') || host.includes('127.0.0.1')
      ? 'academy.localhost:3000'
      : (isStaging ? 'staging.academy.pandoras.finance' : 'academy.pandoras.finance');
    
    const targetUrl = new URL(request.url);
    targetUrl.host = targetHost;
    // Map /academy -> / and /academy/foo -> /foo
    targetUrl.pathname = pathname === '/academy' ? '/' : pathname.replace('/academy', '');
    
    // Check if it's a localhost testing environment with a custom port
    if (host.startsWith('localhost:')) {
      const port = host.split(':')[1];
      targetUrl.host = `academy.localhost:${port}`;
    }

    return NextResponse.redirect(targetUrl, 301);
  }
  */

  // 0.3 Admin Decoupling Protection (Redirect dash to admin)
  // TODO: Uncomment this once DNS propagates and admin.pandoras.finance is fully verified.
  /*
  if (pathname.startsWith("/admin") && !isAdminSubdomain && !pathname.startsWith("/api/admin")) {
    const adminUrl = new URL(request.url);
    adminUrl.hostname = "admin.pandoras.finance";
    return NextResponse.redirect(adminUrl, 301);
  }
  */

  // 1. Rate Limiting Strategy (Only for API routes)
  if (pathname.startsWith("/api")) {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      'anonymous';
    const now = Date.now();

    const rateLimits = API_RATE_LIMITS;

    const limitConfig = Object.entries(rateLimits).find(([path]) => pathname.startsWith(path))?.[1] || rateLimits.default;
    const key = `${ip}:${pathname}`;

    const current = rateLimitMap.get(key);

    if (current) {
      if (now > current.resetTime) {
        rateLimitMap.set(key, { count: 1, resetTime: now + limitConfig.windowMs });
      } else if (current.count >= limitConfig.requests) {
        return NextResponse.json(
          { error: 'Rate limit exceeded' },
          { status: 429, headers: { 'Retry-After': Math.ceil((current.resetTime - now) / 1000).toString() } }
        );
      } else {
        current.count++;
      }
    } else {
      rateLimitMap.set(key, { count: 1, resetTime: now + limitConfig.windowMs });
    }

    if (rateLimitMap.size > 2000) {
      let oldestResetTime = Infinity;
      for (const value of rateLimitMap.values()) {
        if (value.resetTime < oldestResetTime) {
          oldestResetTime = value.resetTime;
        }
      }
      if (oldestResetTime !== Infinity && now > oldestResetTime + 60000) {
        rateLimitMap.clear();
      } else if (rateLimitMap.size > 5000) {
        // Hard limit to prevent memory leaks/CPU spikes under severe attack
        rateLimitMap.clear();
      }
    }
  }

  // 2. Admin Route Protection — redirect unauthenticated users or block unauthenticated API calls
  // Public webhooks under /api/admin (e.g. Resend) are authenticated via cryptographic signature (HMAC)
  const isPublicAdminWebhook = pathname === "/api/admin/marketing/resend-webhook";
  // La consola de lanzamientos manuales se abre desde Discord en el dominio
  // dash; su layout ya tiene AdminAccessGate (wallet) y la página/acciones
  // re-verifican autoridad. Sin esta excepción el middleware la mandaba a `/`
  // (que redirige a la landing /v3) cuando aún no había cookie de admin.
  const isLaunchEventsAdmin =
    pathname === "/admin/launch-events" || pathname.startsWith("/admin/launch-events/");
  if ((pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) && !isPublicAdminWebhook && !isLaunchEventsAdmin) {
    const token = request.cookies.get('__pbox_sid')?.value ||
      request.cookies.get('auth_token')?.value ||
      request.cookies.get('pandoras_nexus_token')?.value ||
      request.cookies.get('nexus_token')?.value ||
      request.headers.get('x-nexus-token') ||
      request.headers.get('authorization')?.replace('Bearer ', '');

    if (!token) {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json({ error: "Authentication required" }, { status: 401 });
      }
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  // El layout de `()` necesita el pathname para ocultar el hub Web3 a no-admins.
  const forwardedHeaders = new Headers(request.headers);
  forwardedHeaders.set("x-pathname", pathname);
  const response = NextResponse.next({ request: { headers: forwardedHeaders } });

  /**
   * 2.1 Atribución de campañas en el embudo.
   *
   * `/c/[slug]` y `/gracias/[slug]` son las únicas puertas que se marcan como
   * destino en Google Ads. Si la URL trae `gclid` o algún `utm_*`, se guarda en
   * una cookie httpOnly de 90 días que los endpoints públicos leen en el
   * servidor. Se decide aquí (y no en la página) porque una página de servidor
   * no puede escribir cookies, y porque así vale para ambas rutas con un solo
   * punto de verdad. Si el clic nuevo no trae un campo, el anterior se conserva.
   */
  const isCampaignLanding =
    pathname.startsWith("/c/") ||
    pathname.startsWith("/gracias/") ||
    pathname.startsWith("/marketplace");
  if (isCampaignLanding) {
    const fromUrl = readAttribution(request.nextUrl.searchParams);
    if (!isAttributionEmpty(fromUrl)) {
      const merged = mergeAttribution(
        parseAttribution(request.cookies.get(ATTRIBUTION_COOKIE)?.value),
        fromUrl,
      );
      response.cookies.set({
        name: ATTRIBUTION_COOKIE,
        value: serializeAttribution(merged),
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: ATTRIBUTION_MAX_AGE,
      });
    }
  }

  // 3. Rate limit headers for API routes (X-RateLimit-* on success)
  if (pathname.startsWith("/api")) {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      'anonymous';
    const now = Date.now();

    const rateLimits = API_RATE_LIMITS;
    const limitConfig = Object.entries(rateLimits).find(([path]) => pathname.startsWith(path))?.[1] || rateLimits.default;
    const key = `${ip}:${pathname}`;
    const current = rateLimitMap.get(key);

    if (current && now <= current.resetTime) {
      const remaining = Math.max(0, limitConfig.requests - current.count);
      const resetSeconds = Math.ceil((current.resetTime - now) / 1000);
      response.headers.set('X-RateLimit-Limit', limitConfig.requests.toString());
      response.headers.set('X-RateLimit-Remaining', remaining.toString());
      response.headers.set('X-RateLimit-Reset', resetSeconds.toString());
    } else {
      response.headers.set('X-RateLimit-Limit', limitConfig.requests.toString());
      response.headers.set('X-RateLimit-Remaining', (limitConfig.requests - 1).toString());
      response.headers.set('X-RateLimit-Reset', Math.ceil(limitConfig.windowMs / 1000).toString());
    }
  }

  // 4. Global CORS headers for API
  const requestOrigin = request.headers.get("origin");
  const isPublicMarketingApi = pathname.startsWith('/api/v1/marketing') || pathname.startsWith('/api/public');

  if (isPublicMarketingApi) {
    response.headers.set('Access-Control-Allow-Origin', requestOrigin || '*');
    response.headers.set('Access-Control-Allow-Credentials', 'true');
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-api-key, x-stress-test');
  } else if (requestOrigin && (requestOrigin.endsWith(".pandoras.finance") || requestOrigin.endsWith(".pandoras.org") || (!isProdRuntime && requestOrigin.startsWith("http://localhost:")))) {
    response.headers.set('Access-Control-Allow-Origin', requestOrigin);
    response.headers.set('Access-Control-Allow-Credentials', 'true');
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-thirdweb-address, x-wallet-address');
  }

  // 🛡️ CORS Response Headers for Cross-Origin Subdomains
  if (pathname.startsWith('/api')) {
    const origin = request.headers.get('origin');
    if (origin) {
      const isAllowed =
        origin === 'https://pandoras.finance' ||
        origin === 'http://pandoras.finance' ||
        origin.endsWith('.pandoras.finance') ||
        origin === 'https://pandoras.org' ||
        origin.endsWith('.pandoras.org') ||
        (!isProdRuntime && (origin.startsWith('http://localhost:') || origin.startsWith('https://localhost:')));
      if (isAllowed) {
        response.headers.set('Access-Control-Allow-Origin', origin);
        response.headers.set('Access-Control-Allow-Credentials', 'true');
        response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
        response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-api-key, x-thirdweb-address, x-wallet-address, x-user-address');
      }
    }
  }

  response.headers.set('X-Content-Type-Options', 'nosniff');
  
  // Allow iframing for checkout, schedule widgets and the in-room pitch deck.
  // El deck se embebe same-origin (`/pitch/deck/...` dentro de `/meet`); con DENY
  // el navegador mostraba "refused to connect" en el iframe de la sala.
  if (pathname.startsWith('/pitch')) {
    response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  } else if (!pathname.startsWith('/pay') && !pathname.startsWith('/schedule')) {
    response.headers.set('X-Frame-Options', 'DENY');
  }

  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    // La sala de Sovereign Meet corre en un iframe cross-origin (8x8.vc): si no se delega
    // camera/microphone/display-capture a ese origen, el navegador niega los dispositivos
    // aunque el usuario los conceda ("Permissions policy violation: camera is not allowed").
    // Se mantiene DENEGADO en el resto de la app.
    const isMeetRoom = pathname === '/meet' || pathname.startsWith('/meet/');
    response.headers.set(
      'Permissions-Policy',
      isMeetRoom
        // OJO: la gramática de Permissions-Policy NO admite comodines de subdominio
        // ("https://*.8x8.vc" invalida la lista y el navegador deniega). Se usa el origen
        // exacto que sirve JaaS: https://8x8.vc
        ? 'camera=(self "https://8x8.vc"), microphone=(self "https://8x8.vc"), display-capture=(self "https://8x8.vc"), fullscreen=(self "https://8x8.vc"), geolocation=(self), payment=(), usb=()'
        : 'camera=(), microphone=(self), geolocation=(), payment=(), usb=()'
    );

  // 🛡️ Anti-cache for HTML pages: Prevent stale JS causing login redirect loops
  if (!pathname.startsWith('/api') && !pathname.startsWith('/_next')) {
    response.headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    response.headers.set('Pragma', 'no-cache');
    response.headers.set('Expires', '0');
  }

  // CSP Report-Only: no bloquea nada, solo reporta violaciones
  // para armar la política final sin romper funcionalidad
  const isProduction = process.env.VERCEL_ENV === 'production'
    || (process.env.VERCEL_ENV === undefined && process.env.NODE_ENV === 'production');

  const connectSrc = isProduction
    ? "'self' https://*.thirdweb.com wss://*.thirdweb.com https://api.telegram.org https://dash.pandoras.finance https://app.pandoras.org https://blob.vercel-storage.com https://open.er-api.com wss://stream.binance.com:9443 https://bridge.thirdweb.com"
    : "'self' https://*.thirdweb.com wss://*.thirdweb.com https://api.telegram.org https://*.pandoras.finance https://*.pandoras.org https://blob.vercel-storage.com https://open.er-api.com wss://stream.binance.com:9443 https://bridge.thirdweb.com";

  // Local/non-production hosts: override the enforced CSP from next.config.mjs
  // without `upgrade-insecure-requests`, so WebKit/iPhone can load local HTTP.
  // Production keeps the strict policy from next.config.mjs.
  const isLocalHost =
    host.startsWith('localhost') ||
    host.startsWith('127.0.0.1') ||
    host.startsWith('[::1]');
  if (!isProduction || isLocalHost) {
    response.headers.set(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.thirdweb.com https://cdn.jsdelivr.net https://8x8.vc https://*.8x8.vc https://meet.jit.si",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' data: blob: https: ipfs:",
        "media-src 'self' blob: data: https:",
        "connect-src 'self' https: wss: data:",
        "frame-src 'self' https://*.thirdweb.com https://*.pandoras.finance https://verify.walletconnect.org https://*.walletconnect.org https://8x8.vc https://*.8x8.vc https://meet.jit.si https://*.transak.com https://*.moonpay.com https://pay.coinbase.com https://ramp.stripe.com https://*.mercuryo.io https://*.banxa.com https://*.onramper.com",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "worker-src 'self' blob:",
        "manifest-src 'self'",
      ].join('; '),
    );
  }

  response.headers.set(
    'Content-Security-Policy-Report-Only',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.thirdweb.com https://*.thirdwebstorage.com https://*.ipfscdn.io https://telegram.org https://*.telegram.org https://8x8.vc https://*.8x8.vc https://meet.jit.si",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "img-src 'self' blob: data: https:",
      "font-src 'self' https://fonts.gstatic.com",
      `connect-src ${connectSrc} https://vercel.live`,
      "frame-src 'self' https://telegram.org https://vercel.live https://*.thirdweb.com https://verify.walletconnect.org https://*.walletconnect.org https://8x8.vc https://*.8x8.vc",
      "base-uri 'self'",
      "form-action 'self'",
      // Sin `frame-ancestors` global: /pay, /schedule y /pitch son embebibles por
      // diseño (el middleware exceptúa su X-Frame-Options: DENY).
      "worker-src 'self' blob:",
      "manifest-src 'self'",
      // `upgrade-insecure-requests` is ignored in report-only policies and only
      // emits a console error; enforced upgrades live in next.config.mjs.
    ].join('; ')
  );

  return response;
}

export const config = {
  /**
   * ⚠️ COSTO: el middleware corre en Edge y **cada invocación se factura**. Antes
   * corría para toda ruta HTML, incluidos los escaneos automáticos a rutas que no
   * existen (`/wp-login.php`, `/.env`, `/phpmyadmin`, `/cgi-bin/…`). Eso consumía
   * cuota de Edge todos los días sin servir a nadie.
   *
   * La lista negativa excluye SOLO rutas que esta app no implementa: en ellas no
   * hay rewrite, ni gate de admin, ni CORS que aplicar (la respuesta es 404).
   * Ninguna ruta real del producto queda fuera.
   */
  matcher: [
    // ⚠️ Debe ser UN literal: Next inspecciona estáticamente esta lista y rechaza
    // expresiones concatenadas ("Unsupported node type BinaryExpression").
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|wp-admin|wp-login|wp-content|wp-includes|wordpress|xmlrpc|phpmyadmin|pma|mysql|admin\\.php|cgi-bin|cgi|vendor/|actuator|\\.env|\\.git|\\.svn|\\.aws|\\.well-known/security|backup|bkup|db\\.php|config\\.|server-status|server-info|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|woff|woff2|ttf|otf|ico|json|txt|xml|mp4|webm|mp3|pdf|zip|gz)).*)"
  ],
};
