import { NextResponse, type NextRequest } from "next/server";
import { isOperator } from "@/lib/integrations/x-oauth";
import { getDiscordBotConfig } from "@/lib/discord/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const API = "https://discord.com/api/v10";

/** GET /api/v1/admin/discord/roles — roles del servidor con su jerarquía. */
export async function GET(req: NextRequest) {
  if (!(await isOperator(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const config = getDiscordBotConfig() as unknown as { botToken: string; guildId: string };
  const headers = { Authorization: `Bot ${config.botToken}` };

  const [rolesResponse, meResponse] = await Promise.all([
    fetch(`${API}/guilds/${config.guildId}/roles`, { headers }),
    fetch(`${API}/users/@me`, { headers }),
  ]);
  if (!rolesResponse.ok) return NextResponse.json({ ok: false, error: `Discord ${rolesResponse.status}` }, { status: 502 });

  const roles = (await rolesResponse.json()) as Array<{
    id: string; name: string; color: number; position: number; managed: boolean; permissions: string;
  }>;

  return NextResponse.json({
    ok: true,
    everyoneRoleId: config.guildId,
    roles: roles
      .sort((a, b) => b.position - a.position)
      .map((role) => ({ id: role.id, name: role.name, position: role.position, managed: role.managed })),
  });
}
