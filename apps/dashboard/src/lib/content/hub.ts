import postgres from 'postgres';
import { readDeliverables, type DeliverableConfig } from './deliverables';

/**
 * Datos de sólo lectura para el Content Hub del portal.
 * No abre un cliente persistente: cada llamada abre y cierra su conexión
 * (las páginas server components se renderizan dinámicamente).
 */
function sql() {
  const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) throw new Error('NOT_CONFIGURED: falta DATABASE_URL');
  const isLocal = /localhost|127\.0\.0\.1/.test(url);
  return postgres(url, { ssl: isLocal ? false : 'require', max: 1, idle_timeout: 10, onnotice: () => undefined });
}

export interface TenantCommunityConfig {
  keywords: Record<string, string>;
  deliverables: Record<string, DeliverableConfig>;
  error: string | null;
}

export async function getTenantCommunityConfig(org: string): Promise<TenantCommunityConfig> {
  const db = sql();
  try {
    const rows = await db<Array<{ community: unknown }>>`
      select extra_config -> 'community' as community
        from projects
       where slug = ${org}
       limit 1
    `;
    const community = rows[0]?.community;
    const record =
      community && typeof community === 'object' && !Array.isArray(community)
        ? (community as Record<string, unknown>)
        : {};
    const rawKeywords = record.keywords;
    const keywords: Record<string, string> = {};
    if (rawKeywords && typeof rawKeywords === 'object' && !Array.isArray(rawKeywords)) {
      for (const [key, value] of Object.entries(rawKeywords as Record<string, unknown>)) {
        if (typeof value === 'string' && value.trim()) keywords[key] = value.trim();
      }
    }
    return { keywords, deliverables: readDeliverables(community), error: null };
  } catch (error) {
    return {
      keywords: {},
      deliverables: {},
      error: error instanceof Error ? error.message : 'UNAVAILABLE',
    };
  } finally {
    await db.end({ timeout: 5 });
  }
}

export interface SeoSnapshot {
  id: string;
  runKey: string;
  summary: Record<string, unknown>;
  results: Record<string, unknown> | unknown[];
  updatedAt: string;
}

export async function getSeoSnapshots(
  org: string,
  limit = 6,
): Promise<{ rows: SeoSnapshot[]; error: string | null }> {
  const db = sql();
  try {
    const rows = await db<Array<{
      id: string;
      run_key: string;
      summary: unknown;
      results: unknown;
      updated_at: string | Date;
    }>>`
      select id, run_key, summary, results, updated_at
        from seo_visibility_snapshots
       where organization_slug = ${org}
       order by updated_at desc
       limit ${limit}
    `;
    return {
      rows: rows.map((row) => ({
        id: String(row.id),
        runKey: String(row.run_key),
        summary:
          row.summary && typeof row.summary === 'object' && !Array.isArray(row.summary)
            ? (row.summary as Record<string, unknown>)
            : {},
        results:
          row.results && typeof row.results === 'object'
            ? (row.results as Record<string, unknown> | unknown[])
            : {},
        updatedAt: new Date(row.updated_at).toISOString(),
      })),
      error: null,
    };
  } catch (error) {
    return { rows: [], error: error instanceof Error ? error.message : 'UNAVAILABLE' };
  } finally {
    await db.end({ timeout: 5 });
  }
}

export interface HubOrgOption {
  slug: string;
  title: string;
  status: string;
}

/** Organizaciones reales para selectores de admin (nunca una lista fija). */
export async function listHubOrgs(): Promise<HubOrgOption[]> {
  const db = sql();
  try {
    const rows = await db<Array<{ slug: string; title: string | null; status: string | null }>>`
      select slug, title, status from projects order by slug
    `;
    return rows
      .filter((row) => Boolean(row.slug))
      .map((row) => ({
        slug: String(row.slug),
        title: String(row.title || row.slug),
        status: String(row.status || ''),
      }));
  } catch {
    return [];
  } finally {
    await db.end({ timeout: 5 });
  }
}
