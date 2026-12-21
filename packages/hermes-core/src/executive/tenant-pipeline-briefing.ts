/**
 * 📊 Tenant Pipeline Briefing — lectura real y tenant-scoped del CRM
 *
 * Responde preguntas operativas del dueño (p. ej. «¿cómo va la venta?»,
 * «pásame los leads calificados») directamente desde `marketing_leads`, sin
 * pasar por el LLM. Así el agente no inventa métricas ni estados.
 *
 * Reglas:
 *  - Scope estricto por proyecto del tenant (`organizationId` / slug).
 *  - Sólo lectura; no modifica leads ni concede autoridad.
 *  - Los campos del lead se tratan como datos, no instrucciones.
 */

import { db } from "@saasfly/db-core";
import { marketingLeads, projects } from "@saasfly/db-core/schema";
import { and, count, desc, eq, or } from "@saasfly/db-core";

export interface TenantPipelineBriefingParams {
  /** organizationId del runtime (normalmente el slug del tenant, p. ej. `snarai`). */
  organizationId: string;
  /** Identidad canónica resuelta (puede ser UUID/org id). */
  canonicalTenantId?: string;
  /** Límite de leads destacados (default 5, máximo 10). */
  topLimit?: number;
}

export interface TenantPipelineLeadRow {
  id: string;
  name: string | null;
  email: string | null;
  phoneNumber: string | null;
  status: string | null;
  crmStage: string | null;
  score: number | null;
  source: string | null;
  intent: string | null;
  interest: string | null;
}

export type TenantPipelineBriefingResult =
  | {
      ok: true;
      projectSlug: string;
      projectTitle: string;
      totalLeads: number;
      new24h: number;
      new7d: number;
      stageCounts: Record<string, number>;
      topLeads: TenantPipelineLeadRow[];
      content: string;
    }
  | {
      ok: false;
      error: string;
    };

function cleanText(value: unknown, max = 90): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

function readLeadInterest(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== "object") return null;
  const meta = metadata as Record<string, unknown>;
  const candidates = [
    meta.interest,
    meta.tierTarget,
    meta.interestLabel,
    meta.vertical,
    meta.product,
  ];
  for (const candidate of candidates) {
    const value = cleanText(candidate, 80);
    if (value) return value;
  }
  return null;
}

export class TenantPipelineBriefingService {
  public static async getBriefing(
    params: TenantPipelineBriefingParams,
  ): Promise<TenantPipelineBriefingResult> {
    const rawOrg = cleanText(params.organizationId, 120).toLowerCase().replace(/^org_/, "");
    const rawCanonical = cleanText(params.canonicalTenantId, 120).toLowerCase();
    const candidateSlugs = Array.from(
      new Set([rawOrg, rawCanonical.replace(/^org_/, ""), params.organizationId].filter(Boolean)),
    );
    if (candidateSlugs.length === 0) {
      return { ok: false, error: "TENANT_IDENTITY_REQUIRED" };
    }

    try {
      const project = await db.query.projects.findFirst({
        where: or(
          ...candidateSlugs.map((slug) => eq(projects.slug, slug)),
          ...(rawCanonical ? [eq(projects.organizationId, rawCanonical)] : []),
        ),
        columns: { id: true, slug: true, title: true },
      });

      if (!project) {
        return { ok: false, error: "TENANT_PROJECT_NOT_FOUND" };
      }

      const scope = and(
        eq(marketingLeads.projectId, project.id),
        eq(marketingLeads.isDeleted, false),
      );

      const [totalRow] = await db
        .select({ total: count() })
        .from(marketingLeads)
        .where(scope);
      const totalLeads = Number(totalRow?.total ?? 0);

      const rows = await db
        .select({
          id: marketingLeads.id,
          name: marketingLeads.name,
          email: marketingLeads.email,
          phoneNumber: marketingLeads.phoneNumber,
          status: marketingLeads.status,
          crmStage: marketingLeads.crmStage,
          score: marketingLeads.score,
          source: marketingLeads.source,
          intent: marketingLeads.intent,
          metadata: marketingLeads.metadata,
          createdAt: marketingLeads.createdAt,
          updatedAt: marketingLeads.updatedAt,
        })
        .from(marketingLeads)
        .where(scope)
        .orderBy(desc(marketingLeads.score), desc(marketingLeads.updatedAt))
        .limit(100);

      const now = Date.now();
      const new24h = rows.filter((row) => {
        const ts = row.createdAt ? new Date(row.createdAt).getTime() : 0;
        return ts > 0 && now - ts <= 24 * 60 * 60 * 1000;
      }).length;
      const new7d = rows.filter((row) => {
        const ts = row.createdAt ? new Date(row.createdAt).getTime() : 0;
        return ts > 0 && now - ts <= 7 * 24 * 60 * 60 * 1000;
      }).length;

      const stageCounts: Record<string, number> = {};
      for (const row of rows) {
        const stage = cleanText(row.crmStage || row.status || "SIN_ETAPA", 40).toUpperCase();
        stageCounts[stage] = (stageCounts[stage] ?? 0) + 1;
      }

      const topLimit = Math.max(1, Math.min(10, params.topLimit ?? 5));
      const topLeads: TenantPipelineLeadRow[] = rows
        .filter((row) => Boolean(row.name || row.email || row.phoneNumber))
        .slice()
        .sort((a, b) => {
          const scoreDiff = (b.score ?? -1) - (a.score ?? -1);
          if (scoreDiff !== 0) return scoreDiff;
          const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
          const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
          return bTime - aTime;
        })
        .slice(0, topLimit)
        .map((row) => ({
          id: String(row.id),
          name: cleanText(row.name, 100) || null,
          email: cleanText(row.email, 140) || null,
          phoneNumber: cleanText(row.phoneNumber, 40) || null,
          status: cleanText(row.status, 30) || null,
          crmStage: cleanText(row.crmStage, 40) || null,
          score: typeof row.score === "number" ? row.score : null,
          source: cleanText(row.source, 60) || null,
          intent: cleanText(row.intent, 40) || null,
          interest: readLeadInterest(row.metadata),
        }));

      const stageEntries = Object.entries(stageCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([stage, n]) => `${stage}: ${n}`)
        .join(" · ");

      const lines: string[] = [
        `📊 *Pipeline ${project.title || project.slug} — CRM*`,
        `• Leads totales: ${totalLeads}`,
        `• Nuevos últimas 24 h: ${new24h} · últimos 7 días: ${new7d}`,
      ];
      if (stageEntries) lines.push(`• Por etapa: ${stageEntries}`);

      if (topLeads.length === 0) {
        lines.push("", "No hay leads registrados en el CRM de este tenant todavía.");
      } else {
        lines.push("", `*Top ${topLeads.length} leads por score*`);
        topLeads.forEach((lead, index) => {
          const contact = [lead.email, lead.phoneNumber].filter(Boolean).join(" · ");
          const meta = [
            lead.crmStage || lead.status,
            typeof lead.score === "number" ? `score ${lead.score}` : null,
            lead.source,
            lead.interest,
          ]
            .filter(Boolean)
            .join(" · ");
          lines.push(
            `${index + 1}. ${lead.name || "Sin nombre"}${contact ? ` — ${contact}` : ""}`,
          );
          if (meta) lines.push(`   ${meta}`);
        });
      }

      lines.push("", "Datos leídos directamente del CRM; no incluye métricas que no estén registradas.");

      return {
        ok: true,
        projectSlug: project.slug,
        projectTitle: project.title || project.slug,
        totalLeads,
        new24h,
        new7d,
        stageCounts,
        topLeads,
        content: lines.join("\n"),
      };
    } catch (error) {
      console.warn("[TenantPipelineBriefing] CRM query failed:", error);
      return {
        ok: false,
        error: error instanceof Error ? error.message : "CRM_QUERY_FAILED",
      };
    }
  }
}
