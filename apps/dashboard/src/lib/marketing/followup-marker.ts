/**
 * Marcador diario del cron `growth-followups`.
 *
 * Un "próximo paso" vencido se queda vencido hasta que alguien lo edite, así que
 * sin marcador el cron avisaba del mismo paso todos los días. Se reutiliza
 * `marketing_lead_events` (misma tabla y mismo índice único `semantic_hash` que
 * `lead-sla`): `followup:<leadId>:<día>`.
 */

/** Día del marcador en UTC: estable entre regiones y entre corridas. */
export function followupDayKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** Clave de deduplicación del aviso: un recordatorio por lead y día. */
export function followupMarkerHash(leadId: string, day: string): string {
  return `followup:${leadId}:${day}`;
}
