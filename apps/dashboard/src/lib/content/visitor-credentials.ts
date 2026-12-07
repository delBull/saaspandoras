import postgres from "postgres";

/**
 * Credencial de visitante: off-chain, sin gas.
 *
 * Acredita contacto (visita, evento, comunidad) con una fila en base y la firma
 * de wallet que ya se valida en `/api/v1/discord/link`. No promete derechos ni
 * rendimiento: es un registro, no un activo.
 *
 * Se emite automáticamente al verificar: menos fricción y más escalable que
 * pedir a alguien del equipo que la marque a mano.
 */

function sql() {
  const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
  return postgres(url, { ssl: "require", max: 2, idle_timeout: 15 });
}

let ready: Promise<unknown> | null = null;
export async function ensureVisitorSchema() {
  if (!ready) {
    ready = sql()`
      create table if not exists visitor_credentials (
        id               uuid primary key default gen_random_uuid(),
        canonical_org_id text not null,
        wallet           text not null,
        email            text,
        source           text not null default 'discord',
        discord_user_id  text,
        issued_at        timestamptz not null default now(),
        revoked_at       timestamptz,
        unique (canonical_org_id, wallet)
      )
    `.catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

/** Emite (o actualiza) la credencial. Idempotente por wallet. */
export async function issueVisitorCredential(input: {
  orgId: string;
  wallet: string;
  email?: string | null;
  source?: string | null;
  discordUserId?: string | null;
}) {
  await ensureVisitorSchema();
  const db = sql();
  try {
    const rows = await db`
      insert into visitor_credentials (canonical_org_id, wallet, email, source, discord_user_id)
      values (${input.orgId}, ${input.wallet.toLowerCase()}, ${input.email ?? null},
              ${input.source ?? "discord"}, ${input.discordUserId ?? null})
      on conflict (canonical_org_id, wallet) do update set
        email = coalesce(excluded.email, visitor_credentials.email),
        source = coalesce(excluded.source, visitor_credentials.source),
        discord_user_id = coalesce(excluded.discord_user_id, visitor_credentials.discord_user_id)
      returning id, wallet, source, issued_at
    `;
    return rows[0] ?? null;
  } finally {
    await db.end({ timeout: 5 });
  }
}

export async function countVisitorCredentials(orgId: string) {
  const db = sql();
  try {
    const rows = await db`
      select count(*)::int as total,
             count(email)::int as con_correo,
             max(issued_at) as ultima
      from visitor_credentials
      where canonical_org_id = ${orgId} and revoked_at is null
    `;
    return rows[0] ?? { total: 0, con_correo: 0, ultima: null };
  } catch {
    return { total: 0, con_correo: 0, ultima: null };
  } finally {
    await db.end({ timeout: 5 });
  }
}
