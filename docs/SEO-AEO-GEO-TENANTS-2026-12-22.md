# SEO / AEO / GEO por tenant — ajustes 2026-12-22

Estado: `IMPLEMENTED` en código local (pendiente commit/push/deploy). Aplica a los dos tenants activos: **Pandora's** (interno) y **S'Narai**.

## 1. Política por tenant

Fuente única: `packages/hermes-core/src/intelligence/seo/tenant-policy.ts`.
Si no se pasa `tenantId`, se infiere por host (`pandoras.finance` → `pandoras`; `snarai.*` → `snarai`; desconocido → conservador).

| Regla | S'Narai | Pandora's |
|---|---|---|
| Precios/montos públicos | **No** | **Sí** (precios públicos vigentes) |
| Rendimientos / plusvalía / retorno garantizado | **No** | **No** |
| Schema `Offer` / `Product` | **Prohibido** | Permitido (sólo con precio verificado; el generador no inventa ofertas) |
| Schema `AggregateRating` / `Review` / `FinancialProduct` | **Prohibido** | **Prohibido** |
| Schema recomendado base | Organization, WebSite, WebPage, BreadcrumbList, FAQPage, Place, Article | Organization, WebSite, WebPage, BreadcrumbList, FAQPage, Service, Product, Offer, Article |
| Términos sensibles | precio, costo, monto, rendimiento, plusvalía, retorno, tasa, fracción, fraccionamiento, fideicomiso, NOM-151, hotel, condo-hotel, renta hotelera, noches, tokenización, tokenizar, garantizado, sin riesgo, 100% | rendimiento garantizado, retorno garantizado, plusvalía, riesgo cero, sin riesgo, 100%, garantizado |
| Entidades verificadas | S'Narai, Aztecas Hub S.A.P.I. de C.V., Bucerías, Riviera Nayarit, Título de Propiedad | Pandora's, Hermes, Growth, RWA, pandoras.finance |
| Triples semánticos | S'Narai opera bajo Aztecas Hub; se ubica en Bucerías; instrumento Título de Propiedad; obra aún no inicia; acceso por fases | Pandora's ofrece Hermes + Growth y RWA; Hermes propone y requiere autorización humana; Growth conecta captación/CRM/seguimiento; RWA estructura activos reales mediante due diligence |

## 2. Cambios de código implementados

- **`GeoCitabilityEngine`**: acepta `tenantId`; recomendaciones de hechos citables ahora son por tenant.
  - S'Narai ya no recibe “añadir precios, rendimientos”; recibe expediente, ubicación, estado de obra, niveles y reglas.
  - Pandora's sí puede recibir “precios públicos vigentes”, sin prometer rendimientos.
  - Reporta `sensitiveTermsFound` para revisión humana.
  - `generateLlmsTxt` ya no inventa `/dealroom`, tokenomics, fideicomiso, rendimientos ni DAO; usa entidades/triples de la política y sólo la URL proporcionada.
- **`SeoSchemaEngine`**: acepta `tenantId`; valida tipos prohibidos por tenant; `recommendedJsonLd` es conservador (Organization/WebPage) y **nunca** inventa `Offer`, precios, ratings o reseñas.
- **`SeoContentEngine`**: acepta `tenantId`; reporta `missingEntities`, `missingTriples` y `sensitiveTermsFound`; avisa si un keyword objetivo es sensible para el tenant.
- **Cron `/api/cron/seo-visibility`**: pasa `organizationSlug` a los motores, guarda `schemaValidationErrors`, `schemaPolicyWarnings`, `missingEntities`, `missingTriples`, `sensitiveTermsFound` y resume páginas con errores de política o términos sensibles.
- **Tests**: `tenant-seo-policy.test.ts` (6 tests) + `seo-engine.test.ts` actualizado; `bun x vitest run src/intelligence` → **16 passed, 6 skipped**.

## 3. Lo que sigue siendo externo (no se puede fabricar)

Estos conceptos no se resuelven con un motor local porque requieren fuentes reales:

- **Query Fan-Outs**: hay que ejecutar consultas reales en Google/Perplexity/ChatGPT/Gemini, registrar las subconsultas y qué URLs citan. No se inventan resultados.
- **Non-Branded Mentions / Citation Seed Sites / Third-Party Listicles / Press Syndication**: requieren fuentes públicas, contacto editorial y aprobación humana.
- **Medición de citas en respuestas de IA**: guardar consulta, fecha, motor, URL citada y captura; sin esto, cualquier métrica sería inventada.

### Proceso editorial externo (propuesta + aprobación humana)

1. Propuesta con: URL fuente, consulta objetivo, entidad/triple que cubre, extracto y evidencia.
2. Revisión de claim contract y política del tenant (S'Narai no precios/rendimientos; Pandora's sí precios públicos, nunca rendimientos).
3. Aprobación humana explícita.
4. Publicación manual en el sitio/medio; nunca automática.
5. Registro de URL publicada + fecha + captura; medición posterior de menciones/citas.
