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
