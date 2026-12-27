import { db } from "@saasfly/db-core";
import { projects } from "@saasfly/db-core";
import { eq } from "@saasfly/db-core";

/** `AÑO` → `ANO`, `hoja` → `HOJA`. Igual que el normalizador del webhook. */
function normalizeKeyword(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();
}

/**
 * Entregables públicos de S'Narai (D1–D8) y su resolución por keyword/slug.
 *
 * La fuente de verdad en runtime es
 * `projects.extra_config.community.deliverables`, escrita por el seed/config.
 * Este módulo sólo valida URLs http(s) y normaliza la búsqueda.
 */
export interface DeliverableConfig {
  code: string;
  title: string;
  slug: string;
  keyword: string;
  summary: string;
  bullets: string[];
  pdfUrl: string;
  /** Página externa opcional (p. ej. pandoras.finance) para extender el embudo. */
  landingUrl: string | null;
}

function asRecord(value: unknown): Record<string, any> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, any>)
    : {};
}

function safeHttpUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!/^https?:\/\/\S+$/i.test(trimmed)) return null;
  return trimmed;
}

export function readDeliverables(community: unknown): Record<string, DeliverableConfig> {
  const source = asRecord(asRecord(community).deliverables);
  const result: Record<string, DeliverableConfig> = {};
  for (const [rawCode, rawEntry] of Object.entries(source)) {
    const code = String(rawCode || "").trim().toUpperCase();
    const entry = asRecord(rawEntry);
    const pdfUrl = safeHttpUrl(entry.pdfUrl ?? entry.url);
    if (!code || !pdfUrl) continue;
    result[code] = {
      code,
      title: typeof entry.title === "string" && entry.title.trim() ? entry.title.trim() : code,
      slug: typeof entry.slug === "string" && entry.slug.trim() ? entry.slug.trim() : code.toLowerCase(),
      keyword: typeof entry.keyword === "string" && entry.keyword.trim() ? entry.keyword.trim() : code,
      summary: typeof entry.summary === "string" ? entry.summary.trim() : "",
      bullets: Array.isArray(entry.bullets)
        ? entry.bullets.filter((item: unknown): item is string => typeof item === "string" && item.trim().length > 0)
        : [],
      pdfUrl,
      landingUrl: safeHttpUrl(entry.landingUrl),
    };
  }
  return result;
}

export async function getTenantDeliverables(
  tenantSlug: string,
): Promise<Record<string, DeliverableConfig>> {
  const slug = String(tenantSlug || "").trim().toLowerCase();
  if (!slug) return {};
  const [row] = await db
    .select({ extraConfig: projects.extraConfig })
    .from(projects)
    .where(eq(projects.slug, slug))
    .limit(1);
  const community = asRecord(row?.extraConfig).community;
  return readDeliverables(community);
}

export function findDeliverable(
  deliverables: Record<string, DeliverableConfig>,
  param: string | null | undefined,
): DeliverableConfig | null {
  let raw = "";
  try {
    raw = decodeURIComponent(String(param || "")).trim();
  } catch {
    return null;
  }
  if (!raw) return null;
  const normalized = normalizeKeyword(raw);
  for (const deliverable of Object.values(deliverables)) {
    if (
      normalizeKeyword(deliverable.code) === normalized ||
      normalizeKeyword(deliverable.slug) === normalized ||
      normalizeKeyword(deliverable.keyword) === normalized
    ) {
      return deliverable;
    }
  }
  return null;
}
