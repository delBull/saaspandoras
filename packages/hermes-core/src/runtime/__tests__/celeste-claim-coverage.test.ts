/**
 * Celeste deal pack · Claim Contract coverage regression
 *
 * Contexto: el Claim Contract de Pandora's bloqueaba respuestas legítimas sobre
 * Celeste (PDR-63C2E9) con UNSUPPORTED_CLAIM_COMPOSITION porque los hechos del
 * deal pack no estaban declarados en PANDORAS_ECOSYSTEM_CLAIMS.
 */

import { describe, it, expect } from 'vitest';
import { ClaimContractEngine, PANDORAS_CANONICAL_CLAIM_CONTRACT } from '../../knowledge/claim-contract-engine';
import { PANDORAS_ECOSYSTEM_CLAIMS } from '../../knowledge/ecosystem-doctrine';

const CELESTE_REPLY = `Sobre Celeste: la propuesta vigente es PDR-63C2E9 v3.0 en DRAFT, sin firmar ni aceptado. Annie es la nueva encargada comercial y Eduardo es el contacto principal.
Hay 104 fracciones disponibles: 2 recámaras ≈ USD 138,000; 3 recámaras ≈ USD 181,000; ticket promedio USD 155,000.
La inversión es configuración inicial USD 2,500 + operación USD 1,800/mes × 3 = USD 7,900 por el primer ciclo de 90 días, con pauta aparte de USD 1,500–3,000/mes.
Incluye 4 piezas de contenido/mes, seguimiento y reporte semanal.
La Estancia Discovery cuesta USD 250/noche, descontable del anticipo, con reglas de la "Estancia Discovery" (USD 250/noche) pendientes de confirmar.
Faltan confirmar precios exactos.
No se garantizan ventas, prospectos ni visitas; se garantiza proceso, operación y medición con reporte semanal.
Celeste conserva marca, inventario, precio, cierre y relación con el comprador.`;

describe('Celeste Deal Pack — Claim Contract coverage', () => {
  it('declara los claims de Celeste como TENANT_RESTRICTED dentro del contrato de Pandora\'s', () => {
    const celesteClaims = PANDORAS_ECOSYSTEM_CLAIMS.filter((c) => c.claimId.startsWith('claim_celeste_'));
    expect(celesteClaims.length).toBeGreaterThanOrEqual(8);
    for (const claim of celesteClaims) {
      expect(claim.disclosureClearance).toBe('TENANT_RESTRICTED');
      expect(claim.provenance.ipfsCid).toMatch(/^bafkrei[a-z2-7]{52,60}$/);
      expect(claim.provenance.contentHash).toMatch(/^[a-f0-9]{64}$/i);
    }
    expect(PANDORAS_CANONICAL_CLAIM_CONTRACT.claims.some((c) => c.claimId === 'claim_celeste_inventory_pricing')).toBe(true);
  });

  it('evalúa como cubierta una respuesta con los hechos aprobados de Celeste', () => {
    const coverage = ClaimContractEngine.evaluateClaimCoverage(CELESTE_REPLY, 'pandoras');
    expect(coverage.complete).toBe(true);
    expect(coverage.unsupportedSegments).toEqual([]);
    expect(coverage.matchedClaimsCount).toBeGreaterThan(0);
  });

  it('cubre específicamente los segmentos que antes bloqueaban la respuesta', () => {
    const blocked = [
      'precios',
      'precios exactos.',
      'reglas de la "Estancia Discovery" (USD 250/noche).',
      'Faltan confirmar precios exactos.',
    ];
    for (const segment of blocked) {
      const coverage = ClaimContractEngine.evaluateClaimCoverage(segment, 'pandoras');
      expect(coverage.complete, `segmento: ${segment}`).toBe(true);
    }
  });

  it('no autoriza un claim material inventado sobre rendimientos garantizados', () => {
    const coverage = ClaimContractEngine.evaluateClaimCoverage(
      'Garantizamos un rendimiento fijo del 12% anual sobre la inversión en Bitcoin.',
      'pandoras'
    );
    expect(coverage.complete).toBe(false);
  });

  it('bloquea la divulgación de claims TENANT_RESTRICTED a un usuario público (WhatsApp/lead)', () => {
    const disclosure = ClaimContractEngine.validateDisclosureAuthorization(CELESTE_REPLY, 'pandoras', 'USER');
    expect(disclosure.valid).toBe(false);
    expect(disclosure.violations.some((v) => v.code === 'RESTRICTED_KNOWLEDGE')).toBe(true);

    const leadDisclosure = ClaimContractEngine.validateDisclosureAuthorization(CELESTE_REPLY, 'pandoras', 'LEAD');
    expect(leadDisclosure.valid).toBe(false);
  });

  it('permite la divulgación de Celeste a un rol interno autorizado', () => {
    const disclosure = ClaimContractEngine.validateDisclosureAuthorization(CELESTE_REPLY, 'pandoras', 'OWNER');
    expect(disclosure.valid).toBe(true);
  });
});
