import { NextResponse } from "next/server";
import { db } from "@saasfly/db";
import { marketingLeads, nexusCollaborators, projects } from "@saasfly/db/schema";
import { and, eq, isNotNull, lte, notInArray } from "@saasfly/db-core";
import { notifyTenantTelegram, sendTelegramTeamMessage } from "@/lib/nexus/telegram-notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `GET /api/cron/growth-followups` — recordatorio de próximos pasos.
 *
 * Sin esto, el campo "próximo paso" sería decorativo: se define y nadie lo
 * recuerda. Se ejecuta a diario y avisa por Telegram al responsable; si el lead
 * no tiene responsable, avisa al equipo comercial.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (secret && auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const now = new Date();

    const due = await db
      .select({
        id: marketingLeads.id,
        name: marketingLeads.name,
        email: marketingLeads.email,
        nextStep: marketingLeads.nextStep,
        dueAt: marketingLeads.nextStepDueAt,
        crmStage: marketingLeads.crmStage,
        projectId: marketingLeads.projectId,
        ownerCollaboratorId: marketingLeads.ownerCollaboratorId,
        ownerChat: nexusCollaborators.telegramUserId,
        projectSlug: projects.slug,
      })
      .from(marketingLeads)
      .leftJoin(projects, eq(projects.id, marketingLeads.projectId))
      .leftJoin(nexusCollaborators, eq(nexusCollaborators.id, marketingLeads.ownerCollaboratorId))
      .where(
        and(
          eq(marketingLeads.isDeleted, false),
          isNotNull(marketingLeads.nextStepDueAt),
          lte(marketingLeads.nextStepDueAt, now),
          isNotNull(marketingLeads.nextStep),
          notInArray(marketingLeads.crmStage, ["CLOSED_WON", "CLOSED_LOST"]),
        ),
      )
      .limit(50);

    let sent = 0;
    for (const lead of due) {
      const text = [
        "⏰ <b>Próximo paso vencido</b>",
        `${lead.name ?? lead.email ?? "Lead"} · ${lead.projectSlug ?? "—"} · ${lead.crmStage}`,
        lead.nextStep ? `Paso: ${lead.nextStep}` : null,
        lead.dueAt ? `Venció: ${lead.dueAt.toISOString().slice(0, 10)}` : null,
        "Abrir: https://dash.pandoras.finance/growth-os",
      ]
        .filter(Boolean)
        .join("\n");

      if (lead.ownerChat) {
        const ok = await sendTelegramTeamMessage(lead.ownerChat, text);
        if (ok) sent++;
      } else if (lead.projectSlug) {
        // Sin responsable: se avisa al equipo de ESE tenant, no al de Pandora's.
        await notifyTenantTelegram(lead.projectSlug, text, {
          roles: ["SUPER_ADMIN", "ADMIN", "ADMIN_OPERATIONS", "TENANT_ADMIN", "ADMIN_MARKETING"],
        });
      }
    }

    return NextResponse.json({ ok: true, due: due.length, telegramSent: sent });
  } catch (error: any) {
    console.error("[cron/growth-followups] error:", error);
    return NextResponse.json({ ok: false, error: error?.message ?? "error" }, { status: 500 });
  }
}
