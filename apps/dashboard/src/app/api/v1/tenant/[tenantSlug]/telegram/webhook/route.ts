import { NextRequest, NextResponse } from "next/server";
import { recordWebhookRejection } from "@/lib/security/webhook-rejections";
import { db, projects, and, eq } from "@saasfly/db-core";
import {
  buildAskEmailText,
  buildDeliveredText,
  buildRateLimitedText,
  buildRetryText,
  buildWelcomeText,
  checkChatRateLimit,
  extractEmail,
  normalizeTenantSlug,
  parseStartCommand,
  registerEmailConsent,
  resolveBotToken,
  resolveBrandName,
  resolveConsentSource,
  resolveDocumentUrl,
  resolveTenantMessages,
  sendTelegramMessage,
  verifyWebhookSecret,
} from "@/lib/telegram/tenant-bot";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * `POST /api/v1/tenant/[tenantSlug]/telegram/webhook`
 *
 * Captura de correo por Telegram del tenant. Canal **separado** de
 * Instagram/WhatsApp: no importa `lib/social/*` ni comparte estado con esos
 * webhooks. Sólo escribe vía `POST /api/v1/public/email-consent`, que es la
 * fuente única del upsert en `email_consents`.
 *
 * Reglas:
 *  - secreto `X-Telegram-Bot-Api-Secret-Token` fail-closed (401); sin secreto
 *    configurado en producción → 500 con log;
 *  - sin token de bot → 200 + log (Telegram reintenta si ve error);
 *  - `/start <origen>` saluda y pide el correo; un mensaje con correo válido
 *    registra el consentimiento y responde con el enlace del documento;
 *  - el flujo es stateless: no se guarda origen ni correo entre mensajes.
 *
 * Sin envíos masivos: sólo se responde al chat que escribió.
 */

type TelegramUpdate = {
  update_id?: number;
  message?: {
    message_id?: number;
    text?: string;
    chat?: { id?: number | string; type?: string };
    from?: { id?: number; is_bot?: boolean; username?: string; first_name?: string };
  };
};

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ tenantSlug: string }> },
) {
  const { tenantSlug: rawSlug } = await params;
  const slug = normalizeTenantSlug(rawSlug);

  if (!slug) {
    console.warn(`[tenant-telegram] Invalid tenant slug: ${JSON.stringify(rawSlug)}`);
    return json({ ok: false, error: "UNKNOWN_TENANT" }, 404);
  }

  const log = (message: string, extra?: unknown) => {
    if (extra === undefined) console.log(`[tenant-telegram:${slug}] ${message}`);
    else console.log(`[tenant-telegram:${slug}] ${message}`, extra);
  };

  // ── 1. Secreto del webhook (fail-closed) ────────────────────────────────────
  const verdict = verifyWebhookSecret(
    slug,
    req.headers.get("x-telegram-bot-api-secret-token"),
  );

  if (verdict === "NOT_CONFIGURED") {
    if (process.env.NODE_ENV === "production") {
      console.error(
        `[tenant-telegram:${slug}] Webhook secret is not configured ` +
          `(TELEGRAM_WEBHOOK_SECRET_${slug.toUpperCase()} / TELEGRAM_WEBHOOK_SECRET). ` +
          "Rejecting request fail-closed.",
      );
      return json({ ok: false, error: "WEBHOOK_SECRET_NOT_CONFIGURED" }, 500);
    }
    console.warn(
      `[tenant-telegram:${slug}] Webhook secret not configured; allowing request in non-production.`,
    );
  } else if (verdict === "INVALID") {
    console.warn(
      `[tenant-telegram:${slug}] Unauthorized: missing or invalid X-Telegram-Bot-Api-Secret-Token.`,
    );
    await recordWebhookRejection({
      provider: "telegram_tenant",
      reason: req.headers.get("x-telegram-bot-api-secret-token") ? "invalid_signature" : "missing_signature",
      request: req,
      detail: `tenant=${slug}`,
    });
    return json({ ok: false, error: "UNAUTHORIZED" }, 401);
  }

  // ── 2. Token del bot ────────────────────────────────────────────────────────
  const { token, source: tokenSource } = resolveBotToken(slug);
  if (!token) {
    console.warn(
      `[tenant-telegram:${slug}] No bot token configured ` +
        `(TELEGRAM_BOT_TOKEN_${slug.toUpperCase()}); acknowledging without delivering.`,
    );
    return json({ ok: true, delivered: false, reason: "BOT_TOKEN_NOT_CONFIGURED" });
  }

  let update: TelegramUpdate;
  try {
    update = (await req.json()) as TelegramUpdate;
  } catch {
    console.warn(`[tenant-telegram:${slug}] Invalid JSON payload.`);
    return json({ ok: false, error: "INVALID_BODY" }, 400);
  }

  const message = update?.message;
  if (!message) {
    // Otros tipos de update (edits, callbacks, channel posts) no son parte de
    // este flujo: 200 para que Telegram no reintente.
    return json({ ok: true, handled: false });
  }

  if (message.from?.is_bot) {
    return json({ ok: true, handled: false, reason: "FROM_BOT" });
  }

  const chatId =
    message.chat?.id !== undefined && message.chat?.id !== null
      ? String(message.chat.id)
      : null;
  const text = typeof message.text === "string" ? message.text.trim() : "";

  if (!chatId) {
    return json({ ok: true, handled: false, reason: "NO_CHAT_ID" });
  }
  if (!text) {
    // Stickers, fotos, audio: no hay correo que capturar ni texto que responder.
    return json({ ok: true, handled: false, reason: "NO_TEXT" });
  }

  try {
    // ── 3. Tenant en DB (slug → textos y enlace del documento) ───────────────
    const [project] = await db
      .select({
        title: projects.title,
        extraConfig: projects.extraConfig,
        tenantRuntimeConfig: projects.tenantRuntimeConfig,
      })
      .from(projects)
      .where(and(eq(projects.slug, slug), eq(projects.isDeleted, false)))
      .limit(1);

    if (!project) {
      console.warn(`[tenant-telegram:${slug}] Tenant not found in projects.`);
      return json({ ok: false, error: "UNKNOWN_TENANT" }, 404);
    }

    const messages = resolveTenantMessages(slug, project.tenantRuntimeConfig);
    const brand = resolveBrandName(slug, project.title);
    const documentUrl = resolveDocumentUrl(project.extraConfig);

    // ── 4. Abuso (best-effort en memoria del proceso) ────────────────────────
    const rate = checkChatRateLimit(chatId);
    if (rate.limited) {
      if (rate.notify) {
        await sendTelegramMessage({
          token,
          chatId,
          text: buildRateLimitedText(messages, brand),
        });
      }
      log("Chat rate limited; message ignored.");
      return json({ ok: true, handled: false, reason: "RATE_LIMITED" });
    }

    // ── 5. Correo en el mensaje ───────────────────────────────────────────────
    const email = extractEmail(text);

    if (email) {
      const start = parseStartCommand(text);
      const source = resolveConsentSource(start.isStart ? start.origin : null);

      const consent = await registerEmailConsent({ org: slug, email, source });

      if (!consent.ok) {
        const failureText =
          consent.reason === "INVALID_EMAIL"
            ? buildAskEmailText(messages, brand)
            : buildRetryText(messages, brand);
        await sendTelegramMessage({ token, chatId, text: failureText });
        console.error(
          `[tenant-telegram:${slug}] Consent registration failed (${consent.reason}).`,
        );
        return json({ ok: true, registered: false, reason: consent.reason });
      }

      await sendTelegramMessage({
        token,
        chatId,
        text: buildDeliveredText(messages, brand, documentUrl, email),
      });

      log("Consent registered.", { source });
      return json({ ok: true, registered: true });
    }

    // ── 6. /start → saludo + petición de correo ───────────────────────────────
    const start = parseStartCommand(text);
    if (start.isStart) {
      await sendTelegramMessage({
        token,
        chatId,
        text: buildWelcomeText(messages, brand),
      });
      log("Start command handled.", { origin: start.origin, tokenSource });
      return json({ ok: true, handled: true, step: "welcome" });
    }

    // ── 7. Cualquier otro texto → pedir el correo (sin repetir el saludo) ────
    await sendTelegramMessage({
      token,
      chatId,
      text: buildAskEmailText(messages, brand),
    });
    return json({ ok: true, handled: true, step: "ask_email" });
  } catch (error) {
    // Telegram reintenta ante 5xx; preferimos un fallo visible a un éxito falso.
    console.error(
      `[tenant-telegram:${slug}] Unhandled error:`,
      error instanceof Error ? error.stack ?? error.message : error,
    );
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
