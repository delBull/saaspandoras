/**
 * Atribución de campañas: la cookie es el transporte entre el clic del anuncio y
 * los endpoints públicos. Lo que puede romperse en silencio es el saneado (un
 * `gclid` gigante o con basura) y la mezcla entre un clic viejo y uno nuevo.
 */
import { describe, it, expect } from 'vitest';
import {
  ATTRIBUTION_COOKIE,
  ATTRIBUTION_MAX_AGE,
  isAttributionEmpty,
  mergeAttribution,
  parseAttribution,
  readAttribution,
  readAttributionFromObject,
  serializeAttribution,
} from '../attribution';

const params = (query: string) => new URLSearchParams(query);

describe('cookie de atribución', () => {
  it('sobrevive el viaje de ida y vuelta', () => {
    const cooked = parseAttribution(
      serializeAttribution({ gclid: 'abc-123_XY', utm_source: 'google' }),
    );
    expect(cooked).toEqual({ gclid: 'abc-123_XY', utm_source: 'google' });
  });

  it('dura 90 días y es httpOnly (nombre estable)', () => {
    expect(ATTRIBUTION_COOKIE).toBe('pd_attr');
    expect(ATTRIBUTION_MAX_AGE).toBe(60 * 60 * 24 * 90);
  });

  it('una cookie corrupta no rompe el embudo', () => {
    expect(parseAttribution('%%%no-es-json')).toEqual({});
    expect(parseAttribution(null)).toEqual({});
  });
});

describe('lectura de la URL', () => {
  it('toma sólo los cuatro campos de campaña', () => {
    const read = readAttribution(
      params('?gclid=EAIaIQ&utm_source=google&utm_medium=cpc&utm_campaign=snarai&utm_term=otro'),
    );
    expect(read).toEqual({
      gclid: 'EAIaIQ',
      utm_source: 'google',
      utm_medium: 'cpc',
      utm_campaign: 'snarai',
    });
  });

  it('descarta valores con basura y recorta los largos', () => {
    expect(readAttribution(params('?gclid=a%20b;DROP'))).toEqual({});
    expect(readAttribution(params('?utm_source=<script>'))).toEqual({});
    expect(readAttribution(params(`?gclid=${'x'.repeat(400)}`)).gclid).toHaveLength(200);
  });

  it('sin parámetros no hay atribución', () => {
    expect(isAttributionEmpty(readAttribution(params('')))).toBe(true);
  });
});

describe('mezcla entre clics', () => {
  it('el clic nuevo gana, y no borra lo que no trae', () => {
    const merged = mergeAttribution(
      { gclid: 'viejo', utm_source: 'google' },
      { utm_campaign: 'diciembre' },
    );
    expect(merged).toEqual({
      gclid: 'viejo',
      utm_source: 'google',
      utm_campaign: 'diciembre',
    });
  });

  it('el cuerpo del request se sanea igual que la URL', () => {
    expect(
      readAttributionFromObject({ gclid: ' ok-1 ', utm_source: 'meta', extra: 'no' }),
    ).toEqual({ gclid: 'ok-1', utm_source: 'meta' });
    expect(readAttributionFromObject(null)).toEqual({});
  });
});
