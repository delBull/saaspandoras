/**
 * Registro de programas de email: elección por organización y guardas de copy.
 */
import { describe, it, expect } from 'vitest';

import { selectEmailProgram, PROGRAMA_EMAIL_DEFAULT, PROGRAMAS_EMAIL } from '../templates/programs';
import { SECUENCIA_BASE } from '../templates/narai/program';
import { SECUENCIA_SAAS } from '../templates/pandoras/program';

const PROHIBIDO = [
  'precio',
  'rendimiento',
  'plusvalía',
  'fraccionada',
  'fideicomiso',
  'nom-151',
  'noches',
  'renta',
  'invierte',
  'garantizado',
  'últimos lugares',
  'link en bio',
];

describe('selectEmailProgram', () => {
  it('sin configuración usa el programa por defecto', () => {
    const selection = selectEmailProgram(null);
    expect(selection.source).toBe('default');
    expect(selection.program?.id).toBe(PROGRAMA_EMAIL_DEFAULT);
    expect(selection.program?.steps).toBe(SECUENCIA_BASE);
  });

  it('respeta el programa configurado por la organización', () => {
    const selection = selectEmailProgram('  pandoras_saas ');
    expect(selection.source).toBe('tenant');
    expect(selection.program?.id).toBe('pandoras_saas');
    expect(selection.program?.steps).toHaveLength(5);
  });

  it('un programa desconocido no se sustituye: se reporta', () => {
    const selection = selectEmailProgram('programa_inventado');
    expect(selection.program).toBeNull();
    expect(selection.source).toBe('missing');
    if (selection.source === 'missing') {
      expect(selection.reason).toContain('desconocido');
    }
  });

  it('el registro contiene los dos programas con ids estables', () => {
    expect(Object.keys(PROGRAMAS_EMAIL).sort()).toEqual(['narai_base', 'pandoras_saas']);
    for (const program of Object.values(PROGRAMAS_EMAIL)) {
      expect(program.id in PROGRAMAS_EMAIL).toBe(true);
      expect(program.steps.length).toBeGreaterThan(0);
    }
  });
});

describe('programa pandoras_saas', () => {
  it('tiene cinco pasos con ids únicos y su día asignado', () => {
    const ids = SECUENCIA_SAAS.map((step) => step.id);
    expect(new Set(ids).size).toBe(5);
    expect(ids[0]).toBe('saas_01_operador');
    for (const step of SECUENCIA_SAAS) {
      expect(typeof step.day).toBe('number');
      expect(step.subject.length).toBeGreaterThan(0);
      expect(step.body.length).toBeGreaterThan(0);
    }
  });

  it('respeta las reglas de copy: sin precio ni promesas', () => {
    for (const step of SECUENCIA_SAAS) {
      const text = [step.subject, step.preheader, ...step.body, step.cta?.label ?? '']
        .join(' ')
        .toLowerCase();
      for (const term of PROHIBIDO) {
        expect(text).not.toContain(term);
      }
    }
  });
});
