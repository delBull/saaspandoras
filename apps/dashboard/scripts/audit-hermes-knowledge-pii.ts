/**
 * Auditoría READ-ONLY de seguridad del conocimiento de Hermes.
 *
 * Motivo: `prospect_pablo_coffree` se guardó como PUBLIC con teléfono personal
 * y se servía a leads/terceros. Este script detecta:
 *   1. Filas ACTIVE con clasificación fuera del lattice canónico.
 *   2. Filas PUBLIC con patrones de teléfono (posible PII expuesta a terceros).
 *   3. Filas PUBLIC en dimensiones que deberían ser internas (identity/operational/ecosystem/founder_notes).
 *
 * Uso:
 *   bun apps/dashboard/scripts/audit-hermes-knowledge-pii.ts
 *   bun apps/dashboard/scripts/audit-hermes-knowledge-pii.ts --json
 *
 * Exit code 1 si hay hallazgos (útil en predeploy/CI). No imprime contenido completo.
 */
import postgres from 'postgres';

const VALID_CLASSIFICATIONS = ['PUBLIC', 'TENANT_RESTRICTED', 'INTERNAL_OPERATIONAL', 'CONFIDENTIAL', 'SECRET'];
const INTERNAL_ONLY_DIMENSIONS = ['identity', 'operational', 'ecosystem', 'founder_notes', 'capabilities', 'hermes_core', 'legal_holding', 'corporate_constitution'];
const PHONE_PATTERN = /\+?\d[\d\s().-]{8,}\d/;

async function main() {
  const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) {
    console.error('NOT_CONFIGURED: falta DATABASE_URL');
    process.exit(2);
  }
  const sql = postgres(url, { ssl: 'require', max: 1, idle_timeout: 10, onnotice: () => undefined });
  try {
    const rows = await sql<Array<{ organization_id: string; dimension: string; key: string; classification: string | null; content: string | null }>>`
      select organization_id, dimension, key, classification, content
        from hermes_knowledge
       where status = 'ACTIVE'
       order by organization_id, dimension, key
    `;

    const findings: Array<{ organizationId: string; key: string; dimension: string; issue: string }> = [];
    for (const row of rows) {
      const classification = String(row.classification ?? '').toUpperCase();
      if (!VALID_CLASSIFICATIONS.includes(classification)) {
        findings.push({ organizationId: row.organization_id, key: row.key, dimension: row.dimension, issue: `INVALID_CLASSIFICATION:${classification || 'NULL'}` });
        continue;
      }
      if (classification === 'PUBLIC') {
        if (PHONE_PATTERN.test(row.content ?? '')) {
          findings.push({ organizationId: row.organization_id, key: row.key, dimension: row.dimension, issue: 'PUBLIC_WITH_PHONE_PATTERN' });
        }
        if (INTERNAL_ONLY_DIMENSIONS.includes(row.dimension)) {
          findings.push({ organizationId: row.organization_id, key: row.key, dimension: row.dimension, issue: 'PUBLIC_IN_INTERNAL_DIMENSION' });
        }
      }
    }

    if (process.argv.includes('--json')) {
      console.log(JSON.stringify({ checked: rows.length, findings }, null, 2));
    } else {
      console.log(`Hermes knowledge audit: ${rows.length} filas ACTIVE revisadas, ${findings.length} hallazgos.`);
      for (const f of findings) {
        console.log(`- [${f.issue}] ${f.organizationId}/${f.dimension}/${f.key}`);
      }
    }
    if (findings.length > 0) process.exit(1);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((err) => {
  console.error('[audit-hermes-knowledge-pii] error:', err instanceof Error ? err.message : err);
  process.exit(2);
});
