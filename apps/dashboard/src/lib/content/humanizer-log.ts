/**
 * 📝 Registro del humanizador
 *
 * `humanizer-gate.ts` es puro: limpia, puntúa y decide. Este módulo escribe la
 * evidencia donde ya vive la evidencia de marketing: `marketing_lead_events` con
 * `type = 'HUMANIZER_SCORE'`, sólo cuando el correo del destinatario tiene lead.
 *
 * Reglas:
 *  - Sin lead no se inventa uno: se registra en el log del proceso y se devuelve
 *    `leadId: null`. El evento pertenece a un lead, no a una dirección suelta.
 *  - Un fallo al escribir el evento **no revierte** el envío ni la propuesta: se
 *    devuelve el error para que quien llama lo reporte. El envío ya ocurrió.
 *  - No se guarda el texto, sólo la medida (`score`, `verdict`, `surface`).
 */

import { findLeadIdByEmail, sql } from "@/lib/outreach/repo";
import { logHumanizerLine, type HumanizerSurface, type HumanizerVerdict } from "./humanizer-gate";

export interface HumanizerLogInput {
  org: string | null | undefined;
  surface: HumanizerSurface;
  score: number;
  verdict: HumanizerVerdict;
  minScore: number;
  /** Correo del destinatario cuando la superficie es un mensaje directo. */
  email?: string | null;
  /** Referencia de la fila que originó el texto (propuesta, envío, pieza). */
  reference?: string | null;
}

export type HumanizerLogResult =
  | { ok: true; leadId: string | null }
  | { ok: false; error: string };

export { logHumanizerLine };

/**
 * Deja el evento `HUMANIZER_SCORE` en el lead del correo, si existe.
 * Devuelve el identificador para que el resumen de la corrida pueda contarlo.
 */
export async function logHumanizerScore(input: HumanizerLogInput): Promise<HumanizerLogResult> {
  logHumanizerLine(input);

  const email = (input.email ?? "").trim();
  if (!email) return { ok: true, leadId: null };

  try {
    const leadId = await findLeadIdByEmail(email);
    if (!leadId) return { ok: true, leadId: null };

    const db = sql();
    await db`
      insert into marketing_lead_events (lead_id, type, payload)
      values (${leadId}::uuid, 'HUMANIZER_SCORE',
              ${db.json({
                score: Math.round(input.score),
                verdict: input.verdict,
                minScore: input.minScore,
                surface: input.surface,
                canonicalOrgId: input.org ?? null,
                reference: input.reference ?? null,
                source: "humanizer-gate",
              })})
    `;
    return { ok: true, leadId };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "error" };
  }
}
