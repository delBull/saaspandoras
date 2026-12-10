/**
 * 👤 Perfil público de un tenant para metadatos y datos estructurados.
 *
 * Una sola consulta por página, reutilizada por `generateMetadata` y por el
 * JSON-LD. Devuelve sólo lo que la fila de `projects` ya tiene: título, resumen,
 * logo, portada, sitio y estado. Nada de precios, rendimientos ni cifras.
 *
 * Herencia de marca: si el tenant configuró `extra_config.whitelabel.logoUrl`,
 * ese logo se usa cuando `projects.logoUrl` está vacío. `extra_config.seo`
 * permite sobrescribir título y descripción de la ficha pública sin migración
 * de esquema; se lee con validación estricta y se ignora si no es texto válido.
 */
import { db } from '@saasfly/db'
import { projects } from '@saasfly/db/schema'
import { eq } from '@saasfly/db-core'
import { normalizeOrgSlug } from '@/lib/governance/autonomy'
import { safeDiscordInvite } from '@/lib/community/discord'
import { toPlainSummary } from './site'

export interface TenantSeoOverride {
    title?: string
    description?: string
}

export interface TenantSeoProfile {
    /** Slug normalizado tal como vive en `projects.slug`. */
    slug: string
    title: string
    /** Texto plano corto: `tagline` si existe, si no el inicio de `description`. */
    summary: string | null
    logoUrl: string | null
    coverPhotoUrl: string | null
    website: string | null
    status: string
    /** Sobrescritura opcional desde `projects.extra_config.seo`. */
    seoOverride: TenantSeoOverride
    /**
     * Invitación de Discord (`projects.extra_config.community.discordInvite`),
     * ya validada. `null` cuando no está configurada o no es una URL de Discord:
     * la página simplemente no muestra el bloque.
     */
    discordInvite: string | null
}

const MAX_TITLE = 70
const MAX_DESCRIPTION = 160

function asRecord(value: unknown): Record<string, unknown> | null {
    return value && typeof value === 'object' && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : null
}

function readString(value: unknown, maxLength: number): string | undefined {
    if (typeof value !== 'string') return undefined
    const trimmed = value.trim()
    if (!trimmed) return undefined
    return trimmed.slice(0, maxLength)
}

function readLogoUrl(value: unknown): string | null {
    if (typeof value !== 'string') return null
    const trimmed = value.trim()
    if (!trimmed) return null
    // Sólo rutas internas o URLs absolutas: evita `javascript:` y basura.
    if (!trimmed.startsWith('/') && !/^https?:\/\//i.test(trimmed)) return null
    return trimmed
}

/**
 * Resuelve el perfil público del tenant.
 *
 * Devuelve `null` cuando el slug no existe **o** cuando la lectura falla; en
 * ambos casos la página responde 404, igual que antes de este cambio. La
 * diferencia es que el error queda registrado en lugar de silenciarse.
 */
export async function getTenantSeoProfile(
    rawSlug: string,
): Promise<TenantSeoProfile | null> {
    const slug = normalizeOrgSlug(rawSlug)

    try {
        const [row] = await db
            .select({
                slug: projects.slug,
                title: projects.title,
                tagline: projects.tagline,
                description: projects.description,
                logoUrl: projects.logoUrl,
                coverPhotoUrl: projects.coverPhotoUrl,
                website: projects.website,
                status: projects.status,
                extraConfig: projects.extraConfig,
            })
            .from(projects)
            .where(eq(projects.slug, slug))
            .limit(1)

        if (!row) return null

        const extraConfig = asRecord(row.extraConfig)
        const whitelabel = asRecord(extraConfig?.whitelabel)
        const seoConfig = asRecord(extraConfig?.seo)
        const community = asRecord(extraConfig?.community)

        return {
            slug: row.slug,
            title: row.title,
            summary: toPlainSummary(row.tagline) ?? toPlainSummary(row.description),
            logoUrl: readLogoUrl(row.logoUrl) ?? readLogoUrl(whitelabel?.logoUrl),
            coverPhotoUrl: readLogoUrl(row.coverPhotoUrl),
            website: row.website ?? null,
            status: row.status,
            seoOverride: {
                title: readString(seoConfig?.title, MAX_TITLE),
                description: readString(seoConfig?.description, MAX_DESCRIPTION),
            },
            discordInvite: safeDiscordInvite(community?.discordInvite),
        }
    } catch (error) {
        console.error(`[seo] No se pudo leer el tenant "${slug}":`, error)
        return null
    }
}
