/**
 * 🗂️ Repositorio de propuestas de contacto (`outreach_proposals`)
 *
 * La tabla es **aditiva**: `create table if not exists`, sin tocar nada de
 * `nexus_prospects`. `prospect_id` es una referencia lógica (no FK) porque la
 * bandeja de prospección puede limpiar filas y la propuesta debe sobrevivir
 * como registro de lo que se propuso.
 *
 * Garantías:
 *  - `unique (canonical_org_id, prospect_id, channel)` → un mensaje por
 *    prospecto y canal. Reintentar el cron no duplica propuestas.
 *  - El paso a `approved` es un `update ... where status = 'draft' returning`:
 *    dos clics simultáneos no pueden ganar los dos, así que nunca hay dos
 *    envíos. Si el proceso muere entre `approved` y el envío, la fila queda en
 *    `approved` sin `sent_at` — visible en la pantalla — y **no** se reintenta
 *    sola.
 *  - Un fallo de proveedor deja `failed` + `error`; no se convierte en éxito.
 */

import postgres from "postgres";

export type Executor = postgres.Sql | postgres.TransactionSql;

export type ProposalStatus = "draft" | "approved" | "sent" | "rejected" | "failed";

export interface OutreachProposalRow {
  id: string;
  canonical_org_id: string;
  prospect_id: string;
  channel: string;
  to_email: string | null;
  subject: string | null;
  body: string | null;
  status: ProposalStatus;
  approved_by: string | null;
  approved_at: string | null;
  sent_at: string | null;
  provider_id: string | null;
  error: string | null;
  quality_score: number | null;
  /** Metadatos de la propuesta. Hoy: `{ variant }` (ver `lib/outreach/variants.ts`). */
  payload: Record<string, unknown> | null;
  created_at: string;
}

/** Propuesta con los datos del prospecto que la pantalla necesita. */
export interface ProposalWithProspect extends OutreachProposalRow {
  company: string | null;
  person_name: string | null;
  role: string | null;
  door: string | null;
  email_status: string | null;
  prospect_status: string | null;
  source_url: string | null;
  confidence: number | null;
}

const SCHEMA_STATEMENTS = [
  `create table if not exists outreach_proposals (
     id uuid primary key default gen_random_uuid(),
     canonical_org_id text not null,
     prospect_id uuid not null,
     channel text not null default 'email' check (channel in ('email','whatsapp')),
     to_email text,
     subject text,
     body text,
     status text not null default 'draft'
       check (status in ('draft','approved','sent','rejected','failed')),
     approved_by text,
     approved_at timestamptz,
     sent_at timestamptz,
     provider_id text,
     error text,
     quality_score integer,
     payload jsonb not null default '{}'::jsonb,
     created_at timestamptz not null default now(),
     unique (canonical_org_id, prospect_id, channel))`,
  // Aditivo para tablas ya creadas antes de existir la columna: qué celda de la
  // matriz de copy se usó (`payload.variant`). No toca datos existentes.
  `alter table outreach_proposals
     add column if not exists payload jsonb not null default '{}'::jsonb`,
  `create index if not exists outreach_proposals_org_status
     on outreach_proposals (canonical_org_id, status, created_at desc)`,
  `create index if not exists outreach_proposals_prospect
     on outreach_proposals (prospect_id)`,
];

let client: ReturnType<typeof postgres> | null = null;

function databaseUrl(): string {
  const url =
    process.env.CONTENT_DATABASE_URL ?? process.env.POSTGRES_URL ?? process.env.DATABASE_URL;
  if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
  return url;
}

/** Cliente del módulo. `max: 2` porque el cron y la pantalla no son de alto volumen. */
export function sql(): ReturnType<typeof postgres> {
  if (!client) {
    client = postgres(databaseUrl(), {
      ssl: "require",
      max: 2,
      idle_timeout: 20,
      // `create table/index if not exists` emite NOTICE en cada arranque; no es
      // un error y no sirve de nada en los logs de la función.
      onnotice: () => undefined,
    });
  }
  return client;
}

let ready: Promise<void> | null = null;

/** Aplica el esquema aditivo una vez por proceso. */
export async function ensureOutreachSchema(exec?: Executor): Promise<void> {
  if (exec) {
    for (const statement of SCHEMA_STATEMENTS) await exec.unsafe(statement);
    return;
  }
  if (!ready) {
    const db = sql();
    ready = (async () => {
      for (const statement of SCHEMA_STATEMENTS) await db.unsafe(statement);
    })().catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}

/** Propuestas de una organización, con el prospecto al que apuntan. */
export async function listProposals(org: string, limit = 100): Promise<ProposalWithProspect[]> {
  const db = sql();
  return db<ProposalWithProspect[]>`
    select o.id,
           o.canonical_org_id,
           o.prospect_id,
           o.channel,
           o.to_email,
           o.subject,
           o.body,
           o.status,
           o.approved_by,
           o.approved_at,
           o.sent_at,
           o.provider_id,
           o.error,
           o.quality_score,
           o.payload,
           o.created_at,
           p.company,
           p.person_name,
           p.role,
           p.door,
           p.email_status,
           p.status as prospect_status,
           p.source_url,
           p.confidence
    from outreach_proposals o
    left join nexus_prospects p on p.id = o.prospect_id
    where o.canonical_org_id = ${org}
    order by case o.status when 'draft' then 0 when 'approved' then 1
                           when 'failed' then 2 else 3 end,
             o.created_at desc
    limit ${limit}
  `;
}

export interface CandidateRow {
  id: string;
  canonical_org_id: string;
  company: string | null;
  person_name: string | null;
  role: string | null;
  email: string | null;
  email_status: string;
  door: string | null;
  /** País/estado de la oficina principal tal como los publicó la fuente. */
  country: string | null;
  state: string | null;
  source_type: string;
  source_url: string;
  source_title: string | null;
  publisher: string | null;
  published_at: string | null;
  confidence: number;
  extraction: string;
  /**
   * Región **del activo** que el job declara (`spec.region`), si la declaró.
   * `null` cuando no: el copy usa el gancho neutro en lugar de adivinar costa.
   */
  job_region: string | null;
}

/**
 * Prospectos `NEW`/`APPROVED` que aún no tienen propuesta de correo.
 *
 * Se excluyen además las filas cuya **empresa** ya tiene propuesta en la misma
 * organización: la regla dura del documento es un mensaje por empresa, y la
 * bandeja real trae duplicados (misma persona en dos listas de ponentes).
 */
export async function prospectsWithoutProposal(
  org: string,
  limit = 50,
): Promise<CandidateRow[]> {
  const db = sql();
  return db<CandidateRow[]>`
    select p.id,
           p.canonical_org_id,
           p.company,
           p.person_name,
           p.role,
           p.email,
           p.email_status,
           p.door,
           p.country,
           p.state,
           p.source_type,
           p.source_url,
           p.source_title,
           p.publisher,
           p.published_at::text as published_at,
           p.confidence,
           p.extraction,
           (select nullif(j.spec->>'region', '')
              from nexus_prospect_jobs j
             where j.id = p.job_id) as job_region
    from nexus_prospects p
    where p.canonical_org_id = ${org}
      and p.status in ('NEW', 'APPROVED')
      and not exists (
        select 1 from outreach_proposals o
        where o.canonical_org_id = p.canonical_org_id
          and o.prospect_id = p.id
          and o.channel = 'email')
      and (
        coalesce(p.company, '') = ''
        or not exists (
          select 1 from outreach_proposals o
          join nexus_prospects q on q.id = o.prospect_id
          where o.canonical_org_id = p.canonical_org_id
            and o.channel = 'email'
            and lower(coalesce(q.company, '')) = lower(p.company)))
    order by p.confidence desc, p.created_at asc
    limit ${limit}
  `;
}

/** Organizaciones con prospectos en bandeja: el cron las recorre todas. */
export async function orgsWithProspects(limit = 25): Promise<string[]> {
  const db = sql();
  const rows = await db<{ canonical_org_id: string }[]>`
    select distinct canonical_org_id
    from nexus_prospects
    where status in ('NEW', 'APPROVED')
    order by 1
    limit ${limit}
  `;
  return rows.map((row) => row.canonical_org_id);
}

export interface InsertDraftInput {
  canonicalOrgId: string;
  prospectId: string;
  channel: string;
  toEmail: string;
  subject: string;
  body: string;
  qualityScore: number;
  /**
   * Metadatos de la propuesta. El composer entrega `{ variant }`: qué celda de la
   * matriz de copy y qué apertura se usaron. Sin esto, la pantalla no puede
   * explicar por qué dos prospectos del mismo lote leen distinto.
   */
  payload?: Record<string, unknown>;
}

/**
 * Inserta la propuesta en `draft`. Si ya existe (misma org + prospecto + canal)
 * no hace nada y devuelve `null`: el cron es idempotente por diseño.
 *
 * `exec` permite usar la función dentro de una transacción (pruebas de
 * idempotencia sin dejar filas en la base).
 */
export async function insertDraft(
  input: InsertDraftInput,
  exec?: Executor,
): Promise<{ id: string } | null> {
  const db = exec ?? sql();
  const payload = db.json((input.payload ?? {}) as Parameters<typeof db.json>[0]);
  const rows = await db<{ id: string }[]>`
    insert into outreach_proposals
      (canonical_org_id, prospect_id, channel, to_email, subject, body, status, quality_score, payload)
    values (${input.canonicalOrgId}, ${input.prospectId}::uuid, ${input.channel},
            ${input.toEmail}, ${input.subject}, ${input.body}, 'draft', ${input.qualityScore},
            ${payload})
    on conflict (canonical_org_id, prospect_id, channel) do nothing
    returning id
  `;
  return rows[0] ?? null;
}

export interface ClaimInput {
  id: string;
  actor: string;
  /** Ediciones del operador; `undefined` conserva lo que había. */
  subject?: string | undefined;
  body?: string | undefined;
}

/**
 * Reclama la propuesta para envío: `draft → approved` en un solo statement.
 *
 * Devuelve la fila si **este** llamador ganó la carrera, `null` si la propuesta
 * ya no estaba en `draft` (aprobada, enviada, rechazada o fallida). Es la
 * garantía de un solo envío.
 */
export async function claimProposal(
  exec: Executor,
  input: ClaimInput,
): Promise<OutreachProposalRow | null> {
  const subject = input.subject?.trim() ? input.subject.trim() : null;
  const body = input.body?.trim() ? input.body.trim() : null;

  const rows = await exec<OutreachProposalRow[]>`
    update outreach_proposals
       set status = 'approved',
           approved_by = ${input.actor},
           approved_at = now(),
           subject = coalesce(${subject}, subject),
           body = coalesce(${body}, body)
     where id = ${input.id}::uuid
       and status = 'draft'
    returning id, canonical_org_id, prospect_id, channel, to_email, subject, body,
              status, approved_by, approved_at, sent_at, provider_id, error,
              quality_score, payload, created_at
  `;
  return rows[0] ?? null;
}

/** `approved → sent`. Sólo se llama con un 2xx real del proveedor. */
export async function markSent(
  exec: Executor,
  id: string,
  providerId: string | null,
): Promise<void> {
  await exec`
    update outreach_proposals
       set status = 'sent', sent_at = now(), provider_id = ${providerId}, error = null
     where id = ${id}::uuid and status = 'approved'
  `;
}

/** `approved → failed`. El error del proveedor se guarda, no se disfraza. */
export async function markFailed(exec: Executor, id: string, error: string): Promise<void> {
  await exec`
    update outreach_proposals
       set status = 'failed', error = ${error.slice(0, 500)}
     where id = ${id}::uuid and status = 'approved'
  `;
}

/** `draft → rejected`. No toca propuestas ya aprobadas o enviadas. */
export async function rejectProposal(
  input: { id: string; actor: string },
): Promise<OutreachProposalRow | null> {
  const db = sql();
  const rows = await db<OutreachProposalRow[]>`
    update outreach_proposals
       set status = 'rejected', approved_by = ${input.actor}, approved_at = now()
     where id = ${input.id}::uuid and status = 'draft'
    returning id, canonical_org_id, prospect_id, channel, to_email, subject, body,
              status, approved_by, approved_at, sent_at, provider_id, error,
              quality_score, payload, created_at
  `;
  return rows[0] ?? null;
}

export async function getProposal(id: string): Promise<OutreachProposalRow | null> {
  const db = sql();
  const rows = await db<OutreachProposalRow[]>`
    select id, canonical_org_id, prospect_id, channel, to_email, subject, body,
           status, approved_by, approved_at, sent_at, provider_id, error,
           quality_score, payload, created_at
    from outreach_proposals
    where id = ${id}::uuid
    limit 1
  `;
  return rows[0] ?? null;
}

export interface OutreachCounts {
  draft: number;
  approved: number;
  sent: number;
  rejected: number;
  failed: number;
}

/**
 * Conteo por estado para la cabecera del portal.
 *
 * Recibe el conjunto de identificadores de organización que la pantalla ya
 * considera válidos (slug y su variante `org_<slug>`): no amplía el scope.
 */
export async function proposalCounts(orgCandidates: string[]): Promise<OutreachCounts> {
  const counts: OutreachCounts = { draft: 0, approved: 0, sent: 0, rejected: 0, failed: 0 };
  if (!orgCandidates.length) return counts;

  const db = sql();
  const rows = await db<{ status: string; total: number }[]>`
    select status, count(*)::int as total
    from outreach_proposals
    where canonical_org_id in ${db(orgCandidates)}
    group by 1
  `;
  for (const row of rows) {
    if (row.status in counts) counts[row.status as keyof OutreachCounts] = Number(row.total);
  }
  return counts;
}

/** Calidad media de las propuestas de la organización; `null` si no hay ninguna. */
export async function averageQuality(orgCandidates: string[]): Promise<number | null> {
  if (!orgCandidates.length) return null;
  const db = sql();
  const rows = await db<{ avg: string | null }[]>`
    select avg(quality_score) as avg
    from outreach_proposals
    where canonical_org_id in ${db(orgCandidates)} and quality_score is not null
  `;
  const raw = rows[0]?.avg;
  if (raw === null || raw === undefined) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

/** Lead de marketing con ese correo, si existe. Sólo para dejar el evento. */
export async function findLeadIdByEmail(email: string): Promise<string | null> {
  const db = sql();
  const rows = await db<{ id: string }[]>`
    select id from marketing_leads
    where lower(email) = lower(${email})
    limit 1
  `;
  return rows[0]?.id ?? null;
}

/**
 * Registra el envío en `marketing_lead_events`.
 *
 * Devuelve el resultado en vez de tragárselo: si el evento no se pudo escribir,
 * quien llama lo reporta. El correo ya salió y eso no se puede deshacer.
 */
export async function logOutreachEvent(input: {
  leadId: string;
  proposalId: string;
  org: string;
  channel: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const db = sql();
    await db`
      insert into marketing_lead_events (lead_id, type, payload)
      values (${input.leadId}::uuid, 'OUTREACH_SENT',
              ${db.json({
                proposalId: input.proposalId,
                canonicalOrgId: input.org,
                channel: input.channel,
                source: "outreach_proposals",
              })})
    `;
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "error" };
  }
}
