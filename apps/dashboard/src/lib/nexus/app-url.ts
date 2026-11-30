/**
 * URL pública de la aplicación (dash.pandoras.finance).
 *
 * Por qué existe: los enlaces que se mandan por correo —magic link de una sala,
 * enlace de acceso, invitación— se construían con `NEXT_PUBLIC_APP_URL ?? ...`.
 * En desarrollo esa variable vale `http://localhost:3000`, y si viaja a
 * producción el inversionista recibe un enlace que no abre. También había dos
 * defaults distintos (`nexus.pandoras.finance` y `dash.pandoras.finance`) para
 * la misma cosa.
 *
 * Regla: se usa la variable sólo si es una URL absoluta y no local; si no, el
 * dominio que sirve las salas.
 */
const FALLBACK = "https://dash.pandoras.finance";

export function appBaseUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_APP_URL ?? "").trim();
  if (!raw) return FALLBACK;
  if (!/^https?:\/\//i.test(raw)) return FALLBACK;
  if (/localhost|127\.0\.0\.1|0\.0\.0\.0/i.test(raw)) return FALLBACK;
  return raw.replace(/\/+$/, "");
}

/** Enlace absoluto a una ruta de la aplicación. */
export function appUrl(path: string): string {
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${appBaseUrl()}${suffix}`;
}
