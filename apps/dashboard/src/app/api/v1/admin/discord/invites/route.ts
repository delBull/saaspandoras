import { NextResponse, type NextRequest } from "next/server";
import postgres from "postgres";
import { isOperator } from "@/lib/integrations/x-oauth";
import { getDiscordBotConfig } from "@/lib/discord/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const API = "https://discord.com/api/v10";

/**
 * POST /api/v1/admin/discord/invites  { channelId, sources: ["ig-reels", ...] }
 *
 * Crea un enlace por fuente y guarda la correspondencia en `discord_invites`.
 * La atribución al entrar se hace por diferencia de usos (Discord no emite
 * evento de "invitación usada").
 */
export async function POST(req: NextRequest) {
  if (!(await isOperator(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const config = getDiscordBotConfig() as unknown as { botToken: string; guildId: string };
  const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) return NextResponse.json({ ok: false, error: "sin DATABASE_URL" }, { status: 500 });

  let body: { channelId?: string; sources?: string[] };
  try {
    body = (await req.json()) as { channelId?: string; sources?: string[] };
  } catch {
    return NextResponse.json({ ok: false, error: "json inválido" }, { status: 400 });
  }
  const channelId = body.channelId;
  const sources = body.sources ?? [];
  if (!channelId || !sources.length) return NextResponse.json({ ok: false, error: "faltan datos" }, { status: 400 });

  const sql = postgres(url, { ssl: "require", max: 1, idle_timeout: 10 });
  const created: Array<{ source: string; code: string; url: string }> = [];
  try {
    await sql`
      create table if not exists discord_invites (
        code       text primary key,
        source     text not null,
        channel_id text not null,
        uses       int not null default 0,
        created_at timestamptz default now()
      )
    `;

    for (const source of sources) {
      const response = await fetch(`${API}/channels/${channelId}/invites`, {
        method: "POST",
        headers: {
          Authorization: `Bot ${config.botToken}`,
          "Content-Type": "application/json",
          "X-Audit-Log-Reason": `invitación para ${source}`,
        },
        body: JSON.stringify({ max_age: 0, max_uses: 0, unique: true }),
      });
      if (!response.ok) {
        created.push({ source, code: `error ${response.status}`, url: "" });
        continue;
      }
      const data = (await response.json()) as { code: string };
      await sql`
        insert into discord_invites (code, source, channel_id)
        values (${data.code}, ${source}, ${channelId})
        on conflict (code) do update set source = excluded.source
      `;
      created.push({ source, code: data.code, url: `https://discord.gg/${data.code}` });
    }
    return NextResponse.json({ ok: true, created });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : "error" }, { status: 500 });
  } finally {
    await sql.end({ timeout: 5 });
  }
}

/** GET — lista las invitaciones registradas. */
export async function GET(req: NextRequest) {
  if (!(await isOperator(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) return NextResponse.json({ ok: false, error: "sin DATABASE_URL" }, { status: 500 });
  const sql = postgres(url, { ssl: "require", max: 1, idle_timeout: 10 });
  try {
    const rows = await sql`select code, source, uses, created_at from discord_invites order by created_at`;
    return NextResponse.json({ ok: true, invites: rows });
  } catch {
    return NextResponse.json({ ok: true, invites: [] });
  } finally {
    await sql.end({ timeout: 5 });
  }
}
