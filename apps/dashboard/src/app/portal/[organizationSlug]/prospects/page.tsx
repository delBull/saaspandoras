import React from 'react';
import { notFound } from 'next/navigation';
import postgres from 'postgres';
import { tryResolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { normalizeOrgSlug } from '@/lib/governance/autonomy';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';
import { pickPortalCopy } from '@/lib/i18n/portal';
import {
  averageQuality,
  ensureOutreachSchema,
  proposalCounts,
  type OutreachCounts,
} from '@/lib/outreach/repo';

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

interface ProspectRow {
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
}

interface StatusCountRow {
  status: string;
  total: number;
}
interface DoorCountRow {
  door: string | null;
  total: number;
}
interface ReachRow {
  total: number;
  with_email: number;
}

const STATUS_ORDER = ['NEW', 'APPROVED', 'CONTACTED', 'REJECTED'] as const;

const STATUS_LABEL: Record<string, { es: string; en: string }> = {
  NEW: { es: 'nuevo', en: 'new' },
  APPROVED: { es: 'aprobado', en: 'approved' },
  CONTACTED: { es: 'contactado', en: 'contacted' },
  REJECTED: { es: 'descartado', en: 'discarded' },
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

/** Cifra de la cabecera. Sin dato no se pinta un cero: se pinta `—`. */
function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <p className="text-[10px] font-mono uppercase tracking-wide text-zinc-500">{label}</p>
      <p className="text-sm font-semibold text-zinc-100 mt-1">{value}</p>
      {hint && <p className="text-[10px] font-mono text-zinc-600 mt-0.5">{hint}</p>}
    </div>
  );
}

const fmt = (iso: string, locale: 'es' | 'en' = 'es') =>
  new Date(iso).toLocaleString(locale === 'en' ? 'en-US' : 'es-MX', {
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

  const locale = await resolvePortalLocale(organizationSlug);
  const copy = (es: string, en: string) => pickPortalCopy(locale, es, en);

  const slug = normalizeOrgSlug(organizationSlug);
  // El job se sembró como 'pandoras'; el resolver puede devolver otro slug.
  // Se prueban ambas formas, sin inventar valores adicionales.
  const orgCandidates = Array.from(new Set([slug, `org_${slug}`]));

  const db = sqlClient();
  let prospects: ProspectRow[] = [];
  let counts: StatusCountRow[] = [];
  let doorCounts: DoorCountRow[] = [];
  let reach: ReachRow | null = null;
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

    doorCounts = await db<DoorCountRow[]>`
      select nullif(door, '') as door, count(*)::int as total
      from nexus_prospects
      where canonical_org_id in ${db(orgCandidates)}
      group by 1
      order by 2 desc
    `;

    const [reachRow] = await db<ReachRow[]>`
      select count(*)::int as total,
             count(*) filter (where email is not null and email <> '')::int as with_email
      from nexus_prospects
      where canonical_org_id in ${db(orgCandidates)}
    `;
    reach = reachRow ?? null;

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

  /**
   * Alcance del contacto: propuestas creadas, aprobadas y enviadas.
   *
   * Se lee aparte del bloque anterior porque es otra tabla (`outreach_proposals`)
   * y su fallo no debe tumbar la bandeja de prospectos. Si falla o la tabla no
   * existe, los contadores se muestran como `—`: nunca se pintan ceros que
   * parezcan «no hay nada» cuando en realidad no se pudo leer.
   */
  let outreach: OutreachCounts | null = null;
  let quality: number | null = null;
  let outreachError: string | null = null;
  try {
    await ensureOutreachSchema();
    outreach = await proposalCounts(orgCandidates);
    quality = await averageQuality(orgCandidates);
  } catch (err) {
    outreachError = err instanceof Error ? err.message : 'error';
  }

  const countByStatus = new Map<string, number>();
  for (const row of counts) countByStatus.set(row.status, Number(row.total));
  const total = prospects.length;
  const statusLabel = (status: string) => {
    const label = STATUS_LABEL[status];
    return label ? copy(label.es, label.en) : status;
  };

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-black text-white tracking-tight">{copy('Prospectos', 'Prospects')}</h1>
        <p className="text-sm text-zinc-400 mt-2">
          {copy(
            `Bandeja de ${portalCtx.organization.name}. Sólo lectura desde aquí: la propuesta de primer contacto se prepara sola y la aprueba el operador en`,
            `Inbox for ${portalCtx.organization.name}. Read-only from here: the first-contact proposal is prepared automatically and approved by the operator in`,
          )}{' '}
          <span className="font-mono text-zinc-300">/admin/outreach</span>.{' '}
          {copy(
            'Esta pantalla no envía nada ni cambia estados.',
            'This screen sends nothing and changes no statuses.',
          )}
        </p>
        <p className="text-[11px] font-mono text-zinc-600 mt-1">
          org: {slug}
          {orgCandidates.length > 1 ? ` · ${copy('también', 'also')} org_${slug}` : ''} · {total}{' '}
          {copy('de 100 máximo', 'of 100 max')}
        </p>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-xs font-mono text-rose-200 whitespace-pre-wrap">
          {error}
        </div>
      )}

      {!error && otherOrgTotal > 0 && (
        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/10 p-4 text-xs text-amber-100">
          {copy(
            `Hay ${otherOrgTotal} prospecto(s) en la base registrados bajo otra organización. No se muestran aquí: el portal sólo expone el scope de ${slug}.`,
            `There are ${otherOrgTotal} prospect(s) in the database registered under another organization. They are not shown here: the portal only exposes the scope of ${slug}.`,
          )}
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
              {statusLabel(status)} · {countByStatus.get(status) ?? 0}
            </span>
          ))}
        </div>
      )}

      {!error && (
        <section className="rounded-3xl border border-white/10 bg-white/[0.02] p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Stat label={copy('prospectos', 'prospects')} value={reach ? String(reach.total) : String(total)} />
            <Stat label={copy('con correo', 'with email')} value={reach ? String(reach.with_email) : '—'} />
            <Stat
              label={copy('calidad media', 'average quality')}
              value={quality === null ? '—' : String(Math.round(quality))}
              hint={copy('propuestas 0–100', 'proposals 0–100')}
            />
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wide text-zinc-500">{copy('contacto', 'outreach')}</p>
              <p className="text-sm font-semibold text-zinc-100 mt-1">
                {outreach
                  ? copy(
                      `${outreach.sent} enviados · ${outreach.approved} aprobados · ${outreach.draft} pendientes`,
                      `${outreach.sent} sent · ${outreach.approved} approved · ${outreach.draft} pending`,
                    )
                  : '—'}
              </p>
              {outreach && outreach.failed > 0 && (
                <p className="text-[10px] font-mono text-rose-300 mt-0.5">
                  {copy(
                    `${outreach.failed} fallidos · revisar antes de reintentar`,
                    `${outreach.failed} failed · review before retrying`,
                  )}
                </p>
              )}
            </div>
          </div>

          <div>
            <p className="text-[10px] font-mono uppercase tracking-wide text-zinc-500 mb-2">
              {copy('por puerta', 'by door')}
            </p>
            <div className="flex flex-wrap gap-2">
              {doorCounts.length === 0 && <span className="text-xs text-zinc-500">—</span>}
              {doorCounts.map((row) => (
                <span
                  key={row.door ?? 'sin-puerta'}
                  className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
                    row.door
                      ? 'border-amber-500/20 bg-amber-500/10 text-amber-200'
                      : 'border-white/10 bg-white/[0.04] text-zinc-500'
                  }`}
                >
                  {row.door ?? copy('sin puerta', 'no door')} · {Number(row.total)}
                </span>
              ))}
            </div>
          </div>

          {outreachError && (
            <p className="text-[11px] font-mono text-rose-300">
              {copy('propuestas no legibles:', 'unreadable proposals:')} {outreachError}
            </p>
          )}

          <p className="text-[10px] font-mono text-zinc-600">
            {copy(
              'La propuesta se prepara sola; aprobar y enviar es un clic humano en',
              'The proposal is prepared automatically; approving and sending is a human click in',
            )}{' '}
            <span className="text-zinc-500">/admin/outreach</span>.{' '}
            {copy(
              'Un mensaje por prospecto, sin seguimiento automático.',
              'One message per prospect, no automatic follow-up.',
            )}
          </p>
        </section>
      )}

      <div className="rounded-3xl border border-white/10 bg-white/[0.02] overflow-hidden">
        {!error && prospects.length === 0 && (
          <p className="p-6 text-sm text-zinc-500">
            {copy(
              'Sin prospectos registrados para esta organización.',
              'No prospects registered for this organization.',
            )}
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
                    {row.role ?? copy('cargo no publicado', 'role not published')}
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
                    {statusLabel(row.status)}
                  </span>
                  <p className="text-[10px] font-mono text-zinc-600 mt-1">
                    {copy('confianza', 'confidence')} {row.confidence}
                  </p>
                </div>

                <div className="lg:text-right">
                  <p className="text-[10px] font-mono text-zinc-600">{fmt(row.created_at, locale)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="text-[10px] font-mono text-zinc-600">
        {copy(
          'Orden: más reciente primero · límite 100 · la confianza la calcula el runner, no esta pantalla.',
          'Order: most recent first · limit 100 · confidence is calculated by the runner, not this screen.',
        )}
      </p>
    </div>
  );
}
