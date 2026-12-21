import { NextResponse, type NextRequest } from "next/server";
import postgres from "postgres";
import { normalizeOrgSlug } from "@/lib/governance/autonomy";
import {
  ATTRIBUTION_COOKIE,
  ATTRIBUTION_FIELDS,
  isAttributionEmpty,
  mergeAttribution,
  parseAttribution,
  readAttributionFromObject,
  type Attribution,
} from "@/lib/marketing/attribution";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `POST /api/v1/public/email-consent`
 *
 * Captura de correo **con consentimiento explícito**: es la puerta que alimenta
 * al runner de la secuencia. Sin fila aquí, el runner no escribe.
 *
 * Reglas:
 *  - valida el correo y el tenant;
 *  - una fila por (organización, correo); si estaba de baja y vuelve a pedir
 *    información, se reactiva con fecha nueva (es un consentimiento nuevo);
 *  - nunca devuelve si el correo ya existía: no se filtra la lista.
 *
 * Consentimiento **también** es lead (ADR: un consentimiento crea lead): se
 * inserta en `marketing_leads` del proyecto del tenant (`projects.slug` =
 * organización del body). La deduplicación la garantiza el índice único
 * `marketing_leads_project_email_idx (project_id, email)`, así que un segundo
 * consentimiento no duplica. Si la organización no tiene proyecto se responde
 * `lead: 'NO_PROJECT'` y el consentimiento **no** falla: el correo no se pierde,
 * simplemente no hay proyecto al que atribuirlo (y se registra en consola).
 *
 * Atribución: `gclid`/`utm_*` llegan en la cookie httpOnly que escribe el
 * middleware. `email_consents` no tiene columnas para ellos y no se inventan, así
 * que se guardan como evento `type = 'ATTRIBUTION'` en `marketing_lead_events`,
 * que exige `lead_id`. Desde que el consentimiento crea lead, ese ancla existe
 * para las capturas nuevas; un consentimiento cuyo correo ya era lead reutiliza
 * la fila existente. Si por lo que sea no hay lead (sin proyecto o fallo de
 * inserción), se responde `attribution: 'NO_LEAD'` y se deja rastro en consola:
 * no se fabrica nada para poder medir.
 */

let client: ReturnType<typeof postgres> | null = null;
function sql() {
  if (!client) {
    const url =
      process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
    if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
    client = postgres(url, { ssl: "require", max: 1, idle_timeout: 10 });
  }
  return client;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const CONSENT_SOURCE_VALUES = new Set([
  "instagram_dm",
  "web",
  "manual",
  "portal",
  "telegram",
  "whatsapp",
  "landing_hermes",
  "landing_growth",
  "landing_rwa",
  "landing_invest",
]);

/**
 * `email_consents.source` tiene un CHECK cerrado. Los orígenes nuevos (por
 * ejemplo `capture_page` o `ig_hoja`) se guardan como `web` en la fila de
 * consentimiento y el valor original se conserva en `source_detail` del lead.
 */
function normalizeConsentSource(raw: string): string {
  const value = raw.trim().slice(0, 40) || "web";
  if (CONSENT_SOURCE_VALUES.has(value)) return value;
  if (value.startsWith("telegram:") || value.startsWith("whatsapp:")) return value.slice(0, 40);
  return "web";
}

function normalizeDeliverableCode(value: unknown): string | null {
  const raw = typeof value === "string" ? value.trim().toUpperCase() : "";
  return /^D[1-8]$/.test(raw) ? raw : null;
}

type AttributionOutcome = "NONE" | "RECORDED" | "DUPLICATE" | "NO_LEAD" | "ERROR";

/**
 * Resultado del lead. `REGISTERED` cubre alta y reintento: el endpoint no
 * revela si el correo ya era lead (esa lista no se filtra).
 */
type LeadOutcome = "REGISTERED" | "NO_PROJECT" | "ERROR";


let ready: Promise<unknown> | null = null;
async function ensureConsentSchema() {
  if (!ready) {
    const db = sql();
    ready = Promise.all([
      db`
        create table if not exists email_consents (
          id               uuid primary key default gen_random_uuid(),
          canonical_org_id text not null,
          email            text not null,
          source           text not null default 'manual',
          granted_at       timestamptz not null default now(),
          revoked_at       timestamptz,
          ip               inet,
          user_agent       text
        )
      `,
      db`create unique index if not exists email_consents_org_email_unique on email_consents (canonical_org_id, email)`,
      db`alter table email_consents add column if not exists deliverable_code varchar(8)`,
      db`alter table email_consents add column if not exists keyword varchar(64)`,
    ]).catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}

export async function POST(request: NextRequest) {
  let body: {
    org?: unknown;
    email?: unknown;
    source?: unknown;
    keyword?: unknown;
    deliverable_code?: unknown;
    deliverableCode?: unknown;
  } & Partial<Record<(typeof ATTRIBUTION_FIELDS)[number], unknown>>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "INVALID_BODY" }, { status: 400 });
  }

  const email = String(body.email ?? "").trim().toLowerCase().slice(0, 160);
  const org = normalizeOrgSlug(typeof body.org === "string" ? body.org : "pandoras");
  const rawSource = String(body.source ?? "web").trim().slice(0, 40) || "web";
  const source = normalizeConsentSource(rawSource);
  const deliverableCode = normalizeDeliverableCode(body.deliverable_code ?? body.deliverableCode);
  const keyword =
    typeof body.keyword === "string" && body.keyword.trim()
      ? body.keyword.trim().slice(0, 64)
      : null;

  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ ok: false, error: "INVALID_EMAIL" }, { status: 400 });
  }

  const attribution = mergeAttribution(
    parseAttribution(request.cookies.get(ATTRIBUTION_COOKIE)?.value),
    readAttributionFromObject(body),
  );

  try {
    await ensureConsentSchema();
    const db = sql();
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
    const userAgent = (request.headers.get("user-agent") ?? "").slice(0, 300) || null;

    await db`
      insert into email_consents
        (canonical_org_id, email, source, deliverable_code, keyword, ip, user_agent)
      values (${org}, ${email}, ${source}, ${deliverableCode}, ${keyword}, ${ip}, ${userAgent})
      on conflict (canonical_org_id, email) do update
        set revoked_at = null,
            granted_at = now(),
            source = excluded.source,
            deliverable_code = coalesce(excluded.deliverable_code, email_consents.deliverable_code),
            keyword = coalesce(excluded.keyword, email_consents.keyword)
    `;

    // Un consentimiento crea lead en el proyecto del tenant. Un fallo aquí no
    // revierte el consentimiento ya escrito, pero se reporta: nunca se finge.
    let leadOutcome: LeadOutcome = "ERROR";
    try {
      leadOutcome = await registerConsentLead(db, {
        org,
        email,
        source,
        sourceDetail: rawSource,
        deliverableCode,
        keyword,
        origin: request.headers.get("referer"),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "error";
      console.error(`[email-consent] LEAD_FAILED (${org}): ${message}`);
      leadOutcome = "ERROR";
    }

    let attributionOutcome: AttributionOutcome = "NONE";
    if (!isAttributionEmpty(attribution)) {
      try {
        attributionOutcome = await recordAttribution(db, {
          org,
          email,
          source,
          attribution,
        });
      } catch (error) {
        /**
         * El consentimiento ya quedó escrito: un fallo de la atribución no se
         * convierte en un error de captura (la persona vería "no pudimos" y
         * volvería a mandar el formulario). Tampoco se finge éxito: se reporta.
         */
        const message = error instanceof Error ? error.message : "error";
        console.error(`[email-consent] atribución no registrada (${org}): ${message}`);
        attributionOutcome = "ERROR";
      }
    }

    return NextResponse.json({ ok: true, attribution: attributionOutcome, lead: leadOutcome });
  } catch (error) {
    const message = error instanceof Error ? error.message : "error";
    console.error("[email-consent]", message);
    return NextResponse.json({ ok: false, error: "SERVER_ERROR" }, { status: 500 });
  }
}

/**
 * Inserta el lead del consentimiento en el proyecto del tenant y avisa al equipo.
 *
 * - `source` del lead: `telegram` si la captura vino del bot del tenant,
 *   `capture` en cualquier otro caso (web). El valor exacto recibido se guarda en
 *   `metadata.source_detail` para no perder el matiz.
 * - Idempotencia: `on conflict (project_id, email) do nothing`, respaldado por el
 *   índice único real. Un segundo consentimiento no duplica ni repite el aviso.
 * - Sin proyecto no hay lead: se dice (`NO_PROJECT`) y se registra.
 */
async function registerConsentLead(
  db: ReturnType<typeof postgres>,
  input: {
    org: string;
    email: string;
    source: string;
    sourceDetail: string;
    deliverableCode: string | null;
    keyword: string | null;
    origin: string | null;
  },
): Promise<LeadOutcome> {
  const [project] = await db<Array<{ id: number }>>`
    select id from projects where slug = ${input.org} limit 1
  `;

  if (!project) {
    console.error(
      `[email-consent] NO_PROJECT (org=${input.org}): el consentimiento se guardó, el lead no`,
    );
    return "NO_PROJECT";
  }

  const leadSource = input.source.toLowerCase().startsWith("telegram")
    ? "telegram"
    : input.source === "instagram_dm"
      ? "instagram_dm"
      : "capture";

  const inserted = await db<Array<{ id: string }>>`
    insert into marketing_leads (project_id, email, source, consent, metadata)
    values (
      ${project.id},
      ${input.email},
      ${leadSource},
      true,
      ${db.json({
        source_detail: input.sourceDetail,
        source_normalized: input.source,
        deliverable_code: input.deliverableCode,
        keyword: input.keyword,
        source_api: "/api/v1/public/email-consent",
      })}
    )
    on conflict (project_id, email) do nothing
    returning id
  `;

  if (!inserted.length) {
    // Ya era lead de ese proyecto: no se duplica ni se vuelve a avisar.
    return "REGISTERED";
  }

  // Import perezoso: hermes-core es pesado y esta ruta la llama el formulario
  // público; no debe cargarlo cuando no hay lead nuevo.
  const { notifyLeadCreated } = await import("@/lib/marketing/lead-notification");
  const notice = await notifyLeadCreated({
    projectId: project.id,
    leadId: inserted[0]!.id,
    email: input.email,
    origin: input.origin,
    sourceDetail: input.deliverableCode
      ? `${input.sourceDetail}:${input.deliverableCode}`
      : input.sourceDetail,
  });

  if (notice.outcome !== "SENT") {
    console.warn(
      `[email-consent] aviso del lead ${inserted[0]!.id} en ${notice.orgSlug ?? input.org}: ${notice.outcome}`,
    );
  }

  return "REGISTERED";
}

/**
 * Escribe la atribución como evento del lead.
 *
 * `marketing_lead_events.lead_id` es NOT NULL (FK a `marketing_leads`), así que
 * sin lead no hay dónde anclar el evento: se dice (`NO_LEAD`) en lugar de crear
 * un lead falso o un evento huérfano. La deduplicación es por correo dentro de la
 * organización: el mismo correo en dos tenants no colisiona.
 */
async function recordAttribution(
  db: ReturnType<typeof postgres>,
  input: {
    org: string;
    email: string;
    source: string;
    attribution: Attribution;
  },
): Promise<AttributionOutcome> {
  const semanticHash = `attr:${input.org}:${input.email}`;

  const [project] = await db<Array<{ id: number }>>`
    select id from projects where slug = ${input.org} limit 1
  `;
  if (!project) {
    console.error(
      `[email-consent] atribución sin proyecto (org=${input.org}): ${semanticHash}`,
    );
    return "NO_LEAD";
  }

  const [lead] = await db<Array<{ id: string }>>`
    select id from marketing_leads
    where lower(email) = ${input.email}
      and project_id = ${project.id}
      and is_deleted = false
    order by created_at desc
    limit 1
  `;
  if (!lead) {
    // Tráfico de anuncio que todavía no es lead: no se inventa la fila.
    console.error(
      `[email-consent] atribución sin lead (org=${input.org}): ${semanticHash}`,
    );
    return "NO_LEAD";
  }

  const inserted = await db<Array<{ id: string }>>`
    insert into marketing_lead_events (lead_id, type, payload, semantic_hash)
    values (${lead.id}::uuid, 'ATTRIBUTION', ${db.json({
      org: input.org,
      source: input.source,
      ...input.attribution,
    })}, ${semanticHash})
    on conflict (semantic_hash) do nothing
    returning id
  `;

  return inserted.length ? "RECORDED" : "DUPLICATE";
}
