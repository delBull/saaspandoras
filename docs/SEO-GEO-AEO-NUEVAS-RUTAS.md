# SEO · GEO · AEO para creación de rutas y contenido nuevo

**Fecha:** 30 dic 2026. **Uso:** checklist obligatorio antes de aprobar/schedulear una ruta, landing, post de blog o pieza con landing propia (como la Ruta Santa Claus).
**Motores existentes:** `packages/hermes-core/src/intelligence/seo` (`SeoAuditEngine`, `SeoSchemaEngine`, `SeoContentEngine`, `SeoCompetitorEngine`, `tenant-policy.ts`), `intelligence/geo/geo-citability-engine.ts`, cron `/api/cron/seo-visibility` (snapshots en `seo_visibility_snapshots`), `apps/dashboard/src/app/robots.ts`, sitemap y API `llms.txt`.

## 1. Antes de crear una ruta nueva

### SEO clásico
- [ ] URL canónica clara y estable (`/r/<org>/<keyword>` o `/es/...`); sin duplicados ni parámetros indexables.
- [ ] `title` único (≤ 60 caracteres útiles) y `description` con propuesta de valor real.
- [ ] `canonical` y `og:url` con el dominio de entorno (`SITE_URL`), no hardcodeado.
- [ ] Open Graph/Twitter card con imagen existente (`SITE_SOCIAL_IMAGE` o media propia 1200×630).
- [ ] Enlazada desde al menos una página padre (landing/blog/calendario) y con enlaces internos relevantes.
- [ ] En `sitemap` (o discovery del tenant) y no bloqueada en `robots`.
- [ ] Sin `noindex` accidental (las landings `/r/` de entregables sí son indexables; login/portal no).
- [ ] Contenido útil en HTML servidor (no depende de JS para lo esencial).

### AEO (Answer Engine Optimization)
- [ ] Una pregunta principal como H1/H2 y respuesta directa en las primeras 40–60 palabras.
- [ ] Sección FAQ con preguntas reales y respuestas concisas; si aplica `FAQPage` JSON-LD **solo** con preguntas visibles en la página.
- [ ] Datos verificables con fuente (sin cifras inventadas; si falta, `UNKNOWN`/no mostrar).
- [ ] Entidades nombradas consistentes (Pandora's, Hermes, Growth, RWA, keyword) sin sinónimos que confundan.
- [ ] Schema permitido por la política del tenant: `Organization`, `WebPage`, `FAQPage`, `BreadcrumbList` (prohibidos: `Offer`, `Product`, `AggregateRating`, `Review`, `FinancialProduct`).

### GEO (Generative Engine Optimization)
- [ ] Respuestas autocontenidas que sobrevivan a un recorte (definición → cómo funciona → siguiente paso).
- [ ] `llms.txt`/robots de IA revisados (`/api/public/discovery/[slug]/llms`, `robots.ts`); permitir bots de IA que la política del tenant acepte.
- [ ] Triples semánticos claros (sujeto → predicado → objeto) y glosario mínimo.
- [ ] Citabilidad: fechas, responsables, metodología y límites explícitos; sin claims de rendimiento/liquidez.
- [ ] Enlaces con UTM (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`) para medir tráfico real desde cada motor/canal.

## 2. Antes de aprobar contenido que promete una keyword/entregable

- [ ] Keyword configurada en `projects.extra_config.community.keywords` (sin config no hay DM).
- [ ] Entregable en `deliverables` con `pdfUrl`/`url` HTTP 200 y `landingUrl` HTTP 200.
- [ ] Plantilla en `dmTemplatesByKeyword` usa `{{deliverableUrl}}` y no promete nada extra.
- [ ] Landing `/r/<org>/<keyword>` responde 200 y muestra el PDF + captura de correo.
- [ ] Pieza `approved = true` por humano y `promise_keyword`/`deliverable_code` correctos.
- [ ] UTM de la pieza coincide con la campaña (`utm_content=pandoras-<serie>`).

## 3. Automatización existente y qué falta

| Pieza | Estado | Siguiente paso |
|---|---|---|
| Auditoría SEO/GEO semanal | Cron `/api/cron/seo-visibility` guarda snapshot por tenant con política conservadora (`tenant-policy.ts`) | Alertas/digest cuando `criticalIssues > 0` y creación de tareas |
| Motores SEO/AEO/GEO | `SeoAuditEngine`, `SeoSchemaEngine`, `SeoContentEngine`, `GeoCitabilityEngine` | Exponer preflight en creación de rutas del portal |
| Sitemap/robots/llms.txt | Existen en dashboard para Pandora's/discovery | Extender por tenant al crear rutas nuevas |
| Medición de citas en IA (Query Fan-Outs) | No automatizado | Registro trimestral supervisado (consulta, fecha, motor, URL, captura) |
| Cambios de HTML/schema | Manual con aprobación humana | El motor recomienda, nunca reescribe solo |

## 4. Regla operativa

Toda ruta o pieza nueva debe pasar el checklist §1–§2 **antes** de `scheduled_at`; si falla un punto SEO/GEO/AEO o un 200 de PDF/landing, no se aprueba la pieza y se reporta como `NOT_READY` en el calendario. Los cambios de contenido/schema se publican solo tras aprobación humana.
