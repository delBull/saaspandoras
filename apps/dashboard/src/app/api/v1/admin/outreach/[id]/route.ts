import { NextResponse, type NextRequest } from "next/server";
import { headers } from "next/headers";
import { getNexusAuthContext, sendEmail } from "@saasfly/shared";
import { resolveEmailIdentity } from "@/lib/email/identity";
import { normalizeOrgSlug } from "@/lib/governance/autonomy";
import {
  claimProposal,
  ensureOutreachSchema,
  findLeadIdByEmail,
  getProposal,
  logOutreachEvent,
  markFailed,
  markSent,
  rejectProposal,
  sql,
} from "@/lib/outreach/repo";
import {
  resolveOutreachWeekendPolicy,
  WEEKEND_HOLD_CODE,
  weekendDecision,
  weekendHoldMessage,
} from "@/lib/outreach/weekend";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * `POST /api/v1/admin/outreach/[id]` — decide una propuesta y, si se aprueba,
 * la envía. Un clic = un envío.
 *
 * Autoridad:
 *  - identidad resuelta en servidor (`getNexusAuthContext` con los headers de la
 *    request); **fail-closed**: sin identidad no hay actor y no hay aprobación;
 *  - capability: rol de plataforma con marketing o `marketing.manage`.
 *  El `approved_by` que se guarda es el actor resuelto, nunca un campo del body.
 *
 * Idempotencia:
 *  - el paso `draft → approved` es un `update ... where status='draft' returning`
 *    dentro de una transacción: dos clics simultáneos no pueden ganar los dos;
 *  - el segundo intento responde `409` con el estado real, no reenvía.
 *
 * Honestidad:
 *  - si el proveedor falla, la propuesta queda `failed` con el error; no se
 *    marca enviada;
 *  - el evento en `marketing_lead_events` es best-effort **reportado**: si no se
 *    pudo escribir, la respuesta lo dice (`leadEvent: 'FAILED: …'`); el correo
 *    ya salió y eso no se puede deshacer.
 *
 * Fin de semana:
 *  - aprobar un sábado o domingo con `outreach.allowWeekend = false` **no
 *    envía**: responde `409 WEEKEND_HOLD` («se enviará el lunes») y la propuesta
 *    sigue en `draft`, sin perder nada. Rechazar nunca se bloquea.
 */

const DECISIONS = ["APPROVE", "REJECT"] as const;
type Decision = (typeof DECISIONS)[number];

const MARKETING_ROLES = new Set([
  "SUPER_ADMIN",
  "ADMIN",
  "ADMIN_OPERATIONS",
  "ADMIN_MARKETING",
  "MARKETING",
]);

interface Body {
  decision?: string;
  subject?: string;
  body?: string;
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  // 1. Identidad y capability, resueltas en servidor.
  const auth = await getNexusAuthContext(await headers());
  if (!auth.isAuthenticated) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const role = String(auth.role ?? "").toUpperCase();
  const allowed = MARKETING_ROLES.has(role) || Boolean(auth.permissions?.["marketing.manage"]);
  if (!allowed) {
    return NextResponse.json(
      { ok: false, error: `rol '${auth.role ?? "—"}' sin marketing.manage` },
      { status: 403 },
    );
  }

  const actor =
    [auth.email, auth.wallet].map((value) => (value ?? "").trim()).find(Boolean) ?? "";
  if (!actor) {
    // Sin actor no hay aprobación atribuible: se falla cerrado.
    return NextResponse.json(
      { ok: false, error: "identidad sin correo ni wallet: no se puede atribuir la aprobación" },
      { status: 401 },
    );
  }

  // 2. Decision explícita.
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ ok: false, error: "json inválido" }, { status: 400 });
  }
  const decision = String(body.decision ?? "").toUpperCase() as Decision;
  if (!DECISIONS.includes(decision)) {
    return NextResponse.json(
      { ok: false, error: "decision debe ser APPROVE o REJECT" },
      { status: 400 },
    );
  }

  try {
    await ensureOutreachSchema();

    /*
     * 3. Scope del recurso.
     *
     * El `id` viene del cliente: es una propuesta, no autoridad. Se lee la fila
     * para saber a qué organización pertenece y, si el actor NO es un rol de
     * plataforma, se exige que su `canonicalOrgId` coincida. Un colaborador con
     * `marketing.manage` de un tenant no aprueba el correo de otro.
     */
    const existing = await getProposal(id);
    if (!existing) {
      return NextResponse.json({ ok: false, error: "propuesta inexistente" }, { status: 404 });
    }
    const isPlatformRole = MARKETING_ROLES.has(role);
    if (!isPlatformRole) {
      const actorOrg = auth.canonicalOrgId ? normalizeOrgSlug(auth.canonicalOrgId) : null;
      if (!actorOrg || actorOrg !== normalizeOrgSlug(existing.canonical_org_id)) {
        return NextResponse.json(
          {
            ok: false,
            error: `la propuesta pertenece a '${existing.canonical_org_id}', fuera de tu scope`,
          },
          { status: 403 },
        );
      }
    }

    if (decision === "REJECT") {
      const rejected = await rejectProposal({ id, actor });
      if (!rejected) {
        const current = await getProposal(id);
        return NextResponse.json(
          {
            ok: false,
            error: current ? `la propuesta ya está en '${current.status}'` : "propuesta inexistente",
            status: current?.status ?? null,
          },
          { status: current ? 409 : 404 },
        );
      }
      return NextResponse.json({ ok: true, decision, proposal: rejected, sent: false });
    }

    /*
     * 3.b Candado de fin de semana.
     *
     * Aprobar implica enviar, y un correo institucional en sábado o domingo
     * delata automatización. La guarda va **antes** del reclamo transaccional y
     * sólo aplica a propuestas todavía en `draft`: la fila no cambia de estado,
     * no se pierde y el lunes el operador la aprueba (o el cron no la duplica).
     *
     * Es por tenant (`tenantRuntimeConfig.outreach.allowWeekend`, default
     * `false`). Un `REJECT` no se bloquea: rechazar no escribe a nadie.
     */
    if (existing.status === "draft") {
      const policy = await resolveOutreachWeekendPolicy(existing.canonical_org_id);
      const weekend = weekendDecision({ policy, now: new Date() });
      if (weekend.held) {
        return NextResponse.json(
          {
            ok: false,
            code: WEEKEND_HOLD_CODE,
            error: weekendHoldMessage(weekend.resumeAt, weekend.timeZone),
            // La propuesta sigue siendo la misma: nada se envió ni se consumió.
            proposal: { id: existing.id, status: existing.status },
            sent: false,
            resumeAt: weekend.resumeAt,
            date: weekend.date,
            timeZone: weekend.timeZone,
          },
          { status: 409 },
        );
      }
    }

    // 4. Reclamo transaccional: sólo un llamador pasa de draft a approved.
    const claimed = await sql().begin(async (tx) => claimProposal(tx, {
      id,
      actor,
      subject: body.subject,
      body: body.body,
    }));

    if (!claimed) {
      const current = await getProposal(id);
      return NextResponse.json(
        {
          ok: false,
          error: current
            ? `la propuesta ya está en '${current.status}': no se reenvía`
            : "propuesta inexistente",
          status: current?.status ?? null,
          sentAt: current?.sent_at ?? null,
        },
        { status: current ? 409 : 404 },
      );
    }

    // Sin destinatario no se envía: la propuesta queda fallida y visible.
    const to = (claimed.to_email ?? "").trim();
    const subject = (claimed.subject ?? "").trim();
    const text = (claimed.body ?? "").trim();
    if (!to || !subject || !text) {
      const reason = "propuesta incompleta: falta destinatario, asunto o cuerpo";
      await markFailed(sql(), claimed.id, reason);
      return NextResponse.json({ ok: false, error: reason }, { status: 422 });
    }

    // 5. Envío con la identidad del tenant (`emailIdentity`), no con la del body.
    const identity = await resolveEmailIdentity(claimed.canonical_org_id);
    const result = await sendEmail({
      to,
      subject,
      text,
      from: identity.from,
      replyTo: identity.replyTo ?? undefined,
      tags: [{ name: "outreach", value: claimed.channel }],
    });

    if (!result.success) {
      const error = result.error ?? "sendEmail falló";
      await markFailed(sql(), claimed.id, error);
      return NextResponse.json(
        {
          ok: false,
          error,
          proposal: { id: claimed.id, status: "failed" },
          from: identity.address,
          emailIdentity: identity.status,
        },
        { status: 502 },
      );
    }

    /*
     * El correo ya salió: si falla el registro, no se convierte en «no enviado».
     * Se reporta como advertencia y la fila queda `approved` sin `sent_at`, que
     * es exactamente lo que pasó.
     */
    let warning: string | null = null;
    try {
      await markSent(sql(), claimed.id, result.id ?? null);
    } catch (error) {
      warning = `correo enviado, pero no se pudo registrar el envío: ${
        error instanceof Error ? error.message : "error"
      }`;
      console.error("[admin/outreach]", warning);
    }

    // 6. Evento de marketing, sólo si hay lead con ese correo.
    let leadEvent = "NONE";
    try {
      const leadId = await findLeadIdByEmail(to);
      if (leadId) {
        const logged = await logOutreachEvent({
          leadId,
          proposalId: claimed.id,
          org: claimed.canonical_org_id,
          channel: claimed.channel,
        });
        leadEvent = logged.ok ? "OK" : `FAILED: ${logged.error}`;
      }
    } catch (error) {
      leadEvent = `FAILED: ${error instanceof Error ? error.message : "error"}`;
    }

    return NextResponse.json({
      ok: true,
      decision,
      sent: true,
      proposal: {
        id: claimed.id,
        status: warning ? "approved" : "sent",
        sentAt: new Date().toISOString(),
        providerId: result.id ?? null,
      },
      from: identity.address,
      emailIdentity: identity.status,
      leadEvent,
      ...(warning ? { warning } : {}),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "error";
    console.error("[admin/outreach]", message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
