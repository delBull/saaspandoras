/**
 * 🔒 Cuota de magic link compartida entre instancias
 *
 * El endpoint tenía los contadores en memoria del proceso (`Map`), así que en
 * serverless el límite real era `límite × instancias` y se reiniciaba en cada
 * deploy: un atacante con varias lambdas calientes podía multiplicar el envío de
 * correos desde nuestro dominio.
 *
 * Aquí la ventana vive en Postgres y se consume en **un solo statement** (mismo
 * patrón que `a2a_agent_limits` y el nonce de A2A): sin carreras, sin cron.
 *
 * Ventana: fija de 24 h por clave. Se reinicia sola al consultar.
 */
import { createHash } from 'node:crypto';
import { sql } from '@saasfly/db-core';
import { db } from '@saasfly/db';

export const MAGIC_LINK_EMAIL_DAILY_LIMIT = 3;
export const MAGIC_LINK_IP_DAILY_LIMIT = 10;
const WINDOW_MS = 24 * 60 * 60 * 1000;

export type MagicLinkLimitReason = 'EMAIL_LIMIT' | 'IP_LIMIT' | 'LIMITER_UNAVAILABLE';

export interface MagicLinkQuotaResult {
  ok: boolean;
  reason?: MagicLinkLimitReason;
  emailCount?: number;
  ipCount?: number;
}

/** El correo no se guarda en claro: se usa su hash como clave. */
export function emailLimitKey(email: string): string {
  const normalized = email.trim().toLowerCase();
  return `email:${createHash('sha256').update(normalized).digest('hex').slice(0, 48)}`;
}

export function ipLimitKey(ip: string): string {
  return `ip:${String(ip || 'unknown').slice(0, 100)}`;
}

/**
 * Consume una unidad para `key` si queda cupo. Devuelve `ok: false` con el motivo
 * cuando se agotó la ventana.
 */
async function consume(key: string, limit: number): Promise<{ ok: boolean; count: number }> {
  const result = await db.execute(sql`
    INSERT INTO portal_magic_link_limits (limit_key, window_start, count)
    VALUES (${key}, now(), 1)
    ON CONFLICT (limit_key) DO UPDATE
      SET count = CASE
            WHEN portal_magic_link_limits.window_start <= now() - interval '24 hours' THEN 1
            ELSE portal_magic_link_limits.count + 1
          END,
          window_start = CASE
            WHEN portal_magic_link_limits.window_start <= now() - interval '24 hours' THEN now()
            ELSE portal_magic_link_limits.window_start
          END,
          updated_at = now()
      WHERE (CASE
              WHEN portal_magic_link_limits.window_start <= now() - interval '24 hours' THEN 0
              ELSE portal_magic_link_limits.count
            END) < ${limit}
    RETURNING count
  `);

  const rows = (result as unknown as { rows?: Array<{ count: number }> }).rows ?? [];
  const inserted = rows[0];
  if (inserted) return { ok: true, count: Number(inserted.count) };

  // No se pudo escribir: o se agotó el cupo, o hay una fila que ya lo consumió.
  const state = await db.execute(
    sql`SELECT count, window_start FROM portal_magic_link_limits WHERE limit_key = ${key} LIMIT 1`,
  );
  const current = ((state as unknown as { rows?: Array<{ count: number; window_start: string }> }).rows ?? [])[0];
  const count = current ? Number(current.count) : limit;
  const windowStart = current ? new Date(current.window_start).getTime() : 0;
  const expired = Date.now() - windowStart >= WINDOW_MS;
  return { ok: expired, count };
}

/**
 * Verifica y consume cupo para correo e IP.
 *
 * Orden deliberado: primero el correo (es el recurso protegido: que no le llegue
 * spam a un tercero) y después la IP.
 */
export async function consumeMagicLinkQuota(input: {
  email: string;
  ip: string;
}): Promise<MagicLinkQuotaResult> {
  try {
    const email = await consume(emailLimitKey(input.email), MAGIC_LINK_EMAIL_DAILY_LIMIT);
    if (!email.ok) return { ok: false, reason: 'EMAIL_LIMIT', emailCount: email.count };

    const ip = await consume(ipLimitKey(input.ip), MAGIC_LINK_IP_DAILY_LIMIT);
    if (!ip.ok) return { ok: false, reason: 'IP_LIMIT', emailCount: email.count, ipCount: ip.count };

    return { ok: true, emailCount: email.count, ipCount: ip.count };
  } catch (err: any) {
    // Sin base no se puede garantizar el límite: fail-closed (antes se enviaba el
    // correo igual y el límite era decorativo).
    console.error('[MagicLinkLimiter] No se pudo consumir la cuota:', err?.message || err);
    return { ok: false, reason: 'LIMITER_UNAVAILABLE' };
  }
}
