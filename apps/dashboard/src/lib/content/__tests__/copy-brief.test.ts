import { describe, expect, it } from 'vitest';
import {
  AWARENESS_LEVELS,
  AWARENESS_META,
  copyBriefTemplate,
  metricForAwareness,
  parseCopyBrief,
  temperatureForAwareness,
} from '../copy-brief';

describe('copy brief · 5 niveles de conciencia (Eugene Schwartz)', () => {
  it('asigna métrica y temperatura por nivel', () => {
    expect(AWARENESS_LEVELS).toEqual([1, 2, 3, 4, 5]);
    expect(metricForAwareness(1)).toBe('hook_rate');
    expect(metricForAwareness(3)).toBe('ctr');
    expect(temperatureForAwareness(5)).toBe('hot');
    expect(AWARENESS_META[4].temperature).toBe('warm');
  });

  it('construye y valida un brief completo', () => {
    const brief = copyBriefTemplate({
      awarenessLevel: 3,
      audience: 'Dueños de negocio con operación comercial',
      thesis: 'Hermes propone y la persona autoriza.',
      hook: 'No necesitas más empleados',
      proof: 'Flujo con autorización y registro en servidor',
      cta: 'Solicita acceso',
      landing: 'https://pandoras.finance/es/hermes',
    });
    expect(brief.metric).toBe('ctr');
    expect(brief.temperature).toBe('warm');
    const parsed = parseCopyBrief(brief);
    expect(parsed.ok).toBe(true);
  });

  it('rechaza briefs incompletos o fuera de rango', () => {
    const bad = parseCopyBrief({ awarenessLevel: 9, temperature: 'cold' });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.errors.length).toBeGreaterThan(2);
  });
});
