/**
 * Aviso por Telegram del equipo (Nexus TMA).
 *
 * El TMA vive en Telegram: si una tarea se asigna y sólo llega correo, la persona
 * se entera tarde. Este helper usa el **bot del equipo** (`TELEGRAM_TEAM_BOT_TOKEN`),
 * nunca el bot de Hermes, y falla en silencio: la tarea ya está asignada y el
 * aviso in-app ya quedó; un proveedor caído no rompe el flujo.
 */
export async function sendTelegramTeamMessage(
  chatId: string | null | undefined,
  text: string,
): Promise<boolean> {
  const token = process.env.TELEGRAM_TEAM_BOT_TOKEN;
  const chat = String(chatId ?? "").trim();
  if (!token || !chat) return false;

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chat,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });
    if (!res.ok) {
      console.warn("[telegram-notify] sendMessage falló:", res.status);
      return false;
    }
    return true;
  } catch (error) {
    console.warn("[telegram-notify] error de red:", (error as Error)?.message ?? error);
    return false;
  }
}
