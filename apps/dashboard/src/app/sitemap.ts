import type { MetadataRoute } from 'next'
import { db } from '@saasfly/db'
import { projects } from '@saasfly/db/schema'
import { and, eq, inArray } from '@saasfly/db-core'
import {
    INDEXABLE_TENANT_STATUSES,
    PUBLIC_STATIC_ROUTES,
    absoluteUrl,
} from '@/lib/seo/site'

/**
 * sitemap.xml dinámico.
 *
 * Antes publicaba tres URLs fijas y una de ellas (`/explore`) responde hoy con
 * la pantalla de "Not Found" del catch-all de shortlinks. Ahora:
 *
 *  1. Lista las rutas públicas verificadas (`PUBLIC_STATIC_ROUTES`).
 *  2. Agrega las rutas de cada tenant indexable: `/c/<slug>`,
 *     `/gracias/<slug>` y `/projects/<slug>`.
 *
 * El filtro es el estado del proyecto (`live` o `completed`, nunca borrado).
 * Un tenant en `draft`, `pending` o `active_client` sigue accesible por URL
 * directa —el negocio lo decide— pero no se anuncia a los buscadores.
 *
 * `force-dynamic` evita consultar la base durante el build: si la base no está
 * disponible en el pipeline, el sitemap se resuelve en la petición y no rompe
 * el despliegue.
 */
export const dynamic = 'force-dynamic'
export const revalidate = 0

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const staticEntries: MetadataRoute.Sitemap = PUBLIC_STATIC_ROUTES.map((route) => ({
        url: absoluteUrl(route.path),
        changeFrequency: route.changeFrequency,
        priority: route.priority,
    }))

    let tenantEntries: MetadataRoute.Sitemap = []

    try {
        const tenants = await db
            .select({
                slug: projects.slug,
                updatedAt: projects.updatedAt,
            })
            .from(projects)
            .where(
                and(
                    inArray(projects.status, [...INDEXABLE_TENANT_STATUSES]),
                    eq(projects.isDeleted, false),
                ),
            )

        tenantEntries = tenants.flatMap((tenant) => {
            const lastModified = tenant.updatedAt ?? undefined
            return [
                {
                    url: absoluteUrl(`/projects/${tenant.slug}`),
                    lastModified,
                    changeFrequency: 'weekly' as const,
                    priority: 0.9,
                },
                {
                    url: absoluteUrl(`/c/${tenant.slug}`),
                    lastModified,
                    changeFrequency: 'monthly' as const,
                    priority: 0.8,
                },
                {
                    url: absoluteUrl(`/gracias/${tenant.slug}`),
                    lastModified,
                    changeFrequency: 'monthly' as const,
                    priority: 0.3,
                },
            ]
        })
    } catch (error) {
        // Degradación explícita: el sitemap sigue siendo válido con las rutas
        // estáticas y el error queda en los logs del servidor. No se inventan
        // tenants ni se devuelve un sitemap vacío.
        console.error('[sitemap] No se pudieron leer los tenants indexables:', error)
    }

    return [...staticEntries, ...tenantEntries]
}
