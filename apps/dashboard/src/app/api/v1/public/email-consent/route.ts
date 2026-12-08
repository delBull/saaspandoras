import { NextResponse } from "next/server";
import postgres from "postgres";
import { normalizeOrgSlug } from "@/lib/governance/autonomy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `POST /api/v1/public/email-consent`
 *
 * Captura de correo **con consentimiento explícito**: es la puerta que alimenta
 * al runner de la secuencia. Sin fila aquí, el runner no escribe.
 *
 * Reglas:
 *  - valida el correo y el tenant;
 *  - una fila por (organización, correo); si estaba de baja y vuelve a pedir
 *    información, se reactiva con fecha nueva (es un consentimiento nuevo);
 *  - nunca devuelve si el correo ya existía: no se filtra la lista.
 */

let client: ReturnType<typeof postgres> | null = null;
function sql() {
  if (!client) {
    const url =
      process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
    if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
    client = postgres(url, { ssl: "require", max: 1, idle_timeout: 10 });
  }
  return client;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

let ready: Promise<unknown> | null = null;
async function ensureConsentSchema() {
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
      db`create unique index if not exists email_consents_org_email_unique on email_consents (canonical_org_id, email)`,
    ]).catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}

export async function POST(request: Request) {
  let body: { org?: unknown; email?: unknown; source?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "INVALID_BODY" }, { status: 400 });
  }

  const email = String(body.email ?? "").trim().toLowerCase().slice(0, 160);
  const org = normalizeOrgSlug(typeof body.org === "string" ? body.org : "pandoras");
  const source = String(body.source ?? "web").trim().slice(0, 40) || "web";

  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ ok: false, error: "INVALID_EMAIL" }, { status: 400 });
  }

  try {
    await ensureConsentSchema();
    const db = sql();
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
    const userAgent = (request.headers.get("user-agent") ?? "").slice(0, 300) || null;

    await db`
      insert into email_consents (canonical_org_id, email, source, ip, user_agent)
      values (${org}, ${email}, ${source}, ${ip}, ${userAgent})
      on conflict (canonical_org_id, email) do update
        set revoked_at = null,
            granted_at = now(),
            source = excluded.source
    `;

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "error";
    console.error("[email-consent]", message);
    return NextResponse.json({ ok: false, error: "SERVER_ERROR" }, { status: 500 });
  }
}
