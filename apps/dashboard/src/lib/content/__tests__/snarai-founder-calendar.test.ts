import { describe, expect, it } from 'vitest';
import {
  SNARAI_FOUNDER_CALENDAR,
  SNARAI_FOUNDER_CALENDAR_META,
} from '../snarai-founder-calendar';

describe("S'Narai — calendario Etapa Fundadora", () => {
  it('tiene 14 piezas con keywords y landing', () => {
    expect(SNARAI_FOUNDER_CALENDAR).toHaveLength(14);
    expect(SNARAI_FOUNDER_CALENDAR_META.key).toBe('snarai-fundadora-2027-01');
    expect(SNARAI_FOUNDER_CALENDAR_META.organizationId).toBe('snarai');
    expect(SNARAI_FOUNDER_CALENDAR_META.projectId).toBe(17);
    expect(new Set(SNARAI_FOUNDER_CALENDAR.map((item) => item.keyword))).toEqual(
      new Set(['FUNDADOR', 'ETAPA', 'PARTIDA', 'EXPEDIENTE']),
    );
    expect(new Set(SNARAI_FOUNDER_CALENDAR.map((item) => item.channel))).toEqual(
      new Set(['instagram', 'x', 'whatsapp']),
    );
  });

  it('cada pieza lleva link con UTM de campaña, canal, keyword y pieza', () => {
    for (const item of SNARAI_FOUNDER_CALENDAR) {
      const url = new URL(item.link);
      expect(url.hostname).toBe('snarai.aztecaz.xyz');
      expect(url.searchParams.get('utm_source')).toBe(item.channel);
      expect(url.searchParams.get('utm_medium')).toBe('organic_social');
      expect(url.searchParams.get('utm_campaign')).toBe('snarai-fundadora-2027-01');
      expect(url.searchParams.get('utm_term')).toBe(item.keyword.toLowerCase());
      expect(url.searchParams.get('utm_content')).toMatch(/^snarai-fundadora-/);
      expect(item.utm.utm_content).toBe(url.searchParams.get('utm_content'));
    }
  });

  it('no usa términos prohibidos ni promesas de resultado', () => {
    const allText = SNARAI_FOUNDER_CALENDAR.map((item) =>
      [item.title, item.hook, ...(item.beats ?? [])].join(' '),
    ).join('\n');
    const forbidden = [
      /fideicomiso/i,
      /nom[- ]?151/i,
      /\bhotel(es|era)?\b/i,
      /\bnoches\b/i,
      /\bCPs?\b/,
      /certificados? de participaci[oó]n/i,
      /plusval[ií]a/i,
      /rendimiento/i,
      /fraccionad[oa]s?/i,
      /\$\s*\d/,
      /garantizad[oa]s?/i,
    ];
    for (const pattern of forbidden) {
      expect(allText, `término prohibido: ${pattern}`).not.toMatch(pattern);
    }
  });
});
