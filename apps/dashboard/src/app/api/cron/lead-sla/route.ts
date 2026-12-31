import { NextResponse, type NextRequest } from "next/server";
import postgres from "postgres";
import { notifyTeamTelegram } from "@/lib/nexus/telegram-notify";
import { renderMessage, resolveTenantMessages, whatsappLink } from "@/lib/growth/messages";
import { HumanizerBlockedError } from "@/lib/content/humanizer-gate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * `GET /api/cron/lead-sla` — lead sin respuesta en 60 minutos.
 *
 * Es la alerta que más impacta el cierre: un lead que llega y nadie contesta se
 * enfría. No manda nada al lead: avisa a quien atiende y le deja el mensaje ya
 * escrito para copiar. Enviar solo es otra decisión (y otro permiso).
 *
 * Deduplicación: una fila en `marketing_lead_events` con `semantic_hash =
 * 'sla:<leadId>'`. El índice único hace que reintentar el cron no duplique.
 *
 * Orden de las operaciones: **primero se envía, después se marca**. Marcar antes
 * de enviar convertía cualquier fallo de Telegram (token caducado, 429, timeout)
 * en una alerta perdida para siempre: el evento ya existía y la corrida siguiente
 * la descartaba. Ahora, si el envío no es exitoso (2xx real por destinatario), no
 * se escribe el evento y el lead sigue siendo candidato en la próxima corrida.
 * Coste asumido: dos corridas simultáneas pueden enviar dos veces; preferimos un
 * duplicado ocasional a perder el aviso.
 */

function sql() {
  const url =
    process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
  return postgres(url, { ssl: "require", max: 1, idle_timeout: 15 });
}

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const bootstrap = process.env.X_BOOTSTRAP_KEY ?? "";
  const header = req.headers.get("authorization") ?? "";
  const key = req.nextUrl.searchParams.get("key") ?? "";
  const authorized =
    (secret && (header === `Bearer ${secret}` || key === secret)) || (bootstrap && key === bootstrap);
  if (!authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const minutes = Math.max(15, Number(req.nextUrl.searchParams.get("minutes") ?? 60) || 60);
  const hours = Math.min(168, Math.max(1, Number(req.nextUrl.searchParams.get("hours") ?? 48) || 48));
  const limit = Math.min(10, Math.max(1, Number(req.nextUrl.searchParams.get("limit") ?? 5) || 5));
  const dry = req.nextUrl.searchParams.get("dry") === "1";

  const db = sql();

  try {
    const due = await db<
      Array<{
        id: string;
        name: string | null;
        phone_number: string | null;
        source: string | null;
        created_at: string;
        slug: string | null;
      }>
    >`
      select l.id, l.name, l.phone_number, l.source, l.created_at, p.slug
      from marketing_leads l
      left join projects p on p.id = l.project_id
      where l.is_deleted = false
        and l.status = 'active'
        and l.last_action is null
        -- Sólo leads con canal de contacto real: las visitas anónimas
        -- (events_api_anonymous) no son leads y no deben disparar SLA.
        and coalesce(l.metadata->>'source', '') <> 'events_api_anonymous'
        and (coalesce(l.phone_number, '') <> '' or coalesce(l.email, '') <> '')
        and l.created_at <= now() - (${minutes} || ' minutes')::interval
        and l.created_at > now() - (${hours} || ' hours')::interval
        and not exists (
          select 1 from marketing_lead_events e
          where e.lead_id = l.id and e.semantic_hash = 'sla:' || l.id::text
        )
      order by l.created_at asc
      limit ${limit}
    `;

    if (dry) {
      return NextResponse.json({ ok: true, dryRun: true, candidates: due.length, leads: due });
    }

    let alerted = 0;
    let skipped = 0;
    let failed = 0;

    for (const lead of due) {
      const semantic = `sla:${lead.id}`;

      const slug = lead.slug ?? "pandoras";
      const messages = await resolveTenantMessages(slug);
      /**
       * La plantilla del tenant pasa por el humanizador. Si contiene un término
       * prohibido, la alerta sale igual pero **sin** mensaje sugerido: no se
       * copia copy que el sistema no puede enviar.
       */
      let text = "";
      let blockedTerms: string[] = [];
      try {
        text = renderMessage(messages.firstResponse, {
          nombre: lead.name,
          org: slug,
          telefono: lead.phone_number,
        });
      } catch (error) {
        if (!(error instanceof HumanizerBlockedError)) throw error;
        blockedTerms = error.terms;
      }
      const link = text ? whatsappLink(lead.phone_number, text) : null;
      const waited = Math.max(1, Math.round((Date.now() - new Date(lead.created_at).getTime()) / 60000));

      const esc = (value: unknown) =>
        String(value ?? '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');

      const lines = [
        "<b>Lead sin respuesta</b>",
        `${esc(lead.name ?? "Sin nombre")} · ${waited} min esperando`,
        `Origen: ${esc(lead.source ?? "sin origen")}`,
      ];
      if (text) {
        lines.push("", "<b>Mensaje sugerido</b>", esc(text));
      } else {
        lines.push(
          "",
          `<i>Mensaje sugerido bloqueado: la plantilla del tenant contiene términos prohibidos (${esc(
            blockedTerms.join(", ") || "sin detalle",
          )}).</i>`,
        );
      }
      if (link) lines.push("", `<a href="${esc(link)}">Abrir WhatsApp con el mensaje escrito</a>`);
      lines.push("", '<a href="https://dash.pandoras.finance/nexus">Abrir el lead en Nexus</a>');

      // 1) Enviar. `notifyTeamTelegram` devuelve cuántos mensajes salieron con 2xx.
      const delivered = await notifyTeamTelegram(lines.join("\n"), {
        roles: ["SUPER_ADMIN", "ADMIN_OPERATIONS"],
      });
      if (delivered <= 0) {
        // Nadie recibió nada (sin destinatarios, token inválido, 429, timeout).
        // No se marca: el lead vuelve a ser candidato en la próxima corrida.
        failed++;
        console.warn(`[cron/lead-sla] Alerta no entregada para ${lead.id}; queda pendiente de reintento.`);
        continue;
      }

      // 2) Sólo si el envío fue exitoso, se marca como alertado.
      const marked = await db<Array<{ id: string }>>`
        insert into marketing_lead_events (lead_id, type, payload, semantic_hash)
        values (
          ${lead.id}::uuid,
          'SLA_ALERT',
          ${db.json({ minutes, source: lead.source ?? null, delivered })},
          ${semantic}
        )
        on conflict (semantic_hash) do nothing
        returning id
      `;
      if (!marked.length) {
        // Otra corrida ya lo marcó entre el envío y este insert.
        skipped++;
        continue;
      }
      alerted++;
    }

    return NextResponse.json({ ok: true, candidates: due.length, alerted, skipped, failed, minutes, hours });
  } catch (error) {
    const message = error instanceof Error ? error.message : "error";
    console.error("[cron/lead-sla]", message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  } finally {
    await db.end({ timeout: 5 });
  }
}
