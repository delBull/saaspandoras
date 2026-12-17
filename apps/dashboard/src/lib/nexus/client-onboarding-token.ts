import crypto from "node:crypto";

/**
 * Token firmado para el alta B2B de un cliente que ya aceptó su propuesta.
 *
 * Autoriza sólo a completar el cuestionario y aprovisionar SU tenant (email,
 * clientId y dealPublicId firmados). No es sesión de portal ni de Nexus.
 * Fail-closed: sin secreto configurado no se emite ni se acepta token.
 */

const DEFAULT_TTL_DAYS = 30;

export interface ClientOnboardingTokenPayload {
  clientId: string;
  dealPublicId: string;
  email: string;
  exp: number;
  iat: number;
}

function secret(): string {
  return (
    process.env.CLIENT_ONBOARDING_SECRET ||
    process.env.EMAIL_UNSUBSCRIBE_SECRET ||
    process.env.CRON_SECRET ||
    ""
  ).trim();
}

function sign(data: string, key: string): string {
  return crypto.createHmac("sha256", key).update(data).digest("base64url");
}

export function isClientOnboardingTokenConfigured(): boolean {
  return Boolean(secret());
}

export function signClientOnboardingToken(
  input: { clientId: string; dealPublicId: string; email: string },
  now: number = Date.now(),
  ttlDays: number = DEFAULT_TTL_DAYS,
): string | null {
  const key = secret();
  if (!key) return null;
  const email = String(input.email || "").trim().toLowerCase();
  const clientId = String(input.clientId || "").trim();
  const dealPublicId = String(input.dealPublicId || "").trim();
  if (!email || !clientId || !dealPublicId) return null;

  const payload: ClientOnboardingTokenPayload = {
    clientId,
    dealPublicId,
    email,
    iat: now,
    exp: now + ttlDays * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${encoded}.${sign(encoded, key)}`;
}

export function verifyClientOnboardingToken(
  token: string | null | undefined,
  now: number = Date.now(),
): ClientOnboardingTokenPayload | null {
  const key = secret();
  if (!key) return null;
  const raw = String(token || "").trim();
  const [encoded, signature] = raw.split(".");
  if (!encoded || !signature) return null;

  const expected = sign(encoded, key);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as ClientOnboardingTokenPayload;
    if (!payload?.clientId || !payload?.dealPublicId || !payload?.email) return null;
    if (typeof payload.exp !== "number" || payload.exp < now) return null;
    return payload;
  } catch {
    return null;
  }
}
