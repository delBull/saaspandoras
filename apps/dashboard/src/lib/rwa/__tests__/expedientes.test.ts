import { describe, expect, it } from 'vitest';
import { computeExpedienteChecklist } from '../expedientes';

describe('expediente RWA · checklist estructurado', () => {
  it('marca todos los faltantes cuando está vacío', () => {
    const result = computeExpedienteChecklist({});
    expect(result.complete).toBe(false);
    expect(result.filledSections).toBe(0);
    expect(result.missing.length).toBeGreaterThan(0);
  });

  it('completa cuando las 5 secciones tienen todos sus campos', () => {
    const result = computeExpedienteChecklist({
      asset: { what: 'Edificio', holder: 'Sociedad A', documents: ['escritura'] },
      rights: { whatEachPartyGets: 'Renta', exclusions: 'No incluye suelo', regime: 'Reglas A' },
      governance: { whoDecides: 'Comité', majority: '75%', writtenRules: 'Contrato' },
      evidence: { documents: ['escritura'], missing: ['avalúo'], confirmedBy: 'Notario' },
      exit: { howToExit: 'Venta', noticePeriods: '90 días', conditions: 'Aviso escrito' },
    });
    expect(result.complete).toBe(true);
    expect(result.missing).toEqual([]);
    expect(result.filledSections).toBe(5);
  });
});
