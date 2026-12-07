import { NextResponse, type NextRequest } from "next/server";
import { isOperator } from "@/lib/integrations/x-oauth";
import { getDiscordBotConfig } from "@/lib/discord/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const API = "https://discord.com/api/v10";

/**
 * GET /api/v1/admin/discord/channels
 *
 * Inventario del servidor: categorías, canales, tipo y si tienen mensajes.
 * Sólo lectura. Sirve para decidir qué depurar antes de abrir la comunidad.
 */
export async function GET(req: NextRequest) {
  if (!(await isOperator(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let config: { botToken: string; guildId: string };
  try {
    config = getDiscordBotConfig() as unknown as { botToken: string; guildId: string };
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "DISCORD_NOT_CONFIGURED" },
      { status: 503 },
    );
  }

  const headers = { Authorization: `Bot ${config.botToken}` };
  const withMessages = req.nextUrl.searchParams.get("messages") === "1";

  // Diagnóstico de permisos de un canal concreto.
  const debugChannel = req.nextUrl.searchParams.get("debug");
  if (debugChannel) {
    const [channel, me] = await Promise.all([
      fetch(`${API}/channels/${debugChannel}`, { headers }),
      fetch(`${API}/users/@me`, { headers }),
    ]);
    const channelData = (await channel.json()) as {
      name?: string;
      parent_id?: string | null;
      permission_overwrites?: Array<{ id: string; type: number; allow: string; deny: string }>;
    };
    const meData = (await me.json()) as { id?: string };
    const member = await fetch(`${API}/guilds/${config.guildId}/members/${meData.id}`, { headers });
    const memberData = (await member.json()) as { roles?: string[] };
    return NextResponse.json({ ok: true, channel: channelData, botUserId: meData.id, botRoles: memberData.roles ?? [] });
  }

  try {
    const [guildResponse, channelsResponse] = await Promise.all([
      fetch(`${API}/guilds/${config.guildId}?with_counts=true`, { headers }),
      fetch(`${API}/guilds/${config.guildId}/channels`, { headers }),
    ]);
    if (!guildResponse.ok || !channelsResponse.ok) {
      return NextResponse.json(
        { ok: false, error: `Discord ${guildResponse.status}/${channelsResponse.status}` },
        { status: 502 },
      );
    }

    const guild = (await guildResponse.json()) as { name: string; approximate_member_count?: number };
    const channels = (await channelsResponse.json()) as Array<{
      id: string;
      name: string;
      type: number;
      parent_id: string | null;
      position: number;
      topic?: string | null;
    }>;

    const TYPE: Record<number, string> = {
      0: "texto",
      2: "voz",
      4: "categoría",
      5: "anuncios",
      13: "escenario",
      15: "foro",
    };

    const result = await Promise.all(
      channels
        .sort((a, b) => a.position - b.position)
        .map(async (channel) => {
          let messages: number | null = null;
          if (withMessages && (channel.type === 0 || channel.type === 5)) {
            const response = await fetch(`${API}/channels/${channel.id}/messages?limit=100`, { headers });
            if (response.ok) {
              const data = (await response.json()) as unknown[];
              messages = data.length;
            }
          }
          return {
            id: channel.id,
            name: channel.name,
            type: TYPE[channel.type] ?? `tipo ${channel.type}`,
            parent: channel.parent_id,
            position: channel.position,
            messages,
          };
        }),
    );

    return NextResponse.json({
      ok: true,
      guild: { id: config.guildId, name: guild.name, members: guild.approximate_member_count ?? null },
      channels: result,
    });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : "error" }, { status: 500 });
  }
}
