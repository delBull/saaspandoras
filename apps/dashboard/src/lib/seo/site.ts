/**
 * 🧭 Fuente única de verdad para SEO/AEO del dashboard.
 *
 * Un solo lugar resuelve el dominio canónico, las rutas públicas indexables y
 * qué tenants pueden aparecer en el sitemap. Lo consumen `robots.ts`,
 * `sitemap.ts`, el layout raíz y los JSON-LD de las páginas públicas.
 *
 * Reglas:
 *  - El dominio sale de `NEXT_PUBLIC_APP_URL`. Si no está configurado se usa el
 *    host real de este despliegue (`dash.pandoras.finance`), no el sitio de
 *    marketing: publicar un canonical hacia otro dominio desindexa estas rutas.
 *  - Sólo se listan rutas verificadas con contenido real. `/explore` estaba en
 *    el sitemap anterior y hoy responde con la página de "Not Found" del
 *    catch-all de shortlinks, por eso no se incluye.
 *  - Un tenant entra al sitemap sólo si su estado es público (`live`,
 *    `completed`) y no está borrado. `draft`, `pending`, `active_client` y
 *    `approved` son estados internos: indexarlos expone material sin publicar.
 */

const DEFAULT_SITE_URL = "https://dash.pandoras.finance";

function resolveSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!configured) return DEFAULT_SITE_URL;
  try {
    return new URL(configured).origin;
  } catch {
    // Un valor malformado no debe romper el build ni inventar un dominio.
    console.error(
      "[seo] NEXT_PUBLIC_APP_URL no es una URL válida; se usa el dominio por defecto.",
    );
    return DEFAULT_SITE_URL;
  }
}

/** Origen canónico de este despliegue, sin slash final. */
export const SITE_URL = resolveSiteUrl();

/** Nombre comercial que se declara en metadatos y datos estructurados. */
export const SITE_NAME = "Pandora's";

/** Descripción corta y verificable. Sin promesas ni rendimientos. */
export const SITE_DESCRIPTION =
  "Infraestructura para desplegar, operar y gobernar protocolos tokenizados: registro de proyectos, gobernanza, pagos y agentes con aprobación humana.";

/** Logotipo real del repositorio (existe en `public/images/logo.png`). */
export const SITE_LOGO_PATH = "/images/logo.png";

/**
 * Imagen social real y existente (800×651). No se declara como 1200×630
 * porque no lo es: mentir en `og:image:width/height` rompe las vistas previas.
 */
export const SITE_SOCIAL_IMAGE = {
  path: "/images/pkey.png",
  width: 800,
  height: 651,
  alt: "Pandora's",
} as const;

/** Construye una URL absoluta a partir de una ruta interna. */
export function absoluteUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export interface PublicRoute {
  path: string;
  changeFrequency: "daily" | "weekly" | "monthly" | "yearly";
  priority: number;
}

/**
 * Rutas públicas estáticas verificadas contra producción (200 y contenido
 * propio). No agregar aquí rutas con autenticación, portales ni APIs.
 */
export const PUBLIC_STATIC_ROUTES: readonly PublicRoute[] = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/pricing", changeFrequency: "monthly", priority: 0.9 },
  { path: "/litepaper", changeFrequency: "monthly", priority: 0.8 },
  { path: "/protocol", changeFrequency: "monthly", priority: 0.8 },
  { path: "/protocol-story", changeFrequency: "monthly", priority: 0.6 },
  { path: "/developers", changeFrequency: "monthly", priority: 0.6 },
  { path: "/developers/docs", changeFrequency: "monthly", priority: 0.6 },
  { path: "/governance", changeFrequency: "weekly", priority: 0.6 },
  { path: "/bitcoin-initiative", changeFrequency: "monthly", priority: 0.6 },
  { path: "/founders", changeFrequency: "monthly", priority: 0.6 },
  { path: "/infrastructure", changeFrequency: "monthly", priority: 0.5 },
  { path: "/media", changeFrequency: "monthly", priority: 0.5 },
  { path: "/ambassadors", changeFrequency: "monthly", priority: 0.5 },
  { path: "/help", changeFrequency: "monthly", priority: 0.4 },
  { path: "/pitch/pandoras", changeFrequency: "monthly", priority: 0.5 },
  { path: "/pitch/snarai", changeFrequency: "monthly", priority: 0.5 },
  { path: "/pitch/celeste", changeFrequency: "monthly", priority: 0.4 },
  { path: "/pitch/patria", changeFrequency: "monthly", priority: 0.4 },
  { path: "/pitch/village", changeFrequency: "monthly", priority: 0.4 },
  { path: "/pitch/real-estate-growth", changeFrequency: "monthly", priority: 0.4 },
  { path: "/pitch/institutional-os", changeFrequency: "monthly", priority: 0.4 },
] as const;

/**
 * Estados del enum `project_status` cuya superficie pública sí muestra el
 * proyecto a un visitante anónimo. Se declara como tupla para mantenerlo
 * alineado con `packages/shared/src/project-status.ts` sin duplicar la lógica.
 */
export const INDEXABLE_TENANT_STATUSES = ["live", "completed"] as const;

/** Rutas privadas que nunca deben indexarse ni rastrearse. */
export const PRIVATE_ROUTES: readonly string[] = [
  "/admin",
  "/api/",
  "/portal",
  "/auth",
  "/profile",
  "/dashboard",
  "/nexus",
  "/growth-os",
  "/pay",
  "/deal",
  "/access",
  "/accessv2",
  "/onboarding",
  "/org",
  "/meet",
  "/schedule",
  "/preview",
  "/debug",
  "/test-checkout",
  "/waitlist-success",
  "/legal/certificate",
] as const;

/** Normaliza texto libre de un tenant para usarlo como descripción corta. */
export function toPlainSummary(
  value: string | null | undefined,
  maxLength = 160,
): string | null {
  if (!value) return null;
  const plain = value
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return null;
  if (plain.length <= maxLength) return plain;
  const cut = plain.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}
