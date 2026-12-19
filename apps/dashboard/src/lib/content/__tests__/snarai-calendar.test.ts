import { describe, expect, it } from 'vitest';
import {
  SNARAI_CALENDAR,
  SNARAI_CALENDAR_REMOVED_STORY_DATES,
} from '../snarai-calendar';

describe("S'Narai — calendario base y poda dual", () => {
  it('no programa historias en las fechas retiradas', () => {
    const dates = new Set(SNARAI_CALENDAR.filter((i) => i.format === 'story').map((i) => i.date));
    for (const date of SNARAI_CALENDAR_REMOVED_STORY_DATES) {
      expect(dates.has(date), `historia retirada aún programada: ${date}`).toBe(false);
    }
  });

  it('reprograma los posts base para no chocar con Camino B', () => {
    const bySeries = new Map(SNARAI_CALENDAR.filter((i) => i.seriesNo).map((i) => [i.seriesNo!, i]));
    expect(bySeries.get('07')?.date).toBe('2026-12-27');
    expect(bySeries.get('08')?.date).toBe('2027-01-03');
    expect(bySeries.get('10')?.date).toBe('2027-01-06');
    expect(bySeries.get('11')?.date).toBe('2026-12-28');
  });

  it('el reel 11 ya no afirma hechos de cierre de año sin verificar', () => {
    const reel11 = SNARAI_CALENDAR.find((i) => i.seriesNo === '11');
    expect(reel11?.title).toBe('Cierre de año: dónde estamos');
    expect(reel11?.beats?.join(' ')).toContain('La obra aún no inicia');
  });

  it('no deja términos prohibidos en el copy del calendario', () => {
    const text = SNARAI_CALENDAR.map((i) => [i.title, i.hook, ...(i.beats ?? [])].join(' ')).join('\n');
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
    ];
    for (const pattern of forbidden) {
      expect(text, `término prohibido: ${pattern}`).not.toMatch(pattern);
    }
  });
});
