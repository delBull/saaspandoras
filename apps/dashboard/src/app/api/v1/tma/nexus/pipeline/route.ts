import { NextResponse } from "next/server";
import { db } from "@saasfly/db";
import { marketingLeads, projects } from "@saasfly/db/schema";
import { and, desc, eq, notInArray } from "@saasfly/db-core";
import { getNexusAuthContext } from "@saasfly/shared";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `GET /api/v1/tma/nexus/pipeline`
 *
 * Pipeline mínimo para el móvil: los prospectos abiertos del tenant, con su
 * próximo paso. Es lo que Pablo necesita ver entre reuniones, no un tablero
 * completo.
 */
export async function GET(req: Request) {
  try {
    const auth = await getNexusAuthContext(new Headers(req.headers));
    if (!auth.isAuthenticated) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Fail-closed: sin tenant resuelto no se devuelve el pipeline de otro.
    const orgSlug = (auth.canonicalOrgId ?? "").replace(/^org_/, "");
    if (!orgSlug) return NextResponse.json({ ok: true, leads: [], dueToday: 0 });

    const [project] = await db
      .select({ id: projects.id, slug: projects.slug })
      .from(projects)
      .where(eq(projects.slug, orgSlug))
      .limit(1);

    if (!project) return NextResponse.json({ ok: true, leads: [], dueToday: 0 });

    const leads = await db
      .select({
        id: marketingLeads.id,
        name: marketingLeads.name,
        email: marketingLeads.email,
        phone: marketingLeads.phoneNumber,
        stage: marketingLeads.crmStage,
        score: marketingLeads.score,
        consent: marketingLeads.consent,
        nextStep: marketingLeads.nextStep,
        nextStepDueAt: marketingLeads.nextStepDueAt,
        source: marketingLeads.source,
      })
      .from(marketingLeads)
      .where(
        and(
          eq(marketingLeads.projectId, project.id),
          eq(marketingLeads.isDeleted, false),
          notInArray(marketingLeads.crmStage, ["CLOSED_WON", "CLOSED_LOST"]),
        ),
      )
      .orderBy(desc(marketingLeads.score), desc(marketingLeads.createdAt))
      .limit(20);

    const now = Date.now();
    const dueToday = leads.filter(
      (lead) => lead.nextStepDueAt && lead.nextStepDueAt.getTime() <= now,
    ).length;

    return NextResponse.json({ ok: true, tenant: project.slug, dueToday, leads });
  } catch (error: any) {
    console.error("[tma/pipeline] error:", error);
    return NextResponse.json({ ok: false, error: "error" }, { status: 500 });
  }
}
