/**
 * Regla de atribución: un lead sin origen se guarda como `unknown` y se cuenta.
 * Aquí se prueba la parte pura; la escritura del evento vive en la DB.
 */
import { describe, it, expect } from 'vitest';

import {
  MISSING_LEAD_SOURCE,
  SOURCE_MISSING_EVENT,
  isMissingLeadSource,
  missingSourceHash,
  normalizeLeadSource,
} from '../lead-source';

describe('normalizeLeadSource', () => {
  it('conserva el origen declarado', () => {
    expect(normalizeLeadSource('whatsapp')).toBe('whatsapp');
    expect(normalizeLeadSource('  discord ')).toBe('discord');
  });

  it('sin origen no deja null: escribe unknown', () => {
    expect(normalizeLeadSource(null)).toBe(MISSING_LEAD_SOURCE);
    expect(normalizeLeadSource(undefined)).toBe(MISSING_LEAD_SOURCE);
    expect(normalizeLeadSource('   ')).toBe(MISSING_LEAD_SOURCE);
    expect(normalizeLeadSource(42)).toBe(MISSING_LEAD_SOURCE);
  });
});

describe('isMissingLeadSource', () => {
  it('detecta ausencia y el propio valor unknown', () => {
    expect(isMissingLeadSource(null)).toBe(true);
    expect(isMissingLeadSource('')).toBe(true);
    expect(isMissingLeadSource('UNKNOWN')).toBe(true);
  });

  it('un origen real no cuenta como ausente', () => {
    expect(isMissingLeadSource('instagram_dm')).toBe(false);
  });
});

describe('missingSourceHash', () => {
  it('usa el id del lead y cabe en la columna', () => {
    const hash = missingSourceHash('8f1c2b9e-0000-4a00-9000-abcdefabcdef');
    expect(hash).toBe('src:8f1c2b9e-0000-4a00-9000-abcdefabcdef');
    expect(hash.length).toBeLessThanOrEqual(64);
  });

  it('el tipo de evento es estable', () => {
    expect(SOURCE_MISSING_EVENT).toBe('SOURCE_MISSING');
  });
});
