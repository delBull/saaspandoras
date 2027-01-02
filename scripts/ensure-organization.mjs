#!/usr/bin/env node
/**
 * Crea/actualiza una organización (capa estilo Stripe) y le asocia tenants
 * (`projects`) y miembros por email. Idempotente; dry-run por defecto.
 *
 * Uso:
 *   node --env-file=apps/dashboard/.env.production scripts/ensure-organization.mjs \
 *     --name="delBull" --slug=delbull --owner-email=marco.munoz9@gmail.com \
 *     --projects=snarai,forge-os,rabbitty,ark [--apply]
 */
import pg from 'pg';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
function flag(name) {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : '';
}
const name = flag('name').trim();
const requestedSlug = flag('slug').trim().toLowerCase() || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const ownerEmail = flag('owner-email').trim().toLowerCase();
const projectSlugs = flag('projects').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
if (!name || !requestedSlug || !ownerEmail || projectSlugs.length === 0) {
  console.error('Faltan --name, --owner-email o --projects');
  process.exit(1);
}
const rawUrl = process.env.DATABASE_URL;
if (!rawUrl) {
  console.error('Falta DATABASE_URL');
  process.exit(1);
}

const client = new pg.Client({ connectionString: rawUrl.replace(/\\n/g, '').trim(), ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  await client.query('BEGIN');
  // Slug único: reutiliza si es la misma organización; si está tomado por otra, sufija -2, -3...
  let slug = requestedSlug;
  let org = null;
  for (let i = 1; i <= 20; i++) {
    const candidate = i === 1 ? requestedSlug : `${requestedSlug}-${i}`;
    const found = await client.query(`SELECT id, name, slug FROM organizations WHERE slug = $1 LIMIT 1`, [candidate]);
    if (found.rows[0]) {
      if (found.rows[0].name.toLowerCase() === name.toLowerCase()) {
        org = found.rows[0];
        slug = found.rows[0].slug;
        break;
      }
      continue;
    }
    const inserted = await client.query(
      `INSERT INTO organizations (name, slug, owner_email, updated_at) VALUES ($1, $2, $3, NOW()) RETURNING id, name, slug`,
      [name, candidate, ownerEmail],
    );
    org = inserted.rows[0];
    slug = org.slug;
    break;
  }
  if (!org) throw new Error('No se pudo resolver un slug único para la organización');
  if (apply) {
    await client.query(`UPDATE organizations SET name = $2, owner_email = $3, updated_at = NOW() WHERE id = $1`, [org.id, name, ownerEmail]);
    await client.query(
      `INSERT INTO organization_members (organization_id, email, role, status, updated_at)
       VALUES ($1, $2, 'owner', 'ACTIVE', NOW())
       ON CONFLICT (organization_id, email) DO UPDATE SET role = 'owner', status = 'ACTIVE', updated_at = NOW()`,
      [org.id, ownerEmail],
    );
  }
  const linked = [];
  for (const projectSlug of projectSlugs) {
    const pr = await client.query(`SELECT id, slug, title FROM projects WHERE slug = $1 AND is_deleted = false LIMIT 1`, [projectSlug]);
    const project = pr.rows[0];
    if (!project) {
      linked.push({ slug: projectSlug, status: 'PROJECT_NOT_FOUND' });
      continue;
    }
    if (apply) {
      await client.query(
        `INSERT INTO organization_projects (organization_id, project_id) VALUES ($1, $2)
         ON CONFLICT (organization_id, project_id) DO NOTHING`,
        [org.id, project.id],
      );
      await client.query(`UPDATE projects SET applicant_email = $2, updated_at = NOW() WHERE id = $1`, [project.id, ownerEmail]);
      const products = await client.query(
        `SELECT id, config, runtime_manifest FROM installed_products WHERE project_id = $1`,
        [project.id],
      );
      for (const product of products.rows) {
        const config = product.config && typeof product.config === 'object' ? product.config : {};
        const manifest = product.runtime_manifest && typeof product.runtime_manifest === 'object' ? product.runtime_manifest : {};
        await client.query(
          `UPDATE installed_products SET config = $2::jsonb, runtime_manifest = $3::jsonb, updated_at = NOW() WHERE id = $1`,
          [
            product.id,
            JSON.stringify({ ...config, email: ownerEmail, companyName: project.title }),
            JSON.stringify({ ...manifest, context: { ...(manifest.context || {}), adminEmail: ownerEmail } }),
          ],
        );
      }
    }
    linked.push({ slug: project.slug, projectId: project.id, status: apply ? 'LINKED' : 'DRY_RUN' });
  }
  if (apply) await client.query('COMMIT');
  else await client.query('ROLLBACK');
  console.log(JSON.stringify({ apply, organization: { id: org.id, name, slug, ownerEmail }, projects: linked }, null, 2));
} catch (error) {
  await client.query('ROLLBACK');
  console.error('ERROR:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await client.end();
}
