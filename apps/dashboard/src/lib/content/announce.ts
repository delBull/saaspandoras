/**
 * Avisa en Discord cuando sale una pieza.
 *
 * Usa webhook y no el bot: el webhook no depende de permisos de servidor y
 * siempre cae en el canal correcto. Nunca lanza: si falla el aviso, la
 * publicación ya ocurrió y no se revierte.
 */
export async function announceDiscord(payload: {
  platform: 'instagram' | 'x' | 'facebook';
  title: string;
  url?: string | null;
  note?: string;
  org?: string | null;
}) {
  const org = String(payload.org || '').toLowerCase();
  const webhook =
    (org === 'pandoras'
      ? process.env.DISCORD_WEBHOOK_PANDORAS_ALERTS || process.env.DISCORD_WEBHOOK_ALERTS
      : org === 'snarai'
        ? process.env.DISCORD_WEBHOOK_NARAI_BUCERIAS
        : process.env.DISCORD_WEBHOOK_ALERTS) || '';
  if (!webhook) return;

  const emoji = payload.platform === 'instagram' ? '📸' : payload.platform === 'facebook' ? '📘' : '𝕏';
  const line = payload.url ? `\n${payload.url}` : '';
  const content = `${emoji} **${payload.title}**${line}${payload.note ? `\n${payload.note}` : ''}`;

  try {
    await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
    });
  } catch (err) {
    console.warn('[announceDiscord] no se pudo avisar:', err instanceof Error ? err.message : err);
  }
}
