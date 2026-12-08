import { NextResponse, type NextRequest } from "next/server";
import postgres from "postgres";
import { notifyTeamTelegram } from "@/lib/nexus/telegram-notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * GET /api/cron/weekly-digest
 *
 * Resumen de la semana para el equipo. Corre los lunes a las 08:00 CDMX.
 *
 * No inventa métricas: si una tabla está vacía, lo dice. Es el panel que se lee
 * en cinco minutos para decidir qué se repite y qué se corta.
 */

function sql() {
  const url =
    process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
  return postgres(url, { ssl: "require", max: 1, idle_timeout: 15 });
}

const fmt = (value: unknown) => (value === null || value === undefined ? "—" : String(value));

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const bootstrap = process.env.X_BOOTSTRAP_KEY ?? "";
  const header = req.headers.get("authorization") ?? "";
  const key = req.nextUrl.searchParams.get("key") ?? "";
  const authorized =
    (secret && (header === `Bearer ${secret}` || key === secret)) || (bootstrap && key === bootstrap);
  if (!authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const orgId = req.nextUrl.searchParams.get("org") || "pandoras";
  const dry = req.nextUrl.searchParams.get("dry") === "1";
  const db = sql();

  try {
    const [ig] = await db<Array<{ published: number; scheduled: number; failed: number }>>`
      select
        count(*) filter (where status = 'published' and published_at > now() - interval '7 days')::int as published,
        count(*) filter (where status = 'pending' and scheduled_at between now() and now() + interval '7 days')::int as scheduled,
        count(*) filter (where status = 'failed')::int as failed
      from content_publications where canonical_org_id = ${orgId}
    `;

    const [x] = await db<Array<{ published: number; scheduled: number; failed: number }>>`
      select
        count(*) filter (where status = 'published' and updated_at > now() - interval '7 days')::int as published,
        count(*) filter (where status = 'pending' and scheduled_at between now() and now() + interval '7 days')::int as scheduled,
        count(*) filter (where status = 'failed')::int as failed
      from x_posts where canonical_org_id = ${orgId}
    `;

    const [igMetrics] = await db<Array<{ pieces: number; reach: number; saves: number; shares: number }>>`
      select count(distinct publication_id)::int as pieces,
             coalesce(sum(reach),0)::int as reach,
             coalesce(sum(saves),0)::int as saves,
             coalesce(sum(shares),0)::int as shares
      from content_metrics
    `;

    const [xMetrics] = await db<Array<{ pieces: number; impressions: number; likes: number }>>`
      select count(distinct x_post_id)::int as pieces,
             coalesce(sum(impressions),0)::int as impressions,
             coalesce(sum(likes),0)::int as likes
      from x_metrics
    `;

    const [leads] = await db<Array<{ total: number; withSource: number }>>`
      select count(*)::int as total, count(*) filter (where source is not null)::int as "withSource"
      from marketing_leads
      where is_deleted = false and created_at > now() - interval '7 days'
    `;

    const [visitors] = await db<Array<{ total: number; conCorreo: number }>>`
      select count(*)::int as total, count(email)::int as "conCorreo"
      from visitor_credentials
      where canonical_org_id = ${orgId} and revoked_at is null
    `.catch(() => [{ total: 0, conCorreo: 0 }] as Array<{ total: number; conCorreo: number }>);

    const pending = await db<Array<{ series: string; title: string; scheduled_at: string }>>`
      select series, title, scheduled_at from content_publications
      where canonical_org_id = ${orgId} and status = 'pending'
      order by scheduled_at limit 3
    `;

    const lines = [
      "<b>Semana en S'Narai</b>",
      "",
      `<b>Instagram</b> · ${ig?.published ?? 0} publicadas · ${ig?.scheduled ?? 0} programadas · ${ig?.failed ?? 0} fallidas`,
      `<b>X</b> · ${x?.published ?? 0} publicadas · ${x?.scheduled ?? 0} programadas · ${x?.failed ?? 0} fallidas`,
      "",
      `<b>Métricas</b>`,
      `IG · ${igMetrics?.pieces ?? 0} piezas medidas · alcance ${fmt(igMetrics?.reach)} · guardados ${fmt(igMetrics?.saves)} · compartidos ${fmt(igMetrics?.shares)}`,
      `X · ${xMetrics?.pieces ?? 0} piezas medidas · impresiones ${fmt(xMetrics?.impressions)} · me gusta ${fmt(xMetrics?.likes)}`,
      "",
      `<b>Leads</b> · ${leads?.total ?? 0} nuevos (${leads?.withSource ?? 0} con origen)`,
      `<b>Credenciales</b> · ${visitors?.total ?? 0} visitantes (${visitors?.conCorreo ?? 0} con correo)`,
    ];

    if (pending.length) {
      lines.push("", "<b>Lo que sale esta semana</b>");
      for (const item of pending) {
        const when = new Date(item.scheduled_at).toLocaleString("es-MX", {
          day: "2-digit",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "America/Mexico_City",
        });
        lines.push(`· ${when} — ${item.title.slice(0, 40)}`);
      }
    }

    if ((igMetrics?.pieces ?? 0) === 0 && (xMetrics?.pieces ?? 0) === 0) {
      lines.push("", "<i>Sin métricas todavía: las piezas publicadas aún no cumplen 24 h.</i>");
    }

    const text = lines.join("\n");

    if (dry) return NextResponse.json({ ok: true, dryRun: true, text });

    const sent = await notifyTeamTelegram(text, {
      roles: ["SUPER_ADMIN", "ADMIN", "ADMIN_OPERATIONS", "ADMIN_MARKETING"],
    });

    // Copia al Discord de S'Narai, donde ya vive la operación del tenant.
    let discord = false;
    const webhook = process.env.DISCORD_WEBHOOK_NARAI_BUCERIAS;
    if (webhook) {
      try {
        const plain = text
          .replace(/<\/?b>/g, "**")
          .replace(/<\/?i>/g, "_");
        const res = await fetch(webhook, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: plain.slice(0, 1900), allowed_mentions: { parse: [] } }),
        });
        discord = res.ok;
      } catch (err) {
        console.warn("[cron/weekly-digest] discord falló:", err instanceof Error ? err.message : err);
      }
    }

    return NextResponse.json({ ok: true, sent, discord, orgId });
  } catch (err) {
    const message = err instanceof Error ? err.message : "error";
    console.error("[cron/weekly-digest]", message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  } finally {
    await db.end({ timeout: 5 });
  }
}
