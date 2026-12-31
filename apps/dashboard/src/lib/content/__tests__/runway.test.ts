import { describe, expect, it } from 'vitest';
import {
  buildRunwayTelegramMessage,
  buildWeeklyDigestHtml,
  buildWeeklyDigestText,
  evaluateOrgRunway,
  type RunwayOrgInput,
} from '../runway';
import { cdmxNowParts, shouldSendWeeklyDigest } from '../runway-alerts';

function baseInput(overrides: Partial<RunwayOrgInput> = {}): RunwayOrgInput {
  return {
    org: 'snarai',
    reelsPerWeek: 3,
    instagram: { active: true, reels: 12, carousels: 4, stories: 5, nextScheduledAt: '2026-12-27T02:00:00Z' },
    x: { active: true, ready: 10, nextScheduledAt: '2026-12-27T02:00:00Z' },
    blog: { active: true, drafts: 2 },
    newsletter: { active: true, publishedPosts: 3, sentPosts: 1, activeConsents: 5 },
    approvals: { unapproved: 0 },
    ...overrides,
  };
}

describe('Radar de contenido · cálculo de runway', () => {
  it('con cola suficiente queda en verde y sin alertas', () => {
    const runway = evaluateOrgRunway(baseInput());
    expect(runway.highestLevel).toBe('ok');
    expect(runway.alerts).toHaveLength(0);
    const ig = runway.channels.find((c) => c.channel === 'instagram')!;
    expect(ig.pieces).toBe(16);
    expect(ig.daysRunway).toBeCloseTo(37.3, 1);
  });

  it('Instagram avisa a 14 días y es crítico a 7 o menos', () => {
    const warning = evaluateOrgRunway(
      baseInput({ instagram: { active: true, reels: 6, carousels: 0, stories: 0, nextScheduledAt: null } }),
    );
    expect(warning.channels.find((c) => c.channel === 'instagram')?.level).toBe('warning');
    const critical = evaluateOrgRunway(
      baseInput({ instagram: { active: true, reels: 3, carousels: 0, stories: 0, nextScheduledAt: null } }),
    );
    expect(critical.channels.find((c) => c.channel === 'instagram')?.level).toBe('critical');
    const empty = evaluateOrgRunway(
      baseInput({ instagram: { active: true, reels: 0, carousels: 0, stories: 0, nextScheduledAt: null } }),
    );
    expect(empty.highestLevel).toBe('critical');
  });

  it('X avisa con menos de 6 posts o menos de 7 días, crítico con menos de 3 o 3 días', () => {
    const warning = evaluateOrgRunway(baseInput({ x: { active: true, ready: 5, nextScheduledAt: null } }));
    expect(warning.channels.find((c) => c.channel === 'x')?.level).toBe('warning');
    const critical = evaluateOrgRunway(baseInput({ x: { active: true, ready: 2, nextScheduledAt: null } }));
    expect(critical.channels.find((c) => c.channel === 'x')?.level).toBe('critical');
  });

  it('Blog: 1 borrador avisa (7 días), 0 es crítico, 2 está bien', () => {
    expect(
      evaluateOrgRunway(baseInput({ blog: { active: true, drafts: 1 } })).channels.find((c) => c.channel === 'blog')
        ?.level,
    ).toBe('warning');
    expect(
      evaluateOrgRunway(baseInput({ blog: { active: true, drafts: 0 } })).channels.find((c) => c.channel === 'blog')
        ?.level,
    ).toBe('critical');
    expect(
      evaluateOrgRunway(baseInput({ blog: { active: true, drafts: 2 } })).channels.find((c) => c.channel === 'blog')
        ?.level,
    ).toBe('ok');
  });

  it('Newsletter: sin material y con audiencia activa es crítico; sin suscriptores es unknown', () => {
    const critical = evaluateOrgRunway(
      baseInput({ newsletter: { active: true, publishedPosts: 0, sentPosts: 0, activeConsents: 3 } }),
    );
    expect(critical.channels.find((c) => c.channel === 'newsletter')?.level).toBe('critical');
    const noAudience = evaluateOrgRunway(
      baseInput({ newsletter: { active: true, publishedPosts: 3, sentPosts: 0, activeConsents: 0 } }),
    );
    expect(noAudience.channels.find((c) => c.channel === 'newsletter')?.level).toBe('unknown');
    expect(noAudience.alerts.some((c) => c.channel === 'newsletter')).toBe(false);
  });

  it('Aprobaciones pendientes generan alerta ámbar', () => {
    const runway = evaluateOrgRunway(baseInput({ approvals: { unapproved: 4 } }));
    expect(runway.channels.find((c) => c.channel === 'approvals')?.level).toBe('warning');
    expect(runway.alerts.map((c) => c.channel)).toContain('approvals');
  });

  it('construye mensaje de Telegram escapado con enlace al calendario del tenant', () => {
    const runway = evaluateOrgRunway(
      baseInput({ org: 's<narai', blog: { active: true, drafts: 0 } }),
    );
    const msg = buildRunwayTelegramMessage(runway);
    expect(msg).toContain('Radar de contenido · s&lt;narai');
    expect(msg).toContain('Blog');
    expect(msg).toContain('/portal/s%3Cnarai/calendar');
    expect(msg).toContain('Acción:');
    expect(msg).toContain('Recomendaciones');
  });

  it('Pandora\'s conserva el enlace al admin de contenido', () => {
    const runway = evaluateOrgRunway(
      baseInput({ org: 'pandoras', blog: { active: true, drafts: 0 } }),
    );
    expect(buildRunwayTelegramMessage(runway)).toContain('/admin/content?org=pandoras');
  });

  it('construye digest semanal HTML y texto', () => {
    const runways = [evaluateOrgRunway(baseInput())];
    expect(buildWeeklyDigestHtml(runways, '2026-12-28')).toContain('Radar de contenido — 2026-12-28');
    expect(buildWeeklyDigestText(runways, '2026-12-28')).toContain('snarai [OK]');
  });
});

describe('Radar de contenido · timing CDMX', () => {
  it('dispara el digest semanal sólo lunes 08:00 CDMX', () => {
    // 2026-12-28 es lunes. 14:00 UTC = 08:00 CDMX.
    expect(shouldSendWeeklyDigest(new Date('2026-12-28T14:00:00Z'))).toBe(true);
    // Lunes 20:00 UTC = 14:00 CDMX (segunda corrida, no digest)
    expect(shouldSendWeeklyDigest(new Date('2026-12-28T20:00:00Z'))).toBe(false);
    // Martes 08:00 CDMX
    expect(shouldSendWeeklyDigest(new Date('2026-12-29T14:00:00Z'))).toBe(false);
    expect(cdmxNowParts(new Date('2026-12-28T14:00:00Z')).dateKey).toBe('2026-12-28');
  });
});
