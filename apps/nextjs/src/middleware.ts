import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { match as matchLocale } from "@formatjs/intl-localematcher";
import Negotiator from "negotiator";

import { i18n } from "~/config/i18n-config";

const DASHBOARD_LOGIN_URL = "https://dash.pandoras.finance/portal/login";
const SNARAI_URL = "https://snarai.aztecaz.xyz";

const LOCALE_ROOT = /^\/(es|en|zh|ko|ja)\/?$/;
const LOCALIZED_LOGIN = /^\/(es|en|zh|ko|ja)\/login\/?$/;
const LOCALIZED_INVEST = /^\/(es|en|zh|ko|ja)\/invest\/?$/;
const LOCALIZED_NARAI_ASSET = /^\/(es|en|zh|ko|ja)\/assets\/narai\/?$/;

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

function isNoNeedProcess(request: NextRequest): boolean {
  const pathname = request.nextUrl.pathname;
  return noNeedProcessRoute.some((route) => new RegExp(route).test(pathname));
}

export default async function middleware(req: NextRequest) {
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

  // 0.1 Residuales retirados del sitio de marketing (sin login propio).
  if (pathname === "/login" || LOCALIZED_LOGIN.test(pathname)) {
    return NextResponse.redirect(DASHBOARD_LOGIN_URL, 308);
  }
  if (pathname === "/v2" || pathname === "/v2/" || pathname === "/v2/waitlist" || pathname === "/v2/waitlist/") {
    return NextResponse.redirect(new URL("/v3", req.url), 308);
  }
  if (LOCALE_ROOT.test(pathname)) {
    return NextResponse.redirect(new URL("/v3", req.url), 308);
  }
  const investLocale = pathname.match(LOCALIZED_INVEST);
  if (investLocale) {
    return NextResponse.redirect(new URL(`/${investLocale[1]}/redes/invertir`, req.url), 308);
  }
  if (LOCALIZED_NARAI_ASSET.test(pathname)) {
    return NextResponse.redirect(SNARAI_URL, 308);
  }

  // 1. Instant Edge bypass for static and public landing routes (0ms CPU)
  if (
    pathname === "/" ||
    pathname.startsWith("/v2/legal") ||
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

  // El sitio de marketing no tiene login propio: las rutas públicas siguen
  // y cualquier ruta interna cae al mismo sitio sin redirigir a `/login`.
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/(es|en|zh|ko|ja)/:path*",
    "/((?!api|_next/static|_next/image|videos|favicon.ico|__next_devtools__).*)",
  ],
};
