import postgres from 'postgres';
import { maskPhoneNumber } from '@saasfly/shared';
import { resolveTenantMessages, renderMessage } from '@/lib/growth/messages';
import { normalizeOrgSlug } from '@/lib/governance/autonomy';
import {
  closerFollowupBlockReason,
  isOptOutMessage,
  isWithinWhatsAppServiceWindow,
  normalizeCloserPhone,
  planFollowupsFromInbound,
  type FollowupTemplateKey,
} from './closer-sequence';

/**
 * Estado del cerrador + secuencia de seguimiento automático por WhatsApp.
 *
 * Invariantes:
 * - Scope estricto por `canonical_org_id` (slug del tenant resuelto en servidor).
 * - Sólo se programa seguimiento si existe lead del tenant con `consent = true`.
 * - Opt-out es pegajoso: corta y cancela pendientes; sólo el owner puede reactivar.
 * - Los envíos sólo ocurren dentro de la ventana de servicio de 24 h de WhatsApp.
 * - Si el tenant no tiene sus propias credenciales de WhatsApp, falla explícito
 *   (`PROVIDER_NOT_CONFIGURED`); nunca usa el número de Pandora's para otro tenant.
 * - Cada envío queda en `hermes_whatsapp_followups` (idempotente por
 *   org+phone+cycle+step) y, si hay lead, en `marketing_lead_events`.
 */

const MAX_ACTIVE_LEADS = 100;
const MAX_SCHEDULED_PER_CYCLE = 2;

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
export async function ensureCloserSchema(): Promise<void> {
  if (!ready) {
    ready = (async (): Promise<void> => {
      const db = sql();
      // Serializa el DDL entre procesos (dos cold starts no deben chocar en
      // `create table if not exists`). Lock transaccional: se libera al commit.
      await db.begin(async (tx) => {
        await tx`select pg_advisory_xact_lock(hashtext('hermes_whatsapp_closer_schema_v1'))`;
        await tx`
          create table if not exists hermes_whatsapp_closer_leads (
            id uuid primary key default gen_random_uuid(),
            canonical_org_id text not null,
            phone text not null,
            lead_id uuid,
            lead_name text,
            lead_email text,
            consent boolean not null default false,
            crm_stage text,
            status text not null default 'active',
            closer_stage text,
            closer_score integer,
            closer_intent text,
            next_best_action text,
            next_action_reason text,
            recommended_cta jsonb,
            closer_snapshot jsonb default '{}'::jsonb not null,
            last_inbound_at timestamptz,
            last_outbound_at timestamptz,
            last_message text,
            followup_block_reason text,
            handoff_at timestamptz,
            opted_out_at timestamptz,
            created_at timestamptz not null default now(),
            updated_at timestamptz not null default now(),
            unique (canonical_org_id, phone)
          )
        `;
        await tx`
          create index if not exists hermes_whatsapp_closer_org_updated_idx
          on hermes_whatsapp_closer_leads (canonical_org_id, updated_at desc)
        `;
        await tx`
          create table if not exists hermes_whatsapp_followups (
            id uuid primary key default gen_random_uuid(),
            canonical_org_id text not null,
            phone text not null,
            lead_id uuid,
            cycle_key text not null,
            step integer not null,
            template_key text not null,
            scheduled_at timestamptz not null,
            status text not null default 'scheduled',
            attempts integer not null default 0,
            sent_at timestamptz,
            provider_message_id text,
            error text,
            created_at timestamptz not null default now(),
            updated_at timestamptz not null default now(),
            unique (canonical_org_id, phone, cycle_key, step)
          )
        `;
        await tx`
          create index if not exists hermes_whatsapp_followups_due_idx
          on hermes_whatsapp_followups (status, scheduled_at)
        `;
        await tx`
          create index if not exists hermes_whatsapp_followups_org_phone_idx
          on hermes_whatsapp_followups (canonical_org_id, phone, status)
        `;
      });
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

export interface CloserLeadContext {
  id?: string | null;
  name?: string | null;
  email?: string | null;
  consent?: boolean;
  crmStage?: string | null;
}

export interface CloserEvaluationLike {
  qualification?: {
    newStage?: string | null;
    totalScore?: number | null;
    reason?: string | null;
    context?: {
      stage?: string | null;
      confidenceScore?: number | null;
      estimatedBudgetUsd?: number | null;
      keyObjectionsDetected?: string[] | null;
    } | null;
  } | null;
  nextBestAction?: {
    action?: string | null;
    reason?: string | null;
    opportunityStage?: string | null;
  } | null;
  recommendedCallToAction?: { type?: string; url?: string; label?: string } | null;
  executiveHandoff?: unknown;
}

function isClosedStage(stage: string | null | undefined): boolean {
  const s = String(stage ?? '').toUpperCase();
  return s.includes('CLOSED_WON') || s.includes('CLOSED_LOST') || s === 'WON' || s === 'LOST';
}

function jsonOrNull(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  try {
    return JSON.stringify(value);
  } catch {
    return null;
  }
}

export interface CloserFollowupRow {
  id: string;
  leadId: string | null;
  cycleKey: string;
  step: number;
  templateKey: FollowupTemplateKey | string;
  scheduledAt: string;
  status: string;
  attempts: number;
  sentAt: string | null;
  providerMessageId: string | null;
  error: string | null;
}

export interface CloserLeadRow {
  id: string;
  phoneMasked: string;
  leadId: string | null;
  leadName: string | null;
  leadEmail: string | null;
  consent: boolean;
  crmStage: string | null;
  status: string;
  closerStage: string | null;
  closerScore: number | null;
  closerIntent: string | null;
  nextBestAction: string | null;
  nextActionReason: string | null;
  recommendedCta: { type?: string; url?: string; label?: string } | null;
  lastInboundAt: string | null;
  lastOutboundAt: string | null;
  lastMessage: string | null;
  followupBlockReason: string | null;
  handoffAt: string | null;
  optedOutAt: string | null;
  updatedAt: string;
  followups: CloserFollowupRow[];
}

export interface CloserDashboard {
  summary: {
    total: number;
    active: number;
    paused: number;
    optedOut: number;
    handoff: number;
    closed: number;
    scheduled: number;
    sent: number;
    failed: number;
    skipped: number;
  };
  leads: CloserLeadRow[];
}

function toIso(value: unknown): string | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

const CANCELLABLE = ['scheduled', 'sending'];

async function cancelPendingForPhone(org: string, phone: string, reason: string): Promise<void> {
  const db = sql();
  await db`
    update hermes_whatsapp_followups
       set status = 'canceled', error = ${reason}, updated_at = now()
     where canonical_org_id = ${org}
       and phone = ${phone}
       and status = any(${CANCELLABLE})
  `;
}

/**
 * Detecta opt-out en un mensaje entrante del tenant. Devuelve true si lo marcó.
 */
export async function handleInboundOptOut(input: {
  tenantSlug: string;
  phone: string;
  messageText: string;
}): Promise<boolean> {
  if (!isOptOutMessage(input.messageText)) return false;
  await ensureCloserSchema();
  const org = normalizeOrgSlug(input.tenantSlug);
  const phone = normalizeCloserPhone(input.phone);
  if (!org || !phone) return false;
  const db = sql();
  const now = new Date();
  await db`
    insert into hermes_whatsapp_closer_leads
      (canonical_org_id, phone, status, opted_out_at, followup_block_reason, last_inbound_at, last_message, updated_at)
    values
      (${org}, ${phone}, 'opted_out', ${now}, 'OPTED_OUT', ${now}, ${input.messageText.slice(0, 500)}, ${now})
    on conflict (canonical_org_id, phone) do update
      set status = 'opted_out',
          opted_out_at = ${now},
          followup_block_reason = 'OPTED_OUT',
          last_inbound_at = ${now},
          last_message = ${input.messageText.slice(0, 500)},
          updated_at = ${now}
  `;
  await cancelPendingForPhone(org, phone, 'OPTED_OUT');
  return true;
}

/** Pausa la secuencia cuando el hilo pasa a atención humana. */
export async function pauseCloserForHandoff(input: {
  tenantSlug: string;
  phone: string;
  reason?: string;
}): Promise<void> {
  await ensureCloserSchema();
  const org = normalizeOrgSlug(input.tenantSlug);
  const phone = normalizeCloserPhone(input.phone);
  if (!org || !phone) return;
  const db = sql();
  const now = new Date();
  await db`
    insert into hermes_whatsapp_closer_leads
      (canonical_org_id, phone, status, handoff_at, followup_block_reason, updated_at)
    values
      (${org}, ${phone}, 'handoff', ${now}, 'HUMAN_HANDOFF', ${now})
    on conflict (canonical_org_id, phone) do update
      set status = case
            when hermes_whatsapp_closer_leads.status = 'opted_out' then 'opted_out'
            else 'handoff'
          end,
          handoff_at = ${now},
          followup_block_reason = case
            when hermes_whatsapp_closer_leads.status = 'opted_out' then 'OPTED_OUT'
            else 'HUMAN_HANDOFF'
          end,
          updated_at = ${now}
  `;
  await cancelPendingForPhone(org, phone, input.reason?.slice(0, 200) || 'HUMAN_HANDOFF');
}

/**
 * Registra el mensaje entrante + resultado del closer y, si aplica, programa
 * los dos seguimientos del ciclo. Cancela pendientes anteriores (nuevo turno).
 */
export async function recordInboundCloserEvent(input: {
  tenantSlug: string;
  phone: string;
  messageId?: string | null;
  messageText: string;
  closer?: CloserEvaluationLike | null;
  lead?: CloserLeadContext | null;
  handoff?: boolean;
}): Promise<{ scheduled: number; blockReason: string | null }> {
  await ensureCloserSchema();
  const org = normalizeOrgSlug(input.tenantSlug);
  const phone = normalizeCloserPhone(input.phone);
  if (!org || phone.length < 8) return { scheduled: 0, blockReason: 'INVALID_PHONE' };

  const db = sql();
  const now = new Date();
  const lead = input.lead ?? null;
  const hasLead = Boolean(lead?.id);
  const consent = Boolean(lead?.consent);
  const closed = isClosedStage(lead?.crmStage);
  const closer = input.closer ?? null;
  const snapshot = jsonOrNull(closer);
  const cta = closer?.recommendedCallToAction ?? null;
  const ctaJson = jsonOrNull(cta);
  const qualification = closer?.qualification ?? null;
  const closerStage =
    typeof qualification?.newStage === 'string' && qualification.newStage
      ? qualification.newStage
      : typeof qualification?.context?.stage === 'string' && qualification.context.stage
        ? qualification.context.stage
        : null;
  const closerScoreRaw = qualification?.totalScore ?? null;
  const closerScore = Number.isFinite(Number(closerScoreRaw)) ? Math.round(Number(closerScoreRaw)) : null;
  const closerIntent =
    typeof qualification?.reason === 'string' && qualification.reason
      ? qualification.reason.slice(0, 300)
      : null;
  const nba = closer?.nextBestAction ?? null;
  const nextBestAction = typeof nba?.action === 'string' ? nba.action : null;
  const nextActionReason = typeof nba?.reason === 'string' ? nba.reason.slice(0, 500) : null;

  const [existing] = await db<Array<{ status: string; followup_block_reason: string | null }>>`
    select status, followup_block_reason
      from hermes_whatsapp_closer_leads
     where canonical_org_id = ${org} and phone = ${phone}
     limit 1
  `;
  const previousStatus = existing?.status ?? 'active';
  const optedOut = previousStatus === 'opted_out';
  const pausedByOwner = previousStatus === 'paused';

  let status = 'active';
  if (optedOut) status = 'opted_out';
  else if (pausedByOwner) status = 'paused';
  else if (input.handoff) status = 'handoff';
  else if (closed) status = 'closed';

  await db`
    insert into hermes_whatsapp_closer_leads
      (canonical_org_id, phone, lead_id, lead_name, lead_email, consent, crm_stage,
       status, closer_stage, closer_score, closer_intent, next_best_action,
       next_action_reason, recommended_cta, closer_snapshot, last_inbound_at,
       last_message, handoff_at, updated_at)
    values
      (${org}, ${phone}, ${lead?.id ?? null}, ${lead?.name ?? null}, ${lead?.email ?? null},
       ${consent}, ${lead?.crmStage ?? null}, ${status}, ${closerStage}, ${closerScore},
       ${closerIntent}, ${nextBestAction}, ${nextActionReason},
       ${ctaJson}::jsonb, coalesce(${snapshot}::jsonb, '{}'::jsonb), ${now},
       ${input.messageText.slice(0, 500)}, ${input.handoff ? now : null}, ${now})
    on conflict (canonical_org_id, phone) do update
      set lead_id = coalesce(excluded.lead_id, hermes_whatsapp_closer_leads.lead_id),
          lead_name = coalesce(excluded.lead_name, hermes_whatsapp_closer_leads.lead_name),
          lead_email = coalesce(excluded.lead_email, hermes_whatsapp_closer_leads.lead_email),
          consent = excluded.consent,
          crm_stage = excluded.crm_stage,
          status = excluded.status,
          closer_stage = excluded.closer_stage,
          closer_score = excluded.closer_score,
          closer_intent = excluded.closer_intent,
          next_best_action = excluded.next_best_action,
          next_action_reason = excluded.next_action_reason,
          recommended_cta = excluded.recommended_cta,
          closer_snapshot = excluded.closer_snapshot,
          last_inbound_at = excluded.last_inbound_at,
          last_message = excluded.last_message,
          handoff_at = coalesce(excluded.handoff_at, hermes_whatsapp_closer_leads.handoff_at),
          updated_at = now()
  `;

  if (input.handoff) {
    await cancelPendingForPhone(org, phone, 'HUMAN_HANDOFF');
    return { scheduled: 0, blockReason: 'HUMAN_HANDOFF' };
  }

  // Cualquier mensaje nuevo reinicia el ciclo: lo pendiente del ciclo anterior
  // se cancela para no mandar seguimientos de una conversación ya reactivada.
  await cancelPendingForPhone(org, phone, 'NEW_INBOUND');

  if (optedOut) return { scheduled: 0, blockReason: 'OPTED_OUT' };
  if (pausedByOwner) return { scheduled: 0, blockReason: 'PAUSED_BY_OWNER' };

  const blockReason = closerFollowupBlockReason({
    optedOut,
    paused: pausedByOwner,
    handoff: Boolean(input.handoff),
    hasLead,
    consent,
    closed,
    serviceWindowOpen: true,
  });

  if (blockReason) {
    await db`
      update hermes_whatsapp_closer_leads
         set followup_block_reason = ${blockReason}, updated_at = now()
       where canonical_org_id = ${org} and phone = ${phone}
    `;
    return { scheduled: 0, blockReason };
  }

  const cycleKey = String(input.messageId || `in_${now.getTime()}`).slice(0, 80);
  const steps = planFollowupsFromInbound(now).slice(0, MAX_SCHEDULED_PER_CYCLE);
  let scheduled = 0;
  for (const step of steps) {
    const inserted = await db<Array<{ id: string }>>`
      insert into hermes_whatsapp_followups
        (canonical_org_id, phone, lead_id, cycle_key, step, template_key, scheduled_at)
      values
        (${org}, ${phone}, ${lead?.id ?? null}, ${cycleKey}, ${step.step},
         ${step.templateKey}, ${step.scheduledAt})
      on conflict (canonical_org_id, phone, cycle_key, step) do nothing
      returning id
    `;
    if (inserted.length > 0) scheduled += 1;
  }

  await db`
    update hermes_whatsapp_closer_leads
       set followup_block_reason = null, updated_at = now()
     where canonical_org_id = ${org} and phone = ${phone}
  `;
  return { scheduled, blockReason: null };
}

export interface TenantWhatsAppCredentials {
  token: string;
  phoneId: string;
}

/**
 * Credenciales salientes propias del tenant. Fail-closed: nunca devuelve el
 * token maestro para un tenant distinto de `pandoras`.
 */
export async function resolveTenantWhatsAppCredentials(
  tenantSlug: string,
): Promise<TenantWhatsAppCredentials | null> {
  const slug = normalizeOrgSlug(tenantSlug);
  if (!slug) return null;
  if (slug === 'pandoras') {
    const token = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
    const phoneId = (
      process.env.HERMES_PHONE_NUMBER_ID ||
      process.env.WHATSAPP_PHONE_NUMBER_ID ||
      process.env.META_PHONE_NUMBER_ID ||
      ''
    ).trim();
    return token && phoneId ? { token, phoneId } : null;
  }
  const db = sql();
  const [project] = await db<Array<{ tenant_runtime_config: any; w2e_config: any }>>`
    select tenant_runtime_config, w2e_config
      from projects
     where slug = ${slug}
     limit 1
  `;
  const runtime = (project?.tenant_runtime_config as any) || {};
  const w2e = (project?.w2e_config as any) || {};
  const envKey = `META_WHATSAPP_TOKEN_${slug.replace(/[^a-z0-9]/gi, '_').toUpperCase()}`;
  const envPhoneKey = `META_PHONE_NUMBER_ID_${slug.replace(/[^a-z0-9]/gi, '_').toUpperCase()}`;
  const envTokenExact = process.env[`META_WHATSAPP_TOKEN_${slug}`] || process.env[`META_WHATSAPP_TOKEN_${slug.toUpperCase()}`];
  const envPhoneExact = process.env[`META_PHONE_NUMBER_ID_${slug}`] || process.env[`META_PHONE_NUMBER_ID_${slug.toUpperCase()}`];
  const token = String(runtime?.secrets?.whatsappToken || envTokenExact || process.env[envKey] || '').trim();
  const phoneId = String(
    runtime?.secrets?.whatsappPhoneId || w2e.whatsappPhoneId || envPhoneExact || process.env[envPhoneKey] || '',
  ).trim();
  return token && phoneId ? { token, phoneId } : null;
}

async function sendWhatsAppText(
  creds: TenantWhatsAppCredentials,
  to: string,
  text: string,
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${creds.phoneId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${creds.token}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'text',
        text: { body: text },
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        success: false,
        error: data?.error?.message || `HTTP ${res.status}`,
      };
    }
    return { success: true, messageId: data?.messages?.[0]?.id };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'network error' };
  }
}

async function logOutboundToConversation(input: {
  org: string;
  phone: string;
  content: string;
  idempotencyKey: string;
}): Promise<void> {
  try {
    const db = sql();
    const conversationId = `conv_wa_${input.org}_${input.phone}`;
    const id = `wa_followup_${input.idempotencyKey}`.slice(0, 256);
    await db`
      insert into hermes_conversation_messages
        (id, organization_id, conversation_id, role, content, sequence, idempotency_key)
      select
        ${id},
        ${input.org},
        ${conversationId},
        'ASSISTANT',
        ${input.content},
        coalesce((select max(sequence) from hermes_conversation_messages
                   where organization_id = ${input.org} and conversation_id = ${conversationId}), 0) + 1,
        ${input.idempotencyKey}
      on conflict (organization_id, idempotency_key) do nothing
    `;
  } catch (err) {
    // El envío ya ocurrió; no se reintenta ni se oculta el fallo de bitácora.
    console.error('[closer] Seguimiento enviado pero no se pudo registrar en conversación:', err instanceof Error ? err.message : err);
  }
}

async function logLeadEvent(input: {
  leadId: string | null | undefined;
  org: string;
  followupId: string;
  step: number;
  status: string;
  providerMessageId?: string | null;
  error?: string | null;
  phone: string;
}): Promise<void> {
  if (!input.leadId) return;
  try {
    const db = sql();
    const hash = `wa_followup:${input.org}:${input.followupId}`.slice(0, 64);
    await db`
      insert into marketing_lead_events (lead_id, type, semantic_hash, payload)
      values (
        ${input.leadId}::uuid,
        'WHATSAPP_FOLLOWUP',
        ${hash},
        ${JSON.stringify({
          org: input.org,
          step: input.step,
          status: input.status,
          providerMessageId: input.providerMessageId ?? null,
          error: input.error ?? null,
          phoneMasked: maskPhoneNumber(input.phone),
        })}::jsonb
      )
      on conflict (semantic_hash) do nothing
    `;
  } catch (err) {
    // El envío ya ocurrió; se reporta el fallo de auditoría sin reintentar el mensaje.
    console.error('[closer] Seguimiento enviado pero no se pudo registrar marketing_lead_events:', err instanceof Error ? err.message : err);
  }
}

export interface FollowupRunSummary {
  dryRun: boolean;
  checked: number;
  sent: number;
  skipped: number;
  failed: number;
  previews: Array<{ id: string; org: string; phoneMasked: string; step: number; templateKey: string; text: string }>;
}

/**
 * Procesa seguimientos programados vencidos. Diseñado para cron cada 15 min.
 * Reclama cada fila de forma atómica antes de enviar (`scheduled` → `sending`).
 */
export async function processDueWhatsAppFollowups(options: {
  now?: Date;
  limit?: number;
  dryRun?: boolean;
} = {}): Promise<FollowupRunSummary> {
  await ensureCloserSchema();
  const now = options.now ?? new Date();
  const limit = Math.min(100, Math.max(1, options.limit ?? 50));
  const dryRun = options.dryRun === true;
  const db = sql();

  const due = await db<Array<{
    id: string;
    canonical_org_id: string;
    phone: string;
    lead_id: string | null;
    cycle_key: string;
    step: number;
    template_key: string;
    scheduled_at: Date;
  }>>`
    select id, canonical_org_id, phone, lead_id, cycle_key, step, template_key, scheduled_at
      from hermes_whatsapp_followups
     where status = 'scheduled' and scheduled_at <= ${now}
     order by scheduled_at asc
     limit ${limit}
  `;

  const summary: FollowupRunSummary = {
    dryRun,
    checked: due.length,
    sent: 0,
    skipped: 0,
    failed: 0,
    previews: [],
  };

  for (const item of due) {
    const org = item.canonical_org_id;
    const phone = item.phone;
    const [state] = await db<Array<{
      status: string;
      consent: boolean;
      lead_id: string | null;
      lead_name: string | null;
      crm_stage: string | null;
      last_inbound_at: Date | null;
    }>>`
      select status, consent, lead_id, lead_name, crm_stage, last_inbound_at
        from hermes_whatsapp_closer_leads
       where canonical_org_id = ${org} and phone = ${phone}
       limit 1
    `;

    const blockReason = closerFollowupBlockReason({
      optedOut: state?.status === 'opted_out',
      paused: state?.status === 'paused',
      handoff: state?.status === 'handoff',
      hasLead: Boolean(state?.lead_id),
      consent: Boolean(state?.consent),
      closed: state?.status === 'closed' || isClosedStage(state?.crm_stage),
      serviceWindowOpen: isWithinWhatsAppServiceWindow(state?.last_inbound_at ?? null, now),
    });

    if (!state || blockReason) {
      const reason = state ? blockReason : 'STATE_MISSING';
      if (!dryRun) {
        await db`
          update hermes_whatsapp_followups
             set status = 'skipped', error = ${reason}, updated_at = now()
           where id = ${item.id} and status = 'scheduled'
        `;
        if (state) {
          await db`
            update hermes_whatsapp_closer_leads
               set followup_block_reason = ${reason}, updated_at = now()
             where canonical_org_id = ${org} and phone = ${phone}
          `;
          if (reason === 'OPTED_OUT' || reason === 'PAUSED_BY_OWNER' || reason === 'HUMAN_HANDOFF' || reason === 'LEAD_CLOSED') {
            await cancelPendingForPhone(org, phone, reason || 'BLOCKED');
          }
        }
      }
      summary.skipped += 1;
      continue;
    }

    const templates = await resolveTenantMessages(org);
    const template =
      item.template_key === 'closeWhatsApp' ? templates.closeWhatsApp : templates.followUp;
    let rendered: string;
    try {
      rendered = renderMessage(
        template,
        { nombre: state.lead_name, org, telefono: phone },
        { surface: 'whatsapp' },
      );
    } catch (err) {
      if (!dryRun) {
        await db`
          update hermes_whatsapp_followups
             set status = 'failed', attempts = attempts + 1,
                 error = ${`RENDER_REJECTED: ${err instanceof Error ? err.message : 'error'}`.slice(0, 500)},
                 updated_at = now()
           where id = ${item.id} and status = 'scheduled'
        `;
      }
      summary.failed += 1;
      continue;
    }

    if (dryRun) {
      summary.previews.push({
        id: item.id,
        org,
        phoneMasked: maskPhoneNumber(phone),
        step: item.step,
        templateKey: item.template_key,
        text: rendered,
      });
      continue;
    }

    const [claimed] = await db<Array<{ id: string }>>`
      update hermes_whatsapp_followups
         set status = 'sending', attempts = attempts + 1, updated_at = now()
       where id = ${item.id} and status = 'scheduled'
       returning id
    `;
    if (!claimed) {
      summary.skipped += 1;
      continue;
    }

    const creds = await resolveTenantWhatsAppCredentials(org);
    if (!creds) {
      const error = 'PROVIDER_NOT_CONFIGURED: el tenant no tiene WhatsApp token/phoneId propios.';
      await db.begin(async (tx) => {
        await tx`
          update hermes_whatsapp_followups
             set status = 'failed', error = ${error}, updated_at = now()
           where id = ${item.id}
        `;
        await tx`
          update hermes_whatsapp_closer_leads
             set followup_block_reason = 'PROVIDER_NOT_CONFIGURED', updated_at = now()
           where canonical_org_id = ${org} and phone = ${phone}
        `;
      });
      await logLeadEvent({
        leadId: state.lead_id,
        org,
        followupId: item.id,
        step: item.step,
        status: 'failed',
        error,
        phone,
      });
      summary.failed += 1;
      continue;
    }

    const result = await sendWhatsAppText(creds, phone, rendered);
    if (!result.success) {
      const error = (result.error ?? 'UNKNOWN').slice(0, 500);
      await db.begin(async (tx) => {
        await tx`
          update hermes_whatsapp_followups
             set status = 'failed', error = ${error}, updated_at = now()
           where id = ${item.id}
        `;
        await tx`
          update hermes_whatsapp_closer_leads
             set followup_block_reason = 'SEND_FAILED', updated_at = now()
           where canonical_org_id = ${org} and phone = ${phone}
        `;
      });
      await logLeadEvent({
        leadId: state.lead_id,
        org,
        followupId: item.id,
        step: item.step,
        status: 'failed',
        error,
        phone,
      });
      summary.failed += 1;
      continue;
    }

    const sentAt = new Date();
    await db.begin(async (tx) => {
      await tx`
        update hermes_whatsapp_followups
           set status = 'sent', sent_at = ${sentAt}, provider_message_id = ${result.messageId ?? null},
               error = null, updated_at = now()
         where id = ${item.id}
      `;
      await tx`
        update hermes_whatsapp_closer_leads
           set last_outbound_at = ${sentAt}, followup_block_reason = null, updated_at = now()
         where canonical_org_id = ${org} and phone = ${phone}
      `;
    });
    await logOutboundToConversation({
      org,
      phone,
      content: rendered,
      idempotencyKey: `wa_followup:${item.id}`,
    });
    await logLeadEvent({
      leadId: state.lead_id,
      org,
      followupId: item.id,
      step: item.step,
      status: 'sent',
      providerMessageId: result.messageId ?? null,
      phone,
    });
    summary.sent += 1;
  }

  return summary;
}

export type CloserOwnerAction = 'pause' | 'resume' | 'opt_out' | 'reactivate';

/**
 * Acciones humanas del owner/admin desde el tablero del cerrador.
 *
 * El cliente sólo propone `leadRowId`; el servidor resuelve el teléfono
 * autoritativo dentro de `canonical_org_id`. Nunca se confía en un teléfono
 * ni en un tenant enviados por el navegador.
 */
export async function applyCloserOwnerActionById(input: {
  tenantSlug: string;
  leadRowId: string;
  action: CloserOwnerAction;
}): Promise<{ status: string; scheduled: number; blockReason: string | null }> {
  await ensureCloserSchema();
  const org = normalizeOrgSlug(input.tenantSlug);
  if (!org) throw new Error('VALIDATION_ERROR: tenant inválido');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.leadRowId)) {
    throw new Error('VALIDATION_ERROR: lead inválido');
  }
  const db = sql();
  const [row] = await db<Array<{ phone: string }>>`
    select phone
      from hermes_whatsapp_closer_leads
     where id = ${input.leadRowId}::uuid
       and canonical_org_id = ${org}
     limit 1
  `;
  if (!row?.phone) throw new Error('NOT_FOUND: lead del cerrador no existe en este tenant');
  const phone = normalizeCloserPhone(row.phone);
  if (phone.length < 8) throw new Error('VALIDATION_ERROR: teléfono inválido');
  return applyCloserOwnerAction({ tenantSlug: org, phone, action: input.action });
}

async function applyCloserOwnerAction(input: {
  tenantSlug: string;
  phone: string;
  action: CloserOwnerAction;
}): Promise<{ status: string; scheduled: number; blockReason: string | null }> {
  const org = normalizeOrgSlug(input.tenantSlug);
  const phone = normalizeCloserPhone(input.phone);
  const db = sql();
  const now = new Date();

  if (input.action === 'pause') {
    await db`
      update hermes_whatsapp_closer_leads
         set status = 'paused', followup_block_reason = 'PAUSED_BY_OWNER', updated_at = now()
       where canonical_org_id = ${org} and phone = ${phone}
    `;
    await cancelPendingForPhone(org, phone, 'PAUSED_BY_OWNER');
    return { status: 'paused', scheduled: 0, blockReason: 'PAUSED_BY_OWNER' };
  }

  if (input.action === 'opt_out') {
    await db`
      update hermes_whatsapp_closer_leads
         set status = 'opted_out', opted_out_at = now(), followup_block_reason = 'OPTED_OUT', updated_at = now()
       where canonical_org_id = ${org} and phone = ${phone}
    `;
    await cancelPendingForPhone(org, phone, 'OPTED_OUT');
    return { status: 'opted_out', scheduled: 0, blockReason: 'OPTED_OUT' };
  }

  if (input.action === 'resume') {
    await db`
      update hermes_whatsapp_closer_leads
         set status = case when status = 'opted_out' then status else 'active' end,
             followup_block_reason = case when status = 'opted_out' then followup_block_reason else null end,
             updated_at = now()
       where canonical_org_id = ${org} and phone = ${phone}
    `;
  } else if (input.action === 'reactivate') {
    await db`
      update hermes_whatsapp_closer_leads
         set status = 'active', opted_out_at = null, handoff_at = null,
             followup_block_reason = null, updated_at = now()
       where canonical_org_id = ${org} and phone = ${phone}
    `;
  }

  const [state] = await db<Array<{
    status: string;
    lead_id: string | null;
    lead_name: string | null;
    consent: boolean;
    crm_stage: string | null;
    last_inbound_at: Date | null;
  }>>`
    select status, lead_id, lead_name, consent, crm_stage, last_inbound_at
      from hermes_whatsapp_closer_leads
     where canonical_org_id = ${org} and phone = ${phone}
     limit 1
  `;
  if (!state) throw new Error('NOT_FOUND: estado del cerrador no existe');

  const blockReason = closerFollowupBlockReason({
    optedOut: state.status === 'opted_out',
    paused: state.status === 'paused',
    handoff: state.status === 'handoff',
    hasLead: Boolean(state.lead_id),
    consent: Boolean(state.consent),
    closed: state.status === 'closed' || isClosedStage(state.crm_stage),
    serviceWindowOpen: isWithinWhatsAppServiceWindow(state.last_inbound_at, now),
  });

  if (blockReason) {
    await db`
      update hermes_whatsapp_closer_leads
         set followup_block_reason = ${blockReason}, updated_at = now()
       where canonical_org_id = ${org} and phone = ${phone}
    `;
    return { status: state.status, scheduled: 0, blockReason };
  }

  await cancelPendingForPhone(org, phone, 'RESCHEDULED_BY_OWNER');
  const cycleKey = `owner_${now.getTime()}`;
  let scheduled = 0;
  // Se reprograma desde ahora (no desde el último inbound): una reactivación
  // manual del owner inicia un ciclo nuevo; si el inbound fue hace >24 h, el
  // planner lo bloqueará con WINDOW_EXPIRED, como debe ser.
  for (const step of planFollowupsFromInbound(now)) {
    const inserted = await db<Array<{ id: string }>>`
      insert into hermes_whatsapp_followups
        (canonical_org_id, phone, lead_id, cycle_key, step, template_key, scheduled_at)
      values
        (${org}, ${phone}, ${state.lead_id}, ${cycleKey}, ${step.step}, ${step.templateKey}, ${step.scheduledAt})
      on conflict (canonical_org_id, phone, cycle_key, step) do nothing
      returning id
    `;
    if (inserted.length > 0) scheduled += 1;
  }
  return { status: 'active', scheduled, blockReason: null };
}

export async function listCloserDashboard(tenantSlug: string): Promise<CloserDashboard> {
  await ensureCloserSchema();
  const org = normalizeOrgSlug(tenantSlug);
  const db = sql();
  const rows = await db<Array<any>>`
    select *
      from hermes_whatsapp_closer_leads
     where canonical_org_id = ${org}
     order by updated_at desc
     limit ${MAX_ACTIVE_LEADS}
  `;
  const phones = rows.map((r) => String(r.phone));
  let followupRows: Array<any> = [];
  if (phones.length > 0) {
    followupRows = await db<Array<any>>`
      select *
        from hermes_whatsapp_followups
       where canonical_org_id = ${org}
         and phone = any(${phones})
       order by scheduled_at desc
       limit 400
    `;
  }
  const byPhone = new Map<string, CloserFollowupRow[]>();
  for (const row of followupRows) {
    const phone = String(row.phone);
    const list = byPhone.get(phone) ?? [];
    list.push({
      id: String(row.id),
      leadId: row.lead_id ?? null,
      cycleKey: String(row.cycle_key),
      step: Number(row.step),
      templateKey: String(row.template_key),
      scheduledAt: toIso(row.scheduled_at) ?? new Date(0).toISOString(),
      status: String(row.status),
      attempts: Number(row.attempts ?? 0),
      sentAt: toIso(row.sent_at),
      providerMessageId: row.provider_message_id ?? null,
      error: row.error ?? null,
    });
    byPhone.set(phone, list);
  }

  const leads: CloserLeadRow[] = rows.map((row) => ({
    id: String(row.id),
    phoneMasked: maskPhoneNumber(String(row.phone)),
    leadId: row.lead_id ?? null,
    leadName: row.lead_name ?? null,
    leadEmail: row.lead_email ?? null,
    consent: Boolean(row.consent),
    crmStage: row.crm_stage ?? null,
    status: String(row.status),
    closerStage: row.closer_stage ?? null,
    closerScore: row.closer_score === null || row.closer_score === undefined ? null : Number(row.closer_score),
    closerIntent: row.closer_intent ?? null,
    nextBestAction: row.next_best_action ?? null,
    nextActionReason: row.next_action_reason ?? null,
    recommendedCta: row.recommended_cta ?? null,
    lastInboundAt: toIso(row.last_inbound_at),
    lastOutboundAt: toIso(row.last_outbound_at),
    lastMessage: row.last_message ?? null,
    followupBlockReason: row.followup_block_reason ?? null,
    handoffAt: toIso(row.handoff_at),
    optedOutAt: toIso(row.opted_out_at),
    updatedAt: toIso(row.updated_at) ?? new Date(0).toISOString(),
    followups: byPhone.get(String(row.phone)) ?? [],
  }));

  const allFollowups = leads.flatMap((lead) => lead.followups);
  const countStatus = (status: string) => leads.filter((lead) => lead.status === status).length;
  return {
    summary: {
      total: leads.length,
      active: countStatus('active'),
      paused: countStatus('paused'),
      optedOut: countStatus('opted_out'),
      handoff: countStatus('handoff'),
      closed: countStatus('closed'),
      scheduled: allFollowups.filter((f) => f.status === 'scheduled').length,
      sent: allFollowups.filter((f) => f.status === 'sent').length,
      failed: allFollowups.filter((f) => f.status === 'failed').length,
      skipped: allFollowups.filter((f) => f.status === 'skipped' || f.status === 'canceled').length,
    },
    leads,
  };
}
