/**
 * 🧲 Aviso de lead — un solo mensaje por lead, canal resuelto por proyecto.
 *
 * Contexto (medido el 2026-12-12): los leads de un tenant con webhook propio
 * (`projects.discord_webhook_url`) no avisaban a nadie. El aviso dependía de la
 * acción `NOTIFY_TEAM` del Growth Engine, que corre dentro de una transacción y
 * cuyo fallo se descarta en silencio (`non-blocking`); y el canal `leads` del
 * tenant se suprimía justamente cuando el proyecto tenía webhook. Entre el
 * 2026-08-09 y hoy hay 30+ leads y **cero** filas de `NOTIFY_TEAM` en
 * `growth_actions_log`: el único camino posible nunca se ejecutó.
 *
 * Regla que implementa este módulo:
 *   1. `projects.discord_webhook_url` — el canal que el equipo del proyecto ya lee.
 *   2. canal `leads` del tenant (`tenant_notification_channels`).
 *   3. Telegram **por organización** (`notifyTenantTelegram`).
 *   4. sólo si el proyecto es la plataforma, Telegram del equipo
 *      (`notifyTeamTelegram`). Un lead de tenant nunca se publica en el canal de
 *      otro tenant.
 *
 * Idempotencia: el aviso in-app (`hermes_tenant_notifications`, dedupe
 * `lead:<leadId>`) es el registro canónico; si ya existe, no se manda otro
 * mensaje. No hay tabla nueva ni segundo camino de aviso.
 *
 * Si el Growth Engine ya publicó `NOTIFY_TEAM` para ese lead hace menos de dos
 * minutos, aquí sólo se escribe el registro in-app: el equipo ya recibió el
 * mensaje y no se duplica.
 */
import { db } from "@saasfly/db-core";
import { growthActionsLog } from "@saasfly/db-core";
import { and, eq, gt } from "@saasfly/db-core";
import { buildLeadNotice, insertTenantNotification, notifyLeadCaptured } from "@saasfly/hermes-core";
import { notifyTeamTelegram, notifyTenantTelegram } from "@/lib/nexus/telegram-notify";
import { PLATFORM_PROJECT_SLUG, findProjectById } from "./platform-project";

const DEFAULT_BASE_URL = "https://dash.pandoras.finance";

/** Ventana en la que se considera que el Growth Engine ya avisó del lead. */
const ENGINE_NOTICE_WINDOW_MS = 2 * 60 * 1000;

export type LeadNoticeOutcome =
  | "SENT"
  | "DUPLICATE"
  | "NO_PROJECT"
  | "NO_CHANNEL"
  | "FAILED";

export type LeadNoticeChannel =
  | "growth_engine"
  | "project_webhook"
  | "tenant_channel"
  | "telegram_tenant"
  | "telegram_team";

export interface LeadNoticeInput {
  projectId: number;
  leadId: string;
  email?: string | null;
  name?: string | null;
  /** Página/URL de origen del lead. */
  origin?: string | null;
  /** Detalle del canal de captura (`capture_page`, `telegram:documento`, …). */
  sourceDetail?: string | null;
  interest?: string | null;
}

export interface LeadNoticeResult {
  outcome: LeadNoticeOutcome;
  channel: LeadNoticeChannel | null;
  /** Mensajes que salieron con respuesta 2xx real. */
  delivered: number;
  orgSlug: string | null;
}

function baseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || DEFAULT_BASE_URL).replace(/\/$/, "");
}

/** Pipeline de Growth OS del tenant (CRM & Leads). */
export function leadLink(orgSlug: string): string {
  return `${baseUrl()}/growth-os/organizations/${encodeURIComponent(orgSlug)}/pipeline`;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Texto del aviso por Telegram. La ruta del lead y su origen van siempre. */
export function buildLeadTelegramText(input: LeadNoticeInput & { orgSlug: string }): string {
  const who = input.name || input.email || "Sin nombre";
  const email = input.email ? `\n📧 ${escapeHtml(input.email)}` : "";
  const origin = input.origin || input.sourceDetail;

  return [
    `🧲 <b>Nuevo lead</b> · ${escapeHtml(input.orgSlug)}`,
    `👤 ${escapeHtml(who)}${email}`,
    `🌐 Origen: ${origin ? escapeHtml(String(origin)) : "no indicado"}`,
    `🆔 Lead: <code>${escapeHtml(input.leadId)}</code>`,
    `🔗 ${leadLink(input.orgSlug)}`,
  ].join("\n");
}

/**
 * ¿El Growth Engine ya publicó `NOTIFY_TEAM` para este lead?
 *
 * Ante un error de lectura se responde `false` (se avisa) en lugar de `true`
 * (silencio): perder el aviso es peor que un posible mensaje extra.
 */
export async function wasLeadNotifiedByGrowthEngine(leadId: string): Promise<boolean> {
  try {
    const [row] = await db
      .select({ id: growthActionsLog.id })
      .from(growthActionsLog)
      .where(
        and(
          eq(growthActionsLog.leadId, leadId),
          eq(growthActionsLog.actionType, "NOTIFY_TEAM"),
          eq(growthActionsLog.status, "completed"),
          gt(growthActionsLog.executedAt, new Date(Date.now() - ENGINE_NOTICE_WINDOW_MS)),
        ),
      )
      .limit(1);
    return Boolean(row);
  } catch (error) {
    console.warn(
      "[lead-notice] no se pudo leer growth_actions_log:",
      error instanceof Error ? error.message : error,
    );
    return false;
  }
}

/**
 * Avisa de un lead recién creado. Nunca lanza: devuelve el resultado real para
 * que la ruta pueda registrarlo.
 */
export async function notifyLeadCreated(input: LeadNoticeInput): Promise<LeadNoticeResult> {
  const project = await findProjectById(input.projectId).catch((error: unknown) => {
    console.error(
      "[lead-notice] fallo resolviendo el proyecto",
      input.projectId,
      error instanceof Error ? error.message : error,
    );
    return null;
  });

  if (!project) {
    console.error(
      `[lead-notice] NO_PROJECT: lead ${input.leadId} apunta a project_id=${input.projectId}, que no existe`,
    );
    return { outcome: "NO_PROJECT", channel: null, delivered: 0, orgSlug: null };
  }

  const orgSlug = project.slug;

  if (await wasLeadNotifiedByGrowthEngine(input.leadId)) {
    // El equipo ya recibió `NOTIFY_TEAM`; queda el registro in-app (idempotente).
    // Se reutiliza el mismo constructor del aviso: un solo texto, un solo canal.
    const notice = buildLeadNotice({
      canonicalOrgId: orgSlug,
      leadId: input.leadId,
      name: input.name || input.email || null,
      source: input.sourceDetail ?? input.origin ?? null,
      origin: input.origin ?? null,
      interest: input.interest ?? null,
    });
    await insertTenantNotification({
      tenantId: orgSlug,
      kind: notice.inApp.kind,
      title: notice.inApp.title,
      body: notice.inApp.body,
      link: notice.link,
      dedupeKey: notice.inApp.dedupeKey,
      metadata: {
        leadId: input.leadId,
        source: input.sourceDetail ?? null,
        origin: input.origin ?? null,
      },
    });
    return { outcome: "SENT", channel: "growth_engine", delivered: 1, orgSlug };
  }

  let result: { inApp: boolean; webhook: "SENT" | "SKIPPED" | "FAILED" };
  try {
    result = await notifyLeadCaptured({
      canonicalOrgId: orgSlug,
      leadId: input.leadId,
      name: input.name || input.email || null,
      source: input.sourceDetail ?? input.origin ?? null,
      origin: input.origin ?? null,
      interest: input.interest ?? null,
      projectWebhookUrl: project.discordWebhookUrl,
    });
  } catch (error) {
    console.warn(
      "[lead-notice] notifyLeadCaptured falló:",
      error instanceof Error ? error.message : error,
    );
    return { outcome: "FAILED", channel: null, delivered: 0, orgSlug };
  }

  if (!result.inApp) {
    // Ya avisado: el índice único del aviso in-app es la garantía.
    return { outcome: "DUPLICATE", channel: null, delivered: 0, orgSlug };
  }

  const discordChannel: LeadNoticeChannel = project.discordWebhookUrl
    ? "project_webhook"
    : "tenant_channel";

  if (result.webhook === "SENT") {
    return { outcome: "SENT", channel: discordChannel, delivered: 1, orgSlug };
  }

  if (result.webhook === "FAILED") {
    console.error(
      `[lead-notice] FAILED: el canal de ${orgSlug} existe pero rechazó el aviso del lead ${input.leadId}`,
    );
    return { outcome: "FAILED", channel: discordChannel, delivered: 0, orgSlug };
  }

  // Sin canal Discord configurado: Telegram por organización (nunca un chat fijo).
  const text = buildLeadTelegramText({ ...input, orgSlug });
  const isPlatformProject = orgSlug === PLATFORM_PROJECT_SLUG;
  const delivered = isPlatformProject
    ? await notifyTeamTelegram(text)
    : await notifyTenantTelegram(orgSlug, text);

  if (delivered > 0) {
    return {
      outcome: "SENT",
      channel: isPlatformProject ? "telegram_team" : "telegram_tenant",
      delivered,
      orgSlug,
    };
  }

  console.warn(
    `[lead-notice] NO_CHANNEL: ${orgSlug} no tiene webhook de proyecto, canal ni destinatario de Telegram; el lead ${input.leadId} sólo quedó in-app`,
  );
  return { outcome: "NO_CHANNEL", channel: null, delivered: 0, orgSlug };
}
