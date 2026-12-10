import crypto from "crypto";
import postgres from "postgres";
import {
  selectEmailProgram,
  sendEmail,
  type ProgramaEmail,
  type ProgramaEmailSecuencia,
} from "@saasfly/shared";
import { resolveEmailIdentity } from "@/lib/email/identity";
import { normalizeOrgSlug } from "@/lib/governance/autonomy";
import { safeDiscordInvite } from "@/lib/community/discord";

/**
 * 📧 Runner de la secuencia de email
 *
 * Consume el programa de email de la organización (`PROGRAMAS_EMAIL`: S'Narai y
 * Pandoras Growth OS) y lo convierte en envíos reales, con las tres garantías
 * que el documento de email exigía:
 *
 *  - **consentimiento**: sólo se escribe a quien tiene fila en `email_consents`
 *    y no la revocó;
 *  - **baja en un clic**: cada correo lleva enlace firmado; sin secreto no se
 *    envía (fail-closed);
 *  - **idempotencia**: `unique (consent_id, sequence, step)`; reintentar el cron
 *    no duplica nada.
 *
 * El programa se elige por organización en
 * `projects.tenantRuntimeConfig.emailProgram`; por defecto `narai_base`. Un
 * programa configurado que no existe, o un fallo al leer la configuración, no
 * se sustituye por otro: no se envía y se reporta.
 *
 * Además: nunca dos correos en la misma semana (separación mínima de 3 días) y
 * ventana de envío 09:00–19:00 CDMX.
 */

export interface SequenceSummary {
  org: string;
  /** Programa aplicado; `null` si no se pudo resolver. */
  program: string | null;
  checked: number;
  sent: number;
  skipped: number;
  failed: number;
  errors: string[];
}

const MIN_GAP_DAYS = 3;
const DAY_MS = 86_400_000;

let client: ReturnType<typeof postgres> | null = null;
function sql() {
  if (!client) {
    const url =
      process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
    if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
    client = postgres(url, { ssl: "require", max: 2, idle_timeout: 20 });
  }
  return client;
}

let ready: Promise<unknown> | null = null;
export async function ensureEmailSchema() {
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
      db`
        create table if not exists email_sends (
          id           bigserial primary key,
          consent_id   uuid not null references email_consents(id) on delete cascade,
          sequence     text not null,
          step         text not null,
          template_id  text,
          scheduled_at timestamptz,
          sent_at      timestamptz,
          provider_id  text,
          status       text not null default 'QUEUED',
          error        text
        )
      `,
      db`create unique index if not exists email_sends_step_unique on email_sends (consent_id, sequence, step)`,
      db`create index if not exists email_sends_due_idx on email_sends (status, scheduled_at)`,
      db`create unique index if not exists email_consents_org_email_unique on email_consents (canonical_org_id, email)`,
    ]).catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}

export function unsubscribeSecret(): string | null {
  const secret = process.env.EMAIL_UNSUBSCRIBE_SECRET || process.env.CRON_SECRET || "";
  return secret.trim() ? secret.trim() : null;
}

export function unsubscribeToken(consentId: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(consentId).digest("hex").slice(0, 32);
}

function unsubscribeUrl(consentId: string, secret: string): string {
  const base = process.env.NEXT_PUBLIC_APP_URL || "https://dash.pandoras.finance";
  return `${base}/api/email/unsubscribe?c=${consentId}&t=${unsubscribeToken(consentId, secret)}`;
}

/** Hora local en CDMX, sin depender del reloj del servidor. */
function cdmxHour(date = new Date()): number {
  const formatted = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    hour12: false,
    timeZone: "America/Mexico_City",
  }).format(date);
  return Number.parseInt(formatted, 10);
}

function renderHtml(input: {
  org: string;
  fromName: string;
  step: ProgramaEmail;
  unsubscribe: string;
  /** Invitación de Discord ya validada; `null` = no se pinta el bloque. */
  community: string | null;
}): string {
  const { step, unsubscribe } = input;
  const paragraphs = step.body
    .map(
      (text) =>
        `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#1a1a1a">${escapeHtml(text)}</p>`,
    )
    .join("");
  const cta = step.cta
    ? `<p style="margin:24px 0"><a href="${escapeHtml(step.cta.href)}" style="display:inline-block;background:#0A151F;color:#F5F2EA;padding:12px 20px;border-radius:8px;text-decoration:none;font-size:15px">${escapeHtml(step.cta.label)}</a></p>`
    : "";

  /**
   * Pie de comunidad: una línea, opcional, **encima** de la firma de baja. La
   * firma no se toca (es la que sostiene el consentimiento y el enlace firmado);
   * si el tenant no tiene invitación configurada, el bloque no existe.
   */
  const community = input.community
    ? `<p style="font-size:13px;color:#666;line-height:1.5;margin:24px 0 0">
      Si quieres seguir la conversación con otras personas:
      <a href="${escapeHtml(input.community)}" style="color:#666">entrar a la comunidad</a>.
    </p>`
    : "";

  return `<!doctype html><html><body style="margin:0;padding:24px;background:#f6f4ef;font-family:Inter,Helvetica,Arial,sans-serif">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px">
    <div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#8a7a5c;margin-bottom:24px">${escapeHtml(input.fromName)}</div>
    <h1 style="margin:0 0 20px;font-size:22px;line-height:1.3;color:#0A151F">${escapeHtml(step.subject)}</h1>
    ${paragraphs}
    ${cta}
    ${community}
    <hr style="border:none;border-top:1px solid #eee;margin:28px 0" />
    <p style="font-size:12px;color:#777;line-height:1.5;margin:0">
      Recibes este correo porque pediste información. Puedes
      <a href="${escapeHtml(unsubscribe)}" style="color:#777">darte de baja en un clic</a>.
    </p>
  </div>
</body></html>`;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function nextDueStep(
  daysSince: number,
  sentSteps: Set<string>,
  steps: ProgramaEmail[],
): ProgramaEmail | null {
  const candidates = steps.filter((step) => (step.day ?? 0) <= daysSince && !sentSteps.has(step.id));
  if (!candidates.length) return null;
  return candidates.sort((a, b) => (a.day ?? 0) - (b.day ?? 0))[0] ?? null;
}

/**
 * Programa de email de la organización.
 *
 * Lo manda `projects.tenantRuntimeConfig.emailProgram`. Si la lectura falla o el
 * programa no existe, devuelve el motivo y **no** se envía: mandar el programa
 * de otro tenant es peor que no mandar nada.
 */
export async function resolveOrgEmailProgram(org: string): Promise<{
  selection: ReturnType<typeof selectEmailProgram>;
  configured: string | null;
  error: string | null;
}> {
  const db = sql();
  try {
    const rows = await db<Array<{ program: string | null }>>`
      select tenant_runtime_config->>'emailProgram' as program
      from projects
      where slug = ${org}
      limit 1
    `;
    const configured = rows[0]?.program ? String(rows[0].program).trim() : null;
    return { selection: selectEmailProgram(configured), configured, error: null };
  } catch (error) {
    const message = error instanceof Error ? error.message : "error";
    return {
      selection: {
        program: null,
        source: "missing",
        reason: `no se pudo leer projects.tenantRuntimeConfig.emailProgram: ${message}`,
      },
      configured: null,
      error: `NOT_CONFIGURED: ${message}`,
    };
  }
}

/**
 * Invitación de comunidad del tenant (`projects.extra_config.community.discordInvite`).
 *
 * Se valida como URL de Discord. Un fallo de lectura no rompe la secuencia: se
 * devuelve `null` y el correo sale sin el pie de comunidad, nunca con un enlace
 * inválido.
 */
export async function resolveCommunityDiscordInvite(org: string): Promise<string | null> {
  try {
    const rows = await sql()<Array<{ invite: string | null }>>`
      select extra_config->'community'->>'discordInvite' as invite
      from projects
      where slug = ${org}
      limit 1
    `;
    return safeDiscordInvite(rows[0]?.invite);
  } catch (error) {
    const message = error instanceof Error ? error.message : "error";
    console.error(`[email-sequence] invitación de comunidad ilegible (${org}): ${message}`);
    return null;
  }
}

export async function runEmailSequence(input: {
  org: string;
  dryRun?: boolean;
  forceWindow?: boolean;
  limit?: number;
}): Promise<SequenceSummary> {
  const org = normalizeOrgSlug(input.org);
  const summary: SequenceSummary = {
    org,
    program: null,
    checked: 0,
    sent: 0,
    skipped: 0,
    failed: 0,
    errors: [],
  };

  if (!input.forceWindow && (cdmxHour() < 9 || cdmxHour() >= 19)) {
    summary.errors.push("fuera de ventana (09:00–19:00 CDMX)");
    return summary;
  }

  const secret = unsubscribeSecret();
  if (!secret) {
    // Sin secreto no hay enlace de baja válido, y sin baja no se envía.
    summary.errors.push("NOT_CONFIGURED: falta EMAIL_UNSUBSCRIBE_SECRET o CRON_SECRET");
    return summary;
  }

  await ensureEmailSchema();

  const resolved = await resolveOrgEmailProgram(org);
  if (!resolved.selection.program) {
    // Sin programa válido no hay secuencia que ejecutar; se dice, no se adivina.
    summary.errors.push(`NOT_CONFIGURED: ${resolved.selection.reason}`);
    if (resolved.error) summary.errors.push(resolved.error);
    return summary;
  }
  const program: ProgramaEmailSecuencia = resolved.selection.program;
  summary.program = program.id;

  const db = sql();

  const consents = await db<Array<{ id: string; email: string; granted_at: string }>>`
    select id, email, granted_at
    from email_consents
    where canonical_org_id = ${org} and revoked_at is null
    order by granted_at
    limit ${input.limit ?? 200}
  `;

  if (!consents.length) return summary;

  const identity = await resolveEmailIdentity(org);
  const fromName = identity.fromName ?? identity.domain;
  const community = await resolveCommunityDiscordInvite(org);

  for (const consent of consents) {
    summary.checked++;
    try {
      const sent = await db<Array<{ step: string; sent_at: string | null }>>`
        select step, sent_at from email_sends where consent_id = ${consent.id}::uuid
      `;
      const sentSteps = new Set(sent.map((row) => row.step));

      const lastSentAt = sent
        .map((row) => (row.sent_at ? new Date(row.sent_at).getTime() : 0))
        .reduce((max, value) => Math.max(max, value), 0);
      if (lastSentAt && Date.now() - lastSentAt < MIN_GAP_DAYS * DAY_MS) {
        summary.skipped++;
        continue;
      }

      const daysSince = Math.floor((Date.now() - new Date(consent.granted_at).getTime()) / DAY_MS);
      const step = nextDueStep(daysSince, sentSteps, program.steps);
      if (!step) {
        summary.skipped++;
        continue;
      }

      if (input.dryRun) {
        summary.sent++;
        continue;
      }

      const claimed = await db<Array<{ id: string }>>`
        insert into email_sends (consent_id, sequence, step, template_id, scheduled_at, status)
        values (${consent.id}::uuid, ${program.id}, ${step.id}, ${step.id}, now(), 'SENDING')
        on conflict (consent_id, sequence, step) do nothing
        returning id
      `;
      if (!claimed.length) {
        summary.skipped++;
        continue;
      }

      const html = renderHtml({
        org,
        fromName,
        step,
        unsubscribe: unsubscribeUrl(consent.id, secret),
        community,
      });

      const result = await sendEmail({
        to: consent.email,
        subject: step.subject,
        html,
        from: identity.from,
        replyTo: identity.replyTo ?? undefined,
        headers: {
          "List-Unsubscribe": `<${unsubscribeUrl(consent.id, secret)}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
        tags: [{ name: "sequence", value: program.id }],
      });

      if (result.success) {
        await db`
          update email_sends
             set status = 'SENT', sent_at = now(), provider_id = ${result.id ?? null}, error = null
           where id = ${claimed[0]!.id}::bigint
        `;
        summary.sent++;
      } else {
        await db`
          update email_sends
             set status = 'FAILED', error = ${(result.error ?? "sendEmail falló").slice(0, 300)}
           where id = ${claimed[0]!.id}::bigint
        `;
        summary.failed++;
        summary.errors.push(result.error ?? "sendEmail falló");
      }
    } catch (error) {
      summary.failed++;
      summary.errors.push(error instanceof Error ? error.message : "error");
    }
  }

  return summary;
}
