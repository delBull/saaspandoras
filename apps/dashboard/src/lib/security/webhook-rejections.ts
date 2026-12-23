import postgres from "postgres";

/**
 * Persistencia de intentos de webhook rechazados (firma ausente/inválida o
 * secreto no configurado). Vigía consulta `webhook_security_events` 24/7.
 *
 * No altera la respuesta del webhook: si la escritura falla, el rechazo sigue
 * siendo 401/500 y el error se registra explícitamente en consola.
 */

let client: ReturnType<typeof postgres> | null = null;
let schemaReady: Promise<void> | null = null;

function sql() {
  if (!client) {
    const url =
      process.env.CONTENT_DATABASE_URL ||
      process.env.POSTGRES_URL ||
      process.env.DATABASE_URL;
    if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
    client = postgres(url, {
      ssl: "require",
      max: 2,
      idle_timeout: 20,
      onnotice: () => undefined,
    });
  }
  return client;
}

async function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    const db = sql();
    schemaReady = (async () => {
      await db`
        create table if not exists webhook_security_events (
          id          bigserial primary key,
          provider    text not null,
          reason      text not null,
          path        text,
          ip          text,
          user_agent  text,
          detail      text,
          created_at  timestamptz not null default now()
        )
      `;
      await db`create index if not exists webhook_security_events_created_idx on webhook_security_events (created_at desc)`;
      await db`create index if not exists webhook_security_events_provider_idx on webhook_security_events (provider, created_at desc)`;
    })().catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  return schemaReady;
}

export interface WebhookRejectionInput {
  provider: string;
  reason: "missing_signature" | "invalid_signature" | "missing_secret" | "unconfigured_secret";
  request: Request;
  detail?: string | null;
}

function clientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return request.headers.get("x-real-ip");
}

export async function recordWebhookRejection(input: WebhookRejectionInput): Promise<void> {
  try {
    await ensureSchema();
    const url = new URL(input.request.url);
    await sql()`
      insert into webhook_security_events (provider, reason, path, ip, user_agent, detail)
      values (
        ${input.provider.slice(0, 60)},
        ${input.reason},
        ${url.pathname.slice(0, 300)},
        ${clientIp(input.request)?.slice(0, 120) ?? null},
        ${input.request.headers.get("user-agent")?.slice(0, 300) ?? null},
        ${input.detail?.slice(0, 1000) ?? null}
      )
    `;
  } catch (error) {
    console.error(
      "[webhook-security] no se pudo persistir rechazo:",
      error instanceof Error ? error.message : error,
    );
  }
}
