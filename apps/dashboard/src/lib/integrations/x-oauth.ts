import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import postgres from "postgres";

/**
 * OAuth 2.0 con PKCE para X (Twitter).
 *
 * La app se creó después del 1 de diciembre de 2026, así que OAuth 1.0a no está
 * disponible: se usa OAuth 2.0 de usuario con `offline.access` para tener
 * refresh token.
 *
 * Los tokens se guardan cifrados (AES-256-GCM) en `integration_credentials`.
 * La llave sale de `X_TOKEN_KEY`; si no existe, se deriva de `CRON_SECRET`.
 */

const AUTHORIZE_URL = "https://x.com/i/oauth2/authorize";
const TOKEN_URL = "https://api.x.com/2/oauth2/token";
const ME_URL = "https://api.x.com/2/users/me";

export const SCOPES = ["tweet.read", "tweet.write", "users.read", "media.write", "offline.access"];

export function xConfig() {
  const clientId = process.env.X_CLIENT_ID || process.env.CLIENT_ID || "";
  const clientSecret = process.env.X_CLIENT_SECRET || process.env.CLIENT_SECRET || "";
  const redirectUri =
    process.env.X_REDIRECT_URI ||
    "https://dash.pandoras.finance/api/v1/integrations/x/callback";
  if (!clientId || !clientSecret) {
    throw new Error("NOT_CONFIGURED: faltan X_CLIENT_ID / X_CLIENT_SECRET");
  }
  return { clientId, clientSecret, redirectUri };
}

/** PKCE: verificador aleatorio y su reto SHA-256 en base64url. */
export function createPkce() {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function authorizeUrl(state: string, challenge: string) {
  const { clientId, redirectUri } = xConfig();
  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: SCOPES.join(" "),
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  });
  return `${AUTHORIZE_URL}?${params.toString()}`;
}

export async function exchangeCode(code: string, verifier: string) {
  const { clientId, clientSecret, redirectUri } = xConfig();
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
    code_verifier: verifier,
  });

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  const payload = (await response.json()) as Record<string, unknown>;
  if (!response.ok) {
    throw new Error(`X token exchange ${response.status}: ${JSON.stringify(payload).slice(0, 200)}`);
  }
  return payload as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
  };
}

export async function fetchMe(accessToken: string) {
  const response = await fetch(`${ME_URL}?user.fields=username,name`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) return null;
  const payload = (await response.json()) as { data?: { id?: string; username?: string } };
  return payload.data ?? null;
}

function key(): Buffer {
  const raw = process.env.X_TOKEN_KEY || process.env.CRON_SECRET;
  if (!raw) throw new Error("NOT_CONFIGURED: falta X_TOKEN_KEY (o CRON_SECRET) para cifrar tokens");
  return createHash("sha256").update(raw).digest();
}

export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `v1.${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${data.toString("base64url")}`;
}

export function decrypt(sealed: string): string {
  const [version, ivPart, tagPart, dataPart] = sealed.split(".");
  if (version !== "v1" || !ivPart || !tagPart || !dataPart) throw new Error("token con formato inválido");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(ivPart, "base64url"));
  decipher.setAuthTag(Buffer.from(tagPart, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(dataPart, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

let client: ReturnType<typeof postgres> | null = null;
function sql() {
  if (!client) {
    // Mismo orden que packages/db: la app y estas rutas deben hablar con la misma base.
    const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
    if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
    client = postgres(url, { ssl: "require", max: 2, idle_timeout: 20 });
  }
  return client;
}

export async function saveCredentials(params: {
  orgId: string;
  accessToken: string;
  refreshToken?: string;
  expiresIn?: number;
  scopes?: string;
  handle?: string | null;
  accountId?: string | null;
}) {
  await ensureXSchema();
  const expiresAt = params.expiresIn ? new Date(Date.now() + params.expiresIn * 1000) : null;
  await sql()`
    insert into integration_credentials
      (canonical_org_id, provider, account_handle, account_id, access_token, refresh_token, scopes, expires_at, updated_at)
    values
      (${params.orgId}, 'x', ${params.handle ?? null}, ${params.accountId ?? null},
       ${encrypt(params.accessToken)}, ${params.refreshToken ? encrypt(params.refreshToken) : null},
       ${params.scopes ?? null}, ${expiresAt}, now())
    on conflict (canonical_org_id, provider) do update set
      account_handle = excluded.account_handle,
      account_id = excluded.account_id,
      access_token = excluded.access_token,
      refresh_token = coalesce(excluded.refresh_token, integration_credentials.refresh_token),
      scopes = excluded.scopes,
      expires_at = excluded.expires_at,
      updated_at = now()
  `;
}

/**
 * Asegura la tabla de credenciales en la base que usa la app.
 *
 * Provisional: la migración canónica vive en `packages/db/sql/2026-12-content.sql`.
 * Se crea aquí porque el despliegue y la migración apuntaban a bases distintas y
 * la integración no podía esperar. Es idempotente y sólo cubre esta tabla.
 */
let schemaReady: Promise<unknown> | null = null;
export async function ensureXSchema() {
  if (!schemaReady) {
    schemaReady = sql()`
      create table if not exists integration_credentials (
        id               uuid primary key default gen_random_uuid(),
        canonical_org_id text not null,
        provider         text not null,
        account_handle   text,
        account_id       text,
        access_token     text not null,
        refresh_token    text,
        scopes           text,
        expires_at       timestamptz,
        created_at       timestamptz default now(),
        updated_at       timestamptz default now(),
        unique (canonical_org_id, provider)
      )
    `.catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}

/** Nombre de base y esquema: sirve para confirmar contra qué base habla la app. */
export async function getDatabaseInfo() {
  const rows = await sql()`select current_database() as db, current_schema() as schema, (select count(*) from information_schema.tables where table_schema='public')::int as tables, (select count(*) from content_publications)::int as publications`;
  return rows[0] ?? null;
}

export async function getStatus(orgId: string) {
  await ensureXSchema();
  const rows = await sql()`
    select account_handle, account_id, scopes, expires_at, updated_at
    from integration_credentials
    where canonical_org_id = ${orgId} and provider = 'x'
    limit 1
  `;
  return rows[0] ?? null;
}

/**
 * Devuelve un access token vigente, refrescándolo si hace falta.
 *
 * El access token de X dura ~2 horas; sin refresh la integración muere a las
 * dos horas de autorizar. El refresh token rota, así que se guarda el nuevo.
 */
export async function getValidAccessToken(orgId: string): Promise<string> {
  await ensureXSchema();
  const rows = await sql()`
    select id, access_token, refresh_token, expires_at
    from integration_credentials
    where canonical_org_id = ${orgId} and provider = 'x'
    limit 1
  `;
  const row = rows[0];
  if (!row) throw new Error("NOT_CONNECTED: no hay credenciales de X para esta organización");

  const expiresAt = row.expires_at ? new Date(row.expires_at).getTime() : 0;
  if (expiresAt > Date.now() + 60_000) {
    return decrypt(row.access_token as string);
  }

  if (!row.refresh_token) throw new Error("NO_REFRESH_TOKEN: hay que volver a autorizar");

  const { clientId, clientSecret } = xConfig();
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: decrypt(row.refresh_token as string),
    }),
  });

  const payload = (await response.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error?: string;
  };
  if (!response.ok || !payload.access_token) {
    throw new Error(`X refresh ${response.status}: ${payload.error ?? "sin detalle"}`);
  }

  const expiresIn = payload.expires_in ?? 7200;
  await sql()`
    update integration_credentials
    set access_token = ${encrypt(payload.access_token)},
        refresh_token = ${payload.refresh_token ? encrypt(payload.refresh_token) : row.refresh_token},
        expires_at = ${new Date(Date.now() + expiresIn * 1000)},
        updated_at = now()
    where id = ${row.id as string}
  `;

  return payload.access_token;
}

/**
 * Autoriza una petición de operador: o trae la clave de arranque/CRON, o viene de
 * una sesión de Nexus con rol de administración. Así no hace falta que nadie
 * copie un secreto desde Vercel: se abre la URL en el navegador ya autenticado.
 */
export async function isOperator(req: Request): Promise<boolean> {
  const url = new URL(req.url);
  const key = url.searchParams.get("key") ?? "";
  const allowed = [process.env.X_BOOTSTRAP_KEY, process.env.CRON_SECRET].filter(Boolean) as string[];
  if (key && allowed.includes(key)) return true;

  try {
    const { getNexusAuthContext } = await import("@saasfly/shared");
    const auth = await getNexusAuthContext(new Headers(req.headers));
    if (!auth.isAuthenticated) return false;
    const role = (auth.role ?? "").toUpperCase();
    return ["SUPER_ADMIN", "ADMIN", "ADMIN_OPERATIONS"].includes(role);
  } catch {
    return false;
  }
}

/** Sube una imagen a X y devuelve su media_id. Requiere scope `media.write`. */
export async function uploadMedia(orgId: string, imageUrl: string) {
  const token = await getValidAccessToken(orgId);
  const image = await fetch(imageUrl);
  if (!image.ok) throw new Error(`no se pudo leer la imagen: ${image.status}`);
  const bytes = Buffer.from(await image.arrayBuffer());

  const form = new FormData();
  form.append("media", new Blob([bytes], { type: "image/png" }), "card.png");
  form.append("media_category", "tweet_image");
  form.append("media_type", "image/png");

  const response = await fetch("https://api.x.com/2/media/upload", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const payload = (await response.json()) as { data?: { id?: string }; detail?: string; title?: string };
  if (!response.ok || !payload.data?.id) {
    throw new Error(`X media ${response.status}: ${payload.detail ?? payload.title ?? "sin id"}`);
  }
  return payload.data.id;
}

/** Lista los posts de la cuenta conectada (lectura, no borra nada). */
export async function listTweets(orgId: string, maxPages = 3) {
  await ensureXSchema();
  const rows = await sql()`
    select account_id from integration_credentials
    where canonical_org_id = ${orgId} and provider = 'x' limit 1
  `;
  const accountId = rows[0]?.account_id as string | undefined;
  if (!accountId) throw new Error("NOT_CONNECTED: falta account_id");

  const token = await getValidAccessToken(orgId);
  const collected: Array<{ id: string; text: string; created_at?: string; likes?: number; replies?: number; reposts?: number }> = [];
  let cursor: string | undefined;

  for (let page = 0; page < maxPages; page += 1) {
    const params = new URLSearchParams({
      max_results: "100",
      "tweet.fields": "created_at,public_metrics",
      exclude: "retweets,replies",
    });
    if (cursor) params.set("pagination_token", cursor);

    const response = await fetch(`https://api.x.com/2/users/${accountId}/tweets?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const payload = (await response.json()) as {
      data?: Array<{ id: string; text: string; created_at?: string; public_metrics?: Record<string, number> }>;
      meta?: { next_token?: string; result_count?: number };
      errors?: unknown;
    };
    if (!response.ok) throw new Error(`X list ${response.status}: ${JSON.stringify(payload).slice(0, 200)}`);

    for (const tweet of payload.data ?? []) {
      collected.push({
        id: tweet.id,
        text: tweet.text,
        created_at: tweet.created_at,
        likes: tweet.public_metrics?.like_count,
        replies: tweet.public_metrics?.reply_count,
        reposts: tweet.public_metrics?.retweet_count,
      });
    }
    cursor = payload.meta?.next_token;
    if (!cursor) break;
  }

  return collected;
}

/** Borra un post de la cuenta conectada. Irreversible. */
export async function deleteTweet(orgId: string, tweetId: string) {
  const token = await getValidAccessToken(orgId);
  const response = await fetch(`https://api.x.com/2/tweets/${tweetId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  const payload = (await response.json()) as { data?: { deleted?: boolean }; errors?: unknown };
  if (!response.ok) {
    return { ok: false, status: response.status, detail: JSON.stringify(payload).slice(0, 160) };
  }
  return { ok: Boolean(payload.data?.deleted), status: response.status };
}
