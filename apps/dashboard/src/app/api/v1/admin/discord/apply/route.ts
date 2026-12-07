import { NextResponse, type NextRequest } from "next/server";
import { isOperator } from "@/lib/integrations/x-oauth";
import { getDiscordBotConfig } from "@/lib/discord/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const API = "https://discord.com/api/v10";

type Operation =
  | { action: "rename"; id: string; name: string }
  | { action: "delete"; id: string }
  | { action: "create"; name: string; type?: 0 | 4; parentId?: string | null }
  | { action: "move"; id: string; parentId: string | null; position?: number }
  | { action: "permission"; id: string; roleId: string; allow?: string; deny?: string; type?: 0 | 1 }
  | { action: "message"; id: string; content: string };

/** POST /api/v1/admin/discord/apply { operations: [...] } — cuatro acciones, nada arbitrario. */
export async function POST(req: NextRequest) {
  if (!(await isOperator(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let config: { botToken: string; guildId: string };
  try {
    config = getDiscordBotConfig() as unknown as { botToken: string; guildId: string };
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : "DISCORD_NOT_CONFIGURED" }, { status: 503 });
  }

  let body: { operations?: Operation[] };
  try {
    body = (await req.json()) as { operations?: Operation[] };
  } catch {
    return NextResponse.json({ ok: false, error: "json inválido" }, { status: 400 });
  }
  const operations = body.operations ?? [];
  if (!operations.length) return NextResponse.json({ ok: false, error: "sin operaciones" }, { status: 400 });

  const headers = {
    Authorization: `Bot ${config.botToken}`,
    "Content-Type": "application/json",
    "X-Audit-Log-Reason": "curaduria de canales (Pandora's)",
  };
  const results: Array<{ action: string; target: string; ok: boolean; detail?: string; id?: string }> = [];

  for (const op of operations) {
    try {
      if (op.action === "rename") {
        const response = await fetch(`${API}/channels/${op.id}`, { method: "PATCH", headers, body: JSON.stringify({ name: op.name }) });
        results.push({ action: "rename", target: op.name, ok: response.ok, detail: `${response.status}` });
      } else if (op.action === "delete") {
        const response = await fetch(`${API}/channels/${op.id}`, { method: "DELETE", headers });
        results.push({ action: "delete", target: op.id, ok: response.ok || response.status === 404, detail: `${response.status}` });
      } else if (op.action === "create") {
        const response = await fetch(`${API}/guilds/${config.guildId}/channels`, {
          method: "POST", headers,
          body: JSON.stringify({ name: op.name, type: op.type ?? 0, parent_id: op.parentId ?? null }),
        });
        const data = (await response.json()) as { id?: string };
        results.push({ action: "create", target: op.name, ok: response.ok, id: data.id, detail: `${response.status}` });
      } else if (op.action === "permission") {
        const response = await fetch(`${API}/channels/${op.id}/permissions/${op.roleId}`, {
          method: "PUT", headers,
          body: JSON.stringify({ allow: op.allow ?? "0", deny: op.deny ?? "0", type: op.type ?? 0 }),
        });
        results.push({ action: "permission", target: `${op.id}/${op.roleId}`, ok: response.ok, detail: `${response.status}` });
      } else if (op.action === "message") {
        const response = await fetch(`${API}/channels/${op.id}/messages`, {
          method: "POST", headers, body: JSON.stringify({ content: op.content }),
        });
        let detail = `${response.status}`;
        if (!response.ok) {
          const text = await response.text();
          detail = `${response.status} ${text.slice(0, 120)}`;
        }
        results.push({ action: "message", target: op.id, ok: response.ok, detail });
      } else if (op.action === "move") {
        const response = await fetch(`${API}/channels/${op.id}`, {
          method: "PATCH", headers,
          body: JSON.stringify({ parent_id: op.parentId, position: op.position ?? 0 }),
        });
        results.push({ action: "move", target: op.id, ok: response.ok, detail: `${response.status}` });
      }
    } catch (err) {
      results.push({ action: op.action, target: "?", ok: false, detail: err instanceof Error ? err.message : "error" });
    }
    await new Promise((resolve) => setTimeout(resolve, 350));
  }

  return NextResponse.json({ ok: results.every((r) => r.ok), results });
}
