/**
 * Invitación de Discord del tenant.
 *
 * La fuente de verdad del enlace es `projects.extra_config.community.discordInvite`
 * (la misma que se copia en el renglón final de las plantillas de DM). Se acepta
 * sólo una URL absoluta https de Discord: cualquier otra cosa se trata como
 * ausente, igual que `captureUrl`, para no publicar jamás un enlace cojo ni un
 * `javascript:` heredado de una configuración mal escrita.
 */
export const DISCORD_INVITE_RE =
  /^https:\/\/(?:discord\.gg\/[A-Za-z0-9-]{2,64}|discord\.com\/invite\/[A-Za-z0-9-]{2,64})$/;

/** La misma invitación, embebida en un texto libre (renglón de DM, pie de correo). */
const DISCORD_INVITE_IN_TEXT_RE =
  /https:\/\/(?:discord\.gg|discord\.com\/invite)\/[A-Za-z0-9-]{2,64}/;

export function safeDiscordInvite(value: unknown): string | null {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) return null;
  return DISCORD_INVITE_RE.test(text) ? text : null;
}

/** Devuelve la invitación que haya dentro de un texto, o `null`. */
export function extractDiscordInvite(value: unknown): string | null {
  const text = typeof value === 'string' ? value : '';
  const match = text.match(DISCORD_INVITE_IN_TEXT_RE);
  return match ? safeDiscordInvite(match[0]) : null;
}

/**
 * Marca del renglón de comunidad dentro de una plantilla de DM.
 *
 * El renderizador lo reconoce para colocarlo al final, **después** del renglón de
 * captura de correo: el orden de las puertas (WhatsApp → correo → comunidad) se
 * decide en código, no en el texto que escribe quien edita la plantilla.
 */
export const COMMUNITY_DM_LINE_MARKER = 'entrar a la comunidad';
