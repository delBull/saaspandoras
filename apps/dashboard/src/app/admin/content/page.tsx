import React from 'react';
import Link from 'next/link';
import { getNexusAuthContext } from '@saasfly/shared';
import { AdminAccessGate } from '../AdminAccessGate';
import { ensureXPosts } from '@/lib/content/x-publisher';
import { normalizeOrgSlug } from '@/lib/governance/autonomy';
import { ContentRunwayPanel } from '@/components/content/ContentRunwayPanel';
import { listHubOrgs } from '@/lib/content/hub';
import ContentApprovalClient, { type ContentItem } from './ContentApprovalClient';

export const dynamic = 'force-dynamic';

/**
 * /admin/content — contenido de Pandora's + supervisión de tenants.
 *
 * - `pandoras`: aprobación por lote (Pandora's es el tenant umbrella que opera
 *   el admin de plataforma). Nada se publica sin aprobación humana.
 * - otros tenants: **sólo lectura**. Su contenido se aprueba en el portal del
 *   tenant (`/portal/<slug>/calendar`); aquí únicamente se supervisa el estado
 *   y se enlaza a su portal.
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
  // Default Pandora's (tenant umbrella). Otros tenants se consultan sólo para
  // supervisión; su aprobación vive en el portal del tenant.
  const org = normalizeOrgSlug(params.org ?? 'pandoras');
  const orgs = await listHubOrgs();
  const canApprove = org === 'pandoras';
  const portalBase = (process.env.NEXT_PUBLIC_APP_URL || 'https://dash.pandoras.finance').replace(/\/+$/, '');
  const { ig, x, error } = await loadItems(org);
  const pendingWithoutApproval = [...ig, ...x].filter((item) => !item.approved).length;

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
          {canApprove ? "Aprobación de contenido · Pandora's" : 'Supervisión de contenido (solo lectura)'}
        </h1>
        <p className="text-zinc-400 text-sm mt-1">
          {org.toUpperCase()} · {ig.length} piezas en Instagram, {x.length} en X ·{' '}
          <span className={pendingWithoutApproval ? 'text-amber-300' : 'text-emerald-300'}>
            {pendingWithoutApproval} sin aprobar
          </span>
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          {orgs.length > 0 ? (
            orgs.map((item) => (
              <Link
                key={item.slug}
                href={`/admin/content?org=${encodeURIComponent(item.slug)}`}
                className={`rounded-lg border px-3 py-1.5 ${
                  org === item.slug
                    ? 'border-[#C5A059]/40 bg-[#C5A059]/10 text-[#E4C88A]'
                    : 'border-white/10 text-zinc-300 hover:bg-white/5'
                }`}
              >
                {item.title}
                {item.status && item.status !== 'live' ? (
                  <span className="ml-1 font-mono text-[10px] uppercase text-zinc-500">{item.status}</span>
                ) : null}
              </Link>
            ))
          ) : (
            <span className="text-zinc-500">No se pudo listar organizaciones.</span>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <Link
            href="/admin/marketing/funnel"
            className="rounded-lg border border-[#C5A059]/30 bg-[#C5A059]/10 px-3 py-1.5 text-[#E4C88A] hover:bg-[#C5A059]/20"
          >
            Ver embudo y medición (IG → landing → captura) →
          </Link>
        </div>
      </div>

      <ContentRunwayPanel org={org} variant="admin" />

      {error && (
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-xs font-mono text-rose-200">
          {error}
        </div>
      )}

      {!error && canApprove && <ContentApprovalClient org={org} ig={ig} x={x} />}

      {!error && !canApprove && (
        <section className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.02] p-5">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-white">Solo lectura · el tenant aprueba en su portal</h2>
            <p className="text-xs leading-relaxed text-zinc-400">
              El admin de plataforma no aprueba el contenido interno de otros tenants. Esta vista
              sirve para supervisar el estado; la aprobación se hace en el portal del tenant.
            </p>
            <a
              href={`${portalBase}/portal/${encodeURIComponent(org)}/calendar`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-xs text-[#E4C88A] hover:underline"
            >
              Abrir Content Hub del tenant ({org}) →
            </a>
          </div>

          {ig.length === 0 && x.length === 0 ? (
            <p className="text-xs text-zinc-500">No hay piezas pendientes en esta organización.</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Instagram · {ig.length}
                </p>
                <ul className="space-y-2 text-xs">
                  {ig.map((item) => (
                    <li key={item.id} className="rounded-xl border border-white/5 bg-black/20 p-3">
                      <p className="text-white">{item.label}</p>
                      <p className="mt-1 font-mono text-[10px] uppercase text-zinc-500">
                        {new Date(item.scheduledAt).toLocaleString('es-MX', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                          timeZone: 'America/Mexico_City',
                        })}{' '}
                        · {item.kind} · {item.approved ? 'aprobada' : 'sin aprobar'}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  X · {x.length}
                </p>
                <ul className="space-y-2 text-xs">
                  {x.map((item) => (
                    <li key={item.id} className="rounded-xl border border-white/5 bg-black/20 p-3">
                      <p className="text-white">{item.label}</p>
                      <p className="mt-1 font-mono text-[10px] uppercase text-zinc-500">
                        {new Date(item.scheduledAt).toLocaleString('es-MX', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                          timeZone: 'America/Mexico_City',
                        })}{' '}
                        · {item.kind} · {item.approved ? 'aprobada' : 'sin aprobar'}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
