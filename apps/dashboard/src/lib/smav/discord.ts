/**
 * Avisos internos de SMAV por Discord.
 *
 * Usa el webhook de alertas de Pandora's (mismo canal que el resto de avisos
 * internos). Nunca lanza: devuelve si el mensaje salió y por qué no.
 */

export interface SmavDiscordField {
  name: string;
  value: string;
  inline?: boolean;
}

export interface SmavDiscordInput {
  title: string;
  description?: string;
  fields?: SmavDiscordField[];
  color?: number;
  link?: string;
  footer?: string;
}

export interface SmavDiscordResult {
  sent: boolean;
  status?: number;
  reason?: string;
}

export async function sendSmavDiscord(input: SmavDiscordInput): Promise<SmavDiscordResult> {
  const webhookUrl = process.env.DISCORD_WEBHOOK_PANDORAS_ALERTS || process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) {
    console.warn("[SMAV] Discord webhook no configurado; aviso omitido.");
    return { sent: false, reason: "NOT_CONFIGURED" };
  }

  const fields = [...(input.fields ?? [])];
  if (input.link) {
    fields.push({ name: "Abrir", value: input.link, inline: false });
  }

  const payload = {
    username: "Pandora's · SMAV",
    embeds: [
      {
        title: input.title,
        description: input.description ?? undefined,
        color: input.color ?? 0x8b5cf6,
        fields: fields.slice(0, 25).map((field) => ({
          ...field,
          value: String(field.value ?? "—").slice(0, 1024) || "—",
        })),
        timestamp: new Date().toISOString(),
        footer: { text: input.footer ?? "Pandora's · SMAV Pandoras" },
      },
    ],
  };

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      console.error(`[SMAV] Discord respondió ${response.status}`);
      return { sent: false, status: response.status, reason: `HTTP_${response.status}` };
    }
    return { sent: true, status: response.status };
  } catch (error) {
    console.error(
      "[SMAV] Error enviando aviso a Discord:",
      error instanceof Error ? error.message : error,
    );
    return { sent: false, reason: "NETWORK" };
  }
}
