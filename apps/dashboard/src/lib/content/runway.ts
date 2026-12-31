import postgres from 'postgres';

/**
 * 📡 Radar de agotamiento de contenido
 *
 * Calcula cuántos días de contenido listo le quedan a cada organización por
 * canal (Instagram, X, blog, newsletter y aprobaciones pendientes) usando las
 * tablas que ya existen. El objetivo es avisar con tiempo para producir antes
 * de quedarse sin publicaciones, no cuando la cola ya está vacía.
 *
 * Costo: un puñado fijo de consultas agregadas (GROUP BY) por corrida, sin
 * recorrer organizaciones en DB, sin LLM y sin APIs externas salvo el envío de
 * la alerta. Pensado para cron 2 veces al día.
 */

export type RunwayLevel = 'ok' | 'warning' | 'critical' | 'unknown';
export type RunwayChannel = 'instagram' | 'x' | 'blog' | 'newsletter' | 'approvals';

export interface ChannelRunway {
  channel: RunwayChannel;
  label: string;
  level: RunwayLevel;
  pieces: number;
  daysRunway: number | null;
  warningDays: number | null;
  criticalDays: number | null;
  detail: string;
  action: string;
}

export interface OrgRunway {
  org: string;
  channels: ChannelRunway[];
  /** Canales en ámbar/rojo que deben disparar alerta. */
  alerts: ChannelRunway[];
  highestLevel: RunwayLevel;
  /** Seguimiento y siguientes pasos recomendados (se incluyen en alertas y panel). */
  recommendations?: string[];
}

export interface RunwayOrgInput {
  org: string;
  reelsPerWeek?: number;
  instagram: {
    active: boolean;
    reels: number;
    carousels: number;
    stories: number;
    nextScheduledAt: string | null;
  };
  x: {
    active: boolean;
    ready: number;
    nextScheduledAt: string | null;
  };
  blog: {
    active: boolean;
    drafts: number;
  };
  newsletter: {
    active: boolean;
    publishedPosts: number;
    sentPosts: number;
    activeConsents: number;
  };
  approvals: {
    unapproved: number;
  };
  /** Señales de seguimiento comercial para recomendar antes de producir más. */
  followups?: {
    dueSteps: number;
    unattended: number;
  };
}

export const RUNWAY_DEFAULTS = {
  reelsPerWeek: 3,
  instagramPostsPerWeek: 3,
  xPostsPerWeek: 3,
  blogPostsPerWeek: 1,
  newsletterPerMonth: 2,
  instagramWarningDays: 14,
  instagramCriticalDays: 7,
  xWarningDays: 7,
  xCriticalDays: 3,
  xWarningPieces: 6,
  xCriticalPieces: 3,
  blogWarningDays: 7,
  blogCriticalDays: 3,
  newsletterWarningDays: 7,
  newsletterCriticalDays: 3,
} as const;

const LEVEL_RANK: Record<RunwayLevel, number> = { ok: 0, unknown: 1, warning: 2, critical: 3 };

function worstLevel(a: RunwayLevel, b: RunwayLevel): RunwayLevel {
  return LEVEL_RANK[a] >= LEVEL_RANK[b] ? a : b;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'America/Mexico_City',
  });
}

export function evaluateOrgRunway(input: RunwayOrgInput): OrgRunway {
  const channels: ChannelRunway[] = [];
  const igCadence = Math.min(
    14,
    Math.max(1, Number(input.reelsPerWeek) || RUNWAY_DEFAULTS.instagramPostsPerWeek),
  );
  const reelsPerWeek = igCadence;

  // ── Instagram: cola real de publicaciones aprobadas y futuras ─────────────
  if (input.instagram.active) {
    const pieces = input.instagram.reels + input.instagram.carousels;
    const days = round1((pieces / igCadence) * 7);
    const level: RunwayLevel =
      days <= RUNWAY_DEFAULTS.instagramCriticalDays
        ? 'critical'
        : days <= RUNWAY_DEFAULTS.instagramWarningDays
          ? 'warning'
          : 'ok';
    const parts = [
      `${input.instagram.reels} reel${input.instagram.reels === 1 ? '' : 's'}`,
      `${input.instagram.carousels} carrusel${input.instagram.carousels === 1 ? '' : 'es'}`,
      `${input.instagram.stories} historia${input.instagram.stories === 1 ? '' : 's'} lista${input.instagram.stories === 1 ? '' : 's'}`,
    ];
    channels.push({
      channel: 'instagram',
      label: 'Instagram',
      level,
      pieces,
      daysRunway: days,
      warningDays: RUNWAY_DEFAULTS.instagramWarningDays,
      criticalDays: RUNWAY_DEFAULTS.instagramCriticalDays,
      detail:
        pieces === 0
          ? `Sin piezas aprobadas en cola. ${parts.join(' · ')}. Próxima: ${formatDate(input.instagram.nextScheduledAt)}.`
          : `${pieces} pieza${pieces === 1 ? '' : 's'} en cola (${parts.join(' · ')}). Ritmo: ${reelsPerWeek}/semana. Próxima: ${formatDate(input.instagram.nextScheduledAt)}.`,
      action:
        level === 'critical'
          ? 'Produce y aprueba el siguiente lote de inmediato.'
          : level === 'warning'
            ? 'Empieza a producir el siguiente lote esta semana.'
            : 'Sin acción urgente.',
    });
  }

  // ── X: posts aprobados pendientes ──────────────────────────────────────────
  if (input.x.active) {
    const pieces = input.x.ready;
    const days = round1((pieces / RUNWAY_DEFAULTS.xPostsPerWeek) * 7);
    const critical =
      pieces < RUNWAY_DEFAULTS.xCriticalPieces || days <= RUNWAY_DEFAULTS.xCriticalDays;
    const warning =
      pieces < RUNWAY_DEFAULTS.xWarningPieces || days <= RUNWAY_DEFAULTS.xWarningDays;
    const level: RunwayLevel = critical ? 'critical' : warning ? 'warning' : 'ok';
    channels.push({
      channel: 'x',
      label: 'X (Twitter)',
      level,
      pieces,
      daysRunway: days,
      warningDays: RUNWAY_DEFAULTS.xWarningDays,
      criticalDays: RUNWAY_DEFAULTS.xCriticalDays,
      detail:
        pieces === 0
          ? `Sin posts aprobados en cola. Próximo: ${formatDate(input.x.nextScheduledAt)}.`
          : `${pieces} post${pieces === 1 ? '' : 's'} aprobado${pieces === 1 ? '' : 's'} en cola. Ritmo: ${RUNWAY_DEFAULTS.xPostsPerWeek}/semana. Próximo: ${formatDate(input.x.nextScheduledAt)}.`,
      action:
        level === 'critical'
          ? 'Genera/aprueba más posts de X de inmediato.'
          : level === 'warning'
            ? 'Prepara el siguiente lote de posts de X.'
            : 'Sin acción urgente.',
    });
  }

  // ── Blog: borradores disponibles ───────────────────────────────────────────
  if (input.blog.active) {
    const drafts = input.blog.drafts;
    const days = round1((drafts / RUNWAY_DEFAULTS.blogPostsPerWeek) * 7);
    const level: RunwayLevel =
      days <= RUNWAY_DEFAULTS.blogCriticalDays
        ? 'critical'
        : days <= RUNWAY_DEFAULTS.blogWarningDays
          ? 'warning'
          : 'ok';
    channels.push({
      channel: 'blog',
      label: 'Blog',
      level,
      pieces: drafts,
      daysRunway: days,
      warningDays: RUNWAY_DEFAULTS.blogWarningDays,
      criticalDays: RUNWAY_DEFAULTS.blogCriticalDays,
      detail:
        drafts === 0
          ? '0 borradores listos en el blog.'
          : `${drafts} borrador${drafts === 1 ? '' : 'es'} disponible${drafts === 1 ? '' : 's'} (ritmo ${RUNWAY_DEFAULTS.blogPostsPerWeek}/semana).`,
      action:
        level === 'critical'
          ? 'Escribe o programa nuevos posts del blog.'
          : level === 'warning'
            ? 'Prepara el siguiente post del blog.'
            : 'Sin acción urgente.',
    });
  }

  // ── Newsletter: posts publicados aún no enviados + audiencia activa ────────
  if (input.newsletter.active) {
    const pendingPosts = Math.max(0, input.newsletter.publishedPosts - input.newsletter.sentPosts);
    if (input.newsletter.activeConsents === 0) {
      channels.push({
        channel: 'newsletter',
        label: 'Newsletter',
        level: 'unknown',
        pieces: pendingPosts,
        daysRunway: null,
        warningDays: RUNWAY_DEFAULTS.newsletterWarningDays,
        criticalDays: RUNWAY_DEFAULTS.newsletterCriticalDays,
        detail: 'Sin suscriptores con consentimiento activo; no hay a quién enviar todavía.',
        action: 'Invita a suscribirse desde el blog o landings.',
      });
    } else {
      const days = round1((pendingPosts / RUNWAY_DEFAULTS.newsletterPerMonth) * 30);
      const level: RunwayLevel =
        days <= RUNWAY_DEFAULTS.newsletterCriticalDays
          ? 'critical'
          : days <= RUNWAY_DEFAULTS.newsletterWarningDays
            ? 'warning'
            : 'ok';
      channels.push({
        channel: 'newsletter',
        label: 'Newsletter',
        level,
        pieces: pendingPosts,
        daysRunway: days,
        warningDays: RUNWAY_DEFAULTS.newsletterWarningDays,
        criticalDays: RUNWAY_DEFAULTS.newsletterCriticalDays,
        detail:
          pendingPosts === 0
            ? `0 ediciones pendientes para ${input.newsletter.activeConsents} suscriptor${input.newsletter.activeConsents === 1 ? '' : 'es'} activo${input.newsletter.activeConsents === 1 ? '' : 's'}.`
            : `${pendingPosts} post${pendingPosts === 1 ? '' : 's'} publicado${pendingPosts === 1 ? '' : 's'} sin enviar como newsletter · ${input.newsletter.activeConsents} suscriptor${input.newsletter.activeConsents === 1 ? '' : 'es'} activo${input.newsletter.activeConsents === 1 ? '' : 's'}.`,
        action:
          level === 'critical'
            ? 'Prepara una edición de newsletter o publica un post para enviar.'
            : level === 'warning'
              ? 'Agenda la siguiente edición de newsletter.'
              : 'Sin acción urgente.',
      });
    }
  }

  // ── Aprobaciones humanas pendientes ────────────────────────────────────────
  if (input.approvals.unapproved > 0) {
    const pieces = input.approvals.unapproved;
    channels.push({
      channel: 'approvals',
      label: 'Aprobaciones',
      level: 'warning',
      pieces,
      daysRunway: null,
      warningDays: null,
      criticalDays: null,
      detail: `${pieces} pieza${pieces === 1 ? '' : 's'} esperando aprobación humana en /admin/content.`,
      action: 'Revisa y aprueba el lote pendiente para que el cron pueda publicar.',
    });
  }

  const highestLevel = channels.reduce<RunwayLevel>(
    (acc, channel) => worstLevel(acc, channel.level),
    'ok',
  );
  const alerts = channels.filter((channel) => channel.level === 'warning' || channel.level === 'critical');

  // Recomendaciones de seguimiento y camino nuevo: se muestran cuando hay
  // alerta (runway bajo) para aplicar por adelantado, no cuando ya se acabó.
  const recommendations: string[] = [];
  if (alerts.length > 0) {
    if (input.followups?.dueSteps) {
      recommendations.push(
        `Seguimiento: ${input.followups.dueSteps} lead${input.followups.dueSteps === 1 ? '' : 's'} con próximo paso vencido en Growth; revísalos antes de producir más contenido.`,
      );
    }
    if (input.followups?.unattended) {
      recommendations.push(
        `Seguimiento: ${input.followups.unattended} lead${input.followups.unattended === 1 ? '' : 's'} con contacto y sin primer seguimiento; asígnales responsable o descártalos con motivo.`,
      );
    }
    for (const channel of alerts) {
      if (channel.channel === 'instagram') {
        recommendations.push(
          'Camino sugerido: storytelling con regalo al final (3 claves + keyword con entregable real) y reutiliza cada reel en X/LinkedIn.',
        );
      } else if (channel.channel === 'x') {
        recommendations.push(
          'Corta cada reel aprobado en un post de X (gancho + 3 bullets + link UTM) o programa un hilo de la misma pieza.',
        );
      } else if (channel.channel === 'blog') {
        recommendations.push(
          'Programa fecha en los borradores del blog: el cron blog-publish los publica y los envía a newsletter automáticamente.',
        );
      } else if (channel.channel === 'newsletter') {
        recommendations.push(
          'Incluye el siguiente post publicado en newsletter o prepara una edición con la keyword de la semana.',
        );
      } else if (channel.channel === 'approvals') {
        recommendations.push(
          'Aprueba el lote pendiente en el Content Hub; el cron publica y avisa en Discord al salir.',
        );
      }
    }
    recommendations.push(
      'Aplicar por adelantado: produce la siguiente tanda (8 piezas) antes de que el runway baje de 7 días; documenta keyword, entregable y seguimiento.',
    );
  }

  return { org: input.org, channels, alerts, highestLevel, recommendations };
}

export function escapeRunwayHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function levelEmoji(level: RunwayLevel): string {
  if (level === 'critical') return '🔴';
  if (level === 'warning') return '🟠';
  if (level === 'unknown') return '⚪';
  return '🟢';
}

export function buildRunwayTelegramMessage(runway: OrgRunway): string {
  const lines: string[] = [
    `${levelEmoji(runway.highestLevel)} <b>Radar de contenido · ${escapeRunwayHtml(runway.org)}</b>`,
  ];
  for (const channel of runway.alerts) {
    lines.push('');
    lines.push(`${levelEmoji(channel.level)} <b>${escapeRunwayHtml(channel.label)}</b>`);
    lines.push(escapeRunwayHtml(channel.detail));
    lines.push(`Acción: ${escapeRunwayHtml(channel.action)}`);
  }
  if (runway.recommendations?.length) {
    lines.push('', '<b>Recomendaciones</b>');
    for (const rec of runway.recommendations.slice(0, 6)) {
      lines.push(`• ${escapeRunwayHtml(rec)}`);
    }
  }
  lines.push('');
  const link =
    runway.org === 'pandoras'
      ? `https://dash.pandoras.finance/admin/content?org=${encodeURIComponent(runway.org)}`
      : `https://dash.pandoras.finance/portal/${encodeURIComponent(runway.org)}/calendar`;
  lines.push(`Abrir: ${link}`);
  return lines.join('\n').slice(0, 3800);
}

export function buildWeeklyDigestHtml(runways: OrgRunway[], dateLabel: string): string {
  const rows = runways
    .map((runway) => {
      const channels = runway.channels
        .map(
          (channel) =>
            `<tr><td style="padding:4px 8px">${escapeRunwayHtml(channel.label)}</td><td style="padding:4px 8px">${levelEmoji(channel.level)} ${escapeRunwayHtml(channel.level)}</td><td style="padding:4px 8px">${escapeRunwayHtml(channel.detail)}</td></tr>`,
        )
        .join('');
      return `<h3 style="margin:18px 0 6px">${levelEmoji(runway.highestLevel)} ${escapeRunwayHtml(runway.org)}</h3>
        <table style="border-collapse:collapse;font-size:13px;border:1px solid #ddd">${channels}</table>`;
    })
    .join('');
  return `<div style="font-family:system-ui,sans-serif;max-width:760px;margin:0 auto;color:#111">
    <h2>Radar de contenido — ${escapeRunwayHtml(dateLabel)}</h2>
    <p style="font-size:13px;color:#555">Resumen semanal de runway por organización. Los avisos urgentes (ámbar/rojo) llegan por Telegram durante la semana.</p>
    ${rows}
  </div>`;
}

export function buildWeeklyDigestText(runways: OrgRunway[], dateLabel: string): string {
  const blocks = runways.map((runway) => {
    const lines = [`${runway.org} [${runway.highestLevel.toUpperCase()}]`];
    for (const channel of runway.channels) {
      lines.push(`- ${channel.label}: ${channel.level} · ${channel.detail}`);
    }
    return lines.join('\n');
  });
  return `Radar de contenido — ${dateLabel}\n\n${blocks.join('\n\n')}`;
}

// ─── Recolección (DB) ────────────────────────────────────────────────────────

type Sql = ReturnType<typeof postgres>;
let client: Sql | null = null;
function sql(): Sql {
  if (!client) {
    const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
    if (!url) throw new Error('NOT_CONFIGURED: falta DATABASE_URL');
    const isLocal = /localhost|127\.0\.0\.1/.test(url);
    client = postgres(url, {
      ssl: isLocal ? false : 'require',
      max: 2,
      idle_timeout: 20,
      onnotice: () => undefined,
    });
  }
  return client;
}

function toIso(value: unknown): string | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export async function collectContentRunway(options: { org?: string; now?: Date } = {}): Promise<OrgRunway[]> {
  const now = options.now ?? new Date();
  const db = sql();

  const [settingsRows, igRows, xRows, blogRows, consentRows, approvalRows, newsletterCampaignExists, followupRows] =
    await Promise.all([
      db<Array<{ org: string; reels_per_week: number }>>`
        select canonical_org_id as org, reels_per_week from content_settings
      `,
      db<Array<{
        org: string;
        total: number;
        reels: number;
        carousels: number;
        stories: number;
        next_scheduled_at: Date | null;
      }>>`
        select canonical_org_id as org,
               count(*)::int as total,
               count(*) filter (where status = 'pending' and approved = true and scheduled_at >= ${now} and kind = 'reel')::int as reels,
               count(*) filter (where status = 'pending' and approved = true and scheduled_at >= ${now} and kind = 'carousel')::int as carousels,
               count(*) filter (where status = 'pending' and approved = true and scheduled_at >= ${now} and kind = 'story')::int as stories,
               min(scheduled_at) filter (where status = 'pending' and approved = true and scheduled_at >= ${now}) as next_scheduled_at
          from content_publications
         group by 1
      `,
      db<Array<{ org: string; total: number; ready: number; next_scheduled_at: Date | null }>>`
        select canonical_org_id as org,
               count(*)::int as total,
               count(*) filter (where status = 'pending' and approved = true and scheduled_at >= ${now})::int as ready,
               min(scheduled_at) filter (where status = 'pending' and approved = true and scheduled_at >= ${now}) as next_scheduled_at
          from x_posts
         group by 1
      `,
      db<Array<{ org: string; total: number; drafts: number; published: number }>>`
        select canonical_org_id as org,
               count(*)::int as total,
               count(*) filter (where status = 'draft')::int as drafts,
               count(*) filter (where status = 'published')::int as published
          from blog_posts
         group by 1
      `,
      db<Array<{ org: string; active: number }>>`
        select canonical_org_id as org, count(*)::int as active
          from email_consents
         where revoked_at is null
         group by 1
      `,
      db<Array<{ org: string; unapproved: number }>>`
        select org, count(*) filter (where not approved)::int as unapproved
          from (
            select canonical_org_id as org, approved from content_publications
             where status = 'pending' and scheduled_at >= ${now}
            union all
            select canonical_org_id as org, approved from x_posts
             where status = 'pending' and scheduled_at >= ${now}
          ) pending
         group by 1
      `,
      db<Array<{ table_name: string | null }>>`
        select to_regclass('public.newsletter_campaigns')::text as table_name
      `,
      // Señales de seguimiento por tenant: próximos pasos vencidos y leads con
      // contacto sin primer seguimiento. Alimentan las recomendaciones del radar.
      db<Array<{ org: string; due_steps: number; unattended: number }>>`
        select p.slug as org,
               count(*) filter (
                 where l.next_step_due_at is not null
                   and l.next_step_due_at <= ${now}
                   and l.crm_stage not in ('CLOSED_WON', 'CLOSED_LOST')
               )::int as due_steps,
               count(*) filter (
                 where l.status = 'active'
                   and l.last_action is null
                   and (coalesce(l.phone_number, '') <> '' or coalesce(l.email, '') <> '')
               )::int as unattended
          from marketing_leads l
          join projects p on p.id = l.project_id
         where l.is_deleted = false
         group by 1
      `,
    ]);

  let sentRows: Array<{ org: string; sent: number }> = [];
  if (newsletterCampaignExists[0]?.table_name) {
    sentRows = await db<Array<{ org: string; sent: number }>>`
      select canonical_org_id as org, count(*)::int as sent
        from newsletter_campaigns
       where source = 'blog_post' and status = 'sent'
       group by 1
    `;
  }

  const reelsByOrg = new Map(settingsRows.map((row) => [String(row.org), Number(row.reels_per_week)]));
  const igByOrg = new Map(igRows.map((row) => [String(row.org), row]));
  const xByOrg = new Map(xRows.map((row) => [String(row.org), row]));
  const blogByOrg = new Map(blogRows.map((row) => [String(row.org), row]));
  const consentByOrg = new Map(consentRows.map((row) => [String(row.org), Number(row.active)]));
  const sentByOrg = new Map(sentRows.map((row) => [String(row.org), Number(row.sent)]));
  const approvalsByOrg = new Map(approvalRows.map((row) => [String(row.org), Number(row.unapproved)]));
  const followupsByOrg = new Map(
    followupRows.map((row) => [
      String(row.org),
      { dueSteps: Number(row.due_steps), unattended: Number(row.unattended) },
    ]),
  );

  const orgs = new Set<string>([
    ...reelsByOrg.keys(),
    ...igByOrg.keys(),
    ...xByOrg.keys(),
    ...blogByOrg.keys(),
    ...consentByOrg.keys(),
    ...sentByOrg.keys(),
  ]);
  if (options.org) orgs.add(options.org.trim().toLowerCase().replace(/^org_/, ''));

  const filteredOrgs = Array.from(orgs).filter(Boolean).sort();

  return filteredOrgs.map((org) => {
    const ig = igByOrg.get(org);
    const x = xByOrg.get(org);
    const blog = blogByOrg.get(org);
    const published = blog ? Number(blog.published) : 0;
    const activeConsents = consentByOrg.get(org) ?? 0;
    const newsletterActive = activeConsents > 0 || published > 0 || (sentByOrg.get(org) ?? 0) > 0;

    return evaluateOrgRunway({
      org,
      reelsPerWeek: reelsByOrg.get(org),
      instagram: {
        active: Boolean(ig && Number(ig.total) > 0),
        reels: ig ? Number(ig.reels) : 0,
        carousels: ig ? Number(ig.carousels) : 0,
        stories: ig ? Number(ig.stories) : 0,
        nextScheduledAt: ig ? toIso(ig.next_scheduled_at) : null,
      },
      x: {
        active: Boolean(x && Number(x.total) > 0),
        ready: x ? Number(x.ready) : 0,
        nextScheduledAt: x ? toIso(x.next_scheduled_at) : null,
      },
      blog: {
        active: Boolean(blog && Number(blog.total) > 0),
        drafts: blog ? Number(blog.drafts) : 0,
      },
      newsletter: {
        active: newsletterActive,
        publishedPosts: published,
        sentPosts: sentByOrg.get(org) ?? 0,
        activeConsents,
      },
      approvals: {
        unapproved: approvalsByOrg.get(org) ?? 0,
      },
      followups: followupsByOrg.get(org),
    });
  });
}
