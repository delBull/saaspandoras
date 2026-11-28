/**
 * 🚦 Cuota de mensajes por agente A2A
 *
 * Un agente externo puede martillar el ingress (cada mensaje cuesta firmas,
 * consultas y a veces GPU). El control vive aquí, en una sola operación SQL:
 *
 *   - ventana de 1 hora y de 1 día **fijas**, con reinicio perezoso (sin cron);
 *   - incremento y verificación en el MISMO statement (atómico, sin carreras);
 *   - límites por agente, no por persona: `a2a_agent_limits`.
 *
 * Si no hay fila de límites, se crea con los valores por defecto del esquema.
 */
import { sql } from '@saasfly/db-core';
import { db } from '@saasfly/db-core';

export interface A2AQuotaResult {
  ok: boolean;
  reason?: 'SUSPENDED' | 'HOUR_LIMIT' | 'DAY_LIMIT';
  retryAfterSeconds?: number;
  usedThisHour?: number;
  usedToday?: number;
}

export async function consumeA2AAgentQuota(agentId: string): Promise<A2AQuotaResult> {
  try {
    // Alta perezosa: el agente recién creado ya tiene límites por defecto.
    await db.execute(
      sql`INSERT INTO a2a_agent_limits (agent_id) VALUES (${agentId}) ON CONFLICT (agent_id) DO NOTHING`,
    );

    const result = await db.execute(sql`
      UPDATE a2a_agent_limits
         SET used_this_hour = CASE
               WHEN hour_window_start IS NULL OR hour_window_start <= now() - interval '1 hour'
               THEN 1 ELSE used_this_hour + 1 END,
             hour_window_start = CASE
               WHEN hour_window_start IS NULL OR hour_window_start <= now() - interval '1 hour'
               THEN now() ELSE hour_window_start END,
             used_today = CASE
               WHEN day_window_start IS NULL OR day_window_start <= now() - interval '1 day'
               THEN 1 ELSE used_today + 1 END,
             day_window_start = CASE
               WHEN day_window_start IS NULL OR day_window_start <= now() - interval '1 day'
               THEN now() ELSE day_window_start END,
             updated_at = now()
       WHERE agent_id = ${agentId}
         AND suspended_at IS NULL
         AND (CASE
                WHEN hour_window_start IS NULL OR hour_window_start <= now() - interval '1 hour'
                THEN 0 ELSE used_this_hour END) < max_messages_per_hour
         AND (CASE
                WHEN day_window_start IS NULL OR day_window_start <= now() - interval '1 day'
                THEN 0 ELSE used_today END) < max_messages_per_day
      RETURNING used_this_hour, used_today, max_messages_per_hour, max_messages_per_day
    `);

    const row = ((result as unknown as { rows?: any[] }).rows ?? (result as unknown as any[]))?.[0];
    if (row) {
      return {
        ok: true,
        usedThisHour: Number(row.used_this_hour),
        usedToday: Number(row.used_today),
      };
    }

    // No se pudo incrementar: o está suspendido, o se agotó una ventana.
    const state = await db.execute(
      sql`SELECT suspended_at, used_this_hour, used_today, max_messages_per_hour, max_messages_per_day,
                 hour_window_start, day_window_start
            FROM a2a_agent_limits WHERE agent_id = ${agentId} LIMIT 1`,
    );
    const current = ((state as unknown as { rows?: any[] }).rows ?? (state as unknown as any[]))?.[0];

    if (!current) return { ok: false, reason: 'SUSPENDED' };
    if (current.suspended_at) return { ok: false, reason: 'SUSPENDED' };

    const hourStart = current.hour_window_start ? new Date(current.hour_window_start).getTime() : 0;
    const hourExpired = Date.now() - hourStart >= 60 * 60 * 1000;
    if (!hourExpired) {
      const retry = Math.max(1, Math.ceil((hourStart + 60 * 60 * 1000 - Date.now()) / 1000));
      return { ok: false, reason: 'HOUR_LIMIT', retryAfterSeconds: retry };
    }
    return { ok: false, reason: 'DAY_LIMIT' };
  } catch (err: any) {
    // Sin cuota no se ejecuta: fail-closed (el agente puede reintentar).
    console.error('[A2AQuota] No se pudo consumir la cuota:', err?.message || err);
    return { ok: false, reason: 'SUSPENDED' };
  }
}
