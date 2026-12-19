import { describe, expect, it } from 'vitest';
import {
  PANDORAS_CALENDAR,
  PANDORAS_CALENDAR_META,
} from '../pandoras-calendar';

/**
 * El calendario de Pandora's es la fuente de verdad del plan editorial:
 * si una pieza pierde su vertical, su link o su UTM, la medición en CRM se
 * rompe aunque el build siga pasando.
 */
describe("Pandora's — calendario editorial", () => {
  it('tiene 60 piezas de 30 días y cubre las tres verticales y los canales definidos', () => {
    expect(PANDORAS_CALENDAR).toHaveLength(60);
    expect(PANDORAS_CALENDAR_META.key).toBe('pandoras-2026-12');
    expect(PANDORAS_CALENDAR_META.organizationId).toBe('pandoras');
    expect(PANDORAS_CALENDAR_META.projectId).toBe(148);

    const verticals = new Set(PANDORAS_CALENDAR.map((item) => item.vertical));
    expect(verticals).toEqual(new Set(['hermes', 'growth', 'rwa']));

    const lines = new Set(PANDORAS_CALENDAR.map((item) => item.line));
    expect(lines).toEqual(new Set(['hermes_growth', 'rwa']));

    const byChannel = (channel: string) => PANDORAS_CALENDAR.filter((item) => item.channel === channel);
    expect(byChannel('linkedin')).toHaveLength(13);
    expect(byChannel('x')).toHaveLength(13);
    expect(byChannel('instagram')).toHaveLength(34);
    expect(byChannel('instagram').filter((item) => item.format === 'reel')).toHaveLength(4);
    expect(byChannel('instagram').filter((item) => item.format === 'story')).toHaveLength(30);
    expect(PANDORAS_CALENDAR.filter((item) => item.ctaTarget === 'discord')).toHaveLength(2);

    for (const item of PANDORAS_CALENDAR) {
      expect(item.day).toBeGreaterThanOrEqual(1);
      expect(item.day).toBeLessThanOrEqual(30);
      expect(item.date >= PANDORAS_CALENDAR_META.startsOn).toBe(true);
      expect(item.date <= PANDORAS_CALENDAR_META.endsOn).toBe(true);
    }
  });

  it('cada pieza lleva link con UTM por canal, vertical y pieza', () => {
    for (const item of PANDORAS_CALENDAR) {
      const url = new URL(item.link);
      expect(url.searchParams.get('utm_source')).toBe(item.channel);
      expect(url.searchParams.get('utm_medium')).toBe('organic_social');
      expect(url.searchParams.get('utm_campaign')).toBe(`pandoras-${item.vertical}-2026-12`);
      expect(url.searchParams.get('utm_content')).toBe(item.utm.utm_content);
      expect(url.searchParams.get('utm_term')).toBe(item.vertical);
      expect(item.utm.utm_content.startsWith('pandoras-')).toBe(true);

      if (item.ctaTarget === 'discord') {
        expect(item.channel).toBe('x');
        expect(url.hostname).toBe('discord.gg');
      } else if (item.vertical === 'rwa') {
        expect(url.origin).toBe('https://pandoras.finance');
        expect(url.pathname.startsWith('/es/rwa')).toBe(true);
      } else {
        expect(url.origin).toBe('https://dash.pandoras.finance');
        expect(url.pathname).toBe('/pricing');
      }
    }
  });

  it('RWA incluye aplicación a due diligence y ninguna pieza usa términos prohibidos', () => {
    expect(
      PANDORAS_CALENDAR.some((item) => item.link.startsWith('https://pandoras.finance/es/rwa/aplicar')),
    ).toBe(true);
    expect(
      PANDORAS_CALENDAR.filter((item) => item.ctaTarget === 'discord').every((item) => item.channel === 'x'),
    ).toBe(true);

    const allText = PANDORAS_CALENDAR.map(
      (item) => [item.title, item.hook, ...(item.beats ?? [])].join(' '),
    ).join('\n');
    const forbidden = [
      /fideicomiso/i,
      /nom[- ]?151/i,
      /\bhotel(es|era)?\b/i,
      /\bnoches\b/i,
      /\bCPs?\b/,
      /etapa fundadores/i,
      /rendimiento garantizado/i,
      /utilidad garantizada/i,
      /plusval[ií]a/i,
      /fraccionad[oa]s?/i,
      /\$\s*\d/,
    ];
    for (const pattern of forbidden) {
      expect(allText, `término prohibido: ${pattern}`).not.toMatch(pattern);
    }
  });
});
