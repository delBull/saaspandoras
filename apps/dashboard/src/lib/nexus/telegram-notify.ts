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

/**
 * Aviso al equipo (varios destinatarios vinculados). Se usa para eventos
 * comerciales que no deben esperar a que alguien abra el panel: solicitud de
 * acceso nueva, NDA firmado, propuesta pendiente de aprobación.
 *
 * Devuelve cuántos mensajes salieron. Nunca lanza: el evento ya ocurrió.
 */
export async function notifyTeamTelegram(
  text: string,
  options: { roles?: string[] } = {},
): Promise<number> {
  try {
    const { db } = await import('@saasfly/db');
    const { nexusCollaborators } = await import('@saasfly/db/schema');
    const { and, eq, inArray, isNotNull } = await import('@saasfly/db-core');

    const conditions = [
      eq(nexusCollaborators.status, 'ACTIVE'),
      isNotNull(nexusCollaborators.telegramUserId),
      ...(options.roles?.length ? [inArray(nexusCollaborators.role, options.roles)] : []),
    ];

    const recipients = await db
      .select({ chatId: nexusCollaborators.telegramUserId })
      .from(nexusCollaborators)
      .where(and(...conditions));

    let sent = 0;
    for (const recipient of recipients) {
      if (await sendTelegramTeamMessage(recipient.chatId, text)) sent++;
    }
    return sent;
  } catch (error) {
    console.warn('[telegram-notify] notifyTeam falló:', (error as Error)?.message ?? error);
    return 0;
  }
}

/**
 * Aviso al equipo de UN tenant. Se filtra por `canonical_org_id` del colaborador
 * para no filtrar información de una organización a otra.
 */
export async function notifyTenantTelegram(
  orgSlug: string,
  text: string,
  options: { roles?: string[] } = {},
): Promise<number> {
  try {
    const { db } = await import('@saasfly/db');
    const { nexusCollaborators } = await import('@saasfly/db/schema');
    const { and, eq, inArray, isNotNull } = await import('@saasfly/db-core');

    if (!orgSlug) return 0;

    const conditions = [
      eq(nexusCollaborators.canonicalOrgId, orgSlug),
      eq(nexusCollaborators.status, 'ACTIVE'),
      isNotNull(nexusCollaborators.telegramUserId),
      ...(options.roles?.length ? [inArray(nexusCollaborators.role, options.roles)] : []),
    ];

    const recipients = await db
      .select({ chatId: nexusCollaborators.telegramUserId })
      .from(nexusCollaborators)
      .where(and(...conditions));

    let sent = 0;
    for (const recipient of recipients) {
      if (await sendTelegramTeamMessage(recipient.chatId, text)) sent++;
    }
    return sent;
  } catch (error) {
    console.warn('[telegram-notify] notifyTenant falló:', (error as Error)?.message ?? error);
    return 0;
  }
}
