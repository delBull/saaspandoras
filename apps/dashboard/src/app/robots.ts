import type { MetadataRoute } from 'next'
import { PRIVATE_ROUTES, SITE_URL } from '@/lib/seo/site'

/**
 * robots.txt del dashboard.
 *
 * Antes esta regla era `Disallow: /`: el sitio completo quedaba fuera de
 * cualquier buscador, incluido el contenido público de los tenants. Ahora se
 * permite lo público y se bloquea únicamente lo que no debe rastrearse
 * (paneles, APIs, portales, pagos y superficies legales firmadas).
 *
 * Los agentes de IA se listan aparte porque varios no respetan la regla
 * comodín: declararlos explícitamente deja constancia del permiso y permite
 * revocarlo por nombre sin tocar el resto del archivo.
 */
const AI_CRAWLERS = [
    'GPTBot',
    'OAI-SearchBot',
    'ChatGPT-User',
    'ClaudeBot',
    'Claude-User',
    'Claude-SearchBot',
    'anthropic-ai',
    'PerplexityBot',
    'Perplexity-User',
    'Google-Extended',
    'Applebot-Extended',
    'CCBot',
    'Bingbot',
]

export default function robots(): MetadataRoute.Robots {
    // `/api/public/` se permite explícitamente: ahí viven los manifiestos de
    // descubrimiento por tenant que cita `llms.txt`. La regla más específica
    // gana sobre el `Disallow: /api/` general.
    const allow = ['/', '/api/public/']
    return {
        rules: [
            {
                userAgent: '*',
                allow,
                disallow: [...PRIVATE_ROUTES],
            },
            {
                userAgent: AI_CRAWLERS,
                allow,
                disallow: [...PRIVATE_ROUTES],
            },
        ],
        sitemap: `${SITE_URL}/sitemap.xml`,
        host: SITE_URL,
    }
}
