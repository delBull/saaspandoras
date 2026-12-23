# Hermes · Estrategias heredables a tenants (SEO/AEO/GEO, keywords/DM, blog, experimentos virales y Facebook keyword SEO)

**Fecha:** 2026-12-23 · **Estado:** playbook de herencia (`SPECIFICATION` + piezas `IMPLEMENTED` marcadas abajo). Regla madre: **un tenant nuevo sin configuración queda en modo conservador (sin precios, sin claims, sin canales ni temas heredados de otro tenant)**. La plataforma aporta el motor; cada tenant aporta su política, cuentas, contenido, entregables y consentimiento.

## 0. Modelo de herencia

```text
Platform engine (código compartido, determinista)
  + tenant policy/config (en projects.extra_config / projects.tenant_runtime_config)
  + tenant accounts & credentials (nunca se heredan)
  + tenant content & knowledge (scoped por canonical_org_id)
  + aprobación humana + auditoría
= capacidad del tenant
```

- **Se hereda:** motores, esquemas de datos, flujos, plantillas base, cron jobs, mecanismos de medición y buenas prácticas.
- **No se hereda:** credenciales, cuentas sociales, precios, claims, entidades, audiencia, leads, entregables ni webhooks de otro tenant.
- **Ausencia de config:** `getTenantSeoPolicy` usa política genérica conservadora (sin precios/performance); `resolveCommunityConfigForTenant` sin `keywords`/`deliverables` no manda DM; sin blog config no hay blog público del tenant; sin `experiment` no hay pruebas virales.
- **Aislamiento:** todas las tablas y queries usan `canonical_org_id` / `organization_id`; nunca se acepta `tenantId` del cliente como autoridad.

---

## 1. SEO / AEO / GEO — automatización y herencia

### Estado actual
- **Automatizado:** cron semanal `/api/cron/seo-visibility` (lunes 09:00 UTC) audita Pandora's, S'Narai, Harmony y Ark; guarda snapshots en `seo_visibility_snapshots` (`summary`, `results`) y aplica política por tenant (`tenant-policy.ts`).
- **Motores:** `SeoAuditEngine`, `SeoSchemaEngine`, `SeoContentEngine`, `GeoCitabilityEngine`; validan schemas prohibidos, entidades/triples, términos sensibles, `llms.txt` y robots de IA.
- **No automatizado todavía:** alertas/digest de hallazgos, creación de tareas para críticos, seguimiento de citas en motores de IA (Query Fan-Outs/citas), cambios automáticos de HTML/schema (siempre requiere aprobación humana) y envío de nuevos sitemaps a GSC.
- **Pendiente de deploy:** los motores con política por tenant y los campos nuevos del snapshot están locales; producción aún usa la versión anterior.

### Automatización propuesta (a implementar por fases)
1. **Semanal (ya existe):** auditoría de URLs + GEO → snapshot + `summary`.
2. **Alerta:** si hay `criticalIssues > 0`, `pagesWithSensitiveTerms`, `pagesWithSchemaPolicyErrors` o caída de `averageHealthScore`, notificar al equipo/tenant y crear `nexus_tasks` con URL + issue + recomendación.
3. **Mensual:** revisar `llms.txt`, robots de bots IA, cambios de schema y comparativa contra snapshot anterior; reporte de tendencia.
4. **Trimestral/manual supervisado:** Query Fan-Outs y medición de citas en IA (Google/Perplexity/ChatGPT/Gemini) registrando consulta, fecha, motor, URL citada y captura; sin datos reales no se reporta métrica.
5. **Aprobación humana:** cualquier cambio de página/schema se publica sólo tras aprobación; el motor recomienda, no reescribe.

### Herencia
Config por tenant en `projects.tenant_runtime_config.seo` (o `extra_config.seo` aditivo):
```jsonc
{
  "enabled": true,
  "urls": ["https://tenant.example/"],
  "geoUrl": "https://tenant.example/",
  "allowPricing": false,
  "allowPerformanceClaims": false,
  "allowedSchemaTypes": ["Organization","WebPage","FAQPage","BreadcrumbList"],
  "forbiddenSchemaTypes": ["Offer","Product","AggregateRating","Review","FinancialProduct"],
  "sensitiveTerms": ["precio","rendimiento","..."],
  "entities": [{ "name": "Tenant", "type": "Organization", "canonicalUrl": "https://tenant.example" }],
  "semanticTriples": [{ "subject": "Tenant", "predicate": "ofrece", "object": "..." }],
  "factGuidance": "..."
}
```
- Si falta configuración: política genérica conservadora; nunca hereda `allowPricing: true` de Pandora's.
- Cada tenant tiene su propio `organization_slug` en `seo_visibility_snapshots`; el cron recorre sólo los targets que tengan config.
- La UI del tenant ve su snapshot; nunca el de otro.

---

## 2. Keywords, DM, valor y seguimiento — herencia

### Estado actual
- **Configurado para Pandora's:** keywords `SISTEMA/FILTRO/GROWTH/RWA`, plantillas DM por keyword, `commentReply`, `captureUrl` y entregables.
- **Valor entregado:** PDFs publicados en Vercel Blob (`sistema-autorizacion-humana.pdf`, `filtro-calificacion-leads.pdf`, `growth-atribucion-consentimiento.pdf`, `rwa-due-diligence.pdf`); el DM manda el PDF + landing. `deliverables[code].url/pdfUrl/landingUrl`.
- **Canales:** IG y FB con suscripciones activas (`comments`, `messages`, `feed`); IG responde en público + DM; FB responde en público + private reply. Historial IG: 20 SENT, 1 FAILED (error 500 de Meta del 17 dic); FB sin evento real de prueba aún.
- **Captura y seguimiento:** landing `/c/pandoras` captura email con consentimiento; `email-sequence`, `growth-followups`, `lead-sla` activos; el nuevo flujo WhatsApp `lead-qualification` registra perfil y llama a `registerVerticalLead` (CRM + consentimiento email). La calificación se guarda en `hermes_lead_qualifications`.
- **Pendiente de deploy:** respuesta pública FB, PDFs/config ya en DB (aplican al runtime), puente CRM del flujo WhatsApp.

### Mejoras a extender
- Probar un comentario real en FB e IG después del último cambio y revisar `social_dm_log`.
- Medir redención por keyword: `utm_source=meta_dm`, `utm_content=dm-<keyword>`, leads creados y siguiente paso.
- Añadir en la landing de cada PDF un campo de correo o CTA a `/c/pandoras?d=<code>` para capturar también a quien llega sin escribir keyword.
- Para leads de WhatsApp sin correo: pedir correo en la calificación o en el siguiente mensaje si quieren recibir seguimiento.

### Herencia
Config por tenant en `projects.extra_config.community` (mismo shape que Pandora's):
- `igHandle`, `igUserId`, `fbPageId`, `instagramBusinessId`, `captureUrl`;
- `keywords: { PALABRA: CODE }`;
- `deliverables: { CODE: { url, pdfUrl?, landingUrl?, title, summary } }`;
- `dmTemplatesByKeyword: { PALABRA: { cta, text } }` (debe usar `{{deliverableUrl}}` y landing propia);
- `commentReply` (texto o `false`).
- **Sin config:** el webhook no responde DM ni comentario; no hereda keywords ni PDFs de Pandora's.
- Cada tenant usa su cuenta de IG/FB y sus propios PDFs/landings; el dedupe `social_dm_log` es por `canonical_org_id`.

---

## 3. Blog y blogs de tenants — herencia

### Estado actual
- **Pandora's:** `blog.pandoras.finance`; `blog_posts` con **3 posts publicados, todos en inglés**; `/en/` y `/es/` dan **404 en producción** (el deploy está viejo); `robots.txt` y `sitemap.xml` agregados en repo (falta deploy); `Post.astro` ahora incluye CTA a `/v3` con UTM (`utm_source=blog&utm_medium=content&utm_campaign=blog-<slug>&utm_content=post-footer`); 6 borradores en `content/blog/borradores-2027-01/`; sin traducciones ES publicadas; sin captura/lead magnet propio en el blog (el CTA lleva a la landing que sí captura).
- **Valor:** los 3 posts actuales son técnicos/build-in-public; los 6 borradores son informativos/educativos/promocionales por keyword. El blog no tiene newsletter ni cookies (regla del layout); la captura ocurre en la landing si la persona hace clic con UTM.
- **Pendiente:** deploy de `apps/blog`, traducciones ES, publicar borradores, y medir tráfico/UTM/leads.

### Estrategia blog y triangulación
- 1 post/semana o 2/mes; cada post = pieza madre → LinkedIn página/founder, hilo X, historia IG (3 placas), WhatsApp/newsletter, HN sólo si es técnico.
- Cada post define `keyword`, `landing`, CTA y UTM; el enlace va en el primer comentario de LinkedIn / último tuit de X / sticker de IG / copy de WhatsApp.
- Medir: visitas, clics UTM, leads capturados, keyword de origen, siguiente paso; sin datos reales no inventar métricas.

### Blogs de tenants (modelo propuesto)
- **Mismo motor, distinto scope:** `blog_posts.canonical_org_id` ya soporta multi-organización; `apps/blog` puede servir `/<lang>/<tenant>/...` o subdominio por tenant (`blog.tenant.com`), con sitemap y CTA propios.
- **Config tenant:** `extra_config.blog = { enabled, slug, domains, defaultLang, cta: { url, keyword, label }, captureUrl }`.
- **Aislamiento:** un tenant sólo lee sus posts publicados; nunca se mezclan posts, sitemaps, ni leads.
- **Herencia:** plantilla de post, CTA con UTM, flujo de captura/email y medición; no hereda posts ni dominio de Pandora's.
- **Ausencia de config:** no se publica blog del tenant; no se crea ruta.

---

## 4. “Truco viral” / Trial Reel / variantes — estado y herencia

### Qué dijimos y qué es real
- **Trial Reels de Instagram:** la Content Publishing API actual usada por `publisher.ts` publica `REELS/STORIES/CAROUSEL`; **no expone `trial` ni borradores**. El piloto quedó documentado como **manual** en `docs/PILOTO-TRIAL-REEL-2026-12-22.md` (dos variantes diferenciadas por hook/portada/ángulo, ventana 72 h, medir alcance a no seguidores).
- **Facebook Reels:** su API sí acepta `video_state: DRAFT | SCHEDULED | PUBLISHED`; hoy nuestro publicador usa `PUBLISHED`. Se puede extender la cola para guardar borradores o programar variantes.
- **Páginas/herramientas de terceros** que “publican varias veces para ver cuál pega”: implican entregar credenciales/automatizar cuentas fuera de nuestro control; **no se recomienda** sin revisión de seguridad y contrato. Además, subir el mismo reel idéntico varias veces puede activar detección de duplicados y desgastar la cuenta.
- **Vía interna viable:** producir variantes reales (hook/portada/primeros 3 s distintos) en ReelsStudio; publicar de forma escalonada o como borradores (FB) y medir 72 h (retención 3 s, saves/shares, clics); elegir ganador y escalarlo. Sin prometer “viralidad” ni “2x”.

### Herencia
Config tenant `extra_config.experiment = { enabled, variantsMax: 2..4, metric: "retention_3s|saves|ctr", windowHours: 72, channels: ["instagram","facebook"], requireApproval: true }`:
- el motor de variantes y la cola son compartidos; las cuentas, contenido y métricas son del tenant;
- sin config no se habilitan borradores/experimentos;
- terceros sólo con revisión de seguridad y aprobación explícita; nunca se comparten credenciales.

---

## 5. Facebook keyword SEO (búsqueda orgánica + IA) — diagnóstico y herencia

### Qué es y cómo se usa
Facebook indexa y usa para búsqueda/IA: **texto del post**, nombre/categoría/“Acerca de” de la Página, **alt text** de imágenes/video, y señales de conversación (comentarios/respuestas). No hay un panel de “keyword ranking” como Google; se trabaja con lenguaje natural y consistencia de entidad.

### Estado actual de Pandora's
- Página con nombre `Pandora's`, categoría `Finance`, descripción/“Acerca de” pendiente de revisar contra v2; 4 reels FB publicados/encolados con captions que ya incluyen `Hermes`, `Growth`, `RWA` y frases de problema/beneficio.
- No hay todavía una **matriz de keywords por pilar** ni `alt_text` explícito en los reels; no hay posts de texto/enlace de Facebook en cola (sólo reels).
- Riesgo: hashtags decorativos o keywords forzadas; no sirven si el post no responde una intención real.

### Cómo mejorarlo
1. **Mapa de keywords por pilar** (natural, en español de México y EN cuando aplique): Hermes/agente IA gobernado/autorización humana; Growth/CRM con origen/atribución de leads; RWA/activos reales/due diligence; operación/Deal Room.
2. **Primeras 2 líneas:** incluir la frase que la persona buscaría, sin sonar a SEO; una idea por post.
3. **Alt text** en cada imagen/video: describir la escena y entidad (ej. “Reel de Pandora's sobre Hermes y autorización humana”).
4. **Página:** nombre, categoría, descripción corta/larga y enlace con la versión v2; mantener consistencia de entidad `Pandora's`.
5. **Conversación:** responder comentarios con la keyword y siguiente paso; el DM por keyword ya está activo.
6. **Medición:** impresiones/alcance, comentarios, clics y leads con UTM `utm_source=facebook`; no inventar ranking de búsqueda.
7. **Cadencia:** 2 posts de texto/enlace por semana + reels; cada uno con CTA a landing/entregable.

### Herencia
- Config tenant `extra_config.community` (Página propia) + `extra_config.facebookSeo = { pageKeywords: [...], altTextTemplate, ctaUrl, utmCampaign }`.
- La cola `facebook_posts` ya incluye `canonical_org_id`; cada tenant publica en su propia Página y con sus propias keywords.
- Sin config: sin publicación automática; nunca se usan keywords/entidades de Pandora's.

---

## 6. Orden de implementación sugerido

1. Deploy de los cambios ya listos (SEO engines, DM/PDFs, FB publisher/metrics, lead qualification, personal reminders, blog CTA/robots/sitemap).
2. Alertas/tareas de `seo-visibility` y digest por tenant.
3. Traducciones ES + publicar 6 borradores del blog + medir UTM/leads.
4. Probar comentario real IG/FB y revisar `social_dm_log`.
5. Extender `facebook_posts` a `DRAFT` y piloto de variantes con ventana 72 h.
6. Añadir `facebookSeo` (alt text/mapa de keywords) a los reels/posts.

## 7. Aplicación FB: borradores/experimentos con alerta operativa

- `facebook_posts.publish_state = PUBLISHED | DRAFT`; si es `DRAFT`, el publisher usa `video_state=DRAFT` en Meta, guarda `status='draft'` y **no** anuncia como publicado.
- Al crear un borrador se envía alerta operativa al equipo/tenant (Telegram → fallback Discord) con: organización, serie, formato, primer línea del copy, URL del video, ID de Facebook, enlace del borrador, alt text y pasos:
  1. Abrir Meta Business Suite → Contenido → Borradores de la Página.
  2. Revisar video/portada/copy; publicar o programar manualmente si está aprobado.
  3. Si no está listo, descartar/corregir y volver a crear el borrador.
- Aplicado a dos borradores de prueba de R01 (`FB-EXP-R01-B` y `FB-EXP-R01-C`) que quedaron en Meta como draft.
- Herencia: la alerta usa la organización de la pieza; cada tenant recibe sólo sus borradores; requiere cuenta de Facebook propia y `extra_config.experiment`/`facebookSeo` configurado.
