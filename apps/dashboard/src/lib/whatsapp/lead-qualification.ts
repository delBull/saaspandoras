import postgres from "postgres";
import { registerVerticalLead } from "@/lib/marketing/vertical-leads";

/**
 * Bienvenida y calificación determinista para leads nuevos que escriben al
 * número maestro de Pandora's (p. ej. desde el link de WhatsApp de Instagram).
 *
 * Es un flujo de conversación corto y auditable: no concede permisos, no
 * promete resultados y no sustituye al CRM. Guarda el perfil declarado por la
 * persona en `hermes_lead_qualifications` (independiente de tareas personales
 * del Fundador). Sólo se activa si no hay conversación previa de esa persona;
 * si ya existe, el turno sigue al runtime normal de Hermes.
 */

export type QualificationTopic = "operacion" | "activo" | "solo_info";

export interface LeadQualification {
  phone: string;
  name: string | null;
  step: "topic" | "role" | "need" | "done";
  status: "in_progress" | "completed";
  topic: QualificationTopic | null;
  role: string | null;
  need: string | null;
  consentEmail: string | null;
  source: string | null;
  createdAt: string;
  updatedAt: string;
}

let client: ReturnType<typeof postgres> | null = null;
function sql() {
  if (!client) {
    const url =
      process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
    if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
    client = postgres(url, { ssl: "require", max: 2, idle_timeout: 20, onnotice: () => undefined });
  }
  return client;
}

let ready: Promise<unknown> | null = null;
export async function ensureLeadQualificationSchema() {
  if (!ready) {
    ready = sql()`
      create table if not exists hermes_lead_qualifications (
        phone         text primary key,
        name          text,
        step          text not null default 'topic'
                      check (step in ('topic','role','need','done')),
        status        text not null default 'in_progress'
                      check (status in ('in_progress','completed')),
        topic         text check (topic in ('operacion','activo','solo_info')),
        role          text,
        need          text,
        consent_email text,
        source        text,
        created_at    timestamptz not null default now(),
        updated_at    timestamptz not null default now(),
        expires_at    timestamptz not null default now() + interval '24 hours',
        crm_lead_id   text
      )
    `
      .then(() => sql()`alter table hermes_lead_qualifications add column if not exists crm_lead_id text`)
      .catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

function mapRow(row: any): LeadQualification {
  return {
    phone: String(row.phone),
    name: row.name ?? null,
    step: row.step,
    status: row.status,
    topic: row.topic ?? null,
    role: row.role ?? null,
    need: row.need ?? null,
    consentEmail: row.consent_email ?? null,
    source: row.source ?? null,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
  };
}

export async function getLeadQualification(phone: string): Promise<LeadQualification | null> {
  await ensureLeadQualificationSchema();
  const rows = await sql()<any[]>`
    select * from hermes_lead_qualifications
    where phone = ${phone} and expires_at > now()
    limit 1
  `;
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function getOrCreateLeadQualification(input: {
  phone: string;
  name?: string | null;
  source?: string | null;
}): Promise<{ row: LeadQualification; created: boolean }> {
  await ensureLeadQualificationSchema();
  const existing = await sql()<any[]>`
    select * from hermes_lead_qualifications
    where phone = ${input.phone} and expires_at > now()
    limit 1
  `;
  if (existing[0]) return { row: mapRow(existing[0]), created: false };
  const inserted = await sql()<any[]>`
    insert into hermes_lead_qualifications (phone, name, source)
    values (${input.phone}, ${input.name ?? null}, ${input.source ?? null})
    on conflict (phone) do update
      set name = excluded.name,
          step = 'topic',
          status = 'in_progress',
          topic = null,
          role = null,
          need = null,
          consent_email = null,
          source = excluded.source,
          updated_at = now(),
          expires_at = now() + interval '24 hours'
    returning *
  `;
  return { row: mapRow(inserted[0]), created: true };
}

export async function hasPriorHermesConversation(conversationId: string): Promise<boolean> {
  try {
    const rows = await sql()<Array<{ count: string }>>`
      select count(*)::text as count
      from hermes_conversation_messages
      where conversation_id = ${conversationId} and role = 'USER'
      limit 1
    `;
    return Number(rows[0]?.count ?? 0) > 0;
  } catch {
    // Si la tabla no responde, no bloqueamos el flujo normal de Hermes.
    return true;
  }
}

export function buildQualificationWelcome(): string {
  return [
    "Hola, soy Hermes, de Pandora's. Gracias por escribir.",
    "",
    "Para orientarte sin vueltas, ¿qué te trae hoy? Responde con el número o la palabra:",
    "1) OPERACIÓN — ordenar captación, CRM y seguimiento",
    "2) ACTIVO — revisar un activo real y su due diligence",
    "3) SOLO_INFO — conocer cómo opera Pandora's",
  ].join("\n");
}

export function parseQualificationTopic(raw: string): QualificationTopic | null {
  const value = raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
  if (/^(1|operacion|operacion comercial|hermes|growth|ordenar|operar)\b/.test(value)) return "operacion";
  if (/^(2|activo|activos|rwa|due diligence|revisar)\b/.test(value)) return "activo";
  if (/^(3|solo[_ ]?info|informacion|info|conocer|solo conocer)\b/.test(value)) return "solo_info";
  return null;
}

function landingFor(topic: QualificationTopic): string {
  if (topic === "operacion") return "https://pandoras.finance/es/hermes";
  if (topic === "activo") return "https://pandoras.finance/es/rwa/aplicar";
  return "https://pandoras.finance/v3";
}

function extractEmail(raw: string): string | null {
  const m = raw.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return m ? m[0].toLowerCase() : null;
}

export interface QualificationTurnResult {
  reply: string;
  completed: boolean;
  row: LeadQualification;
}

export async function advanceLeadQualification(
  current: LeadQualification,
  messageText: string,
): Promise<QualificationTurnResult> {
  const text = messageText.trim().slice(0, 600);
  const db = sql();
  if (current.step === "topic") {
    const topic = parseQualificationTopic(text);
    if (!topic) {
      return {
        reply: "No entendí la opción. Responde 1 (OPERACIÓN), 2 (ACTIVO) o 3 (SOLO_INFO).",
        completed: false,
        row: current,
      };
    }
    const rows = await db<any[]>`
      update hermes_lead_qualifications
         set topic = ${topic}, step = 'role', updated_at = now(), expires_at = now() + interval '24 hours'
       where phone = ${current.phone}
       returning *
    `;
    const label = topic === "operacion" ? "operación comercial" : topic === "activo" ? "activos reales" : "conocer Pandora's";
    return {
      reply: `Gracias. Entendido: ${label}.\n\n¿Cuál es tu rol hoy? (dueño/operador, desarrollador, inversionista, equipo comercial, otro)`,
      completed: false,
      row: mapRow(rows[0]),
    };
  }
  if (current.step === "role") {
    const role = text.slice(0, 160) || "no especificado";
    const rows = await db<any[]>`
      update hermes_lead_qualifications
         set role = ${role}, step = 'need', updated_at = now(), expires_at = now() + interval '24 hours'
       where phone = ${current.phone}
       returning *
    `;
    return {
      reply: "Gracias. ¿Qué quieres resolver y en qué plazo? Si prefieres, dime también si seguimos por aquí o por correo.",
      completed: false,
      row: mapRow(rows[0]),
    };
  }
  if (current.step === "need") {
    const need = text.slice(0, 500) || "no especificado";
    const email = extractEmail(text);
    const rows = await db<any[]>`
      update hermes_lead_qualifications
         set need = ${need},
             consent_email = ${email},
             step = 'done',
             status = 'completed',
             updated_at = now()
       where phone = ${current.phone}
       returning *
    `;
    // Puente al CRM y a la secuencia de email usando el mecanismo canónico.
    // Si falla, el lead calificado no se pierde en la conversación: queda en
    // `hermes_lead_qualifications` y se registra el error para reintento.
    const vertical: "hermes" | "growth" | "rwa" =
      current.topic === "activo" ? "rwa" : current.topic === "operacion" ? "hermes" : "hermes";
    try {
      const lead = await registerVerticalLead({
        vertical,
        name: current.name?.trim() || "Contacto WhatsApp",
        phoneNumber: current.phone,
        ...(email ? { email } : {}),
        source: `whatsapp_qualification_${current.topic ?? "solo_info"}`,
        origin: "whatsapp_master",
        consent: Boolean(email),
        intent: "explore",
        tags: ["WHATSAPP_QUALIFICATION", `TOPIC_${String(current.topic ?? "solo_info").toUpperCase()}`],
        metadata: {
          topic: current.topic,
          role: current.role,
          need,
          source: "whatsapp_master",
          channel: "whatsapp",
        },
      });
      if (lead.ok && lead.leadId) {
        await db`
          update hermes_lead_qualifications set crm_lead_id = ${lead.leadId}, updated_at = now()
          where phone = ${current.phone}
        `;
      } else {
        console.warn("[lead-qualification] registro CRM no confirmado:", lead.error ?? "unknown");
      }
    } catch (crmErr) {
      console.error("[lead-qualification] error registrando lead en CRM:", crmErr);
    }

    const landing = landingFor(current.topic ?? "solo_info");
    const nextLine =
      current.topic === "operacion"
        ? `Con eso ya tengo contexto. Puedes revisar cómo opera Hermes en ${landing}.\nSi quieres, te comparto el checklist de autorización humana por aquí.`
        : current.topic === "activo"
          ? `Con eso ya tengo contexto. Puedes revisar el enfoque y aplicar a revisión en ${landing}.\nSin prometer liquidez ni rendimiento: primero se revisa el expediente.`
          : `Gracias. Puedes conocer cómo opera Pandora's en ${landing}.`;
    return {
      reply: `${nextLine}\n\nSi quieres profundizar, respóndeme por aquí y seguimos.`,
      completed: true,
      row: mapRow(rows[0]),
    };
  }
  return { reply: "", completed: true, row: current };
}
