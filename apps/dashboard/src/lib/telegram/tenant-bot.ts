import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Captura por Telegram del tenant.
 *
 * Canal **independiente** de Instagram y WhatsApp: este módulo no importa
 * `lib/social/*` ni comparte estado con esos webhooks. Cada canal tiene su
 * propia entrada y todos escriben en el mismo lugar (`email_consents`) a través
 * del endpoint público existente `POST /api/v1/public/email-consent`.
 *
 * El flujo es stateless: no se guarda el origen ni el correo entre mensajes.
 * Todo lo que el bot necesita saber se deriva del propio update de Telegram,
 * del proyecto en DB y de variables de entorno.
 */

export const TELEGRAM_API_BASE = "https://api.telegram.org";
export const DEFAULT_APP_BASE_URL = "https://dash.pandoras.finance";
export const DEFAULT_DOCUMENT_URL = "https://snarai.aztecaz.xyz/portal";

/** Mismo criterio que `POST /api/v1/public/email-consent`. */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const ORIGIN_RE = /^[a-z0-9][a-z0-9_-]{0,30}$/;
const HTTPS_URL_RE = /^https:\/\/[^\s]+$/i;

const EMAIL_MAX_LENGTH = 160;

/** Ventana best-effort en memoria del proceso (no distribuida). */
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_MESSAGES = 5;
const RATE_MAX_CHATS = 2_000;

// ─── Identidad del tenant ────────────────────────────────────────────────────

/**
 * El slug de la URL es una *propuesta* de ruteo, no autoridad: sólo se usa como
 * clave de configuración (env vars y fila en `projects`). Si no es un slug
 * válido no hay tenant que atender.
 */
export function normalizeTenantSlug(raw: string | null | undefined): string | null {
  const slug = String(raw ?? "").trim().toLowerCase();
  if (!SLUG_RE.test(slug)) return null;
  return slug;
}

/** `snarai` → `SNARAI`, `my-tenant` → `MY_TENANT`. */
export function tenantEnvSuffix(slug: string): string {
  return slug.replace(/[^a-z0-9]/gi, "_").toUpperCase();
}

function readEnv(
  env: Record<string, string | undefined>,
  key: string,
): string | null {
  const value = env[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/**
 * Secreto del webhook: `TELEGRAM_WEBHOOK_SECRET_<SLUG>` con fallback global
 * `TELEGRAM_WEBHOOK_SECRET`.
 *
 * Sin secreto configurado el webhook es fail-closed: en producción responde
 * 500 (el operador debe configurarlo) y en desarrollo se permite el paso para
 * poder probar contra un túnel local.
 */
export function resolveWebhookSecret(
  slug: string,
  env: Record<string, string | undefined> = process.env,
): { secret: string | null; source: string | null } {
  const scopedKey = `TELEGRAM_WEBHOOK_SECRET_${tenantEnvSuffix(slug)}`;
  const scoped = readEnv(env, scopedKey);
  if (scoped) return { secret: scoped, source: scopedKey };

  const fallback = readEnv(env, "TELEGRAM_WEBHOOK_SECRET");
  if (fallback) return { secret: fallback, source: "TELEGRAM_WEBHOOK_SECRET" };

  return { secret: null, source: null };
}

export type WebhookSecretVerdict = "VALID" | "INVALID" | "NOT_CONFIGURED";

function constantTimeEquals(a: string, b: string): boolean {
  const left = createHash("sha256").update(a).digest();
  const right = createHash("sha256").update(b).digest();
  return timingSafeEqual(left, right);
}

export function verifyWebhookSecret(
  slug: string,
  incoming: string | null | undefined,
  env: Record<string, string | undefined> = process.env,
): WebhookSecretVerdict {
  const { secret } = resolveWebhookSecret(slug, env);
  if (!secret) return "NOT_CONFIGURED";
  const candidate = String(incoming ?? "");
  if (!candidate) return "INVALID";
  return constantTimeEquals(candidate, secret) ? "VALID" : "INVALID";
}

/**
 * Token del bot del tenant: `TELEGRAM_BOT_TOKEN_<SLUG>`.
 *
 * El fallback `TELEGRAM_SNARAI_BOT_TOKEN` aplica sólo a `snarai`: usarlo para
 * otro tenant haría que sus usuarios recibieran mensajes desde un bot ajeno,
 * así que para el resto se prefiere no enviar (200 + log) antes que romper el
 * aislamiento de marca.
 */
export function resolveBotToken(
  slug: string,
  env: Record<string, string | undefined> = process.env,
): { token: string | null; source: string | null } {
  const scopedKey = `TELEGRAM_BOT_TOKEN_${tenantEnvSuffix(slug)}`;
  const scoped = readEnv(env, scopedKey);
  if (scoped) return { token: scoped, source: scopedKey };

  if (slug === "snarai") {
    const legacy = readEnv(env, "TELEGRAM_SNARAI_BOT_TOKEN");
    if (legacy) return { token: legacy, source: "TELEGRAM_SNARAI_BOT_TOKEN" };
  }

  return { token: null, source: null };
}

// ─── Mensaje entrante ─────────────────────────────────────────────────────────

/**
 * Extrae el primer correo válido del texto. Acepta separadores de chat
 * (`<correo@dominio.com>`, `correo@dominio.com,`) y descarta lo demás.
 */
export function extractEmail(text: string): string | null {
  const normalized = String(text ?? "").replace(/[<>()[\]"']/g, " ").trim();
  if (!normalized.includes("@")) return null;

  for (const rawToken of normalized.split(/\s+/)) {
    const candidate = rawToken
      .replace(/^[.,;:!?]+/, "")
      .replace(/[.,;:!?]+$/, "")
      .toLowerCase();
    if (!candidate || candidate.length > EMAIL_MAX_LENGTH) continue;
    if (EMAIL_RE.test(candidate)) return candidate;
  }

  return null;
}

/**
 * `/start` o `/start <origen>` (también `/start@bot <origen>`).
 * El origen se acepta sólo si cabe en el formato de token corto.
 */
export function parseStartCommand(text: string): {
  isStart: boolean;
  origin: string | null;
} {
  const match = String(text ?? "")
    .trim()
    .match(/^\/start(?:@[A-Za-z0-9_]+)?(?:\s+(\S+))?/);
  if (!match) return { isStart: false, origin: null };

  const payload = (match[1] ?? "").trim().toLowerCase();
  const origin = ORIGIN_RE.test(payload) ? payload : null;
  return { isStart: true, origin };
}

/**
 * `source` del consentimiento. Sólo se etiqueta el origen cuando viaja en el
 * propio comando (mismo mensaje); el flujo no guarda estado entre mensajes.
 */
export function resolveConsentSource(origin: string | null): string {
  return origin ? `telegram:${origin}` : "telegram";
}

// ─── Textos ───────────────────────────────────────────────────────────────────

export type TenantTelegramMessages = {
  welcome: string;
  askEmail: string;
  delivered: string;
  retry: string;
  rateLimited: string;
};

const SNARAI_MESSAGES: TenantTelegramMessages = {
  welcome:
    "Bienvenido a S'NARAI.\n\nEste canal es privado: compartimos el documento del proyecto y damos seguimiento por correo.",
  askEmail: "Escríbeme tu correo electrónico y te envío el enlace al documento.",
  delivered:
    "Listo. Registramos tu correo ({email}).\n\nDocumento del proyecto:\n{url}\n\n— S'NARAI",
  retry:
    "No pudimos registrar tu correo en este momento. Vuelve a intentarlo en unos minutos.",
  rateLimited:
    "Recibí varios mensajes seguidos. Dame un minuto y seguimos por aquí.",
};

function genericMessages(brand: string): TenantTelegramMessages {
  return {
    welcome: `Bienvenido a ${brand}.\n\nCompartimos el documento del proyecto por correo.`,
    askEmail: "Escríbeme tu correo electrónico y te comparto el enlace al documento.",
    delivered: `Listo. Registramos tu correo ({email}).\n\nDocumento:\n{url}\n\n— ${brand}`,
    retry:
      "No pudimos registrar tu correo en este momento. Vuelve a intentarlo en unos minutos.",
    rateLimited:
      "Recibí varios mensajes seguidos. Dame un minuto y seguimos por aquí.",
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function readString(
  source: Record<string, unknown> | null,
  key: string,
): string | null {
  if (!source) return null;
  const value = source[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/**
 * Textos del tenant desde `projects.tenantRuntimeConfig.messages`
 * (`telegramWelcome`, `telegramAskEmail`, `telegramDelivered`, y el opcional
 * `telegramRetry`). Si falta el bloque o una clave, se usan los defaults de
 * marca: S'NARAI para `snarai` y un texto genérico para el resto.
 */
export function resolveTenantMessages(
  slug: string,
  runtimeConfig: unknown,
): TenantTelegramMessages {
  const base = slug === "snarai" ? SNARAI_MESSAGES : genericMessages(slug.toUpperCase());
  const messages = asRecord(asRecord(runtimeConfig)?.messages);

  return {
    welcome: readString(messages, "telegramWelcome") ?? base.welcome,
    askEmail: readString(messages, "telegramAskEmail") ?? base.askEmail,
    delivered: readString(messages, "telegramDelivered") ?? base.delivered,
    retry: readString(messages, "telegramRetry") ?? base.retry,
    rateLimited: readString(messages, "telegramRateLimited") ?? base.rateLimited,
  };
}

export function isSafeHttpsUrl(value: string): boolean {
  return HTTPS_URL_RE.test(value.trim());
}

/**
 * Enlace del documento: `projects.extra_config.community.documentUrl`.
 * Si no está configurado (o no es una URL https), se usa el portal por default.
 */
export function resolveDocumentUrl(extraConfig: unknown): string {
  const community = asRecord(asRecord(extraConfig)?.community);
  const configured = readString(community, "documentUrl");
  if (configured && isSafeHttpsUrl(configured)) return configured;
  return DEFAULT_DOCUMENT_URL;
}

/** Nombre de marca para la firma; nunca se inventa el título del proyecto. */
export function resolveBrandName(slug: string, projectTitle: string | null): string {
  if (slug === "snarai") return "S'NARAI";
  const title = String(projectTitle ?? "").trim();
  return title || slug.toUpperCase();
}

function render(
  template: string,
  values: { brand: string; email?: string; url?: string },
): string {
  return template
    .replace(/\{brand\}/g, values.brand)
    .replace(/\{email\}/g, values.email ?? "")
    .replace(/\{url\}/g, values.url ?? "");
}

/** Saludo corto + petición de correo, en un solo mensaje. */
export function buildWelcomeText(
  messages: TenantTelegramMessages,
  brand: string,
): string {
  return `${render(messages.welcome, { brand })}\n\n${render(messages.askEmail, { brand })}`;
}

export function buildAskEmailText(
  messages: TenantTelegramMessages,
  brand: string,
): string {
  return render(messages.askEmail, { brand });
}

/**
 * Confirmación con el enlace del documento y la firma de la marca.
 * Si el texto configurado no trae `{url}`, el enlace se anexa igual: el enlace
 * es la razón del flujo.
 */
export function buildDeliveredText(
  messages: TenantTelegramMessages,
  brand: string,
  documentUrl: string,
  email: string,
): string {
  let text = render(messages.delivered, { brand, email, url: documentUrl }).trim();
  if (!text.includes(documentUrl)) {
    text = `${text}\n\n${documentUrl}`;
  }
  if (!text.includes("—")) {
    text = `${text}\n\n— ${brand}`;
  }
  return text;
}

export function buildRetryText(
  messages: TenantTelegramMessages,
  brand: string,
): string {
  return render(messages.retry, { brand });
}

export function buildRateLimitedText(
  messages: TenantTelegramMessages,
  brand: string,
): string {
  return render(messages.rateLimited, { brand });
}

// ─── Abuso (best-effort) ──────────────────────────────────────────────────────

type ChatBucket = { stamps: number[]; lastNoticeAt: number };
const chatBuckets = new Map<string, ChatBucket>();

/**
 * Ventana simple en memoria del proceso: máximo 5 mensajes por chat por minuto.
 * Es **best-effort**: en serverless cada instancia tiene su propio mapa y el
 * proceso se reinicia. No sustituye rate limiting distribuido; sólo evita que
 * un chat en bucle reciba respuestas y provoque escrituras repetidas.
 *
 * `notify` es true como máximo una vez por ventana, para no responder en bucle.
 */
export function checkChatRateLimit(
  chatId: string,
  now: number = Date.now(),
): { limited: boolean; notify: boolean } {
  if (chatBuckets.size > RATE_MAX_CHATS) chatBuckets.clear();

  const key = String(chatId);
  const bucket = chatBuckets.get(key) ?? { stamps: [], lastNoticeAt: 0 };
  bucket.stamps = bucket.stamps.filter((stamp) => now - stamp < RATE_WINDOW_MS);

  if (bucket.stamps.length >= RATE_MAX_MESSAGES) {
    const notify = now - bucket.lastNoticeAt >= RATE_WINDOW_MS;
    if (notify) bucket.lastNoticeAt = now;
    chatBuckets.set(key, bucket);
    return { limited: true, notify };
  }

  bucket.stamps.push(now);
  chatBuckets.set(key, bucket);
  return { limited: false, notify: false };
}

/** Sólo para tests. */
export function resetChatRateLimit(): void {
  chatBuckets.clear();
}

// ─── Efectos externos ─────────────────────────────────────────────────────────

type FetchImpl = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * Envía el mensaje en texto plano (sin `parse_mode`): el Markdown legacy mal
 * balanceado hace que Telegram responda 400 y pierda el mensaje.
 */
export async function sendTelegramMessage(input: {
  token: string;
  chatId: string;
  text: string;
  fetchImpl?: FetchImpl;
}): Promise<{ ok: boolean; status: number | null }> {
  const doFetch = input.fetchImpl ?? fetch;

  try {
    const response = await doFetch(
      `${TELEGRAM_API_BASE}/bot${input.token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: input.chatId,
          text: input.text,
          disable_web_page_preview: false,
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    return { ok: response.ok, status: response.status };
  } catch (error) {
    console.error(
      "[tenant-telegram] sendMessage failed:",
      error instanceof Error ? error.message : error,
    );
    return { ok: false, status: null };
  }
}

export function resolveAppBaseUrl(
  env: Record<string, string | undefined> = process.env,
): string {
  const configured = readEnv(env, "NEXT_PUBLIC_APP_URL");
  if (configured && isSafeHttpsUrl(configured)) return configured.replace(/\/+$/, "");
  return DEFAULT_APP_BASE_URL;
}

export type ConsentResult =
  | { ok: true }
  | { ok: false; reason: "INVALID_EMAIL" | "SERVER_ERROR" | "NETWORK" };

/**
 * Registra el consentimiento por HTTP interno contra el endpoint existente
 * (fuente única del upsert en `email_consents`: reactiva `revoked_at` y
 * refresca `granted_at`). Nunca se declara entregado sin un 2xx real.
 */
export async function registerEmailConsent(input: {
  org: string;
  email: string;
  source: string;
  baseUrl?: string;
  fetchImpl?: FetchImpl;
}): Promise<ConsentResult> {
  const doFetch = input.fetchImpl ?? fetch;
  const baseUrl = input.baseUrl ?? resolveAppBaseUrl();

  try {
    const response = await doFetch(`${baseUrl}/api/v1/public/email-consent`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        org: input.org,
        email: input.email,
        source: input.source,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (response.ok) {
      const payload = (await response.json().catch(() => null)) as
        | { ok?: unknown }
        | null;
      if (!payload || payload.ok !== true) return { ok: false, reason: "SERVER_ERROR" };
      return { ok: true };
    }

    if (response.status === 400) {
      const payload = (await response.json().catch(() => null)) as
        | { error?: unknown }
        | null;
      if (payload?.error === "INVALID_EMAIL") return { ok: false, reason: "INVALID_EMAIL" };
      return { ok: false, reason: "SERVER_ERROR" };
    }

    return { ok: false, reason: "SERVER_ERROR" };
  } catch (error) {
    console.error(
      "[tenant-telegram] email-consent request failed:",
      error instanceof Error ? error.message : error,
    );
    return { ok: false, reason: "NETWORK" };
  }
}
