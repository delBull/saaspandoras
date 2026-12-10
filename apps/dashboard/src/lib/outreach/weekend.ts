/**
 * 🗓️ Candado de fin de semana del contacto institucional
 *
 * Un correo a un *family office* en domingo delata automatización. El candado
 * tiene dos puertas y las dos leen **la misma** configuración:
 *
 *  - `POST|GET /api/cron/outreach-proposals` — si es fin de semana no prepara
 *    propuestas (`skipped: 'WEEKEND'`);
 *  - `POST /api/v1/admin/outreach/[id]` — si es fin de semana **no envía** y
 *    responde `409 WEEKEND_HOLD`; la propuesta no cambia de estado.
 *
 * Fuente de verdad: `projects.tenantRuntimeConfig.outreach.allowWeekend`, la
 * misma llave aditiva donde ya viven `humanizer`, `voiceProfile`, `emailIdentity`
 * y `content`. No se crea una segunda configuración ni una tabla nueva.
 *
 * Regla dura: **ausencia de configuración = no se permite**. No configurar nunca
 * concede permiso para escribirle a una institución en domingo. Un valor
 * inválido tampoco lo concede y se reporta (`source: 'default'`).
 *
 * Qué **no** hace: no decide a quién se escribe, no cambia el estado de una
 * propuesta, no envía nada y no reintenta el lunes. Sólo dice «hoy no».
 */

import { normalizeOrgSlug } from "@/lib/governance/autonomy";
import { sql } from "@/lib/outreach/repo";
import {
  BUSINESS_TIMEZONE,
  isWeekendIn,
  localDateKey,
  nextBusinessDayStart,
} from "@/lib/time/business-week";

/** Código que el cron devuelve cuando se salta la corrida completa. */
export const WEEKEND_SKIP = "WEEKEND";
/** Código del 409 del envío real. */
export const WEEKEND_HOLD_CODE = "WEEKEND_HOLD";
/** Sin configuración de tenant, el fin de semana está cerrado. */
export const DEFAULT_ALLOW_WEEKEND = false;

export interface OutreachWeekendPolicy {
  allowWeekend: boolean;
  source: "tenant" | "default";
}

/**
 * Normaliza `tenantRuntimeConfig.outreach.allowWeekend`.
 *
 * Devuelve `null` cuando no hay configuración legible: quien llama usa el
 * default y lo declara. No se convierte un valor raro en `true` ni en `false`
 * inventado: se dice que no se entendió.
 */
export function parseAllowWeekend(raw: unknown): boolean | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "boolean") return raw;
  if (typeof raw === "string") {
    const value = raw.trim().toLowerCase();
    if (value === "true") return true;
    if (value === "false") return false;
    if (!value) return null;
  }
  return null;
}

/**
 * Lee la política del tenant. Un fallo de base o un valor inválido devuelven el
 * default **marcado**: no se simula configuración ausente.
 */
export async function resolveOutreachWeekendPolicy(
  org: string | null | undefined,
): Promise<OutreachWeekendPolicy> {
  const fallback: OutreachWeekendPolicy = {
    allowWeekend: DEFAULT_ALLOW_WEEKEND,
    source: "default",
  };
  const raw = String(org ?? "").trim();
  // Sin organización declarada no se lee la configuración de otra.
  if (!raw) return fallback;
  const slug = normalizeOrgSlug(raw);

  try {
    const rows = await sql()<{ allow_weekend: string | null }[]>`
      select tenant_runtime_config->'outreach'->>'allowWeekend' as allow_weekend
      from projects
      where slug = ${slug}
      limit 1
    `;
    const value = rows[0]?.allow_weekend;
    const parsed = parseAllowWeekend(value);
    if (parsed === null) {
      if (value !== null && value !== undefined && String(value).trim() !== "") {
        console.error(
          `[outreach/weekend] allowWeekend inválido para "${slug}": ${String(value).slice(0, 40)}`,
        );
      }
      return fallback;
    }
    return { allowWeekend: parsed, source: "tenant" };
  } catch (error) {
    console.error(
      `[outreach/weekend] no se pudo leer la política de "${slug}":`,
      error instanceof Error ? error.message : error,
    );
    return fallback;
  }
}

export interface WeekendDecision {
  /** `true` ⇒ no se prepara ni se envía nada en esta corrida. */
  held: boolean;
  /** Día local de negocio (`YYYY-MM-DD`), para dejar evidencia en la respuesta. */
  date: string;
  timeZone: string;
  /** Siguiente apertura (lunes 00:00 en la zona de negocio); `null` si no hay hold. */
  resumeAt: string | null;
  policy: OutreachWeekendPolicy;
}

/**
 * Decisión pura: ¿esta corrida se detiene por fin de semana?
 *
 * `now` entra como parámetro para poder probar un sábado sin tocar el reloj.
 */
export function weekendDecision(input: {
  policy: OutreachWeekendPolicy;
  now: Date;
  timeZone?: string;
}): WeekendDecision {
  const timeZone = input.timeZone ?? BUSINESS_TIMEZONE;
  const date = localDateKey(input.now, timeZone);
  const held = !input.policy.allowWeekend && isWeekendIn(input.now, timeZone);
  return {
    held,
    date,
    timeZone,
    resumeAt: held ? nextBusinessDayStart(input.now, timeZone).toISOString() : null,
    policy: input.policy,
  };
}

/** Mensaje para el operador: qué pasó y cuándo sale. */
export function weekendHoldMessage(
  resumeAt: string | null,
  timeZone: string = BUSINESS_TIMEZONE,
): string {
  if (!resumeAt) return "Fin de semana: el contacto institucional está en pausa.";
  const label = new Intl.DateTimeFormat("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone,
  }).format(new Date(resumeAt));
  return `Fin de semana: el contacto institucional no sale sábado ni domingo. Se enviará el ${label} (${timeZone}).`;
}
