/**
 * ⚙️ Configuración de cómputo de media por tenant
 *
 * El endpoint de RunPod es infraestructura **del tenant** (o de la plataforma):
 * nunca lo decide el cliente. Se lee del runtime config del proyecto
 * (`tenantRuntimeConfig.media.runpodEndpointId`) y, si no hay, se cae al endpoint
 * global del entorno (`RUNPOD_DEFAULT_ENDPOINT`) que ya resuelve el orquestador.
 *
 * Sin esta lectura, cada tenant necesitaría una variable de entorno propia y una
 * redeploy para usar su GPU.
 */
import { db, eq } from '@saasfly/db-core';
import { projects } from '@saasfly/db-core/schema';

export interface TenantMediaConfig {
  /** Endpoint serverless de RunPod declarado por el tenant (null = usar el global). */
  runpodEndpointId: string | null;
  /** Coste por segundo declarado por el tenant (null = tarifa por defecto). */
  runpodPerSecondUsd: number | null;
}

export async function resolveTenantMediaConfig(projectSlug: string): Promise<TenantMediaConfig> {
  const empty: TenantMediaConfig = { runpodEndpointId: null, runpodPerSecondUsd: null };
  if (!projectSlug) return empty;

  try {
    const [row] = await db
      .select({ config: projects.tenantRuntimeConfig })
      .from(projects)
      .where(eq(projects.slug, projectSlug))
      .limit(1);

    const media = ((row?.config as any)?.media ?? {}) as Record<string, unknown>;

    const endpointId =
      typeof media.runpodEndpointId === 'string' && /^[a-z0-9]{6,64}$/i.test(media.runpodEndpointId)
        ? media.runpodEndpointId
        : null;

    const perSecond = Number(media.runpodPerSecondUsd);
    const runpodPerSecondUsd =
      Number.isFinite(perSecond) && perSecond > 0 && perSecond < 1 ? perSecond : null;

    return { runpodEndpointId: endpointId, runpodPerSecondUsd };
  } catch (err: any) {
    // Fail-open al global: un fallo de lectura no debe romper la generación, pero
    // se registra para que no pase silencioso.
    console.warn('[TenantMediaConfig] no se pudo leer la config del tenant:', err?.message || err);
    return empty;
  }
}


/**
 * Endpoint de plataforma según el tipo de pieza.
 *
 * Hermes tiene dos endpoints propios (imagen y video). El tipo se deriva de la
 * capability, no del cliente: `media.video.*` → video, el resto → imagen. El
 * endpoint del tenant, si existe, sigue teniendo prioridad en la ruta.
 */
export function platformEndpointFor(kind: 'image' | 'video'): string | null {
  const raw = kind === 'video' ? process.env.RUNPOD_VIDEO_ENDPOINT : process.env.RUNPOD_DEFAULT_ENDPOINT;
  const value = typeof raw === 'string' ? raw.trim() : '';
  // Id de endpoint de Runpod: alfanumérico corto. Si no encaja, no se usa.
  return /^[a-z0-9]{8,40}$/i.test(value) ? value : null;
}
