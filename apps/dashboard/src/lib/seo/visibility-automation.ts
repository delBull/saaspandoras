import postgres from "postgres";

/**
 * Automatización SEO/AEO/GEO:
 *  - digest/alertas por organización cuando hay críticos, términos sensibles,
 *    errores de política de schema, páginas fallidas o caída de salud;
 *  - creación idempotente de `nexus_tasks` para issues CRITICAL;
 *  - registro real de citas/Query Fan-Outs en `seo_ai_citations` (sin inventar
 *    consultas ni resultados: sólo se registran capturas reales).
 *
 * Los cambios de HTML/schema NO se automatizan: el motor recomienda y una
 * persona aprueba.
 */

let client: ReturnType<typeof postgres> | null = null;
function sql() {
  if (!client) {
    const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
    if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
    client = postgres(url, { ssl: "require", max: 2, idle_timeout: 20, onnotice: () => undefined });
  }
  return client;
}

export interface SeoAutomationInput {
  organizationSlug: string;
  runKey: string;
  summary: Record<string, any>;
  pages: Array<{
    url: string;
    ok: boolean;
    status?: number;
    healthScore?: number;
    issues?: Array<{ severity: string; code: string; field: string; message: string }>;
    sensitiveTermsFound?: string[];
    schemaValidationErrors?: string[];
    missingEntities?: string[];
    missingTriples?: string[];
    recommendations?: string[];
  }>;
}

export interface SeoAutomationResult {
  alerts: string[];
  tasksCreated: number;
  previousHealth: number | null;
  healthDrop: number | null;
}

async function ensureAutomationSchema() {
  await sql()`
    create table if not exists seo_ai_citations (
      id uuid primary key default gen_random_uuid(),
      organization_slug text not null,
      query text not null,
      engine text not null,
      cited_url text,
      cited boolean not null default false,
      evidence_url text,
      notes text,
      captured_by text,
      captured_at timestamptz not null default now(),
      created_at timestamptz not null default now()
    )
  `;
  await sql()`create index if not exists seo_ai_citations_org_idx on seo_ai_citations (organization_slug, captured_at desc)`;
}

export async function ensureSeoAiCitationsSchema() {
  await ensureAutomationSchema();
}

export async function recordSeoAiCitation(input: {
  organizationSlug: string;
  query: string;
  engine: string;
  citedUrl?: string | null;
  cited: boolean;
  evidenceUrl?: string | null;
  notes?: string | null;
  capturedBy?: string | null;
}) {
  await ensureAutomationSchema();
  const rows = await sql()<any[]>`
    insert into seo_ai_citations
      (organization_slug, query, engine, cited_url, cited, evidence_url, notes, captured_by)
    values
      (${input.organizationSlug}, ${input.query}, ${input.engine}, ${input.citedUrl ?? null},
       ${input.cited}, ${input.evidenceUrl ?? null}, ${input.notes ?? null}, ${input.capturedBy ?? null})
    returning *
  `;
  return rows[0];
}

export async function listSeoAiCitations(organizationSlug: string, limit = 50) {
  await ensureAutomationSchema();
  return sql()<any[]>`
    select * from seo_ai_citations
    where organization_slug = ${organizationSlug}
    order by captured_at desc limit ${Math.min(200, Math.max(1, limit))}
  `;
}

/**
 * Procesa un snapshot recién guardado: compara con el anterior, crea tareas
 * críticas y devuelve el digest para notificar al equipo/tenant.
 */
export async function processSeoVisibilityResult(input: SeoAutomationInput): Promise<SeoAutomationResult> {
  await ensureAutomationSchema();
  const db = sql();
  const previousRows = await db<any[]>`
    select summary from seo_visibility_snapshots
    where organization_slug = ${input.organizationSlug}
      and run_key <> ${input.runKey}
    order by updated_at desc limit 1
  `;
  const previousHealth =
    typeof previousRows[0]?.summary?.averageHealthScore === "number"
      ? Number(previousRows[0].summary.averageHealthScore)
      : null;
  const currentHealth =
    typeof input.summary.averageHealthScore === "number" ? Number(input.summary.averageHealthScore) : null;
  const healthDrop =
    previousHealth !== null && currentHealth !== null ? previousHealth - currentHealth : null;

  const alerts: string[] = [];
  const criticalPages = input.pages.filter((p) =>
    (p.issues ?? []).some((issue) => String(issue.severity).toUpperCase() === "CRITICAL"),
  );
  const sensitivePages = input.pages.filter((p) => (p.sensitiveTermsFound?.length ?? 0) > 0);
  const schemaErrorPages = input.pages.filter((p) => (p.schemaValidationErrors?.length ?? 0) > 0);
  const failedPages = input.pages.filter((p) => !p.ok);

  if (Number(input.summary.criticalIssues ?? 0) > 0) alerts.push(`${input.summary.criticalIssues} issue(s) crítico(s)`);
  if (sensitivePages.length) alerts.push(`${sensitivePages.length} página(s) con términos sensibles`);
  if (schemaErrorPages.length) alerts.push(`${schemaErrorPages.length} página(s) con errores de schema`);
  if (failedPages.length) alerts.push(`${failedPages.length} página(s) fallida(s)`);
  if (healthDrop !== null && healthDrop >= 10) alerts.push(`salud bajó ${healthDrop} puntos (${previousHealth} → ${currentHealth})`);

  let tasksCreated = 0;
  if (criticalPages.length) {
    const adminRows = await db<Array<{ id: number }>>`
      select id from nexus_collaborators
      where status = 'ACTIVE' and role in ('SUPER_ADMIN','ADMIN','ADMIN_OPERATIONS')
      order by case role when 'SUPER_ADMIN' then 0 else 1 end, id
      limit 1
    `;
    const createdBy = adminRows[0]?.id ?? null;
    if (!createdBy) {
      console.warn("[seo-automation] sin colaborador admin para crear nexus_tasks");
    } else {
      for (const page of criticalPages.slice(0, 12)) {
        const critical = (page.issues ?? []).filter((i) => String(i.severity).toUpperCase() === "CRITICAL");
        const sourceRef = `seo:${input.organizationSlug}:${input.runKey}:${page.url}`;
        const exists = await db`select 1 from nexus_tasks where source_ref = ${sourceRef} limit 1`;
        if (exists.length) continue;
        const title = `SEO crítico · ${input.organizationSlug} · ${page.url}`.slice(0, 200);
        const description = [
          `Run ${input.runKey} · salud ${page.healthScore ?? "—"}`,
          ...critical.map((issue) => `${issue.code}: ${issue.message}`),
          ...(page.recommendations ?? []).slice(0, 3),
        ].join("\n").slice(0, 2000);
        await db`
          insert into nexus_tasks (canonical_org_id, title, description, priority, visibility, category, created_by, source_ref)
          values (${input.organizationSlug}, ${title}, ${description}, 'HIGH', 'TEAM_VISIBLE', 'MARKETING', ${createdBy}, ${sourceRef})
        `;
        tasksCreated += 1;
      }
    }
  }

  return { alerts, tasksCreated, previousHealth, healthDrop };
}

export function buildSeoDigest(input: {
  organizationSlug: string;
  runKey: string;
  summary: Record<string, any>;
  alerts: string[];
  tasksCreated: number;
}): string {
  const lines = [
    `SEO/AEO/GEO · ${input.organizationSlug} · ${input.runKey}`,
    `Páginas OK: ${input.summary.pagesOk ?? 0}/${input.summary.pagesTotal ?? 0} · salud ${input.summary.averageHealthScore ?? "—"} · críticos ${input.summary.criticalIssues ?? 0} · warnings ${input.summary.warnings ?? 0}`,
    `GEO citabilidad: ${input.summary.geo?.citabilityScore ?? "—"}`,
  ];
  if (input.alerts.length) lines.push(`Alertas: ${input.alerts.join(" · ")}`);
  if (input.tasksCreated) lines.push(`Tareas creadas en Nexus: ${input.tasksCreated}`);
  lines.push("Los cambios de HTML/schema requieren aprobación humana.");
  return lines.join("\n");
}

/**
 * Envía el digest sólo si hay algo que revisar. No convierte un fallo de
 * proveedor en éxito: devuelve cuántos canales entregaron.
 */
export async function notifySeoDigest(orgSlug: string, text: string): Promise<number> {
  if (!orgSlug || !text) return 0;
  try {
    if (orgSlug === "pandoras") {
      const { notifyTeamTelegram } = await import("@/lib/nexus/telegram-notify");
      return await notifyTeamTelegram(`<b>SEO / AEO / GEO</b>\n${text}`);
    }
    const { notifyTenantTelegram } = await import("@/lib/nexus/telegram-notify");
    return await notifyTenantTelegram(orgSlug, `<b>SEO / AEO / GEO</b>\n${text}`);
  } catch (error) {
    console.warn("[seo-automation] no se pudo notificar digest:", error instanceof Error ? error.message : error);
    return 0;
  }
}
