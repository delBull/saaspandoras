import postgres from "postgres";
import { sendInteractiveMessage, sendWhatsAppMessage } from "@saasfly/shared";
import { sendEmail } from "@/lib/email/client";
import { createTenantNotification } from "@/lib/notifications/tenant-notifications";
import { formatWhatsAppText } from "./utils/formatter";
import { reminderTemplateConfig, sendWhatsAppTemplate } from "./template-client";

/**
 * Recordatorios personales del Fundador por WhatsApp.
 *
 * Tabla propia (`hermes_personal_reminders`) para no mezclar tareas personales
 * con `launch_events`, `nexus_tasks` ni el contenido de Pandora's. El dueño es
 * el teléfono verificado como Boss en el canal maestro; los canales de salida se
 * eligen por recordatorio (whatsapp, discord, email, nexus).
 */

export type ReminderChannel = "whatsapp" | "discord" | "email" | "nexus";
export type ReminderRecurrence = "daily" | "weekly";

export interface PersonalReminder {
  id: string;
  ownerPhone: string;
  ownerName: string | null;
  title: string;
  notes: string | null;
  remindAt: string;
  channels: ReminderChannel[];
  recurrence: ReminderRecurrence | null;
  status: "pending" | "processing" | "sent" | "partial" | "failed" | "cancelled" | "done";
  channelResults: Record<string, { ok: boolean; detail?: string }>;
  sentAt: string | null;
  lastError: string | null;
  ackedAt: string | null;
  ackSource: string | null;
  completedAt: string | null;
  snoozedUntil: string | null;
  followUpSentAt: string | null;
  followUpCount: number;
  createdAt: string;
}

let client: ReturnType<typeof postgres> | null = null;
function sql() {
  if (!client) {
    const url =
      process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
    if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
    client = postgres(url, { ssl: "require", max: 3, idle_timeout: 20, onnotice: () => undefined });
  }
  return client;
}

let ready: Promise<unknown> | null = null;
export async function ensurePersonalRemindersSchema() {
  if (!ready) {
    ready = sql()`
      create table if not exists hermes_personal_reminders (
        id uuid primary key default gen_random_uuid(),
        owner_phone text not null,
        owner_name text,
        title text not null,
        notes text,
        remind_at timestamptz not null,
        timezone text not null default 'America/Mexico_City',
        channels jsonb not null default '["whatsapp"]'::jsonb,
        status text not null default 'pending'
          check (status in ('pending','processing','sent','partial','failed','cancelled','done')),
        channel_results jsonb not null default '{}'::jsonb,
        sent_at timestamptz,
        last_error text,
        acked_at timestamptz,
        ack_source text,
        completed_at timestamptz,
        snoozed_until timestamptz,
        follow_up_sent_at timestamptz,
        follow_up_count integer not null default 0,
        recurrence text,
        source text not null default 'whatsapp',
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      )
    `
      .then(() => sql()`alter table hermes_personal_reminders add column if not exists acked_at timestamptz`)
      .then(() => sql()`alter table hermes_personal_reminders add column if not exists ack_source text`)
      .then(() => sql()`alter table hermes_personal_reminders add column if not exists completed_at timestamptz`)
      .then(() => sql()`alter table hermes_personal_reminders add column if not exists snoozed_until timestamptz`)
      .then(() => sql()`alter table hermes_personal_reminders add column if not exists follow_up_sent_at timestamptz`)
      .then(() => sql()`alter table hermes_personal_reminders add column if not exists follow_up_count integer not null default 0`)
      .then(() => sql()`alter table hermes_personal_reminders add column if not exists recurrence text`)
      .then(() =>
        sql().unsafe(
          `alter table hermes_personal_reminders drop constraint if exists hermes_personal_reminders_recurrence_check;
           alter table hermes_personal_reminders add constraint hermes_personal_reminders_recurrence_check
             check (recurrence is null or recurrence in ('daily','weekly'));`,
        ),
      )
      .then(() =>
        sql().unsafe(
          `alter table hermes_personal_reminders drop constraint if exists hermes_personal_reminders_status_check;
           alter table hermes_personal_reminders add constraint hermes_personal_reminders_status_check
             check (status in ('pending','processing','sent','partial','failed','cancelled','done'));`,
        ),
      )
      .then(() =>
        sql()`create index if not exists hermes_personal_reminders_due_idx on hermes_personal_reminders (status, remind_at)`,
      )
      .catch((err) => {
        ready = null;
        throw err;
      });
  }
  return ready;
}

const CHANNEL_WORDS: Record<string, ReminderChannel> = {
  whatsapp: "whatsapp",
  wsp: "whatsapp",
  wa: "whatsapp",
  discord: "discord",
  email: "email",
  correo: "email",
  mail: "email",
  nexus: "nexus",
  tma: "nexus",
  todos: "whatsapp",
  todo: "whatsapp",
  all: "whatsapp",
};

export function parseReminderChannels(raw: string | undefined): ReminderChannel[] {
  const value = String(raw ?? "").toLowerCase();
  if (!value.trim()) return ["whatsapp"];
  if (/\b(todos|todo|all)\b/.test(value)) return ["whatsapp", "discord", "email", "nexus"];
  const out: ReminderChannel[] = [];
  for (const token of value.split(/[^a-z]+/i).filter(Boolean)) {
    const mapped = CHANNEL_WORDS[token];
    if (mapped && !out.includes(mapped)) out.push(mapped);
  }
  return out.length ? out : ["whatsapp"];
}

function cdmxParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute") };
}

function cdmxDate(year: number, month: number, day: number, hour: number, minute: number): Date {
  return new Date(`${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00-06:00`);
}

function normalizeNaturalText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseClockToken(raw: string | undefined): { hour: number; minute: number } | null {
  if (!raw) return null;
  let t = normalizeNaturalText(raw)
    .replace(/^a\s+las?\s+/, "")
    .replace(/^al\s+/, "")
    .replace(/^las?\s+/, "")
    .replace(/\./g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!t) return null;
  if (t === "mediodia") return { hour: 12, minute: 0 };
  if (t === "medianoche") return { hour: 0, minute: 0 };
  let meridiem: "am" | "pm" | null = null;
  const dayPart = t.match(/\bde\s+la\s+(manana|tarde|noche)\b/);
  if (dayPart) {
    meridiem = dayPart[1] === "manana" ? "am" : "pm";
    t = t.replace(/\bde\s+la\s+(manana|tarde|noche)\b/, "").trim();
  }
  t = t.replace(/\ben\s+punto\b/, "").trim();
  let extraMinutes = 0;
  if (/\by\s+media\b/.test(t)) {
    extraMinutes = 30;
    t = t.replace(/\by\s+media\b/, "").trim();
  } else if (/\by\s+cuarto\b/.test(t)) {
    extraMinutes = 15;
    t = t.replace(/\by\s+cuarto\b/, "").trim();
  } else if (/\bmenos\s+cuarto\b/.test(t)) {
    extraMinutes = -15;
    t = t.replace(/\bmenos\s+cuarto\b/, "").trim();
  }
  const m = t.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
  if (!m) return null;
  let hour = Number(m[1]);
  let minute = (m[2] ? Number(m[2]) : 0) + extraMinutes;
  if (minute < 0) { hour -= 1; minute += 60; }
  if (minute >= 60) { hour += 1; minute -= 60; }
  const ap = m[3] ?? meridiem;
  if (ap === "pm" && hour < 12) hour += 12;
  if (ap === "am" && hour === 12) hour = 0;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

/**
 * Detecta expresiones de recurrencia ("todos los días", "cada lunes").
 * Devuelve el tipo y el texto con la marca reemplazada por una fecha concreta
 * para reutilizar el parser natural existente.
 */
function applyRecurrenceMarker(raw: string, now: Date): { recurrence: ReminderRecurrence; when: Date; matchText: string; textWithoutMarker: string } | null {
  const normalized = normalizeNaturalText(raw);
  const marker = normalized.match(/\b(?:todos?\s+los|cada)\s+(dias?|manana|tarde|noche|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/);
  if (!marker) return null;
  const unit = marker[1]!;
  const isDaily = /^(?:dias?|manana|tarde|noche)$/.test(unit);
  const recurrence: ReminderRecurrence = isDaily ? "daily" : "weekly";
  // Sustituye la marca por "hoy"/"mañana" o por el día de la semana para que el
  // parser natural resuelva la próxima fecha concreta.
  const idx = marker.index ?? 0;
  const tail = raw.slice(idx + marker[0].length);
  let replacement: string;
  if (isDaily) {
    const p = cdmxParts(now);
    const clockProbe = tail.match(/^\s*(?:a\s+las?|las?)?\s*([^\s,;]+(?:\s+(?:y\s+media|y\s+cuarto|menos\s+cuarto))?(?:\s+de\s+la\s+(?:manana|tarde|noche))?|\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/i);
    const clock = parseClockToken(clockProbe?.[1]);
    if (clock) {
      const candidate = cdmxDate(p.year, p.month, p.day, clock.hour, clock.minute);
      replacement = candidate.getTime() > now.getTime() ? "hoy" : "manana";
    } else {
      replacement = "hoy";
    }
  } else {
    replacement = unit;
  }
  const textWithoutMarker = raw.slice(0, idx) + replacement + tail;
  const found = extractNaturalWhen(textWithoutMarker, now);
  if (!found) return null;
  return { recurrence, when: found.when, matchText: found.matchText, textWithoutMarker };
}

function parseNaturalDateTime(raw: string, now: Date): Date | null {
  const value = raw.trim().toLowerCase().replace(/\s+/g, " ");
  if (!value) return null;
  const normalized = normalizeNaturalText(value);
  const p = cdmxParts(now);
  const currentDay = cdmxDate(p.year, p.month, p.day, 0, 0);
  const weekdayIndex: Record<string, number> = {
    domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6,
  };
  const months: Record<string, number> = {
    enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6,
    julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
  };
  // hoy / mañana / pasado mañana / ayer / anteayer (con hora opcional)
  const dayMatch = normalized.match(/^(?:(?:el|para el|este)\s+)?(hoy|manana|pasado manana|ayer|anteayer)(?:\s+(.+))?$/);
  if (dayMatch) {
    const offset =
      dayMatch[1] === "hoy" ? 0
        : dayMatch[1] === "manana" ? 1
          : dayMatch[1] === "pasado manana" ? 2
            : dayMatch[1] === "ayer" ? -1
              : -2;
    let time = parseClockToken(dayMatch[2]);
    if (!dayMatch[2]) time = { hour: 9, minute: 0 };
    if (!time) return null;
    const base = new Date(currentDay.getTime());
    base.setUTCDate(base.getUTCDate() + offset);
    return cdmxDate(base.getUTCFullYear(), base.getUTCMonth() + 1, base.getUTCDate(), time.hour, time.minute);
  }
  // día de la semana (con número de día opcional)
  const weekdayMatch = normalized.match(/^(?:(?:el|para el|este|proximo|siguiente)\s+)?(domingo|lunes|martes|miercoles|jueves|viernes|sabado)(?:\s+(\d{1,2}))?(?:\s+(.+))?$/);
  if (weekdayMatch) {
    const target = weekdayIndex[weekdayMatch[1]!] ?? 0;
    const explicitDay = weekdayMatch[2] ? Number(weekdayMatch[2]) : null;
    const tail = weekdayMatch[3];
    const time = tail ? parseClockToken(tail) : { hour: 9, minute: 0 };
    if (!time) return null;
    if (explicitDay !== null) {
      let year = p.year;
      let month = p.month;
      let candidate = cdmxDate(year, month, explicitDay, time.hour, time.minute);
      if (candidate.getTime() < now.getTime()) {
        month += 1;
        if (month > 12) { month = 1; year += 1; }
        candidate = cdmxDate(year, month, explicitDay, time.hour, time.minute);
      }
      return candidate;
    }
    const currentWeekday = new Date(currentDay.getTime()).getUTCDay();
    let offset = (target - currentWeekday + 7) % 7;
    let candidate = cdmxDate(p.year, p.month, p.day, time.hour, time.minute);
    candidate.setUTCDate(candidate.getUTCDate() + offset);
    if (candidate.getTime() <= now.getTime()) {
      offset += 7;
      candidate = cdmxDate(p.year, p.month, p.day, time.hour, time.minute);
      candidate.setUTCDate(candidate.getUTCDate() + offset);
    }
    return candidate;
  }
  // "27 de diciembre" / "27 de diciembre de 2026"
  const monthName = normalized.match(/^(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+(?:de\s+)?(\d{4}))?(?:\s+(.+))?$/);
  if (monthName) {
    const day = Number(monthName[1]);
    const month = months[monthName[2]!]!;
    let year = monthName[3] ? Number(monthName[3]) : p.year;
    const time = monthName[4] ? parseClockToken(monthName[4]) : { hour: 9, minute: 0 };
    if (!time) return null;
    let candidate = cdmxDate(year, month, day, time.hour, time.minute);
    if (!monthName[3] && candidate.getTime() < now.getTime()) {
      candidate = cdmxDate(year + 1, month, day, time.hour, time.minute);
    }
    return candidate;
  }
  // ISO: 2026-12-28 10:00 / 2026-12-28 a las 10am
  const iso = normalized.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:\s+(.+))?$/);
  if (iso) {
    const time = iso[4] ? parseClockToken(iso[4]) : { hour: 9, minute: 0 };
    if (!time) return null;
    return cdmxDate(Number(iso[1]), Number(iso[2]), Number(iso[3]), time.hour, time.minute);
  }
  // d/m o d/m/yyyy (opcional hora)
  const dmy = normalized.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?:\s+(.+))?$/);
  if (dmy) {
    const rawYear = dmy[3] ? Number(dmy[3]) : p.year;
    const year = rawYear < 100 ? 2000 + rawYear : rawYear;
    const time = dmy[4] ? parseClockToken(dmy[4]) : { hour: 9, minute: 0 };
    if (!time) return null;
    return cdmxDate(year, Number(dmy[2]), Number(dmy[1]), time.hour, time.minute);
  }
  // Hora suelta con marca explícita: "a las 11", "11:30", "10am", "mediodía".
  // Un número desnudo ("10") NO se interpreta como hora.
  const hasExplicitTimeMarker = /(?:^|\s)(?:a\s+las?|las?|(?:am|pm|a\.m\.|p\.m\.)|\d{1,2}:\d{2}|de\s+la\s+(?:mañana|tarde|noche)|mediod[ií]a|medianoche|y\s+media|y\s+cuarto|menos\s+cuarto)/i.test(value);
  if (hasExplicitTimeMarker) {
    const bareClock = parseClockToken(normalized);
    if (bareClock) {
      let candidate = cdmxDate(p.year, p.month, p.day, bareClock.hour, bareClock.minute);
      if (candidate.getTime() <= now.getTime()) {
        const base = new Date(currentDay.getTime());
        base.setUTCDate(base.getUTCDate() + 1);
        candidate = cdmxDate(base.getUTCFullYear(), base.getUTCMonth() + 1, base.getUTCDate(), bareClock.hour, bareClock.minute);
      }
      return candidate;
    }
  }
  return null;
}

export function parseReminderWhen(raw: string, now = new Date()): Date | null {
  const value = raw.trim().toLowerCase().replace(/\s+/g, " ");
  if (!value) return null;
  const relative = value.match(/^en\s+(\d{1,3})\s*(min|minutos?|h|hrs?|horas?|d|d[ií]as?|sem|semanas?)$/);
  if (relative) {
    const n = Number(relative[1]);
    const unit = relative[2] ?? "min";
    const ms = unit.startsWith("sem")
      ? n * 7 * 86_400_000
      : unit.startsWith("d")
        ? n * 86_400_000
        : unit.startsWith("h")
          ? n * 3_600_000
          : n * 60_000;
    return new Date(now.getTime() + ms);
  }
  const natural = parseNaturalDateTime(value, now);
  if (natural) return natural;
  // Sólo se acepta ISO con zona explícita; nunca `new Date(texto suelto)` porque
  // V8 interpreta números y frases en la TZ del servidor y agenda fechas falsas.
  if (/^\d{4}-\d{2}-\d{2}t\d{2}:\d{2}(?::\d{2})?(?:z|[+-]\d{2}:?\d{2})$/i.test(value)) {
    const zoned = new Date(value);
    return Number.isNaN(zoned.getTime()) ? null : zoned;
  }
  return null;
}

const CLOCK_PATTERN = String.raw`(?:\s+(?:a\s+las?|las?)?\s*(?:\d{1,2}(?::\d{2})?(?:\s*(?:am|pm|a\.m\.|p\.m\.))?(?:\s+(?:y\s+media|y\s+cuarto|menos\s+cuarto))?(?:\s+de\s+la\s+(?:ma[nñ]ana|tarde|noche))?|mediod[ií]a|medianoche))`;
const NATURAL_WHEN_RE = new RegExp(
  `(?:(?:el|para\\s+el|este|pr[oó]ximo)?\\s*(?:hoy|ma[nñ]ana|pasado\\s+ma[nñ]ana|ayer|anteayer|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)(?:\\s+\\d{1,2})?${CLOCK_PATTERN}?|\\d{4}-\\d{2}-\\d{2}${CLOCK_PATTERN}?|\\d{1,2}\\/\\d{1,2}(?:\\/\\d{2,4})?${CLOCK_PATTERN}?|\\d{1,2}\\s+de\\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\\s+(?:de\\s+)?\\d{4})?${CLOCK_PATTERN}?|\\ben\\s+\\d{1,3}\\s*(?:min|minutos?|h|hrs?|horas?|d|d[ií]as?|sem|semanas?))`,
  "gi",
);

export function extractNaturalWhen(text: string, now = new Date()): { when: Date; matchText: string; index: number } | null {
  const matches = Array.from(text.matchAll(NATURAL_WHEN_RE));
  for (let i = matches.length - 1; i >= 0; i--) {
    const m = matches[i]!;
    const when = parseReminderWhen(m[0], now);
    if (when && !Number.isNaN(when.getTime())) {
      return { when, matchText: m[0], index: m.index ?? 0 };
    }
  }
  return null;
}

function extractEmails(text: string | undefined): string[] {
  return String(text ?? "")
    .split(/[,\s;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter((e) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e));
}

export type ParsedReminderCommand =
  | { ok: true; title: string; remindAt: Date; channels: ReminderChannel[]; notes: string | null; recurrence: ReminderRecurrence | null }
  | { ok: false; error: string };

/**
 * Acepta:
 *  - `recuérdame: <texto> | <fecha/hora> | <canales>`
 *  - lenguaje natural: `recuérdame llamar a Félix mañana a las 10am`
 *  - recurrente: `recuérdame llamar a Luis todos los lunes a las 9am`
 */
export function parseReminderCommand(raw: string, now = new Date()): ParsedReminderCommand {
  const body = raw.trim().replace(/^recu[eé]rdame\b[\s:,-]*/i, "").replace(/^recordatorio\b[\s:,-]*/i, "").trim();
  const parts = body.split("|").map((p) => p.trim());
  if (parts.length >= 2 && parts[0] && parts[1]) {
    const [title, whenRaw, channelsRaw] = parts;
    if (!title || title.length < 2) return { ok: false, error: "El recordatorio necesita un texto." };
    const remindAt = parseReminderWhen(whenRaw ?? "", now);
    if (!remindAt || Number.isNaN(remindAt.getTime())) {
      return { ok: false, error: `No entendí la fecha "${whenRaw ?? ""}". Usa "mañana 09:00", "lunes 28 a las 10am", "2026-12-24 07:00" o "en 30 minutos".` };
    }
    if (remindAt.getTime() <= now.getTime()) {
      return { ok: false, error: `La fecha "${whenRaw ?? ""}" ya pasó. Dime una fecha futura.` };
    }
    const channels = parseReminderChannels(channelsRaw);
    const extra = parts.slice(3).join(" | ").trim();
    return { ok: true, title: title.slice(0, 240), remindAt, channels, notes: extra || null, recurrence: null };
  }
  const recurrenceSpec = applyRecurrenceMarker(body, now);
  if (recurrenceSpec) {
    const title = recurrenceSpec.textWithoutMarker
      .slice(0, recurrenceSpec.textWithoutMarker.toLowerCase().indexOf(recurrenceSpec.matchText.toLowerCase()))
      .trim()
      .replace(/[,;:\-]+$/, "")
      .replace(/\s+(?:el|para|a\s+las?|de|todos?\s+los|cada)$/i, "")
      .trim();
    if (title.length >= 2) {
      const matchIdx = recurrenceSpec.textWithoutMarker.toLowerCase().indexOf(recurrenceSpec.matchText.toLowerCase());
      const tail = recurrenceSpec.textWithoutMarker.slice(matchIdx + recurrenceSpec.matchText.length).trim();
      const channels = tail ? parseReminderChannels(tail) : (["whatsapp"] as ReminderChannel[]);
      if (recurrenceSpec.when.getTime() <= now.getTime()) {
        return { ok: false, error: "No pude calcular la próxima fecha del recordatorio recurrente. Indica día y hora, por ejemplo: \"todos los lunes a las 9am\"." };
      }
      return { ok: true, title: title.slice(0, 240), remindAt: recurrenceSpec.when, channels, notes: null, recurrence: recurrenceSpec.recurrence };
    }
  }
  const found = extractNaturalWhen(body, now);
  if (found) {
    const title = body
      .slice(0, found.index)
      .trim()
      .replace(/[,;:\-]+$/, "")
      .replace(/\s+(?:el|para|a\s+las?|de)$/i, "")
      .trim();
    if (title.length >= 2) {
      if (found.when.getTime() <= now.getTime()) {
        return { ok: false, error: "Esa fecha ya pasó. Dime una fecha futura para el recordatorio." };
      }
      const tail = body.slice(found.index + found.matchText.length).trim();
      const channels = tail ? parseReminderChannels(tail) : (["whatsapp"] as ReminderChannel[]);
      return { ok: true, title: title.slice(0, 240), remindAt: found.when, channels, notes: null, recurrence: null };
    }
  }
  return {
    ok: false,
    error:
      'Formato: "Hermes, recuérdame: <texto> | <fecha y hora> | <canales>" o natural: "Hermes, recuérdame llamar a Luis mañana a las 9am". Recurrente: "todos los lunes a las 9am". Canales: whatsapp, discord, email, nexus o "todos".',
  };
}

export type ParsedAgendaCommand =
  | { ok: true; title: string; when: Date; durationMinutes: number; participantEmails: string[] }
  | { ok: false; error: string };

/**
 * Acepta el formato estricto con `|` y también lenguaje natural:
 *  - `agenda: Llamada con Félix | 2026-12-28 10:00 | 30 | felix@correo.com`
 *  - `agenda con Félix el lunes 28 a las 10am`
 */
export function parseAgendaCommand(raw: string, now = new Date()): ParsedAgendaCommand {
  const text = raw.trim().replace(/^[:\-\s]+/, "").trim();
  if (!text) {
    return {
      ok: false,
      error: 'Formato: "Hermes, agenda: Título | 2026-12-28 10:00 | 30 | correo@ejemplo.com" o "Hermes, agenda con Félix el lunes 28 a las 10am".',
    };
  }
  if (text.includes("|")) {
    const parts = text.split("|").map((p) => p.trim());
    const [title, dateRaw, durationRaw, inviteesRaw] = parts;
    const when = dateRaw ? parseReminderWhen(dateRaw, now) : null;
    if (!title || !when) {
      return {
        ok: false,
        error: 'Formato: "Hermes, agenda: Título | 2026-12-28 10:00 | 30 | correo@ejemplo.com". La hora sin zona se interpreta como CDMX.',
      };
    }
    if (when.getTime() <= now.getTime()) {
      return { ok: false, error: "La fecha de la reunión ya pasó. Dime una fecha futura." };
    }
    const duration = Math.min(480, Math.max(15, Number(durationRaw) || 30));
    return { ok: true, title: title.slice(0, 240), when, durationMinutes: duration, participantEmails: extractEmails(inviteesRaw) };
  }
  const found = extractNaturalWhen(text, now);
  if (!found) {
    return {
      ok: false,
      error: 'No entendí la fecha. Usa "Hermes, agenda con Félix el lunes 28 a las 10am" o "Hermes, agenda: Título | 2026-12-28 10:00 | 30 | correo@ejemplo.com".',
    };
  }
  if (found.when.getTime() <= now.getTime()) {
    return { ok: false, error: "La fecha de la reunión ya pasó. Dime una fecha futura." };
  }
  let title = text
    .slice(0, found.index)
    .trim()
    .replace(/[,;:\-]+$/, "")
    .replace(/\s+(?:el|para|a\s+las?|de)$/i, "")
    .trim();
  if (!title) title = "Reunión";
  else if (/^con\s+/i.test(title)) title = `Reunión ${title}`;
  const tail = text.slice(found.index + found.matchText.length).trim();
  const durationMatch = normalizeNaturalText(tail).match(/\b(?:por\s+)?(media\s+hora|(\d{1,3})\s*(?:min|minutos?|h|hrs?|horas?))\b/);
  let durationMinutes = 30;
  if (durationMatch) {
    if (durationMatch[1] === "media hora") durationMinutes = 30;
    else if (durationMatch[2]) {
      const n = Number(durationMatch[2]);
      durationMinutes = /\dh|\bhoras?\b/.test(durationMatch[1] ?? "") ? n * 60 : n;
    }
    durationMinutes = Math.min(480, Math.max(15, durationMinutes));
  }
  return { ok: true, title: title.slice(0, 240), when: found.when, durationMinutes, participantEmails: extractEmails(tail) };
}

export async function createPersonalReminder(input: {
  ownerPhone: string;
  ownerName?: string | null;
  title: string;
  notes?: string | null;
  remindAt: Date;
  channels: ReminderChannel[];
  recurrence?: ReminderRecurrence | null;
  source?: string;
}): Promise<PersonalReminder> {
  await ensurePersonalRemindersSchema();
  const rows = await sql()<any[]>`
    insert into hermes_personal_reminders (owner_phone, owner_name, title, notes, remind_at, channels, recurrence, source)
    values (${input.ownerPhone}, ${input.ownerName ?? null}, ${input.title}, ${input.notes ?? null}, ${input.remindAt.toISOString()}, ${JSON.stringify(input.channels)}::jsonb, ${input.recurrence ?? null}, ${input.source ?? "whatsapp"})
    returning *
  `;
  return mapReminder(rows[0]);
}

function mapReminder(row: any): PersonalReminder {
  return {
    id: String(row.id),
    ownerPhone: String(row.owner_phone),
    ownerName: row.owner_name ?? null,
    title: String(row.title),
    notes: row.notes ?? null,
    remindAt: row.remind_at instanceof Date ? row.remind_at.toISOString() : String(row.remind_at),
    channels: Array.isArray(row.channels) ? row.channels : [],
    recurrence: row.recurrence === "daily" || row.recurrence === "weekly" ? row.recurrence : null,
    status: row.status,
    channelResults: row.channel_results && typeof row.channel_results === "object" ? row.channel_results : {},
    sentAt: row.sent_at instanceof Date ? row.sent_at.toISOString() : row.sent_at ?? null,
    lastError: row.last_error ?? null,
    ackedAt: row.acked_at instanceof Date ? row.acked_at.toISOString() : row.acked_at ?? null,
    ackSource: row.ack_source ?? null,
    completedAt: row.completed_at instanceof Date ? row.completed_at.toISOString() : row.completed_at ?? null,
    snoozedUntil: row.snoozed_until instanceof Date ? row.snoozed_until.toISOString() : row.snoozed_until ?? null,
    followUpSentAt: row.follow_up_sent_at instanceof Date ? row.follow_up_sent_at.toISOString() : row.follow_up_sent_at ?? null,
    followUpCount: Number(row.follow_up_count ?? 0) || 0,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

export async function listPersonalReminders(ownerPhone: string, limit = 10, includeDone = false): Promise<PersonalReminder[]> {
  await ensurePersonalRemindersSchema();
  const rows = await sql()<any[]>`
    select * from hermes_personal_reminders
    where owner_phone = ${ownerPhone}
      and (
        ${includeDone}::boolean
        or status in ('pending','processing','failed','partial')
        or (status = 'sent' and acked_at is null)
      )
    order by remind_at asc limit ${limit}
  `;
  return rows.map(mapReminder);
}

export async function cancelPersonalReminder(ownerPhone: string, idOrText: string): Promise<PersonalReminder | null> {
  await ensurePersonalRemindersSchema();
  const value = idOrText.trim();
  if (!value) {
    const latest = await resolvePersonalReminder(ownerPhone, null);
    if (!latest) return null;
    const rows = await sql()<any[]>`
      update hermes_personal_reminders
         set status = 'cancelled', updated_at = now()
       where owner_phone = ${ownerPhone} and id = ${latest.id}::uuid
       returning *
    `;
    return rows[0] ? mapReminder(rows[0]) : null;
  }
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
  const rows = await sql()<any[]>`
    update hermes_personal_reminders
       set status = 'cancelled', updated_at = now()
     where owner_phone = ${ownerPhone}
       and status in ('pending','failed','partial','sent')
       and (${uuid} and id = ${value}::uuid or id::text ilike ${value + '%'} or title ilike ${'%' + value + '%'})
     returning *
  `;
  return rows[0] ? mapReminder(rows[0]) : null;
}

export function parseSnoozeDuration(raw: string, now = new Date()): Date | null {
  const value = raw.trim().toLowerCase();
  if (!value) return new Date(now.getTime() + 24 * 3_600_000);
  const m = value.match(/^(?:en\s+)?(\d{1,3})\s*(m|min|minutos?|h|hrs?|horas?|d|d[ií]as?)$/);
  if (m) {
    const n = Number(m[1]);
    const unit = m[2] ?? "h";
    const ms = unit.startsWith("d") ? n * 86_400_000 : unit.startsWith("h") ? n * 3_600_000 : n * 60_000;
    return new Date(now.getTime() + ms);
  }
  return parseReminderWhen(value, now);
}

export type ParsedReminderAction =
  | { action: "done" | "ack"; ref: string | null }
  | { action: "snooze"; ref: string | null; until: Date };

/**
 * Interpreta tanto los ids de botones de WhatsApp (`rem_done:<uuid>`,
 * `rem_ack:<uuid>`, `rem_snooze:<uuid>:24h`) como respuestas conversacionales
 * del Boss: "listo", "entendido", "mantener 4h", "listo 577f252b".
 */
export function parseReminderActionCommand(raw: string, now = new Date()): ParsedReminderAction | null {
  const text = raw.trim().replace(/^hermes[,\s]+/i, "").replace(/^[¿?¡!\s]+/, "").trim();
  if (!text) return null;
  const button = text.match(/^rem_(done|ack|snooze):([0-9a-f-]{8,64})(?::(.+))?$/i);
  if (button) {
    const kind = String(button[1] ?? "").toLowerCase();
    const ref = String(button[2] ?? "");
    if (!ref) return null;
    if (kind === "done") return { action: "done", ref };
    if (kind === "ack") return { action: "ack", ref };
    const until = parseSnoozeDuration(button[3] ?? "24h", now);
    return until ? { action: "snooze", ref, until } : null;
  }
  const done = text.match(/^(?:listo|hecho|completado|terminado)\b[\s:,-]*(.*)$/i);
  if (done) {
    const ref = done[1]?.trim() || null;
    return { action: "done", ref };
  }
  const ack = text.match(/^(?:entendido|enterado|visto|recibido)\b[\s:,-]*(.*)$/i);
  if (ack) {
    const ref = ack[1]?.trim() || null;
    return { action: "ack", ref };
  }
  // Reprogramación natural: "muévelo a las 11", "mejor el martes a las 10",
  // "cámbialo a mañana 9am", "reprograma 577f252b a las 12".
  const reschedule = text.match(
    /^(?:mejor(?:\s+que)?|m[uú]?[eé]ve(?:lo)?|mover|c[aá]mbia(?:lo)?|cambiar|reprograma(?:r)?|recorrer?|recorre(?:lo)?)\b[\s:,-]*(.*)$/i,
  );
  if (reschedule) {
    let rest = (reschedule[1] ?? "").trim();
    let ref: string | null = null;
    const refMatch = rest.match(/^([0-9a-f]{8}(?:-[0-9a-f-]{4,})?)\s+(.*)$/i);
    if (refMatch) {
      ref = refMatch[1]!;
      rest = refMatch[2]!.trim();
    }
    if (!rest) return null;
    const until = parseSnoozeDuration(rest, now);
    return until ? { action: "snooze", ref, until } : null;
  }
  const snooze = text.match(/^(?:mantener|mant[eé]n|posponer|pospone|recu[eé]rdame\s+luego|recordar\s+luego)\b[\s:,-]*(.*)$/i);
  if (snooze) {
    const rawRest = (snooze[1] ?? "").trim();
    if (!rawRest) {
      const until = parseSnoozeDuration("", now);
      return until ? { action: "snooze", ref: null, until } : null;
    }
    const tokens = rawRest.split(/\s+/);
    const first = tokens[0] ?? "";
    const looksLikeDuration = /^(?:en|\d{1,3}(?:m|min|minutos?|h|hrs?|horas?|d|d[ií]as?)|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4}|hoy|ma[nñ]ana)$/i.test(first);
    const ref = looksLikeDuration ? null : first;
    const durationRaw = looksLikeDuration ? rawRest : tokens.slice(1).join(" ").trim() || "24h";
    const until = parseSnoozeDuration(durationRaw, now);
    return until ? { action: "snooze", ref, until } : null;
  }
  return null;
}

export async function resolvePersonalReminder(ownerPhone: string, ref?: string | null): Promise<PersonalReminder | null> {
  await ensurePersonalRemindersSchema();
  const value = String(ref ?? "").trim();
  let rows: any[];
  if (!value) {
    rows = await sql()<any[]>`
      select * from hermes_personal_reminders
      where owner_phone = ${ownerPhone}
        and (status in ('pending','processing','partial','failed') or (status = 'sent' and acked_at is null))
      order by updated_at desc limit 1
    `;
  } else {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
    const prefix = value + "%";
    const like = "%" + value + "%";
    rows = await sql()<any[]>`
      select * from hermes_personal_reminders
      where owner_phone = ${ownerPhone}
        and (
          ${uuid} and id = ${value}::uuid
          or id::text ilike ${prefix}
          or title ilike ${like}
        )
      order by
        case when status in ('sent','pending','processing','partial','failed') then 0 else 1 end,
        updated_at desc
      limit 1
    `;
  }
  return rows[0] ? mapReminder(rows[0]) : null;
}

async function markReminderNexusNotificationRead(reminderId: string): Promise<void> {
  try {
    await sql()`
      update hermes_tenant_notifications
         set read_at = now()
       where tenant_id = 'pandoras'
         and dedupe_key = ${`personal_reminder:${reminderId}`}
         and read_at is null
    `;
  } catch (err) {
    console.warn("[personal-reminders] no se pudo marcar notificación Nexus como leída:", (err as Error).message);
  }
}

export async function ackPersonalReminder(ownerPhone: string, ref?: string | null, source = "whatsapp"): Promise<PersonalReminder | null> {
  const found = await resolvePersonalReminder(ownerPhone, ref);
  if (!found) return null;
  await ensurePersonalRemindersSchema();
  const rows = await sql()<any[]>`
    update hermes_personal_reminders
       set acked_at = coalesce(acked_at, now()),
           ack_source = ${source},
           updated_at = now()
     where id = ${found.id} and owner_phone = ${ownerPhone}
     returning *
  `;
  return rows[0] ? mapReminder(rows[0]) : null;
}

export async function completePersonalReminder(ownerPhone: string, ref?: string | null, source = "whatsapp"): Promise<PersonalReminder | null> {
  const found = await resolvePersonalReminder(ownerPhone, ref);
  if (!found) return null;
  await ensurePersonalRemindersSchema();
  const rows = await sql()<any[]>`
    update hermes_personal_reminders
       set status = 'done',
           completed_at = coalesce(completed_at, now()),
           acked_at = coalesce(acked_at, now()),
           ack_source = ${source},
           updated_at = now()
     where id = ${found.id} and owner_phone = ${ownerPhone}
     returning *
  `;
  if (rows[0]) await markReminderNexusNotificationRead(found.id);
  return rows[0] ? mapReminder(rows[0]) : null;
}

export async function snoozePersonalReminder(
  ownerPhone: string,
  ref: string | null | undefined,
  until: Date,
  source = "whatsapp",
): Promise<PersonalReminder | null> {
  const found = await resolvePersonalReminder(ownerPhone, ref);
  if (!found) return null;
  await ensurePersonalRemindersSchema();
  const rows = await sql()<any[]>`
    update hermes_personal_reminders
       set status = 'pending',
           remind_at = ${until.toISOString()},
           snoozed_until = ${until.toISOString()},
           sent_at = null,
           follow_up_sent_at = null,
           follow_up_count = 0,
           channel_results = '{}'::jsonb,
           last_error = null,
           acked_at = null,
           ack_source = ${source},
           completed_at = null,
           updated_at = now()
     where id = ${found.id} and owner_phone = ${ownerPhone}
     returning *
  `;
  if (rows[0]) await markReminderNexusNotificationRead(found.id);
  return rows[0] ? mapReminder(rows[0]) : null;
}

function reminderButtons(id: string) {
  return [
    { type: "reply" as const, reply: { id: `rem_done:${id}`, title: "Listo" } },
    { type: "reply" as const, reply: { id: `rem_ack:${id}`, title: "Entendido" } },
    { type: "reply" as const, reply: { id: `rem_snooze:${id}:24h`, title: "Mantener 24h" } },
  ];
}

export function formatReminderForHumans(r: PersonalReminder, options: { followUp?: boolean } = {}): string {
  const when = new Date(r.remindAt).toLocaleString("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Mexico_City",
  });
  const lines = [
    options.followUp ? "🔔 Sigue pendiente" : "⏰ Recordatorio personal",
    "",
    `**${r.title}**`,
  ];
  if (r.notes) lines.push("", r.notes);
  lines.push("", `📅 ${when}`);
  if (r.recurrence === "daily") lines.push("🔁 Todos los días");
  else if (r.recurrence === "weekly") lines.push("🔁 Cada semana");
  lines.push(`📣 ${r.channels.join(", ")}`);
  return lines.join("\n");
}

/** Próxima ocurrencia de un recordatorio recurrente estrictamente futura. */
export function nextRecurrenceDate(remindAt: Date, recurrence: ReminderRecurrence, now = new Date()): Date {
  const stepMs = recurrence === "weekly" ? 7 * 86_400_000 : 86_400_000;
  let next = new Date(remindAt.getTime());
  while (next.getTime() <= now.getTime()) {
    next = new Date(next.getTime() + stepMs);
  }
  return next;
}

async function sendDiscord(
  r: PersonalReminder,
  options: { followUp?: boolean } = {},
): Promise<{ ok: boolean; detail?: string }> {
  const webhook = (
    process.env.DISCORD_WEBHOOK_PERSONAL ||
    process.env.DISCORD_WEBHOOK_PANDORAS_ALERTS ||
    process.env.DISCORD_WEBHOOK_URL ||
    process.env.DISCORD_WEBHOOK_ALERTS ||
    ""
  ).trim();
  if (!webhook) return { ok: false, detail: "DISCORD_NOT_CONFIGURED" };
  const when = new Date(r.remindAt).toLocaleString("es-MX", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "America/Mexico_City",
  });
  const embed = {
    title: options.followUp ? "🔔 Sigue pendiente" : "⏰ Recordatorio personal",
    description: `**${String(r.title).slice(0, 240)}**${
      r.notes ? `\n${String(r.notes).slice(0, 1500)}` : ""
    }`,
    color: options.followUp ? 0xf59e0b : 0x3b82f6,
    fields: [
      { name: "Cuándo", value: when, inline: true },
      {
        name: "Repite",
        value:
          r.recurrence === "daily"
            ? "Todos los días"
            : r.recurrence === "weekly"
              ? "Cada semana"
              : "Una vez",
        inline: true,
      },
      { name: "Canales", value: r.channels.join(", ") || "—", inline: true },
      {
        name: "Cómo responder",
        value: "En WhatsApp: **Listo** · **Entendido** · **Mantener 24h**",
      },
    ],
    footer: { text: "Hermes · recordatorio personal" },
  };
  try {
    let res = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ embeds: [embed], allowed_mentions: { parse: [] } }),
    });
    if (!res.ok) {
      // Fallback legible si el webhook no acepta embeds.
      const content = `${formatReminderForHumans(r, options)}\n\nResponde en WhatsApp: Listo · Entendido · Mantener 24h`.slice(0, 1900);
      res = await fetch(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
      });
    }
    return res.ok ? { ok: true } : { ok: false, detail: `DISCORD_${res.status}` };
  } catch (err) {
    return { ok: false, detail: (err as Error).message.slice(0, 160) };
  }
}

async function sendReminderEmail(r: PersonalReminder): Promise<{ ok: boolean; detail?: string }> {
  const to = (
    process.env.PERSONAL_REMINDER_EMAIL ||
    process.env.ADMIN_EMAIL ||
    process.env.NEXUS_ADMIN_EMAIL ||
    ""
  ).trim();
  if (!to) return { ok: false, detail: "PERSONAL_REMINDER_EMAIL_NOT_CONFIGURED" };
  try {
    const when = new Date(r.remindAt).toLocaleString("es-MX", { dateStyle: "full", timeStyle: "short", timeZone: "America/Mexico_City" });
    await sendEmail({
      to,
      subject: `⏰ Recordatorio personal · ${r.title}`.slice(0, 160),
      html: `<div style="font-family:system-ui,sans-serif;line-height:1.6"><h2>Recordatorio personal</h2><p><strong>${escapeHtml(r.title)}</strong></p>${r.notes ? `<p>${escapeHtml(r.notes)}</p>` : ""}<p style="color:#666">${escapeHtml(when)}</p></div>`,
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, detail: (err as Error).message.slice(0, 160) };
  }
}

function escapeHtml(value: string): string {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
}

export async function dispatchPersonalReminder(
  r: PersonalReminder,
  options: { followUp?: boolean } = {},
): Promise<Record<string, { ok: boolean; detail?: string }>> {
  const results: Record<string, { ok: boolean; detail?: string }> = {};
  const text = formatReminderForHumans(r, options);
  for (const channel of r.channels) {
    if (channel === "whatsapp") {
      const body = formatWhatsAppText(text);
      let sent = await sendInteractiveMessage(r.ownerPhone, "button", {
        body: body.slice(0, 1024),
        footer: "Hermes · recordatorio personal",
        buttons: reminderButtons(r.id),
      });
      if (!sent.success) {
        const fallback = await sendWhatsAppMessage(
          r.ownerPhone,
          formatWhatsAppText(`${text}\n\nResponde: Listo · Entendido · Mantener 24h`),
        );
        sent = fallback.success
          ? { success: true, messageId: fallback.messageId }
          : { success: false, error: fallback.error ?? sent.error ?? "WHATSAPP_FAILED" };
      }
      // Fuera de la ventana de 24 h Meta rechaza texto/interactive. Si hay una
      // plantilla aprobada configurada, se usa como último intento explícito.
      if (!sent.success) {
        const template = reminderTemplateConfig();
        if (template.configured) {
          const when = new Date(r.remindAt).toLocaleString("es-MX", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "America/Mexico_City",
          });
          const templated = await sendWhatsAppTemplate({
            to: r.ownerPhone,
            templateName: template.name,
            language: template.language,
            bodyParams: [r.title, r.notes || "—", when],
          });
          if (templated.success) {
            results.whatsapp = {
              ok: true,
              detail: `${templated.messageId ?? "template"}:${template.name}`,
            };
            continue;
          }
          results.whatsapp = {
            ok: false,
            detail: `${sent.error ?? "WHATSAPP_FAILED"} · template:${templated.error ?? "failed"}`,
          };
          continue;
        }
      }
      results.whatsapp = sent.success ? { ok: true, detail: sent.messageId } : { ok: false, detail: sent.error ?? "WHATSAPP_FAILED" };
    } else if (channel === "discord") {
      results.discord = await sendDiscord(r, options);
    } else if (channel === "email") {
      results.email = await sendReminderEmail(r);
    } else if (channel === "nexus") {
      const ok = await createTenantNotification({
        tenantId: "pandoras",
        kind: "SYSTEM",
        severity: "info",
        title: `${options.followUp ? "Sigue pendiente" : "Recordatorio personal"} · ${r.title}`.slice(0, 180),
        body: [
          r.notes ? String(r.notes) : null,
          "",
          `📅 ${new Date(r.remindAt).toLocaleString("es-MX", { dateStyle: "full", timeStyle: "short", timeZone: "America/Mexico_City" })}`,
          r.recurrence === "daily"
            ? "🔁 Todos los días"
            : r.recurrence === "weekly"
              ? "🔁 Cada semana"
              : null,
          "",
          "Responde en WhatsApp: Listo · Entendido · Mantener 24h",
        ]
          .filter((line): line is string => line !== null)
          .join("\n"),
        link: "/nexus",
        dedupeKey: `personal_reminder:${r.id}`,
        metadata: { personalReminderId: r.id, channels: r.channels },
      });
      results.nexus = ok ? { ok: true } : { ok: false, detail: "NEXUS_NOTIFICATION_FAILED" };
    }
  }
  return results;
}

export async function sendDuePersonalReminders(
  options: { now?: Date; dryRun?: boolean; limit?: number; followUpHours?: number } = {},
) {
  await ensurePersonalRemindersSchema();
  const now = options.now ?? new Date();
  const limit = Math.min(50, Math.max(1, options.limit ?? 20));
  const configuredFollowUp = Number(process.env.REMINDER_FOLLOWUP_HOURS || 20);
  const followUpHours = Math.min(23, Math.max(1, Number.isFinite(options.followUpHours) ? Number(options.followUpHours) : configuredFollowUp || 20));
  // Recupera filas que quedaron en `processing` por un crash previo.
  await sql()`
    update hermes_personal_reminders
       set status = 'pending', updated_at = now()
     where status = 'processing' and updated_at < now() - interval '10 minutes'
  `;
  const dueRows = await sql()<any[]>`
    select * from hermes_personal_reminders
    where status = 'pending' and remind_at <= ${now.toISOString()}
    order by remind_at asc limit ${limit}
  `;
  const followUpCutoff = new Date(now.getTime() - followUpHours * 3_600_000).toISOString();
  const followUpRows = await sql()<any[]>`
    select * from hermes_personal_reminders
    where status = 'sent'
      and acked_at is null
      and completed_at is null
      and sent_at is not null
      and sent_at <= ${followUpCutoff}
      and follow_up_sent_at is null
    order by sent_at asc limit ${limit}
  `;
  if (options.dryRun) {
    return { dryRun: true, due: dueRows.map(mapReminder), followUps: followUpRows.map(mapReminder) };
  }
  const results: Array<{ id: string; status: string; results: Record<string, { ok: boolean; detail?: string }> }> = [];
  for (const row of dueRows) {
    // Claim atómico: si dos corridas del cron coinciden, sólo una toma la fila.
    const claimed = await sql()<any[]>`
      update hermes_personal_reminders
         set status = 'processing', updated_at = now()
       where id = ${row.id} and status = 'pending'
       returning *
    `;
    if (!claimed[0]) continue;
    const reminder = mapReminder(claimed[0]);
    const channelResults = await dispatchPersonalReminder(reminder);
    const okCount = Object.values(channelResults).filter((r) => r.ok).length;
    const status = okCount === reminder.channels.length ? "sent" : okCount > 0 ? "partial" : "failed";
    const errors = Object.entries(channelResults)
      .filter(([, r]) => !r.ok)
      .map(([ch, r]) => `${ch}:${r.detail ?? "error"}`)
      .join(" | ");
    if (okCount > 0 && reminder.recurrence) {
      const next = nextRecurrenceDate(new Date(reminder.remindAt), reminder.recurrence, now);
      await sql()`
        update hermes_personal_reminders
           set status = 'pending',
               remind_at = ${next.toISOString()},
               channel_results = ${JSON.stringify(channelResults)}::jsonb,
               sent_at = ${now.toISOString()},
               last_error = null,
               acked_at = null,
               ack_source = null,
               completed_at = null,
               snoozed_until = null,
               follow_up_sent_at = null,
               follow_up_count = 0,
               updated_at = now()
         where id = ${reminder.id}
      `;
      results.push({ id: reminder.id, status: "sent_recurring", results: channelResults, nextRemindAt: next.toISOString() } as any);
    } else {
      await sql()`
        update hermes_personal_reminders
           set status = ${status},
               channel_results = ${JSON.stringify(channelResults)}::jsonb,
               sent_at = ${okCount > 0 ? now.toISOString() : null},
               last_error = ${errors || null},
               updated_at = now()
         where id = ${reminder.id}
      `;
      results.push({ id: reminder.id, status, results: channelResults });
    }
  }
  const followUpResults: Array<{ id: string; results: Record<string, { ok: boolean; detail?: string }> }> = [];
  for (const row of followUpRows) {
    // Claim atómico del seguimiento: sólo una corrida lo manda.
    const claimed = await sql()<any[]>`
      update hermes_personal_reminders
         set follow_up_sent_at = now(), follow_up_count = follow_up_count + 1, updated_at = now()
       where id = ${row.id} and status = 'sent' and acked_at is null and completed_at is null and follow_up_sent_at is null
       returning *
    `;
    if (!claimed[0]) continue;
    const reminder = mapReminder(claimed[0]);
    const channelResults = await dispatchPersonalReminder(reminder, { followUp: true });
    const okCount = Object.values(channelResults).filter((r) => r.ok).length;
    const errors = Object.entries(channelResults)
      .filter(([, r]) => !r.ok)
      .map(([ch, r]) => `followup ${ch}:${r.detail ?? "error"}`)
      .join(" | ");
    if (errors) {
      await sql()`
        update hermes_personal_reminders
           set last_error = ${errors.slice(0, 500)}, updated_at = now()
         where id = ${reminder.id}
      `;
    }
    followUpResults.push({ id: reminder.id, results: channelResults, ok: okCount > 0 } as any);
  }
  return { dryRun: false, checked: dueRows.length, results, followUpHours, followUpsChecked: followUpRows.length, followUpResults };
}
