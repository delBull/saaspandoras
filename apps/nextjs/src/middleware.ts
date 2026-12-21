import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { match as matchLocale } from "@formatjs/intl-localematcher";
import Negotiator from "negotiator";
import { getToken } from "next-auth/jwt";
import { withAuth } from "next-auth/middleware";
import type { NextRequestWithAuth } from "next-auth/middleware";
import type { NextFetchEvent } from "next/server";

import { i18n } from "~/config/i18n-config";

const noNeedProcessRoute = [
  ".*\\.webm",
  ".*\\.mp4",
  ".*\\.png",
  ".*\\.jpg",
  ".*\\.svg",
  ".*\\.pdf",
  ".*\\.opengraph-image.png",
  "/__next_devtools__/client(.*)",
  "/en/__next_devtools__/client(.*)",
  "/sitemap\\.xml",
  "/robots\\.txt",
  "/llms\\.txt",
  "/llms-full\\.txt",
  "/favicon\\.ico",
  "/manifest\\.webmanifest",
];

// Landings antiguas retiradas (dashboard) → vertical RWA canónica.
// Se replican en el dominio principal para que enlaces viejos no caigan en 404.
const LEGACY_RWA_REDIRECTS: Record<string, string> = {
  "/start": "/es/rwa",
  "/founders": "/es/rwa",
  "/utility-protocol": "/es/rwa",
  "/protocol": "/es/rwa",
  "/protocol-story": "/es/rwa",
  "/protocol/apply": "/es/rwa/aplicar",
  "/apply": "/es/rwa/aplicar",
  "/apply/form": "/es/rwa/aplicar",
  "/apply/utility": "/es/rwa/aplicar",
  "/whitepaper/apply": "/es/rwa/aplicar",
};

function legacyRwaRedirect(pathname: string): { target: string; originKey: string } | null {
  const match = pathname.match(/^\/(es|en)(\/.*)$/);
  const lang = match?.[1];
  let inner = match?.[2] ?? pathname;
  if (inner.length > 1 && inner.endsWith("/")) inner = inner.slice(0, -1);
  let target = LEGACY_RWA_REDIRECTS[inner];
  if (!target && inner.startsWith("/apply/")) target = "/es/rwa/aplicar";
  if (!target) return null;
  if (lang === "en") {
    target = target
      .replace(/^\/es\/rwa\/aplicar$/, "/en/rwa/apply")
      .replace(/^\/es\/rwa$/, "/en/rwa");
  }
  return { target, originKey: inner.replace(/^\//, "").replace(/\//g, "-") || "rwa" };
}

// /libros/* is protected via HMAC magic link (server-side token gate) — no locale redirect needed
const noRedirectRoute = ["/api(.*)", "/trpc(.*)", "/admin", "/test-nft-card", "/v2(.*)", "/v3(.*)", "/institutional-book(.*)", "/libros(.*)"];

const publicRoute = [
  "/(\\w{2}/)?signin(.*)",
  "/(\\w{2}/)?login(.*)",
  "/(\\w{2}/)?register(.*)",
  "/(\\w{2}/)?terms(.*)",
  "/(\\w{2}/)?pricing(.*)",
  "/(\\w{2}/)?privacy(.*)",
  "/(\\w{2}/)?assets(.*)",
  "/(\\w{2}/)?activos(.*)",
  "/(\\w{2}/)?invest(.*)",
  "/(\\w{2}/)?about(.*)",
  "/(\\w{2}/)?whitepaper(.*)",
  "/(\\w{2}/)?nexus(.*)",
  "/(\\w{2}/)?revenue-closer(.*)",
  "/(\\w{2}/)?blog(.*)",
  "/(\\w{2}/)?aprendizaje(.*)",
  "/(\\w{2}/)?hermes(.*)",
  "/(\\w{2}/)?growth(.*)",
  "/(\\w{2}/)?rwa(.*)",
  "/(\\w{2}/)?redes(.*)",
  "^/\\w{2}$",
];

const protectedRoutes = ["/(\\w{2}/)?admin(.*)"];

function getLocale(req: NextRequest): string | undefined {
  const negotiatorHeaders: Record<string, string> = {};
  req.headers.forEach((value, key) => (negotiatorHeaders[key] = value));
  const locales = Array.from(i18n.locales);
  const languages = new Negotiator({ headers: negotiatorHeaders }).languages(
    locales,
  );
  return matchLocale(languages, locales, i18n.defaultLocale);
}

function isNoRedirect(request: NextRequest): boolean {
  const pathname = request.nextUrl.pathname;
  return noRedirectRoute.some((route) => new RegExp(route).test(pathname));
}

function isPublicPage(request: NextRequest): boolean {
  const pathname = request.nextUrl.pathname;
  return publicRoute.some(
    (route) =>
      new RegExp(route).test(pathname) ||
      new RegExp(`/[a-z]{2}${route}`).test(pathname),
  );
}

function isNoNeedProcess(request: NextRequest): boolean {
  const pathname = request.nextUrl.pathname;
  return noNeedProcessRoute.some((route) => new RegExp(route).test(pathname));
}

export default async function middleware(
  req: NextRequest,
  event: NextFetchEvent,
) {
  const pathname = req.nextUrl.pathname;

  // 0. Legacy landings retiradas → vertical RWA canónica (conserva query/UTM).
  const legacy = pathname.startsWith("/api") ? null : legacyRwaRedirect(pathname);
  if (legacy) {
    const target = new URL(legacy.target, req.url);
    req.nextUrl.searchParams.forEach((value, key) => {
      if (!target.searchParams.has(key)) target.searchParams.set(key, value);
    });
    if (!target.searchParams.has("origen")) target.searchParams.set("origen", legacy.originKey);
    return NextResponse.redirect(target, 308);
  }

  // 1. Instant Edge bypass for static and public landing routes (0ms CPU)
  if (
    pathname === "/" ||
    pathname.startsWith("/v2") ||
    pathname.startsWith("/v3") ||
    pathname.startsWith("/institutional-book") ||
    pathname.startsWith("/libros") ||
    isNoNeedProcess(req)
  ) {
    if (pathname === "/") {
      return NextResponse.redirect(new URL("/v3", req.url));
    }
    return NextResponse.next();
  }

  // 2. Check if current path requires skipping middleware
  if (
    pathname.startsWith("/api/auth") ||
    pathname.includes("/api/auth/callback")
  ) {
    return NextResponse.next();
  }

  // Check if the pathname is missing a locale
  const pathnameIsMissingLocale = i18n.locales.every(
    (locale) =>
      !pathname.startsWith(`/${locale}/`) && pathname !== `/${locale}`,
  );

  if (pathnameIsMissingLocale && !isNoRedirect(req)) {
    const locale = getLocale(req);
    return NextResponse.redirect(
      new URL(
        `/${locale}${pathname.startsWith("/") ? "" : "/"}${pathname}`,
        req.url,
      ),
    );
  }

  if (isPublicPage(req)) {
    return NextResponse.next();
  }

  // Cast request to NextRequestWithAuth for NextAuth middleware
  const authRequest = req as NextRequestWithAuth;
  return authMiddleware(authRequest, event);
}

const authMiddleware = withAuth(
  async function middlewares(req: NextRequestWithAuth, _event: NextFetchEvent) {
    const token = await getToken({ req });
    const isAuth = !!token;
    const locale = getLocale(req) ?? i18n.defaultLocale;
    const pathname = req.nextUrl.pathname;

    // Check if current path is login or register
    const isAuthPath =
      pathname.includes("/login") || pathname.includes("/register");

    // If authenticated and trying to access login, redirect appropriately
    if (isAuth && isAuthPath) {
      const callbackUrl = req.nextUrl.searchParams.get("callbackUrl");
      if (callbackUrl) {
        // Handle relative URLs
        if (callbackUrl.startsWith("/")) {
          // Add locale prefix if missing
          if (!/^\[a-z]{2}\//.test(callbackUrl)) {
            return NextResponse.redirect(
              new URL(`/${locale}${callbackUrl}`, req.url),
            );
          }
          return NextResponse.redirect(new URL(callbackUrl, req.url));
        }
        // Handle absolute URLs that match our origin
        try {
          const redirectUrl = new URL(callbackUrl);
          if (redirectUrl.origin === new URL(req.url).origin) {
            return NextResponse.redirect(redirectUrl);
          }
        } catch {
          // Invalid URL, fall through to default redirect
        }
      }
      // Default redirect to localized dashboard
      return NextResponse.redirect(new URL(`/${locale}/dashboard`, req.url));
    }

    // If not authenticated and trying to access protected routes
    if (!isAuth && !isAuthPath) {
      const protectedRoute = protectedRoutes.some((route) =>
        new RegExp(route).test(pathname),
      );

      if (protectedRoute) {
        const from = pathname;
        return NextResponse.redirect(
          new URL(
            `/${locale}/login?callbackUrl=${encodeURIComponent(from)}`,
            req.url,
          ),
        );
      }
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token }) => !!token,
    },
    pages: {
      signIn: "/login",
    },
  },
);

export const config = {
  matcher: [
    "/",
    "/(es|en|zh|ko|ja)/:path*",
    "/api/auth/:path*",
    "/((?!api|_next/static|_next/image|videos|favicon.ico|__next_devtools__).*)",
  ],
};
