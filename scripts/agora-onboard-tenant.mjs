#!/usr/bin/env node
/**
 * Alta genérica de un tenant externo en Agora (idempotente, DRY-RUN por defecto).
 *
 * Crea/actualiza `projects` + `marketplace_listings` (IN_REVIEW por defecto, o
 * PUBLISHED con --publish) y deja configurado el email del owner para que pueda
 * entrar a `/portal/<slug>/agora` (perfil Agora + readiness) y completar su ficha.
 * No crea contratos, tokens, precios ni productos del hub sin autorización.
 *
 * Uso:
 *   node --env-file=apps/dashboard/.env.production scripts/agora-onboard-tenant.mjs --manifest=tenant.json [--apply] [--publish]
 *
 * Manifest mínimo:
 * {
 *   "slug": "mi-tenant", "title": "Mi Tenant", "tagline": "...",
 *   "description": "...", "website": "https://...", "ownerEmail": "owner@dominio.com",
 *   "category": "SAAS_SOFTWARE", "businessCategory": "tech_startup",
 *   "pageLayoutType": "access", "platforms": ["web"], "iconUrl": "https://...",
 *   "coverUrl": "https://...", "cta": { "label": "Próximamente", "mode": "REQUEST_ACCESS" },
 *   "allowedDomains": ["ejemplo.com"]
 * }
 */
import fs from 'node:fs';
import pg from 'pg';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const publish = args.includes('--publish');
const manifestArg = args.find((a) => a.startsWith('--manifest='));
if (!manifestArg) {
  console.error('Falta --manifest=tenant.json');
  process.exit(1);
}
let input;
try {
  input = JSON.parse(fs.readFileSync(manifestArg.slice('--manifest='.length), 'utf8'));
} catch (error) {
  console.error('Manifest inválido:', error instanceof Error ? error.message : error);
  process.exit(1);
}

const slug = String(input.slug || '').trim().toLowerCase();
if (!/^[a-z0-9][a-z0-9-]{1,100}$/.test(slug) || ['pandoras', 'demo', 'test', 'sandbox'].some((r) => slug === r || slug.includes(`-${r}`))) {
  console.error('Slug inválido o reservado.');
  process.exit(1);
}
const title = String(input.title || '').trim();
const description = String(input.description || '').trim();
const website = String(input.website || '').trim();
if (!title || description.length < 20 || !/^https:\/\//.test(website)) {
  console.error('Manifest requiere title, description (>=20 chars) y website https.');
  process.exit(1);
}
const ownerEmail = input.ownerEmail ? String(input.ownerEmail).trim().toLowerCase() : null;
const allowedDomains = Array.isArray(input.allowedDomains) && input.allowedDomains.length
  ? input.allowedDomains.map((d) => String(d).trim().toLowerCase()).filter(Boolean)
  : [new URL(website).hostname.toLowerCase()];
const category = String(input.category || 'OTHER').toUpperCase();
const platforms = Array.isArray(input.platforms) ? input.platforms : ['web'];
const cta = input.cta && typeof input.cta === 'object' ? input.cta : { label: 'Solicitar acceso', mode: 'REQUEST_ACCESS' };
const listingStatus = publish ? 'PUBLISHED' : 'IN_REVIEW';
const communityDiscord = process.env.NEXT_PUBLIC_PANDORAS_DISCORD_URL || 'https://discord.gg/mAhnd7pXZW';
const links = { web: website, ...(input.discordUrl ? { discord: input.discordUrl } : {}) };

const rawUrl = process.env.DATABASE_URL;
if (!rawUrl) {
  console.error('Falta DATABASE_URL');
  process.exit(1);
}
const client = new pg.Client({
  connectionString: rawUrl.replace(/\\n/g, '').trim(),
  ssl: { rejectUnauthorized: false },
});
await client.connect();
try {
  await client.query('BEGIN');
  const projectRes = await client.query(
    `INSERT INTO projects (
       title, slug, description, tagline, website, logo_url, cover_photo_url,
       business_category, page_layout_type, allowed_domains, status,
       is_simulation_mode, is_deleted, applicant_email, discord_url, featured
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,'live',false,false,$11,$12,false)
     ON CONFLICT (slug) DO UPDATE SET
       title = EXCLUDED.title,
       description = EXCLUDED.description,
       tagline = EXCLUDED.tagline,
       website = EXCLUDED.website,
       logo_url = COALESCE(EXCLUDED.logo_url, projects.logo_url),
       cover_photo_url = COALESCE(EXCLUDED.cover_photo_url, projects.cover_photo_url),
       business_category = EXCLUDED.business_category,
       page_layout_type = EXCLUDED.page_layout_type,
       allowed_domains = EXCLUDED.allowed_domains,
       applicant_email = COALESCE(EXCLUDED.applicant_email, projects.applicant_email),
       discord_url = COALESCE(EXCLUDED.discord_url, projects.discord_url),
       updated_at = NOW()
     RETURNING id, slug, organization_id`,
    [
      title, slug, description, input.tagline || null, website,
      input.iconUrl || null, input.coverUrl || null,
      input.businessCategory || 'other', input.pageLayoutType || null,
      JSON.stringify(allowedDomains), ownerEmail, input.discordUrl || communityDiscord,
    ],
  );
  const project = projectRes.rows[0];

  // Organización (estilo Stripe): cada tenant nuevo tiene su propia org y su
  // owner email; un email puede pertenecer a varias orgs sin chocar.
  const orgName = String(input.organizationName || 'My Org').trim() || 'My Org';
  let orgSlug = String(input.organizationSlug || 'my-org').trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-') || 'my-org';
  let orgRow = null;
  for (let i = 1; i <= 20; i++) {
    const candidate = i === 1 ? orgSlug : `${orgSlug}-${i}`;
    const found = await client.query(`SELECT id, name, slug FROM organizations WHERE slug = $1 LIMIT 1`, [candidate]);
    if (found.rows[0]) {
      if (found.rows[0].name.toLowerCase() === orgName.toLowerCase() || input.organizationSlug) {
        orgRow = found.rows[0];
        break;
      }
      continue;
    }
    const created = await client.query(
      `INSERT INTO organizations (name, slug, owner_email, updated_at) VALUES ($1, $2, $3, NOW()) RETURNING id, name, slug`,
      [orgName, candidate, ownerEmail],
    );
    orgRow = created.rows[0];
    orgSlug = orgRow.slug;
    break;
  }
  if (orgRow) {
    await client.query(
      `INSERT INTO organization_projects (organization_id, project_id) VALUES ($1, $2)
       ON CONFLICT (organization_id, project_id) DO NOTHING`,
      [orgRow.id, project.id],
    );
    if (ownerEmail) {
      await client.query(
        `INSERT INTO organization_members (organization_id, email, role, status, updated_at)
         VALUES ($1, $2, 'owner', 'ACTIVE', NOW())
         ON CONFLICT (organization_id, email) DO UPDATE SET role = 'owner', status = 'ACTIVE', updated_at = NOW()`,
        [orgRow.id, ownerEmail],
      );
    }
    if (apply) {
      await client.query(`UPDATE organizations SET owner_email = COALESCE($2, owner_email), updated_at = NOW() WHERE id = $1`, [orgRow.id, ownerEmail]);
    }
  }

  const listingRes = await client.query(
    `INSERT INTO marketplace_listings (
       project_id, canonical_org_id, tenant_slug, slug, title, tagline, description,
       category, icon_url, cover_url, screenshots, platforms, links, cta, badges,
       featured, status, submitted_by, approved_by, approved_at, version
     ) VALUES (
       $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13::jsonb,$14::jsonb,'[]'::jsonb,
       false,$15,$16,$17,$18,1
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
       links = marketplace_listings.links || EXCLUDED.links,
       cta = EXCLUDED.cta,
       status = CASE WHEN $19 THEN 'PUBLISHED' ELSE marketplace_listings.status END,
       approved_by = CASE WHEN $19 THEN 'curation:agora' ELSE marketplace_listings.approved_by END,
       approved_at = CASE WHEN $19 THEN NOW() ELSE marketplace_listings.approved_at END,
       version = marketplace_listings.version + 1,
       updated_at = NOW()
     RETURNING id, slug, status, version`,
    [
      project.id, String(project.organization_id), slug, slug, title, input.tagline || null, description,
      category, input.iconUrl || null, input.coverUrl || null,
      JSON.stringify(Array.isArray(input.screenshots) ? input.screenshots : []),
      JSON.stringify(platforms), JSON.stringify(links), JSON.stringify(cta),
      listingStatus, ownerEmail ? `tenant:${ownerEmail}` : 'operator:intake',
      publish ? 'curation:agora' : null,
      publish ? new Date() : null,
      publish,
    ],
  );
  if (apply) await client.query('COMMIT');
  else await client.query('ROLLBACK');
  console.log(JSON.stringify({
    apply,
    publish,
    tenant: { slug, projectId: project.id, ownerEmail: ownerEmail ? 'configured' : 'missing' },
    organization: orgRow ? { id: orgRow.id, name: orgName, slug: orgRow.slug } : null,
    listing: listingRes.rows[0],
    portalUrl: `/portal/${slug}/agora`,
    publicUrl: publish ? `/marketplace/${slug}` : null,
  }, null, 2));
} catch (error) {
  await client.query('ROLLBACK');
  console.error('ROLLBACK:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await client.end();
}
