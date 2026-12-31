import { db, projects } from '@saasfly/db-core';

/**
 * Preflight de entregables por keyword: antes de que una pieza prometa un
 * regalo, el PDF y la landing `/r/<org>/<code>` deben responder < 400.
 * Lo consume el cron `content-preflight`.
 */

export interface PreflightDeliverableResult {
  org: string;
  code: string;
  pdfUrl: string;
  landingUrl: string;
  pdfStatus: number | null;
  landingStatus: number | null;
  ok: boolean;
}

async function checkUrl(url: string): Promise<number | null> {
  try {
    const signal = AbortSignal.timeout(15000);
    let res = await fetch(url, { method: 'HEAD', redirect: 'follow', cache: 'no-store', signal });
    if (res.status === 405 || res.status === 501 || res.status === 403) {
      res = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        cache: 'no-store',
        headers: { Range: 'bytes=0-1023' },
        signal,
      });
    }
    return res.status;
  } catch {
    return null;
  }
}

export async function preflightDeliverables(orgFilter?: string): Promise<PreflightDeliverableResult[]> {
  const rows = await db
    .select({ slug: projects.slug, extraConfig: projects.extraConfig })
    .from(projects);

  const results: PreflightDeliverableResult[] = [];
  for (const row of rows) {
    const org = String(row.slug || '').trim().toLowerCase();
    if (!org) continue;
    if (orgFilter && org !== orgFilter.trim().toLowerCase()) continue;
    const community = ((row.extraConfig as any)?.community ?? {}) as Record<string, unknown>;
    const deliverables = (community.deliverables ?? {}) as Record<string, any>;
    for (const [rawCode, rawEntry] of Object.entries(deliverables)) {
      const code = String(rawCode || '').trim().toUpperCase();
      const entry = (rawEntry ?? {}) as Record<string, unknown>;
      const pdfUrl = String(entry.pdfUrl ?? entry.url ?? '').trim();
      if (!code || !pdfUrl) continue;
      const slug = String(entry.slug ?? code.toLowerCase()).trim().toLowerCase();
      const landingUrl = `https://dash.pandoras.finance/r/${encodeURIComponent(org)}/${encodeURIComponent(slug)}`;
      const [pdfStatus, landingStatus] = await Promise.all([checkUrl(pdfUrl), checkUrl(landingUrl)]);
      const ok =
        pdfStatus !== null && pdfStatus < 400 && landingStatus !== null && landingStatus < 400;
      results.push({ org, code, pdfUrl, landingUrl, pdfStatus, landingStatus, ok });
    }
  }
  return results;
}
