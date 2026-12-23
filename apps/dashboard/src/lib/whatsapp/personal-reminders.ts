import postgres from "postgres";
import { sendWhatsAppMessage } from "@saasfly/shared";
import { sendEmail } from "@/lib/email/client";
import { createTenantNotification } from "@/lib/notifications/tenant-notifications";
import { formatWhatsAppText } from "./utils/formatter";

/**
 * Recordatorios personales del Fundador por WhatsApp.
 *
 * Tabla propia (`hermes_personal_reminders`) para no mezclar tareas personales
 * con `launch_events`, `nexus_tasks` ni el contenido de Pandora's. El dueño es
 * el teléfono verificado como Boss en el canal maestro; los canales de salida se
 * eligen por recordatorio (whatsapp, discord, email, nexus).
 */

export type ReminderChannel = "whatsapp" | "discord" | "email" | "nexus";

export interface PersonalReminder {
  id: string;
  ownerPhone: string;
  ownerName: string | null;
  title: string;
  notes: string | null;
  remindAt: string;
  channels: ReminderChannel[];
  status: "pending" | "sent" | "partial" | "failed" | "cancelled";
  channelResults: Record<string, { ok: boolean; detail?: string }>;
  sentAt: string | null;
  lastError: string | null;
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
          check (status in ('pending','sent','partial','failed','cancelled')),
        channel_results jsonb not null default '{}'::jsonb,
        sent_at timestamptz,
        last_error text,
        source text not null default 'whatsapp',
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      )
    `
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

export function parseReminderWhen(raw: string, now = new Date()): Date | null {
  const value = raw.trim().toLowerCase().replace(/\s+/g, " ");
  if (!value) return null;
  const relative = value.match(/^en\s+(\d{1,3})\s*(min|minutos?|h|hrs?|horas?|d|d[ií]as?)$/);
  if (relative) {
    const n = Number(relative[1]);
    const unit = relative[2] ?? "min";
    const ms = unit.startsWith("d") ? n * 86_400_000 : unit.startsWith("h") ? n * 3_600_000 : n * 60_000;
    return new Date(now.getTime() + ms);
  }
  let dayOffset: number | null = null;
  let timePart = value;
  const todayMatch = timePart.match(/^hoy(?:\s+(?:a\s+las\s+)?(\d{1,2})(?::(\d{2}))?)?$/);
  const tomorrowMatch = timePart.match(/^ma[nñ]ana(?:\s+(?:a\s+las\s+)?(\d{1,2})(?::(\d{2}))?)?$/);
  const afterTomorrowMatch = timePart.match(/^pasado\s+ma[nñ]ana(?:\s+(?:a\s+las\s+)?(\d{1,2})(?::(\d{2}))?)?$/);
  let m: RegExpMatchArray | null = null;
  if (todayMatch) { dayOffset = 0; m = todayMatch; }
  else if (tomorrowMatch) { dayOffset = 1; m = tomorrowMatch; }
  else if (afterTomorrowMatch) { dayOffset = 2; m = afterTomorrowMatch; }
  if (dayOffset !== null && m) {
    const p = cdmxParts(now);
    const base = cdmxDate(p.year, p.month, p.day, 0, 0);
    base.setUTCDate(base.getUTCDate() + dayOffset);
    const hour = m[1] ? Number(m[1]) : 9;
    const minute = m[2] ? Number(m[2]) : 0;
    return cdmxDate(base.getUTCFullYear(), base.getUTCMonth() + 1, base.getUTCDate(), hour, minute);
  }
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ t](\d{1,2}):(\d{2}))?$/);
  if (iso) return cdmxDate(Number(iso[1]), Number(iso[2]), Number(iso[3]), iso[4] ? Number(iso[4]) : 9, iso[5] ? Number(iso[5]) : 0);
  const dmy = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/);
  if (dmy) return cdmxDate(Number(dmy[3]), Number(dmy[2]), Number(dmy[1]), dmy[4] ? Number(dmy[4]) : 9, dmy[5] ? Number(dmy[5]) : 0);
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export type ParsedReminderCommand =
  | { ok: true; title: string; remindAt: Date; channels: ReminderChannel[]; notes: string | null }
  | { ok: false; error: string };

/** Acepta: `recuérdame: <texto> | <fecha/hora> | <canales>` (también sin `:`). */
export function parseReminderCommand(raw: string, now = new Date()): ParsedReminderCommand {
  const body = raw.trim().replace(/^recu[eé]rdame\b[\s:,-]*/i, "").replace(/^recordatorio\b[\s:,-]*/i, "").trim();
  const parts = body.split("|").map((p) => p.trim());
  if (parts.length < 2 || !parts[0] || !parts[1]) {
    return {
      ok: false,
      error:
        'Formato: "Hermes, recuérdame: <texto> | <fecha y hora> | <canales>". Ejemplo: "Hermes, recuérdame: llamar a Luis | mañana 09:00 | whatsapp, discord". Canales: whatsapp, discord, email, nexus o "todos".',
    };
  }
  const [title, whenRaw, channelsRaw] = parts;
  if (!title || title.length < 2) return { ok: false, error: "El recordatorio necesita un texto." };
  const remindAt = parseReminderWhen(whenRaw ?? "", now);
  if (!remindAt || Number.isNaN(remindAt.getTime())) {
    return { ok: false, error: `No entendí la fecha "${whenRaw ?? ""}". Usa "mañana 09:00", "2026-12-24 07:00" o "en 30 minutos".` };
  }
  const channels = parseReminderChannels(channelsRaw);
  const extra = parts.slice(3).join(" | ").trim();
  return { ok: true, title: title.slice(0, 240), remindAt, channels, notes: extra || null };
}

export async function createPersonalReminder(input: {
  ownerPhone: string;
  ownerName?: string | null;
  title: string;
  notes?: string | null;
  remindAt: Date;
  channels: ReminderChannel[];
  source?: string;
}): Promise<PersonalReminder> {
  await ensurePersonalRemindersSchema();
  const rows = await sql()<any[]>`
    insert into hermes_personal_reminders (owner_phone, owner_name, title, notes, remind_at, channels, source)
    values (${input.ownerPhone}, ${input.ownerName ?? null}, ${input.title}, ${input.notes ?? null}, ${input.remindAt.toISOString()}, ${JSON.stringify(input.channels)}::jsonb, ${input.source ?? "whatsapp"})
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
    status: row.status,
    channelResults: row.channel_results && typeof row.channel_results === "object" ? row.channel_results : {},
    sentAt: row.sent_at instanceof Date ? row.sent_at.toISOString() : row.sent_at ?? null,
    lastError: row.last_error ?? null,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

export async function listPersonalReminders(ownerPhone: string, limit = 10, includeDone = false): Promise<PersonalReminder[]> {
  await ensurePersonalRemindersSchema();
  const rows = await sql()<any[]>`
    select * from hermes_personal_reminders
    where owner_phone = ${ownerPhone}
      and (${includeDone}::boolean or status in ('pending','failed','partial'))
    order by remind_at asc limit ${limit}
  `;
  return rows.map(mapReminder);
}

export async function cancelPersonalReminder(ownerPhone: string, idOrText: string): Promise<PersonalReminder | null> {
  await ensurePersonalRemindersSchema();
  const value = idOrText.trim();
  if (!value) return null;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
  const rows = await sql()<any[]>`
    update hermes_personal_reminders
       set status = 'cancelled', updated_at = now()
     where owner_phone = ${ownerPhone}
       and status in ('pending','failed','partial')
       and (${uuid} and id = ${value}::uuid or title ilike ${'%' + value + '%'})
     returning *
  `;
  return rows[0] ? mapReminder(rows[0]) : null;
}

export function formatReminderForHumans(r: PersonalReminder): string {
  const when = new Date(r.remindAt).toLocaleString("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Mexico_City",
  });
  return `⏰ Recordatorio personal\n${r.title}${r.notes ? `\n${r.notes}` : ""}\n\n${when} · ${r.channels.join(", ")}`;
}

async function sendDiscord(text: string): Promise<{ ok: boolean; detail?: string }> {
  const webhook = (
    process.env.DISCORD_WEBHOOK_PERSONAL ||
    process.env.DISCORD_WEBHOOK_PANDORAS_ALERTS ||
    process.env.DISCORD_WEBHOOK_URL ||
    process.env.DISCORD_WEBHOOK_ALERTS ||
    ""
  ).trim();
  if (!webhook) return { ok: false, detail: "DISCORD_NOT_CONFIGURED" };
  try {
    const res = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: text.slice(0, 1900), allowed_mentions: { parse: [] } }),
    });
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

export async function dispatchPersonalReminder(r: PersonalReminder): Promise<Record<string, { ok: boolean; detail?: string }>> {
  const results: Record<string, { ok: boolean; detail?: string }> = {};
  const text = formatReminderForHumans(r);
  for (const channel of r.channels) {
    if (channel === "whatsapp") {
      const sent = await sendWhatsAppMessage(r.ownerPhone, formatWhatsAppText(text));
      results.whatsapp = sent.success ? { ok: true, detail: sent.messageId } : { ok: false, detail: sent.error ?? "WHATSAPP_FAILED" };
    } else if (channel === "discord") {
      results.discord = await sendDiscord(text);
    } else if (channel === "email") {
      results.email = await sendReminderEmail(r);
    } else if (channel === "nexus") {
      const ok = await createTenantNotification({
        tenantId: "pandoras",
        kind: "SYSTEM",
        severity: "info",
        title: `Recordatorio personal · ${r.title}`.slice(0, 180),
        body: `${r.notes ? `${r.notes}\n\n` : ""}${new Date(r.remindAt).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" })}`,
        link: "/nexus",
        dedupeKey: `personal_reminder:${r.id}`,
        metadata: { personalReminderId: r.id, channels: r.channels },
      });
      results.nexus = ok ? { ok: true } : { ok: false, detail: "NEXUS_NOTIFICATION_FAILED" };
    }
  }
  return results;
}

export async function sendDuePersonalReminders(options: { now?: Date; dryRun?: boolean; limit?: number } = {}) {
  await ensurePersonalRemindersSchema();
  const now = options.now ?? new Date();
  const limit = Math.min(50, Math.max(1, options.limit ?? 20));
  const dueRows = await sql()<any[]>`
    select * from hermes_personal_reminders
    where status = 'pending' and remind_at <= ${now.toISOString()}
    order by remind_at asc limit ${limit}
  `;
  if (options.dryRun) {
    return { dryRun: true, due: dueRows.map(mapReminder) };
  }
  const results: Array<{ id: string; status: string; results: Record<string, { ok: boolean; detail?: string }> }> = [];
  for (const row of dueRows) {
    const reminder = mapReminder(row);
    const channelResults = await dispatchPersonalReminder(reminder);
    const okCount = Object.values(channelResults).filter((r) => r.ok).length;
    const status = okCount === reminder.channels.length ? "sent" : okCount > 0 ? "partial" : "failed";
    const errors = Object.entries(channelResults)
      .filter(([, r]) => !r.ok)
      .map(([ch, r]) => `${ch}:${r.detail ?? "error"}`)
      .join(" | ");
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
  return { dryRun: false, checked: dueRows.length, results };
}
