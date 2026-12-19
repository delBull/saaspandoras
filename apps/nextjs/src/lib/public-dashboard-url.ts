/**
 * Resuelve la URL pública del dashboard.
 *
 * En builds de producción ejecutados en local, Next puede inlinear valores
 * `NEXT_PUBLIC_*` desde `apps/nextjs/.env.local` (p. ej. `localhost:3000`).
 * Si eso ocurre en producción, se ignora localhost y se usa el dominio real.
 */
const PRODUCTION_DASHBOARD_URL = "https://dash.pandoras.finance";

export function resolvePublicDashboardUrl(raw: string | undefined = process.env.NEXT_PUBLIC_DASHBOARD_URL): string {
  const configured = raw?.trim();
  if (!configured) return PRODUCTION_DASHBOARD_URL;
  try {
    const url = new URL(configured);
    if (
      process.env.NODE_ENV === "production" &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1")
    ) {
      return PRODUCTION_DASHBOARD_URL;
    }
    return url.origin;
  } catch {
    return PRODUCTION_DASHBOARD_URL;
  }
}
