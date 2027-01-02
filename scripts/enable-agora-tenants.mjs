#!/usr/bin/env node
/**
 * Cableado de tenants de Agora en dash.pandoras.finance (idempotente).
 *
 * - Activa productos del hub para cada tenant: HERMES, GROWTH_OS, TOKENIZATION,
 *   DEV_ACCESS y MEDIA_CO (plan enterprise, status active, capabilities/connectors
 *   liberados) para que tengan Developer Hub, Hermes, Growth y RWA.
 * - Completa enlaces sociales/web en `projects` y `marketplace_listings`
 *   (incluye Discord comunitario de Pandora's; no cambia CTA "Próximamente").
 * - No imprime secretos. Por defecto es DRY-RUN; usar --apply para escribir.
 *
 * Uso:
 *   node --env-file=apps/dashboard/.env.production scripts/enable-agora-tenants.mjs
 *   node --env-file=apps/dashboard/.env.production scripts/enable-agora-tenants.mjs --apply
 *   Opcional: --emails='{"forge-os":"owner@dominio.com"}'
 */
import pg from 'pg';

const apply = process.argv.includes('--apply');
const emailArg = process.argv.find((a) => a.startsWith('--emails='));
let emails = {};
if (emailArg) {
  try {
    emails = JSON.parse(emailArg.slice('--emails='.length));
  } catch {
    console.error('--emails debe ser JSON válido');
    process.exit(1);
  }
}

const rawUrl = process.env.DATABASE_URL;
if (!rawUrl) {
  console.error('Falta DATABASE_URL');
  process.exit(1);
}
const connectionString = rawUrl.replace(/\\n/g, '').trim();
const host = new URL(connectionString).host;
if (/localhost|127\.0\.0\.1/.test(host)) {
  console.error('DATABASE_URL es local; este script es para el entorno de dash/producción.');
  process.exit(1);
}

const COMMUNITY_DISCORD = process.env.NEXT_PUBLIC_PANDORAS_DISCORD_URL || 'https://discord.gg/mAhnd7pXZW';
const TENANTS = [
  {
    slug: 'forge-os',
    enableProducts: true,
    socials: { discord: COMMUNITY_DISCORD },
  },
  {
    slug: 'rabbitty',
    enableProducts: true,
    socials: { discord: COMMUNITY_DISCORD },
  },
  {
    slug: 'ark',
    enableProducts: true,
    socials: { discord: COMMUNITY_DISCORD },
  },
  {
    slug: 'snarai',
    enableProducts: false,
    socials: {
      discord: COMMUNITY_DISCORD,
      instagram: 'https://instagram.com/snaraibucerias',
      telegram: 'https://t.me/snaraiassit_bot',
    },
  },
];

const PRODUCTS = [
  {
    product: 'HERMES',
    productFamily: 'GROWTH_OS',
    plan: 'enterprise',
    capabilities: { identity: true, knowledge: true, runtime: true, analytics: true, voice: true, multiagent: true },
    connectors: { webchat: true, telegram: true, whatsapp: true, signalwire: true, email: true },
  },
  {
    product: 'GROWTH_OS',
    productFamily: 'GROWTH_OS',
    plan: 'enterprise',
    capabilities: { growth: true, audience: true, content: true, analytics: true, multiagent: true },
    connectors: { telegram: true, email: true, instagram: true, whatsapp: true },
  },
  {
    product: 'TOKENIZATION',
    productFamily: 'INFRASTRUCTURE',
    plan: 'enterprise',
    capabilities: { blockchain: true, dao: true, marketplace: true, cross_chain: true },
    connectors: { thirdweb: true, wire: true, spei: true },
  },
  {
    product: 'DEV_ACCESS',
    productFamily: 'DEVELOPER',
    plan: 'enterprise',
    capabilities: { api_access: true, webhooks: true, events_spine: true, leads_ingest: true, commerce_api: true, hermes_a2a: true },
    connectors: { webhook_dispatcher: true, api_keys: true, crypto_gateway: true },
  },
  {
    product: 'MEDIA_CO',
    productFamily: 'GROWTH_OS',
    plan: 'enterprise',
    capabilities: { content: true, distribution: true, analytics: true },
    connectors: {},
  },
];

const client = new pg.Client({ connectionString, ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  await client.query('BEGIN');
  const summary = [];
  for (const tenant of TENANTS) {
    const projectRes = await client.query(
      `SELECT id, title, slug, organization_id, website FROM projects WHERE slug = $1 LIMIT 1`,
      [tenant.slug],
    );
    const project = projectRes.rows[0];
    if (!project) {
      summary.push({ slug: tenant.slug, status: 'PROJECT_NOT_FOUND' });
      continue;
    }
    const ownerEmail = typeof emails[tenant.slug] === 'string' ? emails[tenant.slug].trim().toLowerCase() : null;

    if (apply) {
      await client.query(
        `UPDATE projects SET tenant_type = 'PRODUCTION', is_simulation_mode = false, updated_at = NOW()
         WHERE id = $1`,
        [project.id],
      );
    }

    for (const product of tenant.enableProducts ? PRODUCTS : []) {
      const config = {
        companyName: project.title,
        agoraTenant: true,
        ...(ownerEmail ? { email: ownerEmail } : {}),
        ...(product.product === 'DEV_ACCESS' ? { pendingPlan: null } : {}),
      };
      const manifest = ownerEmail ? { context: { adminEmail: ownerEmail } } : {};
      if (!apply) continue;
      await client.query(
        `INSERT INTO installed_products (
           project_id, product, product_family, plan, status,
           capabilities, connectors, config, runtime_manifest,
           binding_mode, activated_at, updated_at
         ) VALUES (
           $1, $2, $3, $4, 'active',
           $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb,
           'provisioned', NOW(), NOW()
         )
         ON CONFLICT (project_id, product) DO UPDATE SET
           product_family = EXCLUDED.product_family,
           plan = EXCLUDED.plan,
           status = 'active',
           capabilities = EXCLUDED.capabilities,
           connectors = EXCLUDED.connectors,
           config = installed_products.config || EXCLUDED.config,
           runtime_manifest = installed_products.runtime_manifest || EXCLUDED.runtime_manifest,
           activated_at = COALESCE(installed_products.activated_at, NOW()),
           updated_at = NOW()`,
        [
          project.id,
          product.product,
          product.productFamily,
          product.plan,
          JSON.stringify(product.capabilities),
          JSON.stringify(product.connectors),
          JSON.stringify(config),
          JSON.stringify(manifest),
        ],
      );
    }

    if (apply) {
      const socials = tenant.socials || {};
      await client.query(
        `UPDATE projects
         SET discord_url = COALESCE($2, discord_url),
             twitter_url = COALESCE($3, twitter_url),
             telegram_url = COALESCE($4, telegram_url),
             linkedin_url = COALESCE($5, linkedin_url),
             socials = COALESCE(socials, '{}'::jsonb) || $6::jsonb,
             updated_at = NOW()
         WHERE id = $1`,
        [
          project.id,
          socials.discord || null,
          socials.x || null,
          socials.telegram || null,
          socials.linkedin || null,
          JSON.stringify({
            ...(socials.instagram ? { instagram: socials.instagram } : {}),
            ...(socials.youtube ? { youtube: socials.youtube } : {}),
          }),
        ],
      );
      const listingRes = await client.query(
        `SELECT id, links, cta FROM marketplace_listings WHERE project_id = $1 LIMIT 1`,
        [project.id],
      );
      const listing = listingRes.rows[0];
      const currentLinks =
        listing?.links && typeof listing.links === 'object' && !Array.isArray(listing.links)
          ? listing.links
          : {};
      const nextLinks = {
        ...currentLinks,
        ...(project.website ? { web: currentLinks.web || project.website } : {}),
        ...Object.fromEntries(
          Object.entries(tenant.socials).filter(([, value]) => typeof value === 'string' && value.startsWith('https://')),
        ),
      };
      if (listing) {
        await client.query(
          `UPDATE marketplace_listings
           SET links = $2::jsonb, version = version + 1, updated_at = NOW()
           WHERE id = $1`,
          [listing.id, JSON.stringify(nextLinks)],
        );
      }
    }

    summary.push({
      slug: tenant.slug,
      projectId: project.id,
      products: tenant.enableProducts ? PRODUCTS.map((p) => `${p.product}:${p.plan}`) : [],
      socials: tenant.socials,
      ownerEmail: ownerEmail ? 'configured' : 'not_configured',
      status: apply ? 'APPLIED' : 'DRY_RUN',
    });
  }
  if (apply) await client.query('COMMIT');
  else await client.query('ROLLBACK');
  console.log(JSON.stringify({ apply, communityDiscord: COMMUNITY_DISCORD, tenants: summary }, null, 2));
} catch (error) {
  await client.query('ROLLBACK');
  console.error('ROLLBACK:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await client.end();
}
