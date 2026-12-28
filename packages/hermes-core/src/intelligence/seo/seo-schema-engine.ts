/**
 * 🏛️ Hermes OS — Structured Data & Schema.org Engine (F4)
 * apps/dashboard/src/lib/@/intelligence/seo/seo-schema-engine.ts
 */

import { WebExtractTool } from '../../tools/web/web-extract-tool';
import { SeoSchemaInput, SeoSchemaReport } from './contracts';
import { getTenantSeoPolicy, policySchemaMatrix } from './tenant-policy';

export class SeoSchemaEngine {
  public static async analyze(input: SeoSchemaInput): Promise<SeoSchemaReport> {
    const extracted = await WebExtractTool.execute({
      url: input.url,
      html: input.html,
    });
    const policy = getTenantSeoPolicy(input.tenantId, input.url || extracted.url);

    const schemasFound: string[] = [];
    const validationErrors: string[] = [];
    const policyWarnings: string[] = [];
    let hasRealEstateSchema = false;
    let hasOrganizationSchema = false;
    let hasFaqSchema = false;

    // Un bloque JSON-LD válido puede venir como nodo suelto o como `@graph`
    // (varios nodos tipados dentro de un mismo script). El validador anterior
    // sólo miraba el `@type` de la raíz y marcaba como error cualquier
    // `@graph` bien formado. Se expande el grafo conservando el `@context`
    // heredado para validar cada nodo real.
    const nodes: Array<Record<string, unknown>> = [];
    for (const block of extracted.jsonLd) {
      if (typeof block !== 'object' || block === null) {
        validationErrors.push('Bloque JSON-LD no es un objeto válido.');
        continue;
      }
      const raw = block as Record<string, unknown>;
      if (Array.isArray(raw)) {
        for (const entry of raw) {
          if (typeof entry === 'object' && entry !== null && !Array.isArray(entry)) {
            nodes.push(entry as Record<string, unknown>);
          } else {
            validationErrors.push('Bloque JSON-LD no es un objeto válido.');
          }
        }
        continue;
      }
      if (Array.isArray(raw['@graph'])) {
        const graphContext = raw['@context'];
        for (const entry of raw['@graph'] as unknown[]) {
          if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
            validationErrors.push('Nodo de @graph JSON-LD no es un objeto válido.');
            continue;
          }
          const node = entry as Record<string, unknown>;
          nodes.push(
            node['@context'] === undefined && graphContext !== undefined
              ? { ...node, '@context': graphContext }
              : node,
          );
        }
      } else {
        nodes.push(raw);
      }
    }

    for (const raw of nodes) {
      const ctx = String(raw['@context'] || '');
      if (!ctx.includes('schema.org')) {
        validationErrors.push(`@context debe ser "https://schema.org", recibido: "${ctx}"`);
      }

      const rawType = raw['@type'];
      const types = Array.isArray(rawType) ? rawType.map((t) => String(t)) : [String(rawType || '')];
      for (const type of types) {
        if (!type) {
          validationErrors.push('Bloque JSON-LD carece de propiedad "@type".');
          continue;
        }
        schemasFound.push(type);
        if (policy.forbiddenSchemaTypes.includes(type)) {
          validationErrors.push(
            `Schema "${type}" no permitido para ${policy.tenantId}: revisar política SEO/AEO del tenant.`,
          );
        } else if (policy.allowedSchemaTypes.length > 0 && !policy.allowedSchemaTypes.includes(type)) {
          policyWarnings.push(
            `Schema "${type}" fuera de la matriz recomendada para ${policy.tenantId}.`,
          );
        }
        if (type === 'RealEstateListing' || type === 'SingleFamilyResidence' || type === 'Accommodation' || type === 'Place') {
          hasRealEstateSchema = true;
        }
        if (type === 'Organization' || type === 'Corporation') {
          hasOrganizationSchema = true;
        }
        if (type === 'FAQPage') {
          hasFaqSchema = true;
        }
      }
    }

    // Generar recomendación conservadora si faltan esquemas base. Nunca se
    // inventan precios, ofertas, calificaciones ni reseñas: los precios sólo se
    // agregan cuando el tenant los autoriza y existe un valor verificado en la
    // página, algo que este motor no puede suponer.
    let recommendedJsonLd: Record<string, unknown> | undefined;
    if (!hasRealEstateSchema && !hasOrganizationSchema && !hasFaqSchema) {
      const url = extracted.url || input.url || '';
      let isRoot = false;
      let origin: string | null = null;
      try {
        const parsed = new URL(url);
        isRoot = parsed.pathname === '/' || parsed.pathname === '';
        origin = parsed.origin;
      } catch {
        isRoot = false;
      }
      const name = extracted.title || policy.displayName;
      const description = extracted.metaDescription || undefined;
      const baseTypes = policySchemaMatrix(policy, isRoot ? 'home' : 'generic');
      const primaryType = isRoot ? 'Organization' : 'WebPage';
      recommendedJsonLd = {
        '@context': 'https://schema.org',
        '@type': primaryType === 'Organization' ? 'Organization' : 'WebPage',
        name,
        ...(url ? { url } : {}),
        ...(description ? { description } : {}),
        ...(primaryType === 'WebPage' && origin
          ? {
              isPartOf: {
                '@type': 'WebSite',
                url: origin,
              },
            }
          : {}),
      };
    }

    return {
      schemasFound,
      jsonLdBlocks: extracted.jsonLd,
      hasRealEstateSchema,
      hasOrganizationSchema,
      hasFaqSchema,
      validationErrors,
      recommendedJsonLd,
      tenantId: policy.tenantId,
      allowedSchemaTypes: policy.allowedSchemaTypes,
      policyWarnings,
    };
  }
}
