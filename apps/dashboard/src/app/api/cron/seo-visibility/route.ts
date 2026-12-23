import crypto from "crypto";
import { NextResponse } from "next/server";
import { db } from "@saasfly/db";
import { seoVisibilitySnapshots } from "@saasfly/db/schema";
import { GeoCitabilityEngine, SeoAuditEngine, SeoContentEngine, SeoSchemaEngine } from "@saasfly/hermes-core";
import {
  buildSeoDigest,
  notifySeoDigest,
  processSeoVisibilityResult,
} from "@/lib/seo/visibility-automation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * `GET /api/cron/seo-visibility` — auditoría semanal SEO / AEO / GEO / AIO.
 *
 * Eficiencia de recursos:
 *  - 1 corrida semanal (lunes) en `apps/dashboard/vercel.json`.
 *  - Sin LLM: motores deterministas de `@saasfly/hermes-core` sobre HTML ya
 *    descargado (una sola petición por página).
 *  - Lista blanca de URLs configurable por `SEO_VISIBILITY_TARGETS` (JSON).
 *    Default: páginas públicas núcleo de Pandora's, S'Narai, Harmony Ark y Ark
 *    (máx. 24 páginas).
 *  - Timeouts de 8s y errores aislados por página: una caída no tumba la corrida.
  *  - Guarda snapshot semanal por organización en `seo_visibility_snapshots`
 *    (uso interno; nunca se expone al tenant).
 */

const FETCH_TIMEOUT_MS = 8000;
const MAX_PAGES = 24;

interface VisibilityTarget {
  organizationSlug: string;
  urls: string[];
  geoUrl?: string;
}

const DEFAULT_TARGETS: VisibilityTarget[] = [
  {
    organizationSlug: "pandoras",
    urls: [
      "https://pandoras.finance/v3",
      "https://pandoras.finance/es/redes",
      "https://pandoras.finance/es/redes/proyectos",
      "https://pandoras.finance/es/redes/invertir",
      "https://pandoras.finance/es/hermes",
      "https://pandoras.finance/es/growth",
      "https://pandoras.finance/es/rwa",
      "https://dash.pandoras.finance/pricing",
    ],
    geoUrl: "https://pandoras.finance/v3",
  },
  {
    organizationSlug: "snarai",
    urls: [
      "https://snarai.aztecaz.xyz/",
      "https://snarai.aztecaz.xyz/campaign",
      "https://snarai.aztecaz.xyz/gestores",
    ],
    geoUrl: "https://snarai.aztecaz.xyz/",
  },
  {
    organizationSlug: "harmony",
    urls: [
      "https://harmonyearth.me/es",
      "https://harmonyearth.me/en",
      "https://harmonyearth.me/es/adoptar",
      "https://harmonyearth.me/en/adoptar",
      "https://harmonyearth.me/es/adopta",
      "https://harmonyearth.me/en/adopta",
    ],
    geoUrl: "https://harmonyearth.me/es",
  },
  {
    organizationSlug: "ark",
    urls: [
      "https://api.harmonyearth.me/bienestar",
      "https://api.harmonyearth.me/updates",
      "https://api.harmonyearth.me/r",
      "https://api.harmonyearth.me/r/adopt",
      "https://api.harmonyearth.me/r/adopta",
      "https://api.harmonyearth.me/waitlist?lang=en",
    ],
    geoUrl: "https://api.harmonyearth.me/bienestar",
  },
];

function resolveTargets(): VisibilityTarget[] {
  const raw = process.env.SEO_VISIBILITY_TARGETS?.trim();
  if (!raw) return DEFAULT_TARGETS;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) throw new Error("expected array");
    const targets: VisibilityTarget[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const obj = item as Record<string, unknown>;
      const slug = typeof obj.organizationSlug === "string" ? obj.organizationSlug.trim().toLowerCase() : "";
      const urls = Array.isArray(obj.urls)
        ? obj.urls.filter((u): u is string => typeof u === "string" && /^https?:\/\//i.test(u)).slice(0, MAX_PAGES)
        : [];
      if (!slug || urls.length === 0) continue;
      targets.push({
        organizationSlug: slug,
        urls,
        geoUrl: typeof obj.geoUrl === "string" && /^https?:\/\//i.test(obj.geoUrl) ? obj.geoUrl : urls[0],
      });
    }
    if (targets.length > 0) return targets;
    console.warn("[cron/seo-visibility] SEO_VISIBILITY_TARGETS vacío o inválido; usando defaults.");
  } catch (error) {
    console.warn(
      "[cron/seo-visibility] SEO_VISIBILITY_TARGETS inválido; usando defaults:",
      error instanceof Error ? error.message : error,
    );
  }
  return DEFAULT_TARGETS;
}

function isoWeekKey(date: Date): string {
  const tmp = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

async function fetchText(url: string): Promise<{ ok: boolean; status: number; text: string; error?: string }> {
  try {
    const res = await fetch(url, {
      redirect: "follow",
      cache: "no-store",
      headers: {
        "User-Agent": "Pandora's Visibility Audit (+https://pandoras.finance)",
        Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    const text = await res.text();
    return { ok: res.ok, status: res.status, text: text.slice(0, 400_000) };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      text: "",
      error: error instanceof Error ? error.message : "FETCH_ERROR",
    };
  }
}

interface PageAudit {
  url: string;
  ok: boolean;
  status: number;
  error?: string;
  healthScore?: number;
  title?: string;
  h1Count?: number;
  h2Count?: number;
  wordCount?: number;
  issues?: Array<{ severity: string; code: string; field: string; message: string }>;
  recommendations?: string[];
  schemasFound?: string[];
  hasFaqSchema?: boolean;
  hasOrganizationSchema?: boolean;
  hasRealEstateSchema?: boolean;
  contentGaps?: string[];
  tenantId?: string;
  schemaValidationErrors?: string[];
  schemaPolicyWarnings?: string[];
  missingEntities?: string[];
  missingTriples?: string[];
  sensitiveTermsFound?: string[];
}

async function auditPage(url: string, tenantId?: string): Promise<PageAudit> {
  const fetched = await fetchText(url);
  if (!fetched.ok) {
    return { url, ok: false, status: fetched.status, error: fetched.error ?? `HTTP_${fetched.status}` };
  }
  try {
    const [audit, schema, content] = await Promise.all([
      SeoAuditEngine.analyze({ url, html: fetched.text }),
      SeoSchemaEngine.analyze({ url, html: fetched.text, tenantId }),
      SeoContentEngine.analyze({ url, html: fetched.text, tenantId }),
    ]);
    return {
      url,
      ok: true,
      status: fetched.status,
      healthScore: audit.healthScore,
      title: audit.title,
      h1Count: audit.metrics.h1Count,
      h2Count: audit.metrics.h2Count,
      wordCount: content.wordCount,
      issues: audit.issues.map((issue) => ({
        severity: issue.severity,
        code: issue.code,
        field: issue.field,
        message: issue.message,
      })),
      recommendations: [...audit.recommendations, ...content.recommendations].slice(0, 12),
      schemasFound: schema.schemasFound,
      hasFaqSchema: schema.hasFaqSchema,
      hasOrganizationSchema: schema.hasOrganizationSchema,
      hasRealEstateSchema: schema.hasRealEstateSchema,
      contentGaps: content.contentGaps.slice(0, 8),
      tenantId: schema.tenantId ?? content.tenantId ?? tenantId,
      schemaValidationErrors: schema.validationErrors.slice(0, 8),
      schemaPolicyWarnings: schema.policyWarnings?.slice(0, 8),
      missingEntities: content.missingEntities?.slice(0, 12),
      missingTriples: content.missingTriples?.slice(0, 8),
      sensitiveTermsFound: content.sensitiveTermsFound?.slice(0, 12),
    };
  } catch (error) {
    return {
      url,
      ok: false,
      status: fetched.status,
      error: error instanceof Error ? error.message : "AUDIT_ERROR",
    };
  }
}

async function auditGeo(target: VisibilityTarget): Promise<Record<string, unknown> | null> {
  const url = target.geoUrl ?? target.urls[0];
  if (!url) return null;
  const origin = new URL(url).origin;
  const [page, robots, llms] = await Promise.all([
    fetchText(url),
    fetchText(`${origin}/robots.txt`),
    fetchText(`${origin}/llms.txt`),
  ]);
  if (!page.ok) {
    return { url, error: page.error ?? `HTTP_${page.status}` };
  }
  // Un 200 con HTML (catch-all de la SPA) no es un llms.txt válido.
  const llmsLooksLikeText =
    llms.ok && llms.text.trim().length > 0 && !/^\s*<(!doctype|html)\b/i.test(llms.text);
  try {
    const report = await GeoCitabilityEngine.analyze({
      url,
      htmlContent: page.text,
      robotsTxtContent: robots.ok ? robots.text : "",
      llmsTxtContent: llmsLooksLikeText ? llms.text : "",
      tenantId: target.organizationSlug,
    });
    return {
      url,
      tenantId: report.tenantId,
      citabilityScore: report.citabilityScore,
      aiRobotsScore: report.aiRobotsPolicy.score,
      allAiBotsBlocked: report.aiRobotsPolicy.allAiBotsBlocked,
      llmsTxtPresent: report.llmsTxtStatus.present,
      atomicFactsCount: report.atomicFactsCount,
      entityConsistencyScore: report.entityConsistencyScore,
      recommendations: report.recommendations.slice(0, 8),
      sensitiveTermsFound: report.sensitiveTermsFound?.slice(0, 12),
    };
  } catch (error) {
    return {
      url,
      error: error instanceof Error ? error.message : "GEO_ERROR",
    };
  }
}

function summarize(pages: PageAudit[], geo: Record<string, unknown> | null) {
  const okPages = pages.filter((p) => p.ok);
  const failedPages = pages.filter((p) => !p.ok);
  const allIssues = pages.flatMap((p) => p.issues ?? []);
  const average = (values: number[]) =>
    values.length === 0 ? null : Math.round(values.reduce((a, b) => a + b, 0) / values.length);
  return {
    pagesTotal: pages.length,
    pagesOk: okPages.length,
    pagesFailed: failedPages.length,
    failedUrls: failedPages.map((p) => ({ url: p.url, status: p.status, error: p.error ?? null })),
    criticalIssues: allIssues.filter((i) => i.severity === "CRITICAL").length,
    warnings: allIssues.filter((i) => i.severity === "WARNING").length,
    averageHealthScore: average(okPages.map((p) => p.healthScore ?? 0)),
    pagesWithoutH1: okPages.filter((p) => (p.h1Count ?? 0) === 0).map((p) => p.url),
    pagesWithoutFaqSchema: okPages.filter((p) => !p.hasFaqSchema).map((p) => p.url),
    pagesWithoutOrganizationSchema: okPages.filter((p) => !p.hasOrganizationSchema).map((p) => p.url),
    pagesWithSchemaPolicyErrors: okPages
      .filter((p) => (p.schemaValidationErrors?.length ?? 0) > 0)
      .map((p) => ({ url: p.url, errors: p.schemaValidationErrors })),
    pagesWithSensitiveTerms: okPages
      .filter((p) => (p.sensitiveTermsFound?.length ?? 0) > 0)
      .map((p) => ({ url: p.url, terms: p.sensitiveTermsFound })),
    geo: geo && typeof geo.citabilityScore === "number"
      ? {
          citabilityScore: geo.citabilityScore,
          aiRobotsScore: geo.aiRobotsScore ?? null,
          llmsTxtPresent: geo.llmsTxtPresent ?? null,
        }
      : null,
  };
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (process.env.NODE_ENV === "production" && (!secret || authHeader !== `Bearer ${secret}`)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const runKey = isoWeekKey(new Date());
  const targets = resolveTargets().slice(0, 6);

  let budget = MAX_PAGES;
  const outputs: Array<{
    organizationSlug: string;
    runKey: string;
    summary: unknown;
    pages: PageAudit[];
    automation: { alerts: string[]; tasksCreated: number; previousHealth: number | null; healthDrop: number | null; digestSent: number };
  }> = [];

  try {
    for (const target of targets) {
      if (budget <= 0) break;
      const urls = target.urls.slice(0, budget);
      budget -= urls.length;

      // Las páginas y el bloque GEO de cada organización se auditan en
      // paralelo: una sola corrida semanal cubre las 4 organizaciones sin
      // acercarse al límite de 60 s.
      const [pages, geo] = await Promise.all([
        Promise.all(urls.map((url) => auditPage(url, target.organizationSlug))),
        auditGeo({ ...target, urls }),
      ]);
      const summary = summarize(pages, geo);
      const results = { runKey, generatedAt: new Date().toISOString(), pages, geo };

      await db
        .insert(seoVisibilitySnapshots)
        .values({
          id: `seo_${crypto.randomUUID()}`,
          organizationSlug: target.organizationSlug,
          runKey,
          summary,
          results,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [seoVisibilitySnapshots.organizationSlug, seoVisibilitySnapshots.runKey],
          set: { summary, results, updatedAt: new Date() },
        });

      let automation: { alerts: string[]; tasksCreated: number; previousHealth: number | null; healthDrop: number | null } = {
        alerts: [],
        tasksCreated: 0,
        previousHealth: null,
        healthDrop: null,
      };
      let digestSent = 0;
      try {
        automation = await processSeoVisibilityResult({
          organizationSlug: target.organizationSlug,
          runKey,
          summary: summary as Record<string, any>,
          pages: pages as any[],
        });
        if (automation.alerts.length > 0 || automation.tasksCreated > 0) {
          const digest = buildSeoDigest({
            organizationSlug: target.organizationSlug,
            runKey,
            summary: summary as Record<string, any>,
            alerts: automation.alerts,
            tasksCreated: automation.tasksCreated,
          });
          digestSent = await notifySeoDigest(target.organizationSlug, digest);
        }
      } catch (autoErr) {
        console.error(
          `[cron/seo-visibility] automatización falló (${target.organizationSlug}):`,
          autoErr instanceof Error ? autoErr.message : autoErr,
        );
      }

      outputs.push({
        organizationSlug: target.organizationSlug,
        runKey,
        summary,
        pages,
        automation: { ...automation, digestSent },
      });
    }

    return NextResponse.json({ ok: true, runKey, organizations: outputs });
  } catch (error) {
    console.error("[cron/seo-visibility] error:", error instanceof Error ? error.message : error);
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Internal error" },
      { status: 500 },
    );
  }
}
