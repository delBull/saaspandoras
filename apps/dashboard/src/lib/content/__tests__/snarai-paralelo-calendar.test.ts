import { describe, expect, it } from 'vitest';
import {
  SNARAI_PARALELO_CALENDAR,
  SNARAI_PARALELO_CALENDAR_META,
} from '../snarai-paralelo-calendar';

describe("S'Narai — camino paralelo dual 2027", () => {
  it('tiene 16 piezas en 8 pares A/B', () => {
    expect(SNARAI_PARALELO_CALENDAR).toHaveLength(16);
    expect(SNARAI_PARALELO_CALENDAR_META.pairs).toBe(8);
    expect(SNARAI_PARALELO_CALENDAR_META.pieces).toBe(16);
    for (let pair = 1; pair <= 8; pair += 1) {
      const items = SNARAI_PARALELO_CALENDAR.filter((i) => i.pairId === pair);
      expect(items.map((i) => i.style).sort()).toEqual(['A', 'B']);
      expect(items[0]?.beats).toEqual(items[1]?.beats);
      expect(items[0]?.keyword).toBe(items[1]?.keyword);
    }
  });

  it('todas son DRAFT, no producidas y en fechas únicas', () => {
    expect(SNARAI_PARALELO_CALENDAR.every((i) => i.status === 'DRAFT' && i.produce === false)).toBe(true);
    const dates = SNARAI_PARALELO_CALENDAR.map((i) => i.date);
    expect(new Set(dates).size).toBe(dates.length);
    expect(dates.every((d) => d >= '2027-01-11' && d <= '2027-03-04')).toBe(true);
  });

  it('separa las horas por estilo y las rota a la mitad del bloque', () => {
    const early = SNARAI_PARALELO_CALENDAR.filter((i) => i.pairId <= 4);
    const late = SNARAI_PARALELO_CALENDAR.filter((i) => i.pairId >= 5);
    expect(early.filter((i) => i.style === 'A').every((i) => i.plannedTimeCdmx === '11:00')).toBe(true);
    expect(early.filter((i) => i.style === 'B').every((i) => i.plannedTimeCdmx === '16:00')).toBe(true);
    expect(late.filter((i) => i.style === 'A').every((i) => i.plannedTimeCdmx === '16:00')).toBe(true);
    expect(late.filter((i) => i.style === 'B').every((i) => i.plannedTimeCdmx === '11:00')).toBe(true);
  });

  it('cada pieza lleva UTM de campaña y landing', () => {
    for (const item of SNARAI_PARALELO_CALENDAR) {
      const url = new URL(item.link);
      expect(url.searchParams.get('utm_campaign')).toBe('snarai-paralelo-2027');
      expect(url.searchParams.get('utm_content')).toBe(item.seriesNo!.toLowerCase());
      expect(url.searchParams.get('utm_term')).toBe(item.keyword.toLowerCase());
      expect(['https://snarai.aztecaz.xyz/fundador', 'https://snarai.aztecaz.xyz/fundador/expediente']).toContain(
        `${url.origin}${url.pathname}`,
      );
    }
  });

  it('no usa términos prohibidos en el copy', () => {
    const text = SNARAI_PARALELO_CALENDAR.map((item) =>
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
      /\bprecio\b/i,
      /garantizad[oa]s?/i,
    ];
    for (const pattern of forbidden) {
      expect(text, `término prohibido: ${pattern}`).not.toMatch(pattern);
    }
  });
});
