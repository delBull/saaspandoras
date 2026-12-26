import net from 'node:net';
import postgres from 'postgres';

/**
 * 📬 Newsletter — almacén mínimo y consentimiento
 *
 * Reutiliza `email_consents` (la fuente canónica que ya usan las secuencias de
 * email y la baja firmada `/api/email/unsubscribe`) y añade sólo el registro de
 * campañas de newsletter para idempotencia y auditoría.
 *
 * Reglas:
 *  - Scope estricto por `canonical_org_id` (slug normalizado del tenant).
 *  - Una campaña por (org, source_key): no se reenvía el mismo post dos veces.
 *  - Un fallo de DB se propaga; nunca se convierte en lista vacía ni en éxito.
 */

type Sql = ReturnType<typeof postgres>;

let client: Sql | null = null;
function sql(): Sql {
  if (!client) {
    const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
    if (!url) throw new Error('NOT_CONFIGURED: falta DATABASE_URL');
    const isLocal = /localhost|127\.0\.0\.1/.test(url);
    client = postgres(url, {
      ssl: isLocal ? false : 'require',
      max: 2,
      idle_timeout: 20,
      onnotice: () => undefined,
    });
  }
  return client;
}

let ready: Promise<void> | null = null;
export async function ensureNewsletterSchema(): Promise<void> {
  if (!ready) {
    ready = (async (): Promise<void> => {
      const db = sql();
      await db.begin(async (tx) => {
        await tx`select pg_advisory_xact_lock(hashtext('hermes_newsletter_schema_v1'))`;
        await tx`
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
        `;
        await tx`
          create unique index if not exists email_consents_org_email_unique
          on email_consents (canonical_org_id, email)
        `;
        await tx`
          create table if not exists newsletter_campaigns (
            id              uuid primary key default gen_random_uuid(),
            canonical_org_id text not null,
            source          text not null default 'blog_post',
            source_key      text not null,
            subject         text not null,
            status          text not null default 'sending',
            provider        text,
            integration_id  text,
            recipient_count integer not null default 0,
            sent_count      integer not null default 0,
            failed_count    integer not null default 0,
            external_id     text,
            error           text,
            created_by      text,
            created_at      timestamptz not null default now(),
            updated_at      timestamptz not null default now(),
            unique (canonical_org_id, source_key)
          )
        `;
        await tx`
          create index if not exists newsletter_campaigns_org_created_idx
          on newsletter_campaigns (canonical_org_id, created_at desc)
        `;
      });
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;

export interface SubscribeResult {
  ok: true;
  created: boolean;
}

export async function subscribeEmailConsent(input: {
  orgSlug: string;
  email: string;
  ip?: string | null;
  userAgent?: string | null;
}): Promise<SubscribeResult> {
  const org = String(input.orgSlug || '').trim().toLowerCase().replace(/^org_/, '');
  const email = String(input.email || '').trim().toLowerCase();
  if (!org) throw new Error('VALIDATION_ERROR: organización inválida.');
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    throw new Error('VALIDATION_ERROR: correo inválido.');
  }
  await ensureNewsletterSchema();
  const db = sql();

  const [project] = await db<Array<{ id: number }>>`
    select id from projects where slug = ${org} limit 1
  `;
  if (!project) throw new Error('VALIDATION_ERROR: organización no encontrada.');

  const ip = input.ip && net.isIP(input.ip) ? input.ip : null;
  const userAgent = input.userAgent ? input.userAgent.slice(0, 300) : null;

  const [existing] = await db<Array<{ id: string; revoked_at: Date | null }>>`
    select id, revoked_at from email_consents
     where canonical_org_id = ${org} and email = ${email}
     limit 1
  `;

  await db`
    insert into email_consents (canonical_org_id, email, source, granted_at, revoked_at, ip, user_agent)
    values (${org}, ${email}, 'web', now(), null, ${ip}::inet, ${userAgent})
    on conflict (canonical_org_id, email) do update
      set revoked_at = null,
          granted_at = case when email_consents.revoked_at is not null then now() else email_consents.granted_at end,
          source = excluded.source,
          ip = coalesce(excluded.ip, email_consents.ip),
          user_agent = coalesce(excluded.user_agent, email_consents.user_agent)
  `;

  return { ok: true, created: !existing || Boolean(existing.revoked_at) };
}

export async function countActiveEmailConsents(
  orgSlug: string,
  organizationId?: string | null,
): Promise<number> {
  await ensureNewsletterSchema();
  const db = sql();
  const orgs = [orgSlug, organizationId].filter((value): value is string => Boolean(value));
  const [row] = await db<Array<{ count: number }>>`
    select count(*)::int as count
      from email_consents
     where canonical_org_id = any(${orgs})
       and revoked_at is null
  `;
  return Number(row?.count ?? 0);
}

export interface NewsletterProjectRow {
  id: number;
  slug: string;
  organizationId: string;
}

export async function resolveNewsletterProject(orgSlug: string): Promise<NewsletterProjectRow | null> {
  const db = sql();
  const [row] = await db<Array<{ id: number; slug: string; organization_id: string }>>`
    select id, slug, organization_id::text as organization_id
      from projects
     where slug = ${orgSlug}
     limit 1
  `;
  if (!row) return null;
  return { id: Number(row.id), slug: String(row.slug), organizationId: String(row.organization_id) };
}

export interface NewsletterIntegrationRow {
  id: string;
  provider: string;
  accountHandle: string;
}

export async function resolveActiveNewsletterIntegration(
  organizationId: string,
): Promise<NewsletterIntegrationRow | null> {
  await ensureNewsletterSchema();
  const db = sql();
  const [row] = await db<Array<{
    id: string;
    metadata: Record<string, unknown> | null;
    account_handle: string;
  }>>`
    select id, metadata, account_handle
      from tenant_social_integrations
     where tenant_id = ${organizationId}
       and channel = 'newsletter'
       and status = 'CONNECTED'
       and encrypted_payload is not null
     order by created_at desc
     limit 1
  `;
  if (!row) return null;
  const provider = String((row.metadata as Record<string, unknown> | null)?.provider ?? 'unknown');
  return {
    id: String(row.id),
    provider,
    accountHandle: String(row.account_handle ?? ''),
  };
}

export async function claimNewsletterCampaign(input: {
  orgSlug: string;
  source: string;
  sourceKey: string;
  subject: string;
  recipientCount: number;
  provider: string;
  integrationId: string;
  actor: string;
}): Promise<
  | { ok: true; campaignId: string; retry: boolean }
  | { ok: false; reason: 'ALREADY_SENT' | 'IN_PROGRESS' | 'CLAIM_FAILED'; detail: string }
> {
  await ensureNewsletterSchema();
  const db = sql();

  const inserted = await db<Array<{ id: string }>>`
    insert into newsletter_campaigns
      (canonical_org_id, source, source_key, subject, status, provider, integration_id,
       recipient_count, created_by, updated_at)
    values
      (${input.orgSlug}, ${input.source}, ${input.sourceKey}, ${input.subject}, 'sending',
       ${input.provider}, ${input.integrationId}, ${input.recipientCount}, ${input.actor}, now())
    on conflict (canonical_org_id, source_key) do nothing
    returning id
  `;
  if (inserted.length > 0) {
    return { ok: true, campaignId: String(inserted[0]!.id), retry: false };
  }

  const [existing] = await db<Array<{ id: string; status: string; error: string | null }>>`
    select id, status, error from newsletter_campaigns
     where canonical_org_id = ${input.orgSlug} and source_key = ${input.sourceKey}
     limit 1
  `;
  if (!existing) {
    return { ok: false, reason: 'CLAIM_FAILED', detail: 'No se pudo reclamar la campaña.' };
  }
  if (existing.status === 'sent') {
    return { ok: false, reason: 'ALREADY_SENT', detail: 'Este artículo ya fue enviado como newsletter.' };
  }
  if (existing.status === 'sending') {
    return { ok: false, reason: 'IN_PROGRESS', detail: 'Ya hay un envío en curso para este artículo.' };
  }

  const retried = await db<Array<{ id: string }>>`
    update newsletter_campaigns
       set status = 'sending',
           error = null,
           provider = ${input.provider},
           integration_id = ${input.integrationId},
           recipient_count = ${input.recipientCount},
           created_by = ${input.actor},
           updated_at = now()
     where id = ${existing.id}::uuid and status = 'failed'
     returning id
  `;
  if (!retried.length) {
    return { ok: false, reason: 'IN_PROGRESS', detail: 'La campaña cambió de estado; reintenta.' };
  }
  return { ok: true, campaignId: String(existing.id), retry: true };
}

export async function finishNewsletterCampaign(input: {
  campaignId: string;
  success: boolean;
  recipientCount: number;
  externalId?: string | null;
  error?: string | null;
}): Promise<void> {
  const db = sql();
  await db`
    update newsletter_campaigns
       set status = ${input.success ? 'sent' : 'failed'},
           sent_count = ${input.success ? input.recipientCount : 0},
           failed_count = ${input.success ? 0 : input.recipientCount},
           external_id = ${input.externalId ?? null},
           error = ${input.error ? String(input.error).slice(0, 500) : null},
           updated_at = now()
     where id = ${input.campaignId}::uuid
  `;
}
