/**
 * Reglas puras del cerrador / secuencia de seguimiento por WhatsApp.
 * Sin DB ni red: fáciles de probar y de auditar.
 */

export type FollowupTemplateKey = 'followUp' | 'closeWhatsApp';

export interface PlannedFollowup {
  step: number;
  templateKey: FollowupTemplateKey;
  scheduledAt: Date;
}

/**
 * Dos toques dentro de la ventana de servicio de 24 h de WhatsApp:
 *  1) seguimiento a las 4 h
 *  2) cierre/puente a las 20 h
 */
export const FOLLOWUP_OFFSETS_HOURS: ReadonlyArray<{ step: number; templateKey: FollowupTemplateKey; hours: number }> = [
  { step: 1, templateKey: 'followUp', hours: 4 },
  { step: 2, templateKey: 'closeWhatsApp', hours: 20 },
];

export const WHATSAPP_SERVICE_WINDOW_MS = 24 * 60 * 60 * 1000;

export function normalizeCloserPhone(phone: string | null | undefined): string {
  return String(phone ?? '').replace(/\D/g, '');
}

/**
 * Palabras/órdenes de opt-out (ES/EN), ya normalizadas (sin acentos, minúsculas).
 * Coincidencia conservadora: debe ser la intención completa del mensaje, no un
 * substring ("alto rendimiento" no es opt-out). Se admiten cortesías breves.
 */
const OPT_OUT_PATTERNS: RegExp[] = [
  /^(por favor\s+|please\s+)?(alto|stop|baja|unsubscribe|opt out|no molestar)$/,
  /^(por favor\s+|please\s+)?no\s+(me\s+)?(escribas|escriban|mandes|manden|envies|envien|molestes|molesten)(\s+mas)?(\s+(mensajes|mensaje|por\s+whatsapp))?(\s+por favor)?$/,
  /^(por favor\s+)?(quiero\s+)?(dar(me)?\s+de\s+baja|cancelar\s+(mi\s+)?suscripcion)$/,
  /^(por favor\s+)?no\s+quiero\s+recibir\s+mas\s+mensajes$/,
];

export function isOptOutMessage(text: string): boolean {
  const normalized = String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[.,!¡?¿;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized || normalized.length > 60) return false;
  return OPT_OUT_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function planFollowupsFromInbound(inboundAt: Date): PlannedFollowup[] {
  const base = inboundAt instanceof Date && !Number.isNaN(inboundAt.getTime()) ? inboundAt : new Date();
  return FOLLOWUP_OFFSETS_HOURS.map(({ step, templateKey, hours }) => ({
    step,
    templateKey,
    scheduledAt: new Date(base.getTime() + hours * 3_600_000),
  }));
}

export function isWithinWhatsAppServiceWindow(
  lastInboundAt: Date | string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!lastInboundAt) return false;
  const inbound = lastInboundAt instanceof Date ? lastInboundAt : new Date(lastInboundAt);
  if (Number.isNaN(inbound.getTime())) return false;
  const elapsed = now.getTime() - inbound.getTime();
  return elapsed >= 0 && elapsed <= WHATSAPP_SERVICE_WINDOW_MS;
}

export function closerFollowupBlockReason(input: {
  optedOut: boolean;
  paused: boolean;
  handoff: boolean;
  hasLead: boolean;
  consent: boolean;
  closed: boolean;
  serviceWindowOpen: boolean;
}): string | null {
  if (input.optedOut) return 'OPTED_OUT';
  if (input.paused) return 'PAUSED_BY_OWNER';
  if (input.handoff) return 'HUMAN_HANDOFF';
  if (input.closed) return 'LEAD_CLOSED';
  if (!input.hasLead) return 'NO_LEAD';
  if (!input.consent) return 'NO_CONSENT';
  if (!input.serviceWindowOpen) return 'WINDOW_EXPIRED';
  return null;
}
