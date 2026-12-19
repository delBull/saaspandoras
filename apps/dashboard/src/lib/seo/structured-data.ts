/**
 * 🧱 Constructores de datos estructurados (schema.org) para las páginas públicas.
 *
 * Todos los valores provienen de configuración del repositorio o de la fila del
 * tenant. No se inventan cifras, precios, calificaciones ni redes sociales: un
 * dato que no existe simplemente no se emite.
 *
 * Los objetos se serializan una sola vez en el servidor con `<JsonLd>`.
 */
import {
  SITE_URL,
  SITE_NAME,
  SITE_DESCRIPTION,
  SITE_LOGO_PATH,
  absoluteUrl,
} from "./site";

export type JsonLdNode = Record<string, unknown>;

const ORGANIZATION_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;

/**
 * Cuenta declarada en los metadatos del layout raíz (`twitter.creator`).
 * Si esa cuenta cambia, cambia aquí: es la única referencia social verificable
 * en el repositorio.
 */
const ORGANIZATION_SAME_AS = ["https://x.com/pandoras_w2e"] as const;

/** Organización dueña del sitio (Pandora's). Va una sola vez, en el layout. */
export function organizationSchema(): JsonLdNode {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": ORGANIZATION_ID,
    name: SITE_NAME,
    url: SITE_URL,
    description: SITE_DESCRIPTION,
    logo: {
      "@type": "ImageObject",
      url: absoluteUrl(SITE_LOGO_PATH),
    },
    sameAs: [...ORGANIZATION_SAME_AS],
  };
}

/** Sitio como entidad navegable. Sin `SearchAction`: no existe buscador público. */
export function websiteSchema(): JsonLdNode {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    url: SITE_URL,
    name: SITE_NAME,
    description: SITE_DESCRIPTION,
    inLanguage: "es-MX",
    publisher: { "@id": ORGANIZATION_ID },
  };
}

/** Organización del tenant, con lo que la fila de `projects` sí contiene. */
export function tenantOrganizationSchema(input: {
  name: string;
  path: string;
  description?: string | null;
  logoUrl?: string | null;
  website?: string | null;
}): JsonLdNode {
  const url = absoluteUrl(input.path);
  const node: JsonLdNode = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${url}#organization`,
    name: input.name,
    url,
    parentOrganization: { "@id": ORGANIZATION_ID },
  };

  if (input.description) node.description = input.description;
  if (input.logoUrl) {
    node.logo = {
      "@type": "ImageObject",
      url: /^https?:\/\//i.test(input.logoUrl)
        ? input.logoUrl
        : absoluteUrl(input.logoUrl),
    };
  }
  if (input.website) node.sameAs = [input.website];

  return node;
}

/** Página concreta dentro del sitio. */
export function webPageSchema(input: {
  name: string;
  path: string;
  description?: string | null;
  inLanguage?: string;
}): JsonLdNode {
  const url = absoluteUrl(input.path);
  const node: JsonLdNode = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${url}#webpage`,
    url,
    name: input.name,
    isPartOf: { "@id": WEBSITE_ID },
    inLanguage: input.inLanguage ?? "es-MX",
  };
  if (input.description) node.description = input.description;
  return node;
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

/** Migas de pan. El primer elemento debe ser la raíz pública. */
export function breadcrumbSchema(items: readonly BreadcrumbItem[]): JsonLdNode {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export interface FaqSchemaItem {
  question: string;
  answer: string;
}

/**
 * FAQPage schema. Sólo se emite donde la misma pregunta y respuesta son
 * visibles en la página; nunca para contenido oculto.
 */
export function faqPageSchema(items: readonly FaqSchemaItem[]): JsonLdNode {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}
