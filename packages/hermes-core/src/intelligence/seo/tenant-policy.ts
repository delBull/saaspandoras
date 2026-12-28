/**
 * Política SEO/AEO/GEO por tenant.
 *
 * Los motores de auditoría son compartidos, pero las recomendaciones no pueden
 * ser iguales para todos: S'Narai opera con un Claim Contract que prohíbe
 * precios, rendimientos, fraccionamiento, fideicomiso, NOM-151, hotel/noches,
 * etc.; Pandora's sí puede usar sus precios públicos y alcance de servicio,
 * siempre sin prometer rendimientos ni resultados.
 *
 * Este módulo es la fuente única de esa política. Reutiliza los slugs canónicos
 * (`snarai`, `pandoras`) y también infiere el tenant por host cuando el
 * llamador no lo pasa.
 */

export type SeoEntityType = 'Organization' | 'Person' | 'Place' | 'Service' | 'Product' | 'Thing' | 'WebSite';

export interface SeoEntity {
  name: string;
  type: SeoEntityType;
  /** URL canónica sólo si está verificada en el repositorio/operación. */
  canonicalUrl?: string;
}

export interface SemanticTriple {
  subject: string;
  predicate: string;
  object: string;
}

export interface TenantSeoPolicy {
  tenantId: string;
  displayName: string;
  /** Si el tenant puede usar precios/montos públicos en contenido y schema. */
  allowPricing: boolean;
  /** Rendimientos, plusvalía, retorno garantizado, riesgo cero, etc. */
  allowPerformanceClaims: boolean;
  /** Tipos Schema.org permitidos para este tenant. */
  allowedSchemaTypes: string[];
  /** Tipos Schema.org que se rechazan en validación para este tenant. */
  forbiddenSchemaTypes: string[];
  /** Términos sensibles que se reportan para revisión humana (no bloquean por sí solos). */
  sensitiveTerms: string[];
  /** Guía de hechos citables para GEO/AEO. */
  factGuidance: string;
  /** Entidades verificadas del tenant para Entity Stacking. */
  entities: SeoEntity[];
  /** Triples semánticos verificados para Semantic Triples / Passage Optimization. */
  semanticTriples: SemanticTriple[];
  /** Matriz de tipos recomendados por intención de página. */
  schemaMatrix: Record<string, string[]>;
}

const PANDORAS_POLICY: TenantSeoPolicy = {
  tenantId: 'pandoras',
  displayName: "Pandora's",
  allowPricing: true,
  allowPerformanceClaims: false,
  allowedSchemaTypes: [
    'Organization',
    'WebSite',
    'WebPage',
    'BreadcrumbList',
    'FAQPage',
    'Service',
    'Product',
    'Offer',
    'Article',
    'CollectionPage',
  ],
  forbiddenSchemaTypes: ['Review', 'AggregateRating', 'FinancialProduct'],
  sensitiveTerms: [
    'rendimiento garantizado',
    'retorno garantizado',
    'plusvalía',
    'riesgo cero',
    'sin riesgo',
    '100%',
    'garantizado',
  ],
  factGuidance:
    'Añadir datos verificables de Pandora\'s: alcance del servicio, precios públicos vigentes cuando existan, fechas, límites y pasos del proceso. Sin prometer rendimientos ni resultados.',
  entities: [
    { name: "Pandora's", type: 'Organization', canonicalUrl: 'https://pandoras.finance' },
    { name: 'Hermes', type: 'Service' },
    { name: 'Growth', type: 'Service' },
    { name: 'RWA', type: 'Service' },
    { name: 'pandoras.finance', type: 'WebSite', canonicalUrl: 'https://pandoras.finance' },
  ],
  semanticTriples: [
    { subject: "Pandora's", predicate: 'ofrece', object: 'Hermes + Growth' },
    { subject: "Pandora's", predicate: 'ofrece', object: 'RWA' },
    { subject: 'Hermes', predicate: 'propone y requiere', object: 'autorización humana' },
    { subject: 'Growth', predicate: 'conecta', object: 'captación, CRM y seguimiento' },
    { subject: 'RWA', predicate: 'estructura mediante due diligence', object: 'activos reales' },
  ],
  schemaMatrix: {
    home: ['Organization', 'WebSite', 'WebPage', 'BreadcrumbList'],
    service: ['Service', 'FAQPage', 'WebPage', 'BreadcrumbList'],
    pricing: ['Service', 'Product', 'Offer', 'FAQPage', 'BreadcrumbList'],
    article: ['Article', 'FAQPage', 'WebPage', 'BreadcrumbList'],
    application: ['WebPage', 'FAQPage', 'BreadcrumbList'],
    generic: ['Organization', 'WebPage', 'BreadcrumbList'],
  },
};

const SNARAI_POLICY: TenantSeoPolicy = {
  tenantId: 'snarai',
  displayName: "S'Narai",
  allowPricing: false,
  allowPerformanceClaims: false,
  allowedSchemaTypes: [
    'Organization',
    'WebSite',
    'WebPage',
    'BreadcrumbList',
    'FAQPage',
    'Place',
    'Article',
    'RealEstateListing',
  ],
  forbiddenSchemaTypes: [
    'Offer',
    'Product',
    'AggregateRating',
    'Review',
    'FinancialProduct',
  ],
  sensitiveTerms: [
    'precio',
    'precios',
    'costo',
    'costos',
    'monto',
    'montos',
    'rendimiento',
    'rendimientos',
    'plusvalía',
    'plusvalia',
    'retorno',
    'retornos',
    'tasa',
    'tasas',
    'fracción',
    'fracciones',
    'fraccionamiento',
    'fideicomiso',
    'NOM-151',
    'hotel',
    'condo-hotel',
    'renta hotelera',
    'noches',
    'tokenización',
    'tokenizar',
    'garantizado',
    'sin riesgo',
    '100%',
  ],
  factGuidance:
    'Añadir hechos verificables del expediente S\'Narai: ubicación, estado de la obra, niveles oficiales, documentos y reglas publicadas. No precios, rendimientos, fraccionamiento, fideicomiso, hotel/noches ni tokens.',
  entities: [
    { name: "S'Narai", type: 'Organization' },
    { name: 'Aztecas Hub S.A.P.I. de C.V.', type: 'Organization' },
    { name: 'Bucerías, Riviera Nayarit', type: 'Place' },
    { name: 'Título de Propiedad', type: 'Thing' },
  ],
  semanticTriples: [
    { subject: "S'Narai", predicate: 'opera bajo', object: 'Aztecas Hub S.A.P.I. de C.V.' },
    { subject: "S'Narai", predicate: 'se ubica en', object: 'Bucerías, Riviera Nayarit' },
    { subject: "S'Narai", predicate: 'instrumento', object: 'Título de Propiedad' },
    { subject: "S'Narai", predicate: 'obra', object: 'aún no inicia' },
    { subject: "S'Narai", predicate: 'acceso', object: 'por fases y con reglas publicadas' },
  ],
  schemaMatrix: {
    home: ['Organization', 'WebSite', 'WebPage', 'BreadcrumbList'],
    project: ['Organization', 'Place', 'Article', 'FAQPage', 'BreadcrumbList'],
    article: ['Article', 'FAQPage', 'WebPage', 'BreadcrumbList'],
    application: ['WebPage', 'FAQPage', 'BreadcrumbList'],
    generic: ['Organization', 'WebPage', 'BreadcrumbList'],
  },
};

const GENERIC_POLICY: TenantSeoPolicy = {
  ...SNARAI_POLICY,
  tenantId: 'generic',
  displayName: 'Tenant',
};

function normalizeTenantKey(value?: string | null): string {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/^org_/, '')
    .replace(/['\s_-]/g, '');
}

/** Infiere el tenant por slug o por host de la URL auditada. */
export function resolveSeoTenantId(tenantId?: string | null, url?: string | null): string {
  const key = normalizeTenantKey(tenantId);
  if (key.includes('snarai')) return 'snarai';
  if (key.includes('pandoras') || key === 'hermes') return 'pandoras';
  try {
    if (url) {
      const host = new URL(url).hostname.toLowerCase();
      if (host.includes('snarai')) return 'snarai';
      if (host.includes('pandoras.finance')) return 'pandoras';
    }
  } catch {
    // URL relativa o inválida: se queda con la política genérica.
  }
  return 'generic';
}

/**
 * Política efectiva del tenant. `tenantId` manda; si no viene, se infiere por URL.
 * Un tenant no configurado usa la política conservadora (sin precios ni performance).
 */
export function getTenantSeoPolicy(tenantId?: string | null, url?: string | null): TenantSeoPolicy {
  const resolved = resolveSeoTenantId(tenantId, url);
  if (resolved === 'pandoras') return PANDORAS_POLICY;
  if (resolved === 'snarai') return SNARAI_POLICY;
  return GENERIC_POLICY;
}

/**
 * Términos sensibles en contexto **afirmativo**. Reportar la palabra suelta
 * marcaba como alerta frases de cumplimiento como «sin retorno garantizado»,
 * «no hay resultado garantizado» o «los montos se revisan en sesión». Se
 * inspecciona la ventana inmediata: si hay negación antes del término o una
 * fórmula de no-publicación después, no es una afirmación sensible.
 */
export function findSensitiveSeoTerms(
  text: string,
  policy: TenantSeoPolicy,
): string[] {
  const lower = String(text || '').toLowerCase();
  if (!lower) return [];
  const found: string[] = [];
  const NEGATION_BEFORE =
    /(?:\b(?:sin|no|ni|nunca|jamás|no\s+hay|no\s+promete|no\s+representa|no\s+ofrece|no\s+garantiza|ausencia\s+de|cero)\b[^.;:\n]{0,70})$/;
  const NON_PUBLIC_AFTER = /^[^.;:\n]{0,90}\b(?:se\s+revisan?\s+en\s+sesi[oó]n|se\s+revisan?\s+con\s+el\s+equipo|no\s+son\s+datos\s+p[uú]blicos|no\s+se\s+publican?|condiciones\s+en\s+sesi[oó]n)\b/;
  const PRICING_TERMS = new Set([
    'precio', 'precios', 'costo', 'costos', 'monto', 'montos', 'tasa', 'tasas',
  ]);
  for (const term of policy.sensitiveTerms) {
    const needle = term.toLowerCase();
    if (!needle) continue;
    let searchFrom = 0;
    while (searchFrom < lower.length) {
      const index = lower.indexOf(needle, searchFrom);
      if (index < 0) break;
      searchFrom = index + needle.length;
      const before = lower.slice(Math.max(0, index - 80), index);
      const after = lower.slice(index + needle.length, index + needle.length + 110);
      if (NEGATION_BEFORE.test(before)) continue;
      if (PRICING_TERMS.has(needle) && NON_PUBLIC_AFTER.test(after)) continue;
      if (!found.includes(term)) found.push(term);
      break;
    }
  }
  return found;
}

export function findMissingSeoEntities(
  text: string,
  policy: TenantSeoPolicy,
): string[] {
  const lower = String(text || '').toLowerCase();
  return policy.entities
    .filter((entity) => !lower.includes(entity.name.toLowerCase()))
    .map((entity) => entity.name);
}

export function findMissingSemanticTriples(
  text: string,
  policy: TenantSeoPolicy,
): SemanticTriple[] {
  const lower = String(text || '').toLowerCase();
  return policy.semanticTriples.filter((triple) => {
    const subject = triple.subject.toLowerCase();
    const object = triple.object.toLowerCase();
    return !(lower.includes(subject) && lower.includes(object));
  });
}

export function schemaTypeAllowed(type: string, policy: TenantSeoPolicy): boolean {
  const clean = String(type || '').trim();
  if (!clean) return false;
  if (policy.forbiddenSchemaTypes.includes(clean)) return false;
  if (policy.allowedSchemaTypes.length === 0) return true;
  return policy.allowedSchemaTypes.includes(clean);
}

export function policySchemaMatrix(policy: TenantSeoPolicy, pageType?: string | null): string[] {
  const key = String(pageType || 'generic').trim().toLowerCase();
  return policy.schemaMatrix[key] ?? policy.schemaMatrix.generic ?? policy.allowedSchemaTypes.slice(0, 4);
}
