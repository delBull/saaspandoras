#!/usr/bin/env node
/**
 * Backfill: asegura que los proyectos/tenants actuales tengan una organización
 * ("My Org" por defecto) y queden vinculados. Idempotente; dry-run por defecto.
 *
 * Uso:
 *   node --env-file=apps/dashboard/.env.production scripts/ensure-project-organizations.mjs [--apply] [--projects=slug1,slug2]
 * Sin --projects procesa todos los proyectos no borrados, excluyendo reservados/demo/workspace/pandoras.
 */
import pg from 'pg';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const projectsArg = args.find((a) => a.startsWith('--projects='));
const onlySlugs = projectsArg ? projectsArg.slice('--projects='.length).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean) : null;
const rawUrl = process.env.DATABASE_URL;
if (!rawUrl) { console.error('Falta DATABASE_URL'); process.exit(1); }

const SKIP = new Set(['pandoras']);
const isReserved = (slug) => SKIP.has(slug) || /(^|[-_.])(demo|test|sandbox|staging)([-_.]|$)/i.test(slug) || slug.startsWith('workspace-');

const client = new pg.Client({ connectionString: rawUrl.replace(/\\n/g, '').trim(), ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  await client.query('BEGIN');
  const rows = await client.query(
    `SELECT pr.id, pr.slug, pr.title, pr.applicant_email
     FROM projects pr
     LEFT JOIN organization_projects op ON op.project_id = pr.id
     WHERE pr.is_deleted = false AND op.project_id IS NULL
     ORDER BY pr.id`,
  );
  const summary = [];
  for (const project of rows.rows) {
    if (onlySlugs && !onlySlugs.includes(project.slug)) continue;
    if (!onlySlugs && isReserved(project.slug)) {
      summary.push({ slug: project.slug, projectId: project.id, status: 'SKIPPED_RESERVED' });
      continue;
    }
    let orgRow = null;
    for (let i = 1; i <= 50; i++) {
      const candidate = i === 1 ? 'my-org' : `my-org-${i}`;
      const found = await client.query(`SELECT id, name, slug FROM organizations WHERE slug = $1 LIMIT 1`, [candidate]);
      if (found.rows[0]) continue;
      if (!apply) {
        orgRow = { id: null, name: 'My Org', slug: candidate };
      } else {
        const created = await client.query(
          `INSERT INTO organizations (name, slug, owner_email, updated_at) VALUES ('My Org', $1, $2, NOW()) RETURNING id, name, slug`,
          [candidate, project.applicant_email || null],
        );
        orgRow = created.rows[0];
      }
      break;
    }
    if (!orgRow) { summary.push({ slug: project.slug, status: 'NO_SLUG_AVAILABLE' }); continue; }
    if (apply) {
      await client.query(`INSERT INTO organization_projects (organization_id, project_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [orgRow.id, project.id]);
      if (project.applicant_email) {
        await client.query(
          `INSERT INTO organization_members (organization_id, email, role, status, updated_at)
           VALUES ($1, $2, 'owner', 'ACTIVE', NOW())
           ON CONFLICT (organization_id, email) DO UPDATE SET role = 'owner', status = 'ACTIVE', updated_at = NOW()`,
          [orgRow.id, project.applicant_email.trim().toLowerCase()],
        );
      }
    }
    summary.push({ slug: project.slug, projectId: project.id, organization: orgRow.slug, status: apply ? 'LINKED' : 'DRY_RUN' });
  }
  if (apply) await client.query('COMMIT'); else await client.query('ROLLBACK');
  console.log(JSON.stringify({ apply, results: summary }, null, 2));
} catch (error) {
  await client.query('ROLLBACK');
  console.error('ERROR:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await client.end();
}
