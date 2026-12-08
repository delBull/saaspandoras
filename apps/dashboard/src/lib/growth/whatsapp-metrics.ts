import postgres from "postgres";
import { normalizeOrgSlug } from "@/lib/governance/autonomy";

/**
 * 📊 Métricas de WhatsApp por tenant
 *
 * Las tres que importan para cerrar: cuántas conversaciones hay, cuántas
 * esperan respuesta, y cuánto tarda la primera respuesta. Se calculan desde
 * `hermes_conversation_messages` (rol USER / ASSISTANT), no desde una tabla de
 * resumen: si no hay mensajes, se devuelve `UNAVAILABLE`, nunca un cero falso.
 */

export interface WhatsappMetrics {
  available: boolean;
  days: number;
  conversations: number;
  inbound: number;
  outbound: number;
  awaitingReply: number;
  medianFirstResponseMinutes: number | null;
  note?: string;
}

let client: ReturnType<typeof postgres> | null = null;
function sql() {
  if (!client) {
    const url =
      process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
    if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
    client = postgres(url, { ssl: "require", max: 1, idle_timeout: 15 });
  }
  return client;
}

export async function computeWhatsappMetrics(
  orgId: string | null | undefined,
  days = 7,
): Promise<WhatsappMetrics> {
  const org = normalizeOrgSlug(orgId);
  const window = Math.min(90, Math.max(1, days));
  const empty: WhatsappMetrics = {
    available: false,
    days: window,
    conversations: 0,
    inbound: 0,
    outbound: 0,
    awaitingReply: 0,
    medianFirstResponseMinutes: null,
  };

  try {
    const db = sql();
    const rows = await db<
      Array<{
        conversations: number;
        inbound: number;
        outbound: number;
        awaiting: number;
        median_minutes: number | null;
      }>
    >`
      with msgs as (
        select conversation_id, upper(role) as role, created_at
        from hermes_conversation_messages
        where organization_id = ${org}
          and created_at > now() - (${window} || ' days')::interval
      ),
      last as (
        select distinct on (conversation_id) conversation_id, role
        from msgs
        order by conversation_id, created_at desc
      ),
      first_user as (
        select conversation_id, min(created_at) as t from msgs where role = 'USER' group by 1
      ),
      first_assistant as (
        select m.conversation_id, min(m.created_at) as t
        from msgs m
        join first_user f on f.conversation_id = m.conversation_id
        where m.role = 'ASSISTANT' and m.created_at >= f.t
        group by 1
      )
      select
        (select count(distinct conversation_id) from msgs)::int as conversations,
        (select count(*) from msgs where role = 'USER')::int as inbound,
        (select count(*) from msgs where role = 'ASSISTANT')::int as outbound,
        (select count(*) from last where role = 'USER')::int as awaiting,
        (
          select percentile_cont(0.5) within group (
            order by extract(epoch from (a.t - f.t)) / 60.0
          )
          from first_user f join first_assistant a using (conversation_id)
        )::float as median_minutes
    `;

    const row = rows[0];
    if (!row) return { ...empty, note: "sin filas" };
    if (row.conversations === 0) return { ...empty, note: "sin conversaciones en la ventana" };

    return {
      available: true,
      days: window,
      conversations: row.conversations,
      inbound: row.inbound,
      outbound: row.outbound,
      awaitingReply: row.awaiting,
      medianFirstResponseMinutes:
        row.median_minutes === null ? null : Math.round(Number(row.median_minutes)),
    };
  } catch (error) {
    console.error(
      `[whatsapp-metrics] ${org}:`,
      error instanceof Error ? error.message : error,
    );
    return { ...empty, note: "no se pudieron leer las conversaciones" };
  }
}
