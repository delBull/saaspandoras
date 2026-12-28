import { describe, expect, it } from 'vitest';
import {
  findSensitiveSeoTerms,
  getTenantSeoPolicy,
  resolveSeoTenantId,
  schemaTypeAllowed,
} from '../tenant-policy';
import { SeoSchemaEngine } from '../seo-schema-engine';
import { SeoContentEngine } from '../seo-content-engine';
import { GeoCitabilityEngine } from '../../geo/geo-citability-engine';

describe('Política SEO/AEO/GEO por tenant', () => {
  it('S\'Narai prohíbe precios/rendimientos; Pandora\'s permite precios públicos pero no promesas', () => {
    const snarai = getTenantSeoPolicy('snarai');
    expect(snarai.allowPricing).toBe(false);
    expect(snarai.allowPerformanceClaims).toBe(false);
    expect(snarai.forbiddenSchemaTypes).toContain('Offer');
    expect(snarai.forbiddenSchemaTypes).toContain('Product');

    const pandoras = getTenantSeoPolicy('pandoras');
    expect(pandoras.allowPricing).toBe(true);
    expect(pandoras.allowPerformanceClaims).toBe(false);
    expect(pandoras.allowedSchemaTypes).toContain('Offer');
    expect(pandoras.forbiddenSchemaTypes).toContain('AggregateRating');
  });

  it('infere tenant por host cuando no viene explícito', () => {
    expect(resolveSeoTenantId(undefined, 'https://snarai.aztecaz.xyz/')).toBe('snarai');
    expect(resolveSeoTenantId(undefined, 'https://pandoras.finance/es/hermes')).toBe('pandoras');
    expect(resolveSeoTenantId(undefined, 'https://example.com')).toBe('generic');
  });

  it('valida schema permitido y detecta términos sensibles según tenant', () => {
    expect(schemaTypeAllowed('Offer', getTenantSeoPolicy('snarai'))).toBe(false);
    expect(schemaTypeAllowed('Offer', getTenantSeoPolicy('pandoras'))).toBe(true);
    expect(findSensitiveSeoTerms('Rendimiento garantizado del 15%', getTenantSeoPolicy('snarai')).length).toBeGreaterThan(0);
    expect(findSensitiveSeoTerms('Precios públicos del servicio', getTenantSeoPolicy('pandoras')).includes('precio')).toBe(false);
  });

  it('no marca como sensibles las negaciones de cumplimiento ni los montos que se revisan en sesión', () => {
    const policy = getTenantSeoPolicy('snarai');
    expect(
      findSensitiveSeoTerms(
        'No hay retorno fijo ni garantizado. Sin retorno garantizado. Las condiciones, montos y disponibilidad se revisan en sesión con el equipo.',
        policy,
      ),
    ).toEqual([]);
    expect(findSensitiveSeoTerms('Retorno garantizado del 15% anual', policy)).toEqual(
      expect.arrayContaining(['retorno', 'garantizado']),
    );
  });

  it('SeoSchemaEngine rechaza Offer en S\'Narai y no inventa ofertas/precios al recomendar', async () => {
    const html = `<html><head><title>S'Narai</title>
      <script type="application/ld+json">{"@context":"https://schema.org","@type":"Offer","price":"10"}</script>
      </head><body><h1>S'Narai</h1></body></html>`;
    const report = await SeoSchemaEngine.analyze({ url: 'https://snarai.aztecaz.xyz/', html, tenantId: 'snarai' });
    expect(report.validationErrors.some((e) => e.includes('Offer'))).toBe(true);

    const empty = await SeoSchemaEngine.analyze({
      url: 'https://snarai.aztecaz.xyz/',
      html: '<html><head><title>S\'Narai</title></head><body><h1>S\'Narai</h1></body></html>',
      tenantId: 'snarai',
    });
    expect(empty.recommendedJsonLd).toBeDefined();
    expect(JSON.stringify(empty.recommendedJsonLd)).not.toContain('Offer');
    expect(JSON.stringify(empty.recommendedJsonLd)).not.toContain('price');
  });

  it('Geo recomienda hechos sin precios/rendimientos en S\'Narai y sí puede mencionar precios públicos en Pandora\'s', async () => {
    const html = '<html><head><title>Proyecto</title></head><body><h1>Proyecto</h1><p>Texto corto.</p></body></html>';
    const snarai = await GeoCitabilityEngine.analyze({
      url: 'https://snarai.aztecaz.xyz/',
      htmlContent: html,
      tenantId: 'snarai',
    });
    const snaraiRecom = snarai.recommendations.join(' ');
    expect(snaraiRecom).not.toContain('Añadir datos cuantitativos precisos (precios, rendimientos');
    expect(snaraiRecom).toContain('No precios, rendimientos');

    const pandoras = await GeoCitabilityEngine.analyze({
      url: 'https://pandoras.finance/es/hermes',
      htmlContent: html,
      tenantId: 'pandoras',
    });
    expect(pandoras.recommendations.join(' ')).toContain('precios públicos');
    expect(pandoras.generatedLlmsTxt).toContain('Hermes');
    expect(pandoras.generatedLlmsTxt).not.toContain('/dealroom');
  });

  it('SeoContentEngine reporta entidades/triples faltantes y términos sensibles del tenant', async () => {
    const text = 'S\'Narai es un desarrollo residencial boutique en Bucerías. Ofrece rendimiento garantizado.';
    const report = await SeoContentEngine.analyze({
      text,
      url: 'https://snarai.aztecaz.xyz/',
      tenantId: 'snarai',
    });
    expect(report.tenantId).toBe('snarai');
    expect(report.missingEntities?.length).toBeGreaterThan(0);
    expect(report.missingTriples?.length).toBeGreaterThan(0);
    expect(report.sensitiveTermsFound).toContain('rendimiento');
  });
});
