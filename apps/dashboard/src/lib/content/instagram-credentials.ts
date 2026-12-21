/**
 * Credenciales de Instagram por organización para publicación y lectura de
 * métricas. El token de S'Narai conserva sus nombres históricos
 * (`META_IG_*_SNARAI`); los demás tenants usan el sufijo de su slug
 * (`META_IG_ACCESS_TOKEN_<SLUG>` / `META_IG_USER_ID_<SLUG>`). `pandoras` es la
 * cuenta de plataforma y puede usar `META_IG_ACCESS_TOKEN` / `META_IG_USER_ID`.
 *
 * Si falta una credencial no se cae a la de otro tenant: se devuelve null y el
 * llamador reporta el fallo con el nombre exacto de la variable faltante.
 */

export interface InstagramPublisherCredentials {
  token: string;
  igUserId: string;
  /** Host de la Graph API: Instagram Login o Facebook Login. */
  apiBase?: string;
}

const DEFAULT_IG_API_BASE = 'https://graph.instagram.com/v21.0';
const FACEBOOK_GRAPH_API_BASE = 'https://graph.facebook.com/v21.0';

type DerivedCache = {
  orgSlug: string;
  at: number;
  credentials: InstagramPublisherCredentials;
};

let derivedCache: DerivedCache | null = null;
const DERIVED_TTL_MS = 5 * 60 * 1000;

/** Sólo para tests: limpia la caché del page token derivado. */
export function clearInstagramDerivedCache(): void {
  derivedCache = null;
}

function configuredApiBase(orgSlug: string): string {
  const suffix = instagramEnvSuffix(orgSlug);
  const value =
    process.env[`META_IG_API_BASE_${suffix}`] ||
    (orgSlug === 'pandoras' ? process.env.META_IG_API_BASE : undefined) ||
    DEFAULT_IG_API_BASE;
  return value.replace(/\/$/, '');
}

/**
 * Resuelve credenciales de publicación con el mecanismo canónico:
 *
 *  1. variables explícitas por tenant (`META_IG_ACCESS_TOKEN_<SLUG>` + user id);
 *  2. para `pandoras`, derivar el page token desde
 *     `PANDORAS_META_SYSTEM_ACCESS_TOKEN` + `PANDORAS_META_PAGE_ID` usando
 *     `graph.facebook.com` (la cuenta de Instagram está vinculada a la Página).
 *
 * No hereda credenciales de otro tenant. Si Meta no responde o la Página no
 * tiene cuenta de Instagram vinculada devuelve null, nunca un token inventado.
 */
export async function resolveInstagramPublisherCredentials(
  orgSlug: string,
  fetchImpl: typeof fetch = fetch,
): Promise<InstagramPublisherCredentials | null> {
  const explicit = instagramPublisherCredentials(orgSlug);
  if (explicit) return { ...explicit, apiBase: configuredApiBase(orgSlug) };

  if (orgSlug !== 'pandoras') return null;

  const systemToken = process.env.PANDORAS_META_SYSTEM_ACCESS_TOKEN?.trim();
  const pageId = process.env.PANDORAS_META_PAGE_ID?.trim();
  if (!systemToken || !pageId) return null;

  if (
    derivedCache &&
    derivedCache.orgSlug === orgSlug &&
    Date.now() - derivedCache.at < DERIVED_TTL_MS
  ) {
    return derivedCache.credentials;
  }

  const response = await fetchImpl(
    `${FACEBOOK_GRAPH_API_BASE}/${encodeURIComponent(pageId)}?fields=access_token,instagram_business_account,connected_instagram_account&access_token=${encodeURIComponent(systemToken)}`,
  );
  const payload = (await response.json().catch(() => null)) as
    | {
        access_token?: string;
        instagram_business_account?: { id?: string };
        connected_instagram_account?: { id?: string };
        error?: { message?: string };
      }
    | null;
  if (!response.ok || !payload) {
    throw new Error(
      `IG credentials: Meta page ${response.status}${payload?.error?.message ? ` (${payload.error.message.slice(0, 120)})` : ''}`,
    );
  }
  const pageToken = typeof payload.access_token === 'string' ? payload.access_token.trim() : '';
  const igUserId = String(
    payload.instagram_business_account?.id || payload.connected_instagram_account?.id || '',
  ).trim();
  if (!pageToken || !igUserId) return null;

  const credentials: InstagramPublisherCredentials = {
    token: pageToken,
    igUserId,
    apiBase: FACEBOOK_GRAPH_API_BASE,
  };
  derivedCache = { orgSlug, at: Date.now(), credentials };
  return credentials;
}

export function instagramEnvSuffix(orgSlug: string): string {
  return String(orgSlug || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '_');
}

export function instagramMetricsToken(orgSlug: string): string | null {
  const suffix = instagramEnvSuffix(orgSlug);
  const scoped = process.env[`META_IG_ACCESS_TOKEN_${suffix}`];
  if (scoped) return scoped;
  if (orgSlug === 'pandoras' && process.env.META_IG_ACCESS_TOKEN) return process.env.META_IG_ACCESS_TOKEN;
  if (orgSlug === 'snarai' && process.env.INSTAGRAM_ACCESS_TOKEN) return process.env.INSTAGRAM_ACCESS_TOKEN;
  return null;
}

export function instagramPublisherCredentials(orgSlug: string): InstagramPublisherCredentials | null {
  const suffix = instagramEnvSuffix(orgSlug);
  const token = instagramMetricsToken(orgSlug);
  const igUserId =
    process.env[`META_IG_USER_ID_${suffix}`] ||
    (orgSlug === 'pandoras' ? process.env.META_IG_USER_ID : undefined) ||
    (orgSlug === 'snarai' ? process.env.META_IG_USER_ID_SNARAI || process.env.IG_USER_ID : undefined) ||
    '';
  if (!token || !igUserId) return null;
  return { token, igUserId };
}

export function instagramMissingCredentialNames(orgSlug: string): string[] {
  const suffix = instagramEnvSuffix(orgSlug);
  const missing: string[] = [];
  if (!instagramMetricsToken(orgSlug)) {
    missing.push(
      orgSlug === 'pandoras'
        ? `META_IG_ACCESS_TOKEN_${suffix} (o META_IG_ACCESS_TOKEN)`
        : orgSlug === 'snarai'
          ? `META_IG_ACCESS_TOKEN_${suffix} (o META_IG_ACCESS_TOKEN_SNARAI)`
          : `META_IG_ACCESS_TOKEN_${suffix}`,
    );
  }
  const hasIg =
    Boolean(process.env[`META_IG_USER_ID_${suffix}`]) ||
    (orgSlug === 'pandoras' && Boolean(process.env.META_IG_USER_ID)) ||
    (orgSlug === 'snarai' && Boolean(process.env.META_IG_USER_ID_SNARAI || process.env.IG_USER_ID));
  if (!hasIg) {
    missing.push(
      orgSlug === 'pandoras'
        ? `META_IG_USER_ID_${suffix} (o META_IG_USER_ID)`
        : orgSlug === 'snarai'
          ? `META_IG_USER_ID_${suffix} (o META_IG_USER_ID_SNARAI)`
          : `META_IG_USER_ID_${suffix}`,
    );
  }
  return missing;
}
