import React from 'react';
import { notFound } from 'next/navigation';
import postgres from 'postgres';
import { tryResolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { normalizeOrgSlug } from '@/lib/governance/autonomy';

export const dynamic = 'force-dynamic';

/**
 * Prospectos del tenant (bandeja de prospección).
 *
 * Sólo lectura: la aprobación la hace el operador; esta pantalla presenta el
 * resultado del runner y enlaza a la fuente. No concede permiso, no cambia
 * estado y no dispara corridas.
 *
 * Aislamiento: se consulta `canonical_org_id` con el slug normalizado y con su
 * variante `org_<slug>` (ambas formas existen en la base según el origen del
 * job). Nunca se amplía el filtro para "hacer aparecer" filas.
 */

type ProspectRow = {
  id: string;
  company: string | null;
  person_name: string | null;
  role: string | null;
  door: string | null;
  confidence: number;
  source_type: string;
  source_url: string;
  status: string;
  created_at: string;
};

type StatusCountRow = { status: string; total: number };

const STATUS_ORDER = ['NEW', 'APPROVED', 'CONTACTED', 'REJECTED'] as const;

const STATUS_LABEL: Record<string, string> = {
  NEW: 'nuevo',
  APPROVED: 'aprobado',
  CONTACTED: 'contactado',
  REJECTED: 'descartado',
};

const STATUS_TONE: Record<string, string> = {
  NEW: 'border-white/10 bg-white/[0.04] text-zinc-300',
  APPROVED: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-200',
  CONTACTED: 'border-sky-500/20 bg-sky-500/10 text-sky-200',
  REJECTED: 'border-rose-500/20 bg-rose-500/10 text-rose-200',
};

function sqlClient() {
  const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) throw new Error('NOT_CONFIGURED: falta DATABASE_URL');
  return postgres(url, { ssl: 'require', max: 1, idle_timeout: 10 });
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Mexico_City',
  });

export default async function ProspectsPage({
  params,
}: {
  params: Promise<{ organizationSlug: string }>;
}) {
  const { organizationSlug } = await params;
  const portalCtx = await tryResolvePortalContext(organizationSlug);
  if (!portalCtx) notFound();

  const slug = normalizeOrgSlug(organizationSlug);
  // El job se sembró como 'pandoras'; el resolver puede devolver otro slug.
  // Se prueban ambas formas, sin inventar valores adicionales.
  const orgCandidates = Array.from(new Set([slug, `org_${slug}`]));

  const db = sqlClient();
  let prospects: ProspectRow[] = [];
  let counts: StatusCountRow[] = [];
  let otherOrgTotal = 0;
  let error: string | null = null;

  try {
    prospects = await db<ProspectRow[]>`
      select id,
             company,
             person_name,
             role,
             door,
             confidence,
             source_type,
             source_url,
             status,
             created_at
      from nexus_prospects
      where canonical_org_id in ${db(orgCandidates)}
      order by created_at desc
      limit 100
    `;

    counts = await db<StatusCountRow[]>`
      select status, count(*)::int as total
      from nexus_prospects
      where canonical_org_id in ${db(orgCandidates)}
      group by 1
    `;

    if (prospects.length === 0) {
      // Diagnóstico honesto: ¿la tabla tiene filas bajo OTRA organización?
      // Se informa el total, no los identificadores de otros tenants.
      const [other] = await db<{ total: number }[]>`
        select count(*)::int as total
        from nexus_prospects
        where canonical_org_id not in ${db(orgCandidates)}
      `;
      otherOrgTotal = Number(other?.total ?? 0);
    }
  } catch (err) {
    error = err instanceof Error ? err.message : 'error';
  } finally {
    await db.end({ timeout: 5 });
  }

  const countByStatus = new Map<string, number>();
  for (const row of counts) countByStatus.set(row.status, Number(row.total));
  const total = prospects.length;

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-black text-white tracking-tight">Prospectos</h1>
        <p className="text-sm text-zinc-400 mt-2">
          Bandeja de {portalCtx.organization.name}. Sólo lectura: la aprobación la hace el operador
          sobre cada prospecto. Esta pantalla no envía nada ni cambia estados.
        </p>
        <p className="text-[11px] font-mono text-zinc-600 mt-1">
          org: {slug}
          {orgCandidates.length > 1 ? ` · también org_${slug}` : ''} · {total} de 100 máximo
        </p>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-xs font-mono text-rose-200 whitespace-pre-wrap">
          {error}
        </div>
      )}

      {!error && otherOrgTotal > 0 && (
        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/10 p-4 text-xs text-amber-100">
          Hay {otherOrgTotal} prospecto(s) en la base registrados bajo otra organización. No se
          muestran aquí: el portal sólo expone el scope de {slug}.
        </div>
      )}

      {!error && (
        <div className="flex flex-wrap gap-2">
          {STATUS_ORDER.map((status) => (
            <span
              key={status}
              className={`rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wide ${
                STATUS_TONE[status] ?? 'border-white/10 bg-white/[0.04] text-zinc-300'
              }`}
            >
              {STATUS_LABEL[status] ?? status} · {countByStatus.get(status) ?? 0}
            </span>
          ))}
        </div>
      )}

      <div className="rounded-3xl border border-white/10 bg-white/[0.02] overflow-hidden">
        {!error && prospects.length === 0 && (
          <p className="p-6 text-sm text-zinc-500">
            Sin prospectos registrados para esta organización.
          </p>
        )}

        {prospects.length > 0 && (
          <div className="divide-y divide-white/5">
            {prospects.map((row) => (
              <div key={row.id} className="p-4 grid grid-cols-1 lg:grid-cols-[1fr_160px_120px] gap-3">
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-white truncate">
                      {row.company ?? '—'}
                    </span>
                    {row.door && (
                      <span className="text-[9px] font-mono uppercase text-amber-300/80">
                        {row.door}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-300 mt-1">
                    {row.person_name ?? '—'}
                    <span className="text-zinc-600"> · </span>
                    {row.role ?? 'cargo no publicado'}
                  </p>
                  <p className="text-[10px] font-mono text-zinc-600 mt-1 truncate">
                    <span className="uppercase text-zinc-500">{row.source_type}</span>
                    {' · '}
                    <a
                      href={row.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline decoration-zinc-700 hover:text-zinc-300 break-all"
                    >
                      {row.source_url}
                    </a>
                  </p>
                </div>

                <div className="lg:text-right">
                  <span
                    className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                      STATUS_TONE[row.status] ?? 'border-white/10 bg-white/[0.04] text-zinc-300'
                    }`}
                  >
                    {STATUS_LABEL[row.status] ?? row.status}
                  </span>
                  <p className="text-[10px] font-mono text-zinc-600 mt-1">
                    confianza {row.confidence}
                  </p>
                </div>

                <div className="lg:text-right">
                  <p className="text-[10px] font-mono text-zinc-600">{fmt(row.created_at)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="text-[10px] font-mono text-zinc-600">
        Orden: más reciente primero · límite 100 · la confianza la calcula el runner, no esta
        pantalla.
      </p>
    </div>
  );
}
