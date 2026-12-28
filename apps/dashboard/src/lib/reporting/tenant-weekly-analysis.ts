import postgres from 'postgres';
import { summarizeScopedMetrics, type ScopedMetricRow } from '@/lib/content/metric-scope';
import { collectFunnelReport } from '@/lib/marketing/funnel';
import { buildRecommendations } from '@/lib/growth/decisions';

/**
 * Análisis semanal determinista por tenant (base del resumen que Hermes muestra
 * en el portal). No usa LLM ni inventa métricas: cada bloque sale de las tablas
 * del tenant y los campos vacíos viajan como `null`/`UNAVAILABLE`.
 *
 * La organización llega ya resuelta desde `resolvePortalContext`; este módulo
 * no acepta slugs de usuario sin autorización y no cruza tenants.
 */
function sql() {
  const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) throw new Error('NOT_CONFIGURED: falta DATABASE_URL');
  const isLocal = /localhost|127\.0\.0\.1/.test(url);
  return postgres(url, {
    ssl: isLocal ? false : 'require',
    max: 1,
    idle_timeout: 15,
    onnotice: () => undefined,
  });
}

export interface WeeklyChannelCounts {
  published: number;
  scheduled: number;
  failed: number;
  pendingApproval: number;
}

export interface WeeklyMetric {
  pieces: number;
  totals: Record<string, number | null>;
  coverage: Record<string, number>;
}

export interface WeeklyRecommendation {
  level: string;
  text: string;
  action: string;
}

export interface TenantWeeklyAnalysis {
  orgId: string;
  generatedAt: string;
  windowDays: number;
  channels: {
    instagram: WeeklyChannelCounts;
    facebook: WeeklyChannelCounts;
    x: WeeklyChannelCounts;
  };
  metrics: {
    instagram: WeeklyMetric;
    facebook: WeeklyMetric;
    x: WeeklyMetric;
  };
  funnel: {
    available: boolean;
    dmSent: number | null;
    landingSessions: number | null;
    formSessions: number | null;
    note?: string;
  };
  leads: { total: number; withSource: number; withoutSource: number };
  email: { consents: number; sent: number } | null;
  seo: {
    runKey: string;
    pagesOk: number;
    pagesTotal: number;
    health: number | null;
    criticalIssues: number;
    updatedAt: string;
  } | null;
  approvalsPending: number | null;
  watchlistDue: number | null;
  recommendations: WeeklyRecommendation[];
  links: {
    reports: string;
    funnel: string;
    content: string;
    engagement: string;
  };
}

function parseObject(value: unknown): Record<string, unknown> {
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export async function buildTenantWeeklyAnalysis(
  orgId: string,
  options: { now?: Date; windowDays?: number } = {},
): Promise<TenantWeeklyAnalysis> {
  const org = String(orgId || '').trim().toLowerCase();
  if (!org) throw new Error('VALIDATION_ERROR: organización inválida');
  const windowDays = Math.min(56, Math.max(1, Math.floor(options.windowDays ?? 7)));
  const db = sql();
  const now = options.now ?? new Date();
  const since = new Date(now.getTime() - windowDays * 86_400_000);

  try {
    const emptyCounts = { published: 0, scheduled: 0, failed: 0, pending_approval: 0 };
    const [igCounts = emptyCounts] = await db<Array<{ published: number; scheduled: number; failed: number; pending_approval: number }>>`
      select
        count(*) filter (where status = 'published' and published_at > ${since.toISOString()})::int as published,
        count(*) filter (where status = 'pending' and scheduled_at between now() and now() + (${windowDays} || ' days')::interval)::int as scheduled,
        count(*) filter (where status = 'failed')::int as failed,
        count(*) filter (where status = 'pending' and approved = false)::int as pending_approval
      from content_publications where canonical_org_id = ${org}
    `.catch(() => [emptyCounts]);
    const [fbCounts = emptyCounts] = await db<Array<{ published: number; scheduled: number; failed: number; pending_approval: number }>>`
      select
        count(*) filter (where status = 'published' and updated_at > ${since.toISOString()})::int as published,
        count(*) filter (where status = 'pending' and scheduled_at between now() and now() + (${windowDays} || ' days')::interval)::int as scheduled,
        count(*) filter (where status = 'failed')::int as failed,
        count(*) filter (where status = 'pending' and approved = false)::int as pending_approval
      from facebook_posts where canonical_org_id = ${org}
    `.catch(() => [emptyCounts]);
    const [xCounts = emptyCounts] = await db<Array<{ published: number; scheduled: number; failed: number; pending_approval: number }>>`
      select
        count(*) filter (where status = 'published' and updated_at > ${since.toISOString()})::int as published,
        count(*) filter (where status = 'pending' and scheduled_at between now() and now() + (${windowDays} || ' days')::interval)::int as scheduled,
        count(*) filter (where status = 'failed')::int as failed,
        count(*) filter (where status = 'pending' and approved = false)::int as pending_approval
      from x_posts where canonical_org_id = ${org}
    `.catch(() => [emptyCounts]);

    const igRows = await db<Array<{ publication_id: string; window_hours: number; reach: number | null; saves: number | null; shares: number | null; views: number | null; likes: number | null; comments: number | null }>>`
      select m.publication_id, m.window_hours, m.reach, m.saves, m.shares, m.views, m.likes, m.comments
      from content_metrics m
      join content_publications p on p.id = m.publication_id
      where p.canonical_org_id = ${org} and m.captured_at > ${since.toISOString()}
    `.catch(() => []);
    const igSummary = summarizeScopedMetrics(
      igRows.map<ScopedMetricRow>((row) => ({
        pieceId: row.publication_id,
        windowHours: row.window_hours,
        values: { reach: row.reach, saves: row.saves, shares: row.shares, views: row.views, likes: row.likes, comments: row.comments },
      })),
      ['reach', 'saves', 'shares', 'views', 'likes', 'comments'],
    );

    const fbRows = await db<Array<{ publication_id: string; window_hours: number; views: number | null; likes: number | null; comments: number | null; plays: number | null }>>`
      select m.fb_post_id as publication_id, m.window_hours, m.views, m.likes, m.comments, m.plays
      from fb_metrics m
      join facebook_posts p on p.id = m.fb_post_id
      where p.canonical_org_id = ${org} and m.captured_at > ${since.toISOString()}
    `.catch(() => []);
    const fbSummary = summarizeScopedMetrics(
      fbRows.map<ScopedMetricRow>((row) => ({
        pieceId: row.publication_id,
        windowHours: row.window_hours,
        values: { views: row.views, likes: row.likes, comments: row.comments, plays: row.plays },
      })),
      ['views', 'likes', 'comments', 'plays'],
    );

    const xRows = await db<Array<{ publication_id: string; window_hours: number; impressions: number | null; likes: number | null; replies: number | null; reposts: number | null }>>`
      select m.x_post_id as publication_id, m.window_hours, m.impressions, m.likes, m.replies, m.reposts
      from x_metrics m
      join x_posts p on p.id = m.x_post_id
      where p.canonical_org_id = ${org} and m.captured_at > ${since.toISOString()}
    `.catch(() => []);
    const xSummary = summarizeScopedMetrics(
      xRows.map<ScopedMetricRow>((row) => ({
        pieceId: row.publication_id,
        windowHours: row.window_hours,
        values: { impressions: row.impressions, likes: row.likes, replies: row.replies, reposts: row.reposts },
      })),
      ['impressions', 'likes', 'replies', 'reposts'],
    );

    const [leads = { total: 0, with_source: 0 }] = await db<Array<{ total: number; with_source: number }>>`
      select count(*)::int as total,
             count(*) filter (where l.source is not null and l.source <> '' and l.source <> 'unknown')::int as with_source
      from marketing_leads l
      join projects p on p.id = l.project_id
      where p.slug = ${org} and l.is_deleted = false and l.created_at > ${since.toISOString()}
    `.catch(() => [{ total: 0, with_source: 0 }]);

    const [email = { consents: 0, sent: 0 }] = await db<Array<{ consents: number; sent: number }>>`
      select
        (select count(*) from email_consents where canonical_org_id = ${org} and revoked_at is null)::int as consents,
        (select count(*) from email_sends s join email_consents c on c.id = s.consent_id
          where c.canonical_org_id = ${org} and s.status = 'SENT')::int as sent
    `.catch(() => [{ consents: 0, sent: 0 }]);

    let funnel: TenantWeeklyAnalysis['funnel'] = {
      available: false,
      dmSent: null,
      landingSessions: null,
      formSessions: null,
      note: 'sin datos del embudo todavía',
    };
    try {
      const report = await collectFunnelReport({ org, sinceDays: windowDays });
      const rows = report.rows.filter((row) => row.org === org);
      if (rows.length > 0) {
        funnel = {
          available: true,
          dmSent: rows.reduce((sum, row) => sum + row.dmSent, 0),
          landingSessions: rows.reduce((sum, row) => sum + row.landingSessions, 0),
          formSessions: rows.reduce((sum, row) => sum + row.formSessions, 0),
        };
      } else {
        funnel.note = 'sin eventos del embudo en la ventana';
      }
    } catch (error) {
      funnel.note = error instanceof Error ? error.message : 'UNAVAILABLE';
    }

    const [seoRow] = await db<Array<{ run_key: string; summary: unknown; updated_at: string | Date }>>`
      select run_key, summary, updated_at from seo_visibility_snapshots
      where organization_slug = ${org}
      order by updated_at desc limit 1
    `.catch(() => []);
    const seoSummary = parseObject(seoRow?.summary);
    const seo = seoRow
      ? {
          runKey: String(seoRow.run_key),
          pagesOk: Number(seoSummary.pagesOk ?? 0),
          pagesTotal: Number(seoSummary.pagesTotal ?? 0),
          health: typeof seoSummary.averageHealthScore === 'number' ? seoSummary.averageHealthScore : null,
          criticalIssues: Number(seoSummary.criticalIssues ?? 0),
          updatedAt: new Date(seoRow.updated_at).toISOString(),
        }
      : null;

    const [watchlist] = await db<Array<{ due: number }>>`
      select count(*)::int as due from engagement_watchlist
      where canonical_org_id = ${org} and status = 'active'
        and (last_checked_at is null or last_checked_at < now() - interval '7 days')
    `.catch(() => [{ due: 0 }]);

    const approvalsPending = igCounts.pending_approval + fbCounts.pending_approval + xCounts.pending_approval;

    const recommendations: WeeklyRecommendation[] = buildRecommendations({
      igPublished: igCounts.published,
      igScheduled: igCounts.scheduled,
      igFailed: igCounts.failed,
      xPublished: xCounts.published,
      xScheduled: xCounts.scheduled,
      xFailed: xCounts.failed,
      igReach: igSummary.totals.reach ?? null,
      xImpressions: xSummary.totals.impressions ?? null,
      leadsNew: leads.total,
      leadsWithoutSource: leads.total - leads.with_source,
      emailConsents: email.consents,
      emailSent: email.sent,
      whatsappAwaiting: null,
      whatsappMedianMinutes: null,
      contentWithoutApproval: approvalsPending,
      xRunwayDays: null,
    });
    if (funnel.available && (funnel.dmSent ?? 0) > 0 && (funnel.landingSessions ?? 0) === 0) {
      recommendations.push({
        level: 'alta',
        text: `Se enviaron ${funnel.dmSent} DMs pero ninguna landing registró apertura en la ventana.`,
        action: 'Revisar el copy/enlace del DM y el tracking de la landing en /portal/' + org + '/reportes?tab=embudo.',
      });
    } else if (funnel.available && (funnel.landingSessions ?? 0) > 0 && (funnel.formSessions ?? 0) === 0) {
      recommendations.push({
        level: 'media',
        text: `${funnel.landingSessions} sesiones abrieron la landing y ninguna terminó en captura.`,
        action: 'Revisar el CTA y el formulario en el Content Hub/landing.',
      });
    }
    if (seo && seo.criticalIssues > 0) {
      recommendations.push({
        level: 'alta',
        text: `SEO/AEO/GEO reporta ${seo.criticalIssues} issue(s) crítico(s) en el último snapshot.`,
        action: 'Revisar el reporte SEO en el portal antes de publicar cambios.',
      });
    }

    return {
      orgId: org,
      generatedAt: now.toISOString(),
      windowDays,
      channels: {
        instagram: {
          published: igCounts.published,
          scheduled: igCounts.scheduled,
          failed: igCounts.failed,
          pendingApproval: igCounts.pending_approval,
        },
        facebook: {
          published: fbCounts.published,
          scheduled: fbCounts.scheduled,
          failed: fbCounts.failed,
          pendingApproval: fbCounts.pending_approval,
        },
        x: {
          published: xCounts.published,
          scheduled: xCounts.scheduled,
          failed: xCounts.failed,
          pendingApproval: xCounts.pending_approval,
        },
      },
      metrics: {
        instagram: {
          pieces: igSummary.pieces,
          totals: igSummary.totals,
          coverage: igSummary.coverage,
        },
        facebook: {
          pieces: fbSummary.pieces,
          totals: fbSummary.totals,
          coverage: fbSummary.coverage,
        },
        x: {
          pieces: xSummary.pieces,
          totals: xSummary.totals,
          coverage: xSummary.coverage,
        },
      },
      funnel,
      leads: {
        total: leads.total,
        withSource: leads.with_source,
        withoutSource: leads.total - leads.with_source,
      },
      email: email ? { consents: email.consents, sent: email.sent } : null,
      seo,
      approvalsPending,
      watchlistDue: watchlist?.due ?? 0,
      recommendations,
      links: {
        reports: `/portal/${org}/reportes?tab=analisis`,
        funnel: `/portal/${org}/reportes?tab=embudo`,
        content: `/portal/${org}/calendar`,
        engagement: `/portal/${org}/engagement`,
      },
    };
  } finally {
    await db.end({ timeout: 5 });
  }
}
