import crypto from "crypto";
import postgres from "postgres";
import {
  selectEmailProgram,
  selectEmailProgramForSource,
  sendEmail,
  type ProgramaEmail,
  type ProgramaEmailSecuencia,
} from "@saasfly/shared";
import { resolveEmailIdentity } from "@/lib/email/identity";
import {
  applyHumanizer,
  HumanizerBlockedError,
  resolveHumanizerPolicy,
  type HumanizerResult,
} from "@/lib/content/humanizer-gate";
import { logHumanizerScore } from "@/lib/content/humanizer-log";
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
 *
 * Humanizador: asunto y cuerpo pasan por `applyHumanizer` con el umbral del
 * tenant (`tenantRuntimeConfig.humanizer.minScore`, default 60). Un score bajo
 * se registra y el correo sale igual; un término prohibido deja el paso
 * `FAILED` con el motivo en `email_sends.error` y no se envía.
 *
 * Marcadores: el programa se escribe con `{{documentoUrl}}`, `{{nombre}}`… y el
 * runner los resuelve **antes** de renderizar. Un paso al que le falta una URL
 * no se envía: queda `FAILED` con `NOT_CONFIGURED` y el nombre de la clave en
 * `email_sends.error`. Un marcador desconocido no se inventa: falla cerrado.
 *
 * Pasos retirados: el programa sólo declara pasos enviables; los que dependen de
 * una URL sin configurar viven en `SECUENCIA_PENDIENTE_RECURSOS`
 * (`packages/shared/src/email-engine/templates/narai/program.ts`). Una fila de
 * `email_sends` cuyo paso ya no está en el programa se reporta en
 * `summary.retired` y **no** cuenta como fallo ni se reintenta. Un fallo
 * `NOT_CONFIGURED` sí se reintenta —como mucho una vez cada 6 h— porque es de
 * configuración: sin eso, declarar la URL no desbloquearía nunca el paso, ya que
 * el índice único `(consent_id, sequence, step)` lo dejaría cerrado para siempre.
 */

export interface SequenceSummary {
  org: string;
  /** Programa por defecto de la organización; `null` si no se pudo resolver. */
  program: string | null;
  /** Programas efectivamente usados en la corrida (por defecto o por fuente). */
  programs: string[];
  checked: number;
  sent: number;
  skipped: number;
  failed: number;
  /**
   * Pasos con fila en `email_sends` que ya no están en el programa (retirados
   * por falta de recursos). Informativo: no se envían, no se reintentan y no
   * cuentan como fallo.
   */
  retired: string[];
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
      db`alter table email_consents add column if not exists deliverable_code varchar(8)`,
      db`alter table email_consents add column if not exists keyword varchar(64)`,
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

/**
 * 📧 Variables de plantilla
 *
 * El programa trae marcadores (`{{documentoUrl}}`, `{{nombre}}`…) y **el runner
 * es quien los resuelve**. Antes los mandaba literales: el CTA salía con
 * `href="{{documentoUrl}}"`, un enlace muerto que además delataba la plantilla.
 *
 * Reglas:
 *  - Las URLs se leen de `projects.extra_config.community` (misma fuente que la
 *    invitación de Discord). `documentoUrl` cae a `DEFAULT_DOCUMENT_URL` si el
 *    tenant no la configuró.
 *  - Una variable **no** se inventa. Si falta una URL que el paso necesita, ese
 *    paso no se envía: se registra `NOT_CONFIGURED` en `email_sends.error`.
 *  - `nombre` es opcional por diseño (no hay nombre en `email_consents`): se
 *    sustituye por vacío y el saludo queda correcto («Hola,»).
 */
const PLACEHOLDER = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;

/** Marcadores que pueden quedar vacíos sin romper el correo. */
const OPTIONAL_VARIABLES = new Set(["nombre"]);

/**
 * El nombre del marcador no siempre coincide con el de la configuración.
 *
 * El programa escribe `{{documentoUrl}}` y la configuración del tenant vive en
 * `community.documentUrl` (sin la «o»). Se declara el alias aquí, en un solo
 * lugar, en vez de renombrar la plantilla o duplicar la variable en la base.
 */
const PLACEHOLDER_ALIASES: Record<string, string> = {
  documentoUrl: "documentUrl",
};

/** URL canónica del dossier cuando el tenant no declara la suya. */
export const DEFAULT_DOCUMENT_URL = "https://dash.pandoras.finance/resources/snarai/docs/dossier";

export interface EmailVariables {
  values: Record<string, string>;
  /** Procedencia de `documentoUrl`: declarada por el tenant o el respaldo. */
  documentUrlSource: "tenant" | "fallback" | "missing";
}

export interface ResolvedStep {
  subject: string;
  body: string[];
  cta: { label: string; href: string } | null;
}

export type StepResolution =
  | { ok: true; step: ResolvedStep }
  | { ok: false; missing: string[] };

/** URL http(s) normalizada, o `null` si el valor no lo es. */
export function asHttpUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

/**
 * Variables de plantilla a partir de `projects.extra_config.community`.
 *
 * Puro y exportado a propósito: la regla del alias y del respaldo se prueba sin
 * base de datos, que es donde se rompió la primera vez.
 */
export function buildEmailVariables(
  community: Record<string, unknown> | null | undefined,
): EmailVariables {
  const config = (community ?? {}) as Record<string, unknown>;
  const values: Record<string, string> = {};

  // Cualquier clave `*Url`/`*Href` de comunidad sirve como variable de plantilla:
  // el operador añade `carruselUrl` en `extra_config` y el paso se vuelve
  // enviable sin tocar código. Sólo se aceptan URLs http(s) válidas.
  for (const [key, value] of Object.entries(config)) {
    if (!/(?:url|href)$/i.test(key)) continue;
    const url = asHttpUrl(value);
    if (url) values[key] = url;
  }

  const configured = asHttpUrl(config.documentUrl);
  values.documentUrl = configured ?? DEFAULT_DOCUMENT_URL;
  // El marcador del programa (`documentoUrl`) y la clave de configuración
  // (`documentUrl`) no se llaman igual: el alias se aplica en un solo lugar.
  for (const [placeholder, configKey] of Object.entries(PLACEHOLDER_ALIASES)) {
    const url = values[configKey];
    if (url) values[placeholder] = url;
  }

  return { values, documentUrlSource: configured ? "tenant" : "fallback" };
}

/**
 * Variables del tenant. Un fallo de lectura **no** se sustituye por el respaldo:
 * se devuelve error y el runner no envía, igual que con el programa de email.
 */
export async function resolveOrgEmailVariables(org: string): Promise<{
  variables: EmailVariables;
  community: Record<string, unknown> | null;
  error: string | null;
}> {
  let community: Record<string, unknown> | null = null;
  try {
    const rows = await sql()<Array<{ community: Record<string, unknown> | null }>>`
      select extra_config->'community' as community
      from projects
      where slug = ${org}
      limit 1
    `;
    community = rows[0]?.community ?? null;
  } catch (error) {
    const message = error instanceof Error ? error.message : "error";
    return {
      variables: { values: {}, documentUrlSource: "missing" },
      community: null,
      error: `NOT_CONFIGURED: no se pudo leer projects.extra_config.community: ${message}`,
    };
  }

  return { variables: buildEmailVariables(community), community, error: null };
}

/**
 * URL del entregable pedido (`projects.extra_config.community.deliverables.<code>`).
 *
 * El primer correo de la secuencia lleva el documento que la persona pidió
 * (D1–D8), no siempre el dossier genérico. Se prefiere `pdfUrl` (el archivo) y
 * se cae a `url` (la landing). Sólo se aceptan URLs http(s): si el entregable
 * no está configurado se devuelve `null` y el paso queda bloqueado, nunca se
 * manda el documento equivocado.
 */
export function resolveDeliverableDocumentUrl(
  community: Record<string, unknown> | null | undefined,
  code: string | null | undefined,
): string | null {
  const normalized = String(code || "").trim().toUpperCase();
  if (!normalized || !/^D[1-8]$/.test(normalized)) return null;
  const deliverables = (community ?? {}).deliverables;
  if (!deliverables || typeof deliverables !== "object" || Array.isArray(deliverables)) {
    return null;
  }
  const entry = (deliverables as Record<string, unknown>)[normalized];
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
  const record = entry as Record<string, unknown>;
  return asHttpUrl(record.pdfUrl) ?? asHttpUrl(record.url);
}

/** Colapsa los huecos que deja una variable opcional vacía («Hola ,» → «Hola,»). */
function tidy(text: string): string {
  return text
    .replace(/[ \t]+([,.;:!?])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function fill(text: string, values: Record<string, string>): { text: string; missing: string[] } {
  const missing: string[] = [];
  const filled = text.replace(PLACEHOLDER, (_match, rawKey: string) => {
    const key = (rawKey ?? "").trim();
    const value = values[key];
    if (value !== undefined && value !== "") return value;
    if (OPTIONAL_VARIABLES.has(key)) return "";
    missing.push(key);
    return "";
  });
  return { text: tidy(filled), missing };
}

/**
 * Resuelve un paso completo (asunto, cuerpo y CTA) antes de renderizar.
 * Si falta algo, el paso queda bloqueado con la lista de claves ausentes.
 */
export function resolveStepPlaceholders(
  step: ProgramaEmail,
  values: Record<string, string>,
): StepResolution {
  const subject = fill(step.subject, values);
  const paragraphs = step.body.map((text) => fill(text, values));
  const missing = [...subject.missing, ...paragraphs.flatMap((paragraph) => paragraph.missing)];

  let cta: ResolvedStep["cta"] = null;
  if (step.cta) {
    const href = fill(step.cta.href, values);
    const label = fill(step.cta.label, values);
    missing.push(...href.missing, ...label.missing);
    if (!asHttpUrl(href.text)) missing.push("cta.href");
    cta = { label: label.text, href: href.text };
  }

  if (missing.length) return { ok: false, missing: [...new Set(missing)] };
  return {
    ok: true,
    step: { subject: subject.text, body: paragraphs.map((paragraph) => paragraph.text), cta },
  };
}

/** Última barrera: un correo con `{{` en el HTML no sale del sistema. */
function assertNoPlaceholders(html: string): string {
  const leftover = html.match(PLACEHOLDER);
  if (leftover) {
    throw new Error(
      `plantilla con marcadores sin resolver: ${[...new Set(leftover.map((hit) => hit))].join(", ")}`,
    );
  }
  return html;
}

export function renderEmailHtml(input: {
  org: string;
  fromName: string;
  step: ResolvedStep;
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

  return assertNoPlaceholders(`<!doctype html><html><body style="margin:0;padding:24px;background:#f6f4ef;font-family:Inter,Helvetica,Arial,sans-serif">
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
</body></html>`);
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function nextDueStep(
  daysSince: number,
  blocked: Set<string>,
  steps: ProgramaEmail[],
): ProgramaEmail | null {
  const candidates = steps.filter((step) => (step.day ?? 0) <= daysSince && !blocked.has(step.id));
  if (!candidates.length) return null;
  return candidates.sort((a, b) => (a.day ?? 0) - (b.day ?? 0))[0] ?? null;
}

/** Lo que el runner necesita leer de `email_sends` para decidir el siguiente paso. */
export interface EmailSendRow {
  step: string;
  status: string;
  error: string | null;
  sent_at: string | Date | null;
  scheduled_at: string | Date | null;
}

/** Prefijo con el que queda marcado un paso al que le faltó configuración. */
const NOT_CONFIGURED_PREFIX = "NOT_CONFIGURED";

/**
 * Error de Resend por el tag con `:` (`humanizer:REVIEW:60`) que dejó filas
 * `FAILED` antes del hotfix. Se reintenta una vez igual que `NOT_CONFIGURED`
 * para que el consentimiento existente no quede bloqueado para siempre.
 */
const LEGACY_TAG_ERROR_PREFIX = "Tags should only contain ASCII letters";

/** Aviso operativo cuando un paso de la secuencia queda FAILED (no bloquea el envío). */
function alertEmailFailure(org: string, stepId: string, error: string): void {
  void import("@/lib/nexus/telegram-notify")
    .then(({ notifyTeamTelegram }) =>
      notifyTeamTelegram(
        `<b>Email fallido en secuencia</b>\nOrg: ${org}\nPaso: ${stepId}\nMotivo: ${error.slice(0, 240)}`,
      ),
    )
    .catch(() => undefined);
}

/** Ventana mínima entre reintentos de un `NOT_CONFIGURED` (no un bucle por tick). */
const NOT_CONFIGURED_RETRY_MS = 6 * 60 * 60 * 1000;

/**
 * ¿Esta fila deja el paso libre para un nuevo intento?
 *
 * Sólo se reintenta un fallo **de configuración**: la URL pudo declararse
 * después. Un fallo del proveedor o del humanizador no se repite solo (misma
 * regla que antes: el paso queda cerrado y se revisa a mano).
 */
export function isRetryableFailure(row: EmailSendRow, now = Date.now()): boolean {
  if (row.status !== "FAILED") return false;
  if (
    !row.error ||
    (!row.error.startsWith(NOT_CONFIGURED_PREFIX) &&
      !row.error.startsWith(LEGACY_TAG_ERROR_PREFIX))
  ) {
    return false;
  }
  const attemptedAt = row.scheduled_at ? new Date(row.scheduled_at).getTime() : 0;
  // Sin marca de tiempo no se reintenta: se falla cerrado.
  if (!attemptedAt) return false;
  return now - attemptedAt >= NOT_CONFIGURED_RETRY_MS;
}

/** Pasos que no se vuelven a intentar con el estado actual de sus filas. */
export function blockedSteps(rows: EmailSendRow[], now = Date.now()): Set<string> {
  const blocked = new Set<string>();
  for (const row of rows) if (!isRetryableFailure(row, now)) blocked.add(row.step);
  return blocked;
}

/**
 * Separa las filas del consentimiento entre pasos del programa y pasos ya
 * retirados. Los retirados no se envían ni se reintentan: sólo se reportan.
 */
export function partitionProgramSteps(
  rows: EmailSendRow[],
  steps: ProgramaEmail[],
): { active: string[]; retired: string[] } {
  const inProgram = new Set(steps.map((step) => step.id));
  const active = new Set<string>();
  const retired = new Set<string>();
  for (const row of rows) {
    if (inProgram.has(row.step)) active.add(row.step);
    else retired.add(row.step);
  }
  return { active: [...active], retired: [...retired] };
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
  /** Mapa `source → programa` declarado por el tenant (`emailProgramBySource`). */
  bySource: Record<string, string>;
  error: string | null;
}> {
  const db = sql();
  try {
    const rows = await db<Array<{ program: string | null; bySource: unknown }>>`
      select tenant_runtime_config->>'emailProgram' as program,
             tenant_runtime_config->'emailProgramBySource' as "bySource"
      from projects
      where slug = ${org}
      limit 1
    `;
    const configured = rows[0]?.program ? String(rows[0].program).trim() : null;
    const bySource: Record<string, string> = {};
    const rawBySource = rows[0]?.bySource;
    if (rawBySource && typeof rawBySource === "object" && !Array.isArray(rawBySource)) {
      for (const [key, value] of Object.entries(rawBySource as Record<string, unknown>)) {
        if (typeof key === "string" && key.trim() && typeof value === "string" && value.trim()) {
          bySource[key.trim()] = value.trim();
        }
      }
    }
    return { selection: selectEmailProgram(configured), configured, bySource, error: null };
  } catch (error) {
    const message = error instanceof Error ? error.message : "error";
    return {
      selection: {
        program: null,
        source: "missing",
        reason: `no se pudo leer projects.tenantRuntimeConfig.emailProgram: ${message}`,
      },
      configured: null,
      bySource: {},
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
    programs: [],
    checked: 0,
    sent: 0,
    skipped: 0,
    failed: 0,
    retired: [],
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

  // Umbral del humanizador del tenant; se resuelve una vez por corrida.
  const humanizerPolicy = await resolveHumanizerPolicy(org);

  const db = sql();

  const consents = await db<
    Array<{
      id: string;
      email: string;
      granted_at: string;
      source: string | null;
      deliverable_code: string | null;
      keyword: string | null;
    }>
  >`
    select id, email, granted_at, source, deliverable_code, keyword
    from email_consents
    where canonical_org_id = ${org} and revoked_at is null
    order by granted_at
    limit ${input.limit ?? 200}
  `;

  if (!consents.length) return summary;

  const identity = await resolveEmailIdentity(org);
  const fromName = identity.fromName ?? identity.domain;
  const community = await resolveCommunityDiscordInvite(org);

  // Las URLs del programa son del tenant, no del código: si no se pueden leer,
  // no se envía nada (mandar el dossier de otro tenant es peor que no mandar).
  const templateVariables = await resolveOrgEmailVariables(org);
  if (templateVariables.error) {
    summary.errors.push(templateVariables.error);
    return summary;
  }
  const values = templateVariables.variables.values;
  const communityConfig = templateVariables.community;
  const programsUsed = new Set<string>();

  for (const consent of consents) {
    summary.checked++;
    /** Fila reclamada de este consentimiento: si algo truena, no queda en SENDING. */
    let claimedId: string | null = null;
    try {
      // El programa puede variar por fuente (`landing_rwa` → `pandoras_rwa`).
      // Si la fuente apunta a un programa inexistente no se cae al de la
      // organización: se reporta y ese consentimiento no se toca.
      const programPick = selectEmailProgramForSource({
        selection: resolved.selection,
        bySource: resolved.bySource,
        source: consent.source,
      });
      if (!programPick.selection.program) {
        const error = `NOT_CONFIGURED: ${programPick.selection.reason}${
          programPick.matchedSource ? ` (source ${programPick.matchedSource})` : ""
        }`.slice(0, 300);
        if (!summary.errors.includes(error)) summary.errors.push(error);
        summary.skipped++;
        continue;
      }
      const consentProgram: ProgramaEmailSecuencia = programPick.selection.program;
      programsUsed.add(consentProgram.id);

      const rows = await db<EmailSendRow[]>`
        select step, status, error, sent_at, scheduled_at
        from email_sends
        where consent_id = ${consent.id}::uuid
      `;

      /**
       * Un paso retirado del programa no se envía ni cuenta como fallo: sólo se
       * reporta, para que el operador sepa que sus filas siguen en la tabla.
       */
      const partition = partitionProgramSteps(rows, consentProgram.steps);
      for (const stepId of partition.retired) {
        if (!summary.retired.includes(stepId)) summary.retired.push(stepId);
      }

      // Un paso con fila SENT/SENDING, o con un fallo no reintentable, no vuelve
      // a sonar; uno con `NOT_CONFIGURED` caducado sí, porque la configuración
      // pudo cambiar.
      const blocked = blockedSteps(rows);

      const lastSentAt = rows
        .map((row) => (row.sent_at ? new Date(row.sent_at).getTime() : 0))
        .reduce((max, value) => Math.max(max, value), 0);
      if (lastSentAt && Date.now() - lastSentAt < MIN_GAP_DAYS * DAY_MS) {
        summary.skipped++;
        continue;
      }

      const daysSince = Math.floor((Date.now() - new Date(consent.granted_at).getTime()) / DAY_MS);
      const step = nextDueStep(daysSince, blocked, consentProgram.steps);
      if (!step) {
        summary.skipped++;
        continue;
      }

      // Si la persona pidió un entregable concreto (D1–D8), `{{documentoUrl}}`
      // apunta a ese entregable. Sin URL configurada se bloquea el paso con
      // NOT_CONFIGURED: nunca se manda el dossier genérico en su lugar.
      const consentValues: Record<string, string> = { ...values };
      if (consent.deliverable_code) {
        const deliverableUrl = resolveDeliverableDocumentUrl(communityConfig, consent.deliverable_code);
        if (deliverableUrl) {
          consentValues.documentoUrl = deliverableUrl;
          consentValues.documentUrl = deliverableUrl;
        } else {
          delete consentValues.documentoUrl;
          delete consentValues.documentUrl;
        }
      }

      // Primero se resuelven los marcadores: un paso con `{{…}}` no se envía ni
      // se renderiza, para no gastar el único intento del paso en un enlace roto.
      const resolution = resolveStepPlaceholders(step, consentValues);

      /**
       * Puerta del humanizador sobre el paso ya resuelto: asunto y cuerpo.
       * Un score bajo no detiene el envío (queda `REVIEW` y se registra); un
       * término prohibido sí, y el paso se marca `FAILED` con su motivo.
       */
      let gated: (ResolvedStep & { humanizer: HumanizerResult }) | null = null;
      let humanizerBlocked: string | null = null;
      if (resolution.ok) {
        try {
          const subjectGate = applyHumanizer(resolution.step.subject, {
            org,
            surface: "email_sequence",
            minScore: humanizerPolicy.minScore,
          });
          const bodyGate = applyHumanizer(resolution.step.body.join("\n\n"), {
            org,
            surface: "email_sequence",
            minScore: humanizerPolicy.minScore,
          });
          gated = {
            subject: subjectGate.text,
            body: bodyGate.text
              .split("\n\n")
              .map((paragraph) => paragraph.trim())
              .filter(Boolean),
            cta: resolution.step.cta,
            humanizer: bodyGate,
          };
        } catch (error) {
          if (error instanceof HumanizerBlockedError) {
            humanizerBlocked = error.message.slice(0, 300);
          } else {
            throw error;
          }
        }
      }

      if (input.dryRun) {
        if (resolution.ok && gated) summary.sent++;
        else summary.failed++;
        continue;
      }

      /**
       * Reclamo del paso. El índice único `(consent_id, sequence, step)` es la
       * idempotencia: reintentar el cron no duplica nada. La excepción es un
       * fallo `NOT_CONFIGURED` caducado —`blockedSteps` ya lo dejó pasar—: esa
       * fila se reabre, porque el motivo era configuración y no contenido. Los
       * demás estados (`SENT`, `SENDING`, fallo del proveedor) quedan cerrados.
       *
       * Un paso retirado del programa nunca llega aquí: no está en
       * `program.steps`, así que no hay fila `FAILED` que se le marque.
       */
      const claimed = await db<Array<{ id: string }>>`
        insert into email_sends (consent_id, sequence, step, template_id, scheduled_at, status)
        values (${consent.id}::uuid, ${consentProgram.id}, ${step.id}, ${step.id}, now(), 'SENDING')
        on conflict (consent_id, sequence, step) do update
           set status = 'SENDING', scheduled_at = now(), error = null
         where email_sends.status = 'FAILED'
           and (coalesce(email_sends.error, '') like 'NOT_CONFIGURED%'
                or coalesce(email_sends.error, '') like 'Tags should only contain ASCII letters%')
        returning id
      `;
      if (!claimed.length) {
        summary.skipped++;
        continue;
      }
      claimedId = claimed[0]!.id;

      if (!resolution.ok) {
        // Sin la URL el correo sale roto; se registra el motivo y **no** se envía.
        const error = `NOT_CONFIGURED: marcadores sin resolver en ${step.id}: ${resolution.missing.join(", ")}`.slice(
          0,
          300,
        );
        await db`
          update email_sends
             set status = 'FAILED', error = ${error}
           where id = ${claimedId}::bigint
        `;
        claimedId = null;
        summary.failed++;
        alertEmailFailure(org, step.id, error);
        if (!summary.errors.includes(error)) summary.errors.push(error);
        continue;
      }

      if (!gated) {
        // Términos prohibidos en el copy: el paso no sale y queda con su motivo.
        const error = `${humanizerBlocked ?? "HUMANIZER_NOT_APPLIED: sin texto humanizado"}`.slice(
          0,
          300,
        );
        await db`
          update email_sends
             set status = 'FAILED', error = ${error}
           where id = ${claimedId}::bigint
        `;
        claimedId = null;
        summary.failed++;
        alertEmailFailure(org, step.id, error);
        if (!summary.errors.includes(error)) summary.errors.push(error);
        continue;
      }

      const sendRowId = claimedId;

      // Evidencia del score antes de enviar: el texto ya está medido y limpio.
      const humanizerLog = await logHumanizerScore({
        org,
        surface: "email_sequence",
        score: gated.humanizer.score,
        verdict: gated.humanizer.verdict,
        minScore: gated.humanizer.minScore,
        email: consent.email,
        reference: `${consentProgram.id}:${step.id}:${sendRowId}`,
      });
      if (!humanizerLog.ok) {
        summary.errors.push(`humanizer: ${humanizerLog.error}`);
      }

      const html = renderEmailHtml({
        org,
        fromName,
        step: gated,
        unsubscribe: unsubscribeUrl(consent.id, secret),
        community,
      });

      const result = await sendEmail({
        to: consent.email,
        subject: gated.subject,
        html,
        from: identity.from,
        replyTo: identity.replyTo ?? undefined,
        headers: {
          "List-Unsubscribe": `<${unsubscribeUrl(consent.id, secret)}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
        tags: [
          { name: "sequence", value: consentProgram.id },
          // Resend sólo admite letras, números, `_` y `-` en el valor del tag.
          {
            name: "humanizer",
            value: `${gated.humanizer.verdict.toLowerCase()}_${Math.round(gated.humanizer.score)}`,
          },
          ...(consent.deliverable_code
            ? [{ name: "deliverable", value: consent.deliverable_code.toLowerCase() }]
            : []),
        ],
      });

      if (result.success) {
        await db`
          update email_sends
             set status = 'SENT', sent_at = now(), provider_id = ${result.id ?? null}, error = null
           where id = ${claimedId}::bigint
        `;
        claimedId = null;
        summary.sent++;
      } else {
        const failure = (result.error ?? "sendEmail falló").slice(0, 300);
        await db`
          update email_sends
             set status = 'FAILED', error = ${failure}
           where id = ${claimedId}::bigint
        `;
        claimedId = null;
        summary.failed++;
        alertEmailFailure(org, step.id, failure);
        summary.errors.push(result.error ?? "sendEmail falló");
      }
    } catch (error) {
      summary.failed++;
      summary.errors.push(error instanceof Error ? error.message : "error");
      if (claimedId) {
        // El fallo no puede dejar la fila en SENDING: se cierra con su motivo.
        try {
          await db`
            update email_sends
               set status = 'FAILED', error = ${(error instanceof Error ? error.message : "error").slice(0, 300)}
             where id = ${claimedId}::bigint
          `;
        } catch (updateError) {
          summary.errors.push(
            `no se pudo marcar el envío como fallido: ${
              updateError instanceof Error ? updateError.message : "error"
            }`,
          );
        }
      }
    }
  }

  summary.programs = [...programsUsed];
  return summary;
}
