import React from 'react';
import { getNexusAuthContext } from '@saasfly/shared';
import { AdminAccessGate } from '../AdminAccessGate';
import { ensureXPosts } from '@/lib/content/x-publisher';
import { normalizeOrgSlug } from '@/lib/governance/autonomy';
import { ContentRunwayPanel } from '@/components/content/ContentRunwayPanel';
import ContentApprovalClient, { type ContentItem } from './ContentApprovalClient';

export const dynamic = 'force-dynamic';

/**
 * /admin/content — aprobación por lote.
 *
 * La regla es que nada se publica sin aprobación humana; eso no obliga a aprobar
 * de una en una. Aquí se ve el lote de los próximos días y se aprueba completo:
 * el cron publica a su hora sin que nadie esté delante.
 */

async function loadItems(org: string): Promise<{ ig: ContentItem[]; x: ContentItem[]; error: string | null }> {
  const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) return { ig: [], x: [], error: 'NOT_CONFIGURED: falta CONTENT_DATABASE_URL' };

  const postgres = (await import('postgres')).default;
  const sql = postgres(url, { ssl: 'require', max: 2, idle_timeout: 15 });

  try {
    const igRows = await sql<Array<{
      id: string;
      series: string;
      title: string;
      kind: string;
      scheduled_at: string;
      approved: boolean;
      approved_by: string | null;
    }>>`
      select id, series, title, kind, scheduled_at, approved, approved_by
      from content_publications
      where canonical_org_id = ${org} and status = 'pending'
      order by scheduled_at
      limit 300
    `;

    await ensureXPosts();
    const xRows = await sql<Array<{
      id: string;
      series: string;
      text: string;
      format: string;
      scheduled_at: string;
      approved: boolean;
      approved_by: string | null;
    }>>`
      select id, series, text, format, scheduled_at, approved, approved_by
      from x_posts
      where canonical_org_id = ${org} and status = 'pending'
      order by scheduled_at
      limit 300
    `;

    return {
      ig: igRows.map((row) => ({
        id: row.id,
        series: row.series,
        label: row.title,
        kind: row.kind,
        scheduledAt: new Date(row.scheduled_at).toISOString(),
        approved: row.approved,
        approvedBy: row.approved_by,
      })),
      x: xRows.map((row) => ({
        id: row.id,
        series: row.series,
        label: row.text.split('\n')[0]?.slice(0, 120) ?? row.series,
        kind: row.format,
        scheduledAt: new Date(row.scheduled_at).toISOString(),
        approved: row.approved,
        approvedBy: row.approved_by,
      })),
      error: null,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[admin/content]', message);
    return { ig: [], x: [], error: message };
  } finally {
    await sql.end({ timeout: 5 });
  }
}

export default async function AdminContentPage({
  searchParams,
}: {
  searchParams: Promise<{ org?: string }>;
}) {
  const headers = await import('next/headers').then((m) => m.headers());
  const auth = await getNexusAuthContext(headers);

  if (!auth.isAuthenticated || !['SUPER_ADMIN', 'ADMIN', 'ADMIN_OPERATIONS'].includes(String(auth.role))) {
    return (
      <AdminAccessGate
        reason={
          auth.isAuthenticated
            ? `Tu rol '${auth.role}' no puede aprobar contenido.`
            : 'Se requiere sesión de administrador.'
        }
      />
    );
  }

  const params = await searchParams;
  // El contenido de S'Narai vive hoy bajo `canonical_org_id = 'pandoras'`
  // (así lo sembró el estudio). Hasta que se migre a `snarai`, el default es
  // `pandoras`; de lo contrario la bandeja aparecería vacía.
  const org = normalizeOrgSlug(params.org ?? 'pandoras');
  const { ig, x, error } = await loadItems(org);
  const pendingWithoutApproval = [...ig, ...x].filter((item) => !item.approved).length;

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Aprobación de contenido</h1>
        <p className="text-zinc-400 text-sm mt-1">
          {org.toUpperCase()} · {ig.length} piezas en Instagram, {x.length} en X ·{' '}
          <span className={pendingWithoutApproval ? 'text-amber-300' : 'text-emerald-300'}>
            {pendingWithoutApproval} sin aprobar
          </span>
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <a
            href="/admin/marketing/funnel"
            className="rounded-lg border border-[#C5A059]/30 bg-[#C5A059]/10 px-3 py-1.5 text-[#E4C88A] hover:bg-[#C5A059]/20"
          >
            Ver embudo y medición (IG → landing → captura) →
          </a>
        </div>
      </div>

      <ContentRunwayPanel org={org} variant="admin" />

      {error && (
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-xs font-mono text-rose-200">
          {error}
        </div>
      )}

      <ContentApprovalClient org={org} ig={ig} x={x} />
    </div>
  );
}
