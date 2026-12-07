import { NextResponse } from "next/server";
import postgres from "postgres";
import { getNexusAuthContext } from "@saasfly/shared";
import { getDiscordBotConfig, isDiscordBotConfigured } from "@/lib/discord/config";
import { countVisitorCredentials } from "@/lib/content/visitor-credentials";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/v1/tma/nexus/community
 *
 * Estado de la comunidad para el portal de Hermes: servidor, invitaciones por
 * fuente y últimas verificaciones. Sólo lectura.
 */
export async function GET(req: Request) {
  const auth = await getNexusAuthContext(new Headers(req.headers), null, "TMA");
  if (!auth.isAuthenticated) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const orgId = auth.canonicalOrgId ?? "pandoras";
  const result: Record<string, unknown> = { ok: true, orgId, configured: isDiscordBotConfigured() };

  if (isDiscordBotConfigured()) {
    try {
      const config = getDiscordBotConfig() as unknown as { botToken: string; guildId: string };
      const headers = { Authorization: `Bot ${config.botToken}` };
      const [guildResponse, channelsResponse] = await Promise.all([
        fetch(`https://discord.com/api/v10/guilds/${config.guildId}?with_counts=true`, { headers }),
        fetch(`https://discord.com/api/v10/guilds/${config.guildId}/channels`, { headers }),
      ]);
      if (guildResponse.ok) {
        const guild = (await guildResponse.json()) as { name: string; approximate_member_count?: number; approximate_presence_count?: number };
        result.guild = {
          name: guild.name,
          members: guild.approximate_member_count ?? null,
          online: guild.approximate_presence_count ?? null,
        };
      }
      if (channelsResponse.ok) {
        const channels = (await channelsResponse.json()) as Array<{ type: number }>;
        result.channels = channels.filter((c) => c.type === 0).length;
      }
    } catch {
      result.guildError = true;
    }
  }

  const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (url) {
    const sql = postgres(url, { ssl: "require", max: 1, idle_timeout: 10 });
    try {
      result.invites = await sql`
        select code, source, uses from discord_invites order by uses desc, source
      `;
    } catch {
      result.invites = [];
    } finally {
      await sql.end({ timeout: 5 });
    }
  }

  result.visitors = await countVisitorCredentials(orgId);

  return NextResponse.json(result);
}
