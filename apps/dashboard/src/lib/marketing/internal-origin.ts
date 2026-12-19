/**
 * Origen interno confiable para las rutas de marketing del dashboard.
 *
 * Antes el endpoint de registro aceptaba cualquier cadena que *contuviera*
 * `pandoras.finance` (por ejemplo `https://pandoras.finance.attacker.com` o un
 * `Referer: https://evil.com/?pandoras.finance`), lo que permitía escribir
 * leads sin API key. Aquí se compara el **hostname exacto** (o subdominio real
 * con punto) y se admiten sólo dominios propios, localhost y el host configurado
 * en `NEXT_PUBLIC_APP_URL` / `NEXT_PUBLIC_SITE_URL`.
 */
const OWN_DOMAINS = ["pandoras.finance", "pandoras.org", "pbox.dev"] as const;

export function isTrustedInternalOrigin(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== "string") return false;

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
  const host = parsed.hostname.toLowerCase();

  if (host === "localhost" || host === "127.0.0.1") return true;
  if (OWN_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`))) return true;

  for (const configured of [process.env.NEXT_PUBLIC_APP_URL, process.env.NEXT_PUBLIC_SITE_URL]) {
    if (!configured) continue;
    try {
      if (new URL(configured).hostname.toLowerCase() === host) return true;
    } catch {
      // configuración inválida: se ignora, no se abre el allowlist
    }
  }

  return false;
}
