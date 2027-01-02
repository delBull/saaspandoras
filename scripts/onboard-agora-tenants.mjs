#!/usr/bin/env node
/**
 * Alta operativa de tenants en Agora (idempotente).
 *
 * Crea/actualiza la fila mínima del tenant en `projects` y su ficha curada en
 * `marketplace_listings` en estado PUBLISHED, respetando el contrato de
 * marketplace (no toca S'Narai ni tenants existentes fuera de este manifiesto).
 *
 * Uso (producción, sin imprimir la URL):
 *   node --env-file=apps/dashboard/.env.production scripts/onboard-agora-tenants.mjs
 *
 * Reglas:
 *  - Sólo datos públicos/verificados; sin métricas inventadas.
 *  - Todos los tenants nuevos entran como SaaS/servicio/comunidad (NO RWA).
 *  - La ficha nace curada por Agora con approved_by='curation:agora'.
 *  - El proyecto queda status='live', is_simulation_mode=false y con
 *    allowed_domains acotado a sus dominios reales.
 */
import pg from 'pg';

const rawUrl = process.env.DATABASE_URL;
if (!rawUrl) {
  console.error('Falta DATABASE_URL');
  process.exit(1);
}
const connectionString = rawUrl.replace(/\\n/g, '').trim();

const TENANTS = [
  {
    slug: 'forge-os',
    title: 'Forge OS',
    tagline: 'Sistema operativo de entrenamiento híbrido para atletas, coaches y boxes',
    description:
      'Próximamente en Agora — aún no disponible para adquisición o acceso. Forge OS combina programación de entrenamiento híbrido, ejecución con timer y registro, memoria de PRs y benchmarks, CORTEX (IA de coaching) y Forge Coach con supervisión humana. Cómo funcionará: acceso por plan/licencia para atletas, coaches y boxes; el explorador de coaches será gratuito y Forge cobrará 10 % sólo cuando el coach reciba un pago; calculadora de nivel y Forja Técnica como herramientas gratuitas.',
    category: 'FITNESS',
    businessCategory: 'tech_startup',
    pageLayoutType: 'access',
    website: 'https://forgeos.fitness',
    allowedDomains: ['forgeos.fitness'],
    iconUrl: 'https://forgeos.fitness/icon.png',
    coverUrl: 'https://forgeos.fitness/assets/updates/home.jpg',
    platforms: ['ios', 'android', 'web'],
    cta: { label: 'Próximamente', mode: 'REQUEST_ACCESS' },
    badges: ['Próximamente', 'Coaches', 'Entrenamiento híbrido', 'CORTEX'],
  },
  {
    slug: 'rabbitty',
    title: 'Rabbitty',
    tagline: 'Sistema operativo para restaurantes: operación, inventario, lealtad y cobros',
    description:
      'Próximamente en Agora — aún no disponible para adquisición o acceso. Rabbitty ordena la operación del restaurante en un solo sistema: POS con cajas y turnos, catálogo, recetas e inventario, compras y proveedores, reservaciones, lealtad y membresías, reportes financieros y admin web, iPad y móvil. Cómo funcionará: licencia SaaS/implementación para negocios; incluirá menú digital TV, kiosko QR y la economía Bunz de canje de recompensas en negocios afiliados. La app de consumidor y el panel de negocio comparten el mismo ecosistema.',
    category: 'SAAS_SOFTWARE',
    businessCategory: 'tech_startup',
    pageLayoutType: 'access',
    website: 'https://rabbitty.me',
    allowedDomains: ['rabbitty.me', 'www.rabbitty.me', 'app.rabbitty.me', 'admin.rabbitty.me'],
    iconUrl: 'https://www.rabbitty.me/icon.png',
    coverUrl: 'https://www.rabbitty.me/hero-bg.png',
    platforms: ['web', 'android'],
    cta: { label: 'Próximamente', mode: 'REQUEST_ACCESS' },
    badges: ['Próximamente', 'Restaurantes', 'POS + operación', 'Admin web/iPad/móvil'],
  },
  {
    slug: 'ark',
    title: 'Ark',
    tagline: 'Plataforma de rescate y bienestar animal para Arkers, organizaciones y comunidad',
    description:
      'Próximamente en Agora — aún no disponible para adquisición o acceso. Ark es la plataforma multi-tenant de rescate y bienestar animal: conecta reportes ciudadanos, Arkers (notificadores, conductores, veterinarios, Ark Bird), refugios, clínicas y municipios en un expediente único por animal. Cómo funcionará: acceso SaaS para organizaciones y participación ciudadana (reportar, ser Arker, apadrinar, Ark Shop con pago y QR); tesorería transparente (1 HP = 1 MXN; no es inversión ni promesa de pago). Piloto en Bahía de Banderas.',
    category: 'ANIMAL_RESCUE_FAUNA',
    businessCategory: 'other',
    pageLayoutType: 'membership',
    website: 'https://harmonyearth.me',
    allowedDomains: ['harmonyearth.me', 'www.harmonyearth.me', 'api.harmonyearth.me'],
    iconUrl: 'https://harmonyearth.me/icon.png',
    coverUrl: 'https://harmonyearth.me/images/cover.png',
    platforms: ['ios', 'android', 'web'],
    cta: { label: 'Próximamente', mode: 'REQUEST_ACCESS' },
    badges: ['Próximamente', 'Bienestar animal', 'Arkers', 'Piloto Bahía de Banderas'],
  },
];

const client = new pg.Client({ connectionString, ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  await client.query('BEGIN');
  for (const t of TENANTS) {
    const projectRes = await client.query(
      `INSERT INTO projects (
         title, slug, description, tagline, website, logo_url, cover_photo_url,
         business_category, page_layout_type, allowed_domains, access_type,
         status, is_simulation_mode, is_deleted, featured
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,NULL,'live',false,false,false)
       ON CONFLICT (slug) DO UPDATE SET
         title = EXCLUDED.title,
         description = EXCLUDED.description,
         tagline = EXCLUDED.tagline,
         website = EXCLUDED.website,
         logo_url = EXCLUDED.logo_url,
         cover_photo_url = EXCLUDED.cover_photo_url,
         business_category = EXCLUDED.business_category,
         page_layout_type = EXCLUDED.page_layout_type,
         allowed_domains = EXCLUDED.allowed_domains,
         access_type = NULL,
         status = 'live',
         is_simulation_mode = false,
         is_deleted = false,
         updated_at = NOW()
       RETURNING id, organization_id`,
      [
        t.title, t.slug, t.description, t.tagline, t.website, t.iconUrl, t.coverUrl,
        t.businessCategory, t.pageLayoutType, JSON.stringify(t.allowedDomains),
      ],
    );
    const project = projectRes.rows[0];

    const listingRes = await client.query(
      `INSERT INTO marketplace_listings (
         project_id, canonical_org_id, tenant_slug, slug, title, tagline, description,
         category, icon_url, cover_url, screenshots, platforms, links, cta, badges,
         featured, status, approved_by, approved_at, version
       ) VALUES (
         $1, $2, $3, $4, $5, $6, $7,
         $8, $9, $10, '[]'::jsonb, $11::jsonb, $12::jsonb, $13::jsonb, $14::jsonb,
         false, 'PUBLISHED', 'curation:agora', NOW(), 1
       )
       ON CONFLICT (slug) DO UPDATE SET
         project_id = EXCLUDED.project_id,
         canonical_org_id = EXCLUDED.canonical_org_id,
         tenant_slug = EXCLUDED.tenant_slug,
         title = EXCLUDED.title,
         tagline = EXCLUDED.tagline,
         description = EXCLUDED.description,
         category = EXCLUDED.category,
         icon_url = EXCLUDED.icon_url,
         cover_url = EXCLUDED.cover_url,
         platforms = EXCLUDED.platforms,
         links = EXCLUDED.links,
         cta = EXCLUDED.cta,
         badges = EXCLUDED.badges,
         status = 'PUBLISHED',
         approved_by = 'curation:agora',
         approved_at = NOW(),
         version = marketplace_listings.version + 1,
         updated_at = NOW()
       RETURNING id, slug, status, category, version`,
      [
        project.id, String(project.organization_id), t.slug, t.slug, t.title, t.tagline, t.description,
        t.category, t.iconUrl, t.coverUrl, JSON.stringify(t.platforms),
        JSON.stringify({ web: t.website, discord: process.env.NEXT_PUBLIC_PANDORAS_DISCORD_URL || 'https://discord.gg/mAhnd7pXZW' }),
        JSON.stringify(t.cta), JSON.stringify(t.badges),
      ],
    );
    console.log('tenant', t.slug, 'projectId=', project.id, 'listing=', listingRes.rows[0]);
  }
  await client.query('COMMIT');
  console.log('OK: tenants de Agora onboarding completado');
} catch (error) {
  await client.query('ROLLBACK');
  console.error('ROLLBACK:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await client.end();
}
