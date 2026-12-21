/**
 * Registro de programas de email: elección por organización y guardas de copy.
 */
import { describe, it, expect } from 'vitest';

import {
  selectEmailProgram,
  selectEmailProgramForSource,
  PROGRAMA_EMAIL_DEFAULT,
  PROGRAMAS_EMAIL,
} from '../templates/programs';
import { SECUENCIA_BASE, SECUENCIA_PENDIENTE_RECURSOS } from '../templates/narai/program';
import { SECUENCIA_SAAS } from '../templates/pandoras/program';
import { SECUENCIA_RWA } from '../templates/pandoras/rwa-program';
import { SECUENCIA_INVEST } from '../templates/pandoras/invest-program';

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

  it('el registro contiene los programas con ids estables', () => {
    expect(Object.keys(PROGRAMAS_EMAIL).sort()).toEqual([
      'narai_base',
      'pandoras_invest',
      'pandoras_rwa',
      'pandoras_saas',
    ]);
    for (const program of Object.values(PROGRAMAS_EMAIL)) {
      expect(program.id in PROGRAMAS_EMAIL).toBe(true);
      expect(program.steps.length).toBeGreaterThan(0);
    }
  });
});

describe('selectEmailProgramForSource', () => {
  const base = selectEmailProgram('pandoras_saas');

  it('usa el programa mapeado cuando la fuente coincide', () => {
    const pick = selectEmailProgramForSource({
      selection: base,
      bySource: { landing_rwa: 'pandoras_rwa' },
      source: 'landing_rwa',
    });
    expect(pick.matchedBy).toBe('source');
    expect(pick.selection.program?.id).toBe('pandoras_rwa');
  });

  it('sin mapeo usa el programa de la organización', () => {
    const pick = selectEmailProgramForSource({
      selection: base,
      bySource: { landing_rwa: 'pandoras_rwa' },
      source: 'landing_growth',
    });
    expect(pick.matchedBy).toBe('tenant');
    expect(pick.selection.program?.id).toBe('pandoras_saas');
  });

  it('un programa mapeado inexistente no cae al de la organización', () => {
    const pick = selectEmailProgramForSource({
      selection: base,
      bySource: { landing_rwa: 'programa_inventado' },
      source: 'landing_rwa',
    });
    expect(pick.matchedBy).toBe('missing');
    expect(pick.selection.program).toBeNull();
  });
});

describe('secuencia base de S\'Narai (recortada)', () => {
  const MARKER = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;

  function markersOf(step: (typeof SECUENCIA_BASE)[number]): string[] {
    const text = [step.subject, step.preheader, ...step.body, step.cta?.label ?? '', step.cta?.href ?? ''].join(' ');
    return (text.match(MARKER) ?? []).map((hit) => hit.replace(/[{}\s]/g, ''));
  }

  it('quedan cuatro pasos enviables en los días 0, 3, 7 y 14', () => {
    expect(SECUENCIA_BASE.map((step) => step.day)).toEqual([0, 3, 7, 14]);
    expect(SECUENCIA_BASE.map((step) => step.id)).toEqual([
      'narai_01_documento',
      'narai_02_como_se_lee',
      'narai_03_el_ano',
      'narai_10_salida',
    ]);
  });

  it('ningún paso activo depende de un recurso sin configurar', () => {
    // `documentoUrl` tiene respaldo del dossier; `nombre` es opcional por diseño.
    const resolvable = new Set(['documentoUrl', 'nombre']);
    for (const step of SECUENCIA_BASE) {
      for (const marker of markersOf(step)) {
        expect(resolvable.has(marker), `paso ${step.id} pide ${marker}`).toBe(true);
      }
    }
  });

  it('el paso de los seis puntos no manda a ningún carrusel', () => {
    const step = SECUENCIA_BASE.find((item) => item.id === 'narai_02_como_se_lee');
    expect(step).toBeDefined();
    expect(step!.cta).toBeUndefined();
    const body = step!.body.join('\n');
    for (const punto of ['Las partes', 'Lo que se transmite', 'El calendario', 'La operación', 'Los límites', 'La salida']) {
      expect(body).toContain(punto);
    }
  });

  it('respeta las reglas de copy: sin precio ni promesas', () => {
    for (const step of SECUENCIA_BASE) {
      const text = [step.subject, step.preheader, ...step.body, step.cta?.label ?? '']
        .join(' ')
        .toLowerCase();
      for (const term of PROHIBIDO) {
        expect(text).not.toContain(term);
      }
    }
  });
});

describe('pasos pendientes de recursos', () => {
  it('conserva los ocho pasos retirados, con su clave y su motivo', () => {
    expect(SECUENCIA_PENDIENTE_RECURSOS).toHaveLength(8);
    for (const pending of SECUENCIA_PENDIENTE_RECURSOS) {
      expect(pending.requires.length).toBeGreaterThan(0);
      expect(pending.requires).toContain(pending.configKey);
      expect(pending.needs.length).toBeGreaterThan(0);
      expect(typeof pending.step.day).toBe('number');
    }
  });

  it('todo marcador de un paso pendiente está declarado en `requires`', () => {
    for (const pending of SECUENCIA_PENDIENTE_RECURSOS) {
      const text = [pending.step.subject, ...pending.step.body, pending.step.cta?.href ?? ''].join(' ');
      const markers = (text.match(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g) ?? []).map((hit) =>
        hit.replace(/[{}\s]/g, ''),
      );
      for (const marker of markers) {
        if (marker === 'nombre') continue;
        expect(pending.requires, `paso ${pending.step.id} pide ${marker}`).toContain(marker);
      }
    }
  });

  it('activos y pendientes no comparten id', () => {
    const active = SECUENCIA_BASE.map((step) => step.id);
    const pending = SECUENCIA_PENDIENTE_RECURSOS.map((item) => item.step.id);
    for (const id of pending) expect(active).not.toContain(id);
    expect(new Set([...active, ...pending]).size).toBe(active.length + pending.length);
  });

  it('el paso de la objeción pide reescritura además de URL', () => {
    const renta = SECUENCIA_PENDIENTE_RECURSOS.find((item) => item.step.id === 'narai_08_renta');
    expect(renta?.configKey).toBe('faqUrl');
    // El humanizador bloquea «renta» y «noches»: sin reescritura no saldría.
    expect(renta?.copyWarning).toBeTruthy();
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

describe('programa pandoras_rwa', () => {
  const MARKER = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;
  const allowedMarkers = new Set([
    'nombre',
    'rwaUrl',
    'rwaEstructuraUrl',
    'rwaAuditoriaUrl',
    'panelUrl',
    'agendaUrl',
  ]);

  it('tiene cinco pasos con ids únicos y días 0, 3, 7, 14 y 21', () => {
    const ids = SECUENCIA_RWA.map((step) => step.id);
    expect(new Set(ids).size).toBe(5);
    expect(ids[0]).toBe('rwa_01_expediente');
    expect(SECUENCIA_RWA.map((step) => step.day)).toEqual([0, 3, 7, 14, 21]);
    for (const step of SECUENCIA_RWA) {
      expect(step.subject.length).toBeGreaterThan(0);
      expect(step.body.length).toBeGreaterThan(0);
    }
  });

  it('sólo usa marcadores declarados en la configuración del tenant', () => {
    for (const step of SECUENCIA_RWA) {
      const text = [
        step.subject,
        step.preheader,
        ...step.body,
        step.cta?.label ?? '',
        step.cta?.href ?? '',
      ].join(' ');
      const markers = (text.match(MARKER) ?? []).map((hit) => hit.replace(/[{}\s]/g, ''));
      for (const marker of markers) {
        expect(allowedMarkers.has(marker), `paso ${step.id} pide ${marker}`).toBe(true);
      }
    }
  });

  it('respeta las reglas de copy, incluida la lista en inglés del humanizador', () => {
    const extra = ['price', 'yield', 'guaranteed', 'fractional', 'nights', 'rental', 'invest', 'appreciation'];
    for (const step of SECUENCIA_RWA) {
      const text = [step.subject, step.preheader, ...step.body, step.cta?.label ?? '']
        .join(' ')
        .toLowerCase();
      for (const term of [...PROHIBIDO, ...extra]) {
        expect(text, `paso ${step.id} contiene "${term}"`).not.toContain(term);
      }
    }
  });
});
