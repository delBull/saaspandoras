import { NextResponse, type NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Propiedad de dominio verificada en Search Console (`sc-domain:pandoras.finance`);
// cubre pandoras.finance, dash y blog. Las propiedades URL-prefix no están verificadas.
const DEFAULT_SITES = [
  { site: "sc-domain:pandoras.finance", sitemap: "https://pandoras.finance/sitemap.xml" },
  { site: "sc-domain:pandoras.finance", sitemap: "https://dash.pandoras.finance/sitemap.xml" },
  { site: "sc-domain:pandoras.finance", sitemap: "https://blog.pandoras.finance/sitemap.xml" },
];

interface GscSite {
  site: string;
  sitemap: string;
}

function parseSites(): GscSite[] {
  const raw = process.env.GSC_SITEMAP_SITES?.trim();
  if (!raw) return DEFAULT_SITES;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return DEFAULT_SITES;
    const sites = parsed
      .map((item) => {
        const obj = item as Record<string, unknown>;
        const site = typeof obj.site === "string" ? obj.site.trim() : "";
        const sitemap = typeof obj.sitemap === "string" ? obj.sitemap.trim() : "";
        return site && sitemap ? { site, sitemap } : null;
      })
      .filter((x): x is GscSite => Boolean(x));
    return sites.length ? sites : DEFAULT_SITES;
  } catch {
    return DEFAULT_SITES;
  }
}

async function getAccessToken(): Promise<{ token: string | null; error?: string }> {
  const clientId = process.env.GSC_CLIENT_ID?.trim();
  const clientSecret = process.env.GSC_CLIENT_SECRET?.trim();
  const refreshToken = process.env.GSC_REFRESH_TOKEN?.trim();
  if (!clientId || !clientSecret || !refreshToken) {
    return { token: null, error: "NOT_CONFIGURED: faltan GSC_CLIENT_ID/GSC_CLIENT_SECRET/GSC_REFRESH_TOKEN (scope webmasters)" };
  }
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
    signal: AbortSignal.timeout(15000),
  });
  const payload = (await res.json().catch(() => ({}))) as { access_token?: string; error?: string; error_description?: string };
  if (!res.ok || !payload.access_token) {
    return { token: null, error: `GSC_TOKEN_${res.status}: ${payload.error_description ?? payload.error ?? "error"}`.slice(0, 200) };
  }
  return { token: payload.access_token };
}

/**
 * GET/POST /api/cron/seo-gsc?key=...
 * Envía los sitemaps configurados a Google Search Console.
 * Si faltan credenciales OAuth con scope `webmasters`, devuelve NOT_CONFIGURED
 * y no marca éxito. No modifica páginas ni schema.
 */
async function handle(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const bootstrap = process.env.X_BOOTSTRAP_KEY ?? "";
  const header = req.headers.get("authorization") ?? "";
  const key = req.nextUrl.searchParams.get("key") ?? "";
  const authorized = (secret && (header === `Bearer ${secret}` || key === secret)) || (bootstrap && key === bootstrap);
  if (!authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const access = await getAccessToken();
  if (!access.token) {
    return NextResponse.json({ ok: false, error: access.error ?? "NOT_CONFIGURED" }, { status: 503 });
  }
  const sites = parseSites();
  const results: Array<{ site: string; sitemap: string; ok: boolean; status: number; error?: string }> = [];
  for (const entry of sites) {
    try {
      const url =
        `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(entry.site)}/sitemaps/${encodeURIComponent(entry.sitemap)}`;
      const res = await fetch(url, {
        method: "PUT",
        headers: { Authorization: `Bearer ${access.token}`, "Content-Type": "application/json", "Content-Length": "0" },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        const detail = (await res.text().catch(() => "")).slice(0, 160);
        results.push({ site: entry.site, sitemap: entry.sitemap, ok: false, status: res.status, error: detail });
      } else {
        results.push({ site: entry.site, sitemap: entry.sitemap, ok: true, status: res.status });
      }
    } catch (error) {
      results.push({ site: entry.site, sitemap: entry.sitemap, ok: false, status: 0, error: error instanceof Error ? error.message.slice(0, 160) : "error" });
    }
  }
  return NextResponse.json({ ok: results.every((r) => r.ok), results });
}

export const GET = handle;
export const POST = handle;
