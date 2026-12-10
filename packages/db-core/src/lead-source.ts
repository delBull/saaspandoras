/**
 * Atribución obligatoria del lead.
 *
 * Un lead sin `source` no se rechaza (la venta no se pierde por un campo), pero
 * tampoco queda anónimo: se guarda con `source = 'unknown'` y se deja una marca
 * contable en `marketing_lead_events` para poder decir cuántos llegaron sin
 * origen. El conteo es `type = 'SOURCE_MISSING'` con
 * `semantic_hash = 'src:' || lead.id`, que además sirve de deduplicación.
 *
 * Lo usan todos los puntos de inserción de `marketing_leads` (dashboard y
 * hermes-core): una sola regla, no una copia por ruta.
 */
import type { DrizzleClient } from './index';
import { marketingLeadEvents } from './schema';
import { eq } from 'drizzle-orm';

/** Valor canónico cuando el lead entró sin atribución. */
export const MISSING_LEAD_SOURCE = 'unknown';

/** Tipo de evento con el que se cuenta un lead sin origen. */
export const SOURCE_MISSING_EVENT = 'SOURCE_MISSING';

/** `source` normalizado: el valor recibido o `unknown` si viene vacío. */
export function normalizeLeadSource(source: unknown): string {
  const value = typeof source === 'string' ? source.trim() : '';
  return value || MISSING_LEAD_SOURCE;
}

/** ¿El lead entró sin atribución real? */
export function isMissingLeadSource(source: unknown): boolean {
  const value = typeof source === 'string' ? source.trim().toLowerCase() : '';
  return !value || value === MISSING_LEAD_SOURCE;
}

/** Hash de deduplicación del evento: `src:<lead id>` (40 caracteres). */
export function missingSourceHash(leadId: string): string {
  return `${'src'}:${leadId}`;
}

export interface LeadSourceNotice {
  leadId?: string | null;
  /** El `source` que se intentó guardar (null/undefined/vacío cuenta como ausente). */
  source?: unknown;
  projectId?: number | null;
  origin?: string | null;
}

/**
 * Registra `SOURCE_MISSING` si el lead quedó sin atribución.
 *
 * No lanza: el lead ya está persistido y este evento es una marca de medición,
 * no una condición para guardarlo. El fallo se registra en consola con contexto.
 */
export async function recordMissingLeadSource(
  db: DrizzleClient,
  notice: LeadSourceNotice,
): Promise<boolean> {
  const leadId = typeof notice.leadId === 'string' ? notice.leadId.trim() : '';
  if (!leadId || !isMissingLeadSource(notice.source)) return false;

  const semanticHash = missingSourceHash(leadId);

  try {
    const existing = await db
      .select({ id: marketingLeadEvents.id })
      .from(marketingLeadEvents)
      .where(eq(marketingLeadEvents.semanticHash, semanticHash))
      .limit(1);
    if (existing.length > 0) return false;

    await db.insert(marketingLeadEvents).values({
      leadId,
      type: SOURCE_MISSING_EVENT,
      semanticHash,
      payload: {
        source: MISSING_LEAD_SOURCE,
        projectId: notice.projectId ?? null,
        origin: notice.origin ?? null,
        detectedAt: new Date().toISOString(),
      },
    });

    return true;
  } catch (error) {
    // El lead existe; esto sólo deja de contarse. Con fallo de DB se ve aquí.
    console.error(
      `[lead-source] no se pudo marcar SOURCE_MISSING para el lead ${leadId}:`,
      error instanceof Error ? error.message : error,
    );
    return false;
  }
}
