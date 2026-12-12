/**
 * Resolución de proyectos por **slug**.
 *
 * Regla del ecosistema: ningún tenant se nombra en el código. Lo único que se
 * nombra es el **proyecto de plataforma**, porque los formularios públicos de
 * Pandora's (acceso, postulación de utility) no pertenecen a ningún tenant y sus
 * leads deben quedar en la plataforma, nunca en el proyecto de un cliente.
 *
 * Antes estas rutas clavaban `project_id = 1`, un id que no existe en la base
 * real: la FK rechazaba la fila y el `catch` no bloqueante la escondía. El id se
 * resuelve aquí, por slug, y se cachea por proceso (éxito sí, fallo no: cachear
 * un fallo transitorio dejaría la plataforma sin proyecto hasta el próximo
 * despliegue).
 */
import { db } from "@saasfly/db-core";
import { projects } from "@saasfly/db-core";
import { eq } from "@saasfly/db-core";

/** Slug del proyecto de la plataforma (el formulario público de Pandora's). */
export const PLATFORM_PROJECT_SLUG = "pandoras";

export interface ProjectRef {
  id: number;
  slug: string;
  title: string | null;
  discordWebhookUrl: string | null;
}

const PROJECT_COLUMNS = {
  id: projects.id,
  slug: projects.slug,
  title: projects.title,
  discordWebhookUrl: projects.discordWebhookUrl,
} as const;

/** Sólo se cachea una resolución exitosa (ver nota del encabezado). */
let platformProjectCache: ProjectRef | null = null;

export async function findProjectBySlug(slug: string): Promise<ProjectRef | null> {
  const clean = String(slug ?? "").trim();
  if (!clean) return null;

  const [row] = await db
    .select(PROJECT_COLUMNS)
    .from(projects)
    .where(eq(projects.slug, clean))
    .limit(1);

  return row ?? null;
}

export async function findProjectById(projectId: number): Promise<ProjectRef | null> {
  const id = Number(projectId);
  if (!Number.isFinite(id) || id <= 0) return null;

  const [row] = await db
    .select(PROJECT_COLUMNS)
    .from(projects)
    .where(eq(projects.id, id))
    .limit(1);

  return row ?? null;
}

/**
 * Proyecto de plataforma. Devuelve `null` sólo si el slug no existe; un fallo de
 * base de datos **se propaga** para que la ruta devuelva un error honesto en vez
 * de "no configurado".
 */
export async function resolvePlatformProject(): Promise<ProjectRef | null> {
  if (platformProjectCache) return platformProjectCache;

  const row = await findProjectBySlug(PLATFORM_PROJECT_SLUG);
  if (!row) return null;

  platformProjectCache = row;
  return row;
}

/** Sólo para tests: la caché es por proceso. */
export function resetPlatformProjectCache(): void {
  platformProjectCache = null;
}
