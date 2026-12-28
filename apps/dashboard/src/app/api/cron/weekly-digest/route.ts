import { NextResponse, type NextRequest } from "next/server";
import postgres from "postgres";
import { notifyTeamTelegram } from "@/lib/nexus/telegram-notify";
import { computeWhatsappMetrics } from "@/lib/growth/whatsapp-metrics";
import { buildRecommendations } from "@/lib/growth/decisions";
import {
  coverageLabel,
  summarizeScopedMetrics,
  type ScopedMetricRow,
} from "@/lib/content/metric-scope";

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
 *
 * Alcance, guardados y compartidos son **por pieza**, no por fila de
 * `content_metrics`: cada pieza aporta la ventana más lejana con dato (24/72/168
 * h son la misma pieza tres veces) y el total viaja con su cobertura
 * (`alcance 20 (2/3 piezas)`). La mecánica vive en `lib/content/metric-scope.ts`.
 */

function sql() {
  const url =
    process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
  return postgres(url, { ssl: "require", max: 1, idle_timeout: 15 });
}

const fmt = (value: unknown) => (value === null || value === undefined ? "—" : String(value));

/** Métricas que el resumen reporta con alcance real (una lectura por pieza). */
const IG_SCOPE_METRICS = ["reach", "saves", "shares"] as const;
const X_SCOPE_METRICS = ["impressions", "likes"] as const;

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const bootstrap = process.env.X_BOOTSTRAP_KEY ?? "";
  const header = req.headers.get("authorization") ?? "";
  const key = req.nextUrl.searchParams.get("key") ?? "";
  const authorized =
    (secret && (header === `Bearer ${secret}` || key === secret)) || (bootstrap && key === bootstrap);
  if (!authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const orgId = req.nextUrl.searchParams.get("org") || "pandoras";
  const orgLabel = orgId === "snarai" ? "S'Narai" : orgId === "pandoras" ? "Pandora's" : orgId;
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

    // Alcance real, guardados y compartidos: **una lectura por pieza**, la de la
    // ventana más lejana que trae dato.
    //
    // `content_metrics` guarda 24/72/168 h de la MISMA pieza; sumar las tres
    // ventanas triplica el número (17 + 17 + 3 = 37 para tres piezas cuyo
    // alcance real es 20). El filtro por organización entra por
    // `content_publications`: `content_metrics` no lleva `canonical_org_id`, y
    // sin el join el resumen de un tenant contaba las piezas de todos.
    const igRows = await db<
      Array<{
        publication_id: string;
        window_hours: number;
        reach: number | null;
        saves: number | null;
        shares: number | null;
      }>
    >`
      select m.publication_id, m.window_hours, m.reach, m.saves, m.shares
      from content_metrics m
      join content_publications p on p.id = m.publication_id
      where p.canonical_org_id = ${orgId}
        and m.captured_at > now() - interval '7 days'
    `;
    const igMetrics = summarizeScopedMetrics(
      igRows.map<ScopedMetricRow>((row) => ({
        pieceId: row.publication_id,
        windowHours: row.window_hours,
        values: { reach: row.reach, saves: row.saves, shares: row.shares },
      })),
      IG_SCOPE_METRICS,
    );

    // X tiene la misma trampa: impresiones acumuladas por ventana. Un `sum`
    // plano de `x_metrics` informa tres veces la misma pieza.
    const xRows = await db<
      Array<{
        x_post_id: string;
        window_hours: number;
        impressions: number | null;
        likes: number | null;
      }>
    >`
      select m.x_post_id, m.window_hours, m.impressions, m.likes
      from x_metrics m
      join x_posts p on p.id = m.x_post_id
      where p.canonical_org_id = ${orgId}
        and m.captured_at > now() - interval '7 days'
    `;
    const xMetrics = summarizeScopedMetrics(
      xRows.map<ScopedMetricRow>((row) => ({
        pieceId: row.x_post_id,
        windowHours: row.window_hours,
        values: { impressions: row.impressions, likes: row.likes },
      })),
      X_SCOPE_METRICS,
    );

    // Retención, visitas al perfil y seguidores ganados de la semana.
    //
    // Una fila por pieza (la ventana más lejana, para no contar tres veces) y
    // solo lo capturado en los últimos 7 días. `sum`/`avg` devuelven null cuando
    // no hay ni un dato, y eso se imprime como "—": nunca como 0. Si solo una
    // parte de las piezas trae el campo, se anota como parcial.
    const [igQuality] = await db<
      Array<{
        pieces: number;
        retention: string | null;
        with_retention: number;
        profile_visits: number | null;
        with_profile_visits: number;
        follows: number | null;
        with_follows: number;
      }>
    >`
      with latest as (
        select distinct on (m.publication_id)
               m.publication_id, m.retention_pct, m.profile_visits, m.follows
        from content_metrics m
        join content_publications p on p.id = m.publication_id
        where p.canonical_org_id = ${orgId}
          and m.captured_at > now() - interval '7 days'
        order by m.publication_id, m.window_hours desc
      )
      select count(*)::int as pieces,
             round(avg(retention_pct), 2)::text as retention,
             count(retention_pct)::int as with_retention,
             sum(profile_visits)::int as profile_visits,
             count(profile_visits)::int as with_profile_visits,
             sum(follows)::int as follows,
             count(follows)::int as with_follows
      from latest
    `;

    const countLabel = (withData: number, pieces: number) =>
      withData > 0 && withData < pieces ? ` (${withData}/${pieces})` : "";

    const [leads] = await db<Array<{ total: number; withSource: number; unknownSource: number }>>`
      select count(*)::int as total,
             count(*) filter (where source is not null and source <> 'unknown')::int as "withSource",
             count(*) filter (where source is null or source = 'unknown')::int as "unknownSource"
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

    const [xRunway] = await db<Array<{ days: number | null }>>`
      select greatest(0, extract(day from (max(scheduled_at) - now())))::int as days
      from x_posts where canonical_org_id = ${orgId} and status = 'pending' and approved = true
    `.catch(() => [{ days: null }] as Array<{ days: number | null }>);

    const [unapproved] = await db<Array<{ total: number }>>`
      select (
        (select count(*) from content_publications
          where canonical_org_id = ${orgId} and status = 'pending' and approved = false) +
        (select count(*) from x_posts
          where canonical_org_id = ${orgId} and status = 'pending' and approved = false)
      )::int as total
    `.catch(() => [{ total: 0 }] as Array<{ total: number }>);

    const [emailStats] = await db<Array<{ consents: number; sent: number }>>`
      select
        (select count(*) from email_consents where canonical_org_id = ${orgId} and revoked_at is null)::int as consents,
        (select count(*) from email_sends s join email_consents c on c.id = s.consent_id
          where c.canonical_org_id = ${orgId} and s.status = 'SENT')::int as sent
    `.catch(() => [{ consents: 0, sent: 0 }] as Array<{ consents: number; sent: number }>);

    const whatsapp = await computeWhatsappMetrics(orgId, 7);

    const [fb] = await db<Array<{ published: number; scheduled: number; failed: number }>>`
      select
        count(*) filter (where status = 'published' and updated_at > now() - interval '7 days')::int as published,
        count(*) filter (where status = 'pending' and scheduled_at between now() and now() + interval '7 days')::int as scheduled,
        count(*) filter (where status = 'failed')::int as failed
      from facebook_posts where canonical_org_id = ${orgId}
    `.catch(() => [{ published: 0, scheduled: 0, failed: 0 }] as Array<{ published: number; scheduled: number; failed: number }>);

    const [fbQuality] = await db<Array<{ pieces: number; views: number | null; likes: number | null; comments: number | null }>>`
      with latest as (
        select distinct on (m.fb_post_id) m.fb_post_id, m.views, m.likes, m.comments
        from fb_metrics m join facebook_posts p on p.id = m.fb_post_id
        where p.canonical_org_id = ${orgId} and m.captured_at > now() - interval '7 days'
        order by m.fb_post_id, m.window_hours desc
      )
      select count(*)::int as pieces, sum(views)::int as views, sum(likes)::int as likes, sum(comments)::int as comments from latest
    `.catch(() => [{ pieces: 0, views: null, likes: null, comments: null }] as Array<{ pieces: number; views: number | null; likes: number | null; comments: number | null }>);

    let funnel: { dmSent: number; landingSessions: number; formSessions: number } | null = null;
    try {
      const [row] = await db<Array<{ dm_sent: number; landing_sessions: number; form_sessions: number }>>`
        select count(*) filter (where event = 'dm_sent')::int as dm_sent,
               count(distinct session_id) filter (where event = 'page_view')::int as landing_sessions,
               count(distinct session_id) filter (where event = 'form_submit')::int as form_sessions
        from marketing_funnel_events
        where canonical_org_id = ${orgId} and created_at > now() - interval '7 days'
      `;
      if (row) {
        funnel = {
          dmSent: Number(row.dm_sent ?? 0),
          landingSessions: Number(row.landing_sessions ?? 0),
          formSessions: Number(row.form_sessions ?? 0),
        };
      }
    } catch {
      funnel = null; // tabla aún no creada o sin permisos: se omite, no se inventa 0
    }

    const [launch] = await db<Array<{ published: number; upcoming: number }>>`
      select
        count(*) filter (where status = 'published' and updated_at > now() - interval '7 days')::int as published,
        count(*) filter (where status in ('planned','ready') and scheduled_at between now() and now() + interval '7 days')::int as upcoming
      from launch_events where canonical_org_id = ${orgId}
    `.catch(() => [{ published: 0, upcoming: 0 }] as Array<{ published: number; upcoming: number }>);

    const recommendations = buildRecommendations({
      igPublished: ig?.published ?? 0,
      igScheduled: ig?.scheduled ?? 0,
      igFailed: ig?.failed ?? 0,
      xPublished: x?.published ?? 0,
      xScheduled: x?.scheduled ?? 0,
      xFailed: x?.failed ?? 0,
      igReach: igMetrics.totals.reach ?? null,
      xImpressions: xMetrics.totals.impressions ?? null,
      leadsNew: leads?.total ?? 0,
      leadsWithoutSource: (leads?.total ?? 0) - (leads?.withSource ?? 0),
      emailConsents: emailStats?.consents ?? 0,
      emailSent: emailStats?.sent ?? 0,
      whatsappAwaiting: whatsapp.available ? whatsapp.awaitingReply : null,
      whatsappMedianMinutes: whatsapp.medianFirstResponseMinutes,
      contentWithoutApproval: unapproved?.total ?? 0,
      xRunwayDays: xRunway?.days ?? null,
    });

    const lines = [
      `<b>Semana en ${orgLabel}</b>`,
      "",
      `<b>Instagram</b> · ${ig?.published ?? 0} publicadas · ${ig?.scheduled ?? 0} programadas · ${ig?.failed ?? 0} fallidas`,
      `<b>Facebook</b> · ${fb?.published ?? 0} publicadas · ${fb?.scheduled ?? 0} programadas · ${fb?.failed ?? 0} fallidas`,
      `<b>X</b> · ${x?.published ?? 0} publicadas · ${x?.scheduled ?? 0} programadas · ${x?.failed ?? 0} fallidas`,
      `<b>Lanzamientos</b> · ${launch?.published ?? 0} publicados · ${launch?.upcoming ?? 0} próximos (7 días)`,
      "",
      `<b>Métricas</b>`,
      `IG · ${igMetrics.pieces} piezas medidas · alcance ${fmt(igMetrics.totals.reach)}${coverageLabel(
        igMetrics.coverage.reach ?? 0,
        igMetrics.pieces,
      )} · guardados ${fmt(igMetrics.totals.saves)}${coverageLabel(
        igMetrics.coverage.saves ?? 0,
        igMetrics.pieces,
      )} · compartidos ${fmt(igMetrics.totals.shares)}${coverageLabel(
        igMetrics.coverage.shares ?? 0,
        igMetrics.pieces,
      )}`,
      `X · ${xMetrics.pieces} piezas medidas · impresiones ${fmt(
        xMetrics.totals.impressions,
      )}${coverageLabel(xMetrics.coverage.impressions ?? 0, xMetrics.pieces)} · me gusta ${fmt(
        xMetrics.totals.likes,
      )}${coverageLabel(xMetrics.coverage.likes ?? 0, xMetrics.pieces)}`,
      `FB · ${fbQuality?.pieces ?? 0} piezas medidas · vistas ${fmt(
        fbQuality?.views,
      )} · me gusta ${fmt(fbQuality?.likes)} · comentarios ${fmt(fbQuality?.comments)}`,
      funnel
        ? `Embudo 7d · ${funnel.dmSent} DMs · ${funnel.landingSessions} landings · ${funnel.formSessions} capturas`
        : `Embudo 7d · sin datos disponibles (tabla no inicializada)`,
      `IG · retención media ${
        igQuality?.retention != null ? `${igQuality.retention} %` : "—"
      }${countLabel(igQuality?.with_retention ?? 0, igQuality?.pieces ?? 0)} · visitas al perfil ${fmt(
        igQuality?.profile_visits,
      )}${countLabel(igQuality?.with_profile_visits ?? 0, igQuality?.pieces ?? 0)} · seguidores ${fmt(
        igQuality?.follows,
      )}${countLabel(igQuality?.with_follows ?? 0, igQuality?.pieces ?? 0)}`,
      "",
      `<b>Leads</b> · ${leads?.total ?? 0} nuevos (${leads?.withSource ?? 0} con origen)`,
      `<b>Atribución</b> · ${leads?.unknownSource ?? 0} leads llegaron sin origen en la semana (source nulo o 'unknown')`,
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

    if (igMetrics.pieces === 0 && xMetrics.pieces === 0) {
      lines.push("", "<i>Sin métricas todavía: las piezas publicadas aún no cumplen 24 h.</i>");
    }

    lines.push(
      "",
      `<b>WhatsApp</b> · ${
        whatsapp.available
          ? `${whatsapp.conversations} conversaciones · ${whatsapp.awaitingReply} esperando respuesta · primera respuesta ${whatsapp.medianFirstResponseMinutes ?? "—"} min`
          : `sin datos (${whatsapp.note ?? "sin conversaciones"})`
      }`,
    );

    lines.push("", "<b>Qué hacer</b>");
    for (const rec of recommendations) {
      lines.push(`· [${rec.level}] ${rec.text}`);
      lines.push(`   → ${rec.action}`);
    }

    const text = lines.join("\n");

    if (dry) return NextResponse.json({ ok: true, dryRun: true, text });

    const sent = await notifyTeamTelegram(text, {
      roles: ["SUPER_ADMIN", "ADMIN", "ADMIN_OPERATIONS", "ADMIN_MARKETING"],
    });

    // Copia a Discord: S'Narai usa su canal de operación; Pandora's su webhook
    // de alertas. Nunca se cruza el canal de una organización con otra.
    let discord = false;
    const webhook =
      orgId === "snarai"
        ? process.env.DISCORD_WEBHOOK_NARAI_BUCERIAS || process.env.DISCORD_WEBHOOK_URL
        : process.env.DISCORD_WEBHOOK_PANDORAS_ALERTS || process.env.DISCORD_WEBHOOK_URL;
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
