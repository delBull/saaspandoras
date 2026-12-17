import { NextResponse } from "next/server";
import { db } from "@saasfly/db";
import { marketingLeads, marketingLeadEvents, nexusCollaborators, projects } from "@saasfly/db/schema";
import { and, eq, inArray, isNotNull, lte, notInArray } from "@saasfly/db-core";
import { notifyTeamTelegram, sendTelegramTeamMessage } from "@/lib/nexus/telegram-notify";
import { followupDayKey, followupMarkerHash } from "@/lib/marketing/followup-marker";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `GET /api/cron/growth-followups` — recordatorio de próximos pasos.
 *
 * Sin esto, el campo "próximo paso" sería decorativo: se define y nadie lo
 * recuerda. Se ejecuta a diario y avisa por Telegram al responsable; si el lead
 * no tiene responsable, avisa al equipo comercial.
 *
 * Antes avisaba **todos los días** del mismo paso vencido: el lead seguía
 * cumpliendo `next_step_due_at <= now()` y no había marcador. Ahora se escribe un
 * evento en `marketing_lead_events` con `semantic_hash = 'followup:<lead>:<día>'`
 * (índice único ya existente) y el lead queda excluido el resto del día. Es el
 * mismo mecanismo que usa `lead-sla`, no uno nuevo. El marcador se escribe
 * **después** de un envío exitoso: si Telegram falla, la corrida siguiente del
 * mismo día lo reintenta.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (secret && auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const now = new Date();
    const day = followupDayKey(now);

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

    /**
     * Leads ya avisados hoy. Se consulta aparte en lugar de anidar un NOT EXISTS:
     * la garantía final sigue siendo el índice único de `semantic_hash`.
     */
    const notifiedToday = due.length
      ? new Set(
          (
            await db
              .select({ semanticHash: marketingLeadEvents.semanticHash })
              .from(marketingLeadEvents)
              .where(
                inArray(
                  marketingLeadEvents.semanticHash,
                  due.map((lead) => followupMarkerHash(lead.id, day)),
                ),
              )
          ).map((row) => row.semanticHash),
        )
      : new Set<string | null>();

    let sent = 0;
    let failed = 0;
    let skipped = 0;

    for (const lead of due) {
      const semanticHash = followupMarkerHash(lead.id, day);
      if (notifiedToday.has(semanticHash)) {
        skipped++;
        continue;
      }

      const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://dash.pandoras.finance").replace(/\/$/, "");
      const pipelineUrl = lead.projectSlug
        ? `${baseUrl}/growth-os/organizations/${encodeURIComponent(lead.projectSlug)}/pipeline`
        : `${baseUrl}/growth-os`;
      const text = [
        "⏰ <b>Próximo paso vencido</b>",
        `${lead.name ?? lead.email ?? "Lead"} · ${lead.projectSlug ?? "—"} · ${lead.crmStage}`,
        lead.nextStep ? `Paso: ${lead.nextStep}` : null,
        lead.dueAt ? `Venció: ${lead.dueAt.toISOString().slice(0, 10)}` : null,
        `Abrir: ${pipelineUrl}`,
      ]
        .filter(Boolean)
        .join("\n");

      let delivered = 0;
      if (lead.ownerChat) {
        const ok = await sendTelegramTeamMessage(lead.ownerChat, text);
        if (ok) delivered = 1;
      } else {
        // Sin responsable: el CRM lo opera el equipo de Pandora's.
        delivered = await notifyTeamTelegram(text, {
          roles: ["SUPER_ADMIN", "ADMIN", "ADMIN_OPERATIONS", "ADMIN_MARKETING"],
        });
      }

      if (delivered <= 0) {
        failed++;
        continue;
      }
      sent++;

      // Marcador del día: recién enviado, el mismo paso no vuelve a avisar hoy.
      const marked = await db
        .insert(marketingLeadEvents)
        .values({
          leadId: lead.id,
          type: "FOLLOWUP_ALERT",
          semanticHash,
          payload: {
            nextStep: lead.nextStep,
            dueAt: lead.dueAt ? lead.dueAt.toISOString() : null,
            crmStage: lead.crmStage,
            day,
            delivered,
          },
        })
        .onConflictDoNothing({ target: marketingLeadEvents.semanticHash })
        .returning({ id: marketingLeadEvents.id });

      if (!marked.length) skipped++;
    }

    return NextResponse.json({ ok: true, due: due.length, telegramSent: sent, failed, skipped, day });
  } catch (error: any) {
    console.error("[cron/growth-followups] error:", error);
    return NextResponse.json({ ok: false, error: error?.message ?? "error" }, { status: 500 });
  }
}
