# Pandora's — Técnicas propietarias y empaquetado comercial

**Fecha:** 2026-12-19
**Uso:** playbook interno para cuando entremos a territorio Pandora's (venta del ecosistema Hermes + Growth OS). No es página pública ni promesa de venta.
**Objetivo:** convertir lo que ya construimos en **método vendible**: qué técnica es, qué problema resuelve, qué evidencia la respalda, si va incluida en paquetes grandes o como add-on, y qué todavía no se puede prometer.

---

## 0. Regla de honestidad comercial

Cada técnica se vende con su estado real:

| Sello | Significado |
|---|---|
| `IMPLEMENTED + WIRED` | Existe y tiene caller/ruta real en producción o en el flujo activo. |
| `IMPLEMENTED — NOT WIRED` | Existe en código/local, pero todavía no está conectado a un flujo genérico de tenant. |
| `SPECIFICATION ONLY` | Diseño/documento; no se vende como funcionalidad viva. |
| `DEPENDENT` / `BLOCKED` | Depende de credenciales, decisión o pieza externa. |

No se promete rendimiento, disponibilidad de inventario, precio ni resultado. Cuando falta un dato se dice `PENDIENTE` / `NO CONFIGURADO`, no se inventa.

---

## 1. Catálogo de técnicas propietarias

### 1.1 Contenido Dual — Verde/Marto + Azul/voz femenina

**Qué es:** un sistema de producción de contenido con dos lenguajes visuales y dos voces que corren en paralelo para un mismo tenant, con calendario gobernado, piezas cortas de conversión y piezas largas de autoridad.

| Componente | Base real |
|---|---|
| Pista A · Verde noche / Marto | `snarai-studio/src/founder/kit.tsx`, `src/scenes/founder-f01.tsx`, `founder-f03.tsx`, `reel-kit`, `carousels`; voz ElevenLabs Marto |
| Pista B · Azul noche / `sn_oficial` | `src/alt-b/*`, `src/alt-b2/*` (`AltB-*`, `AltB2-*`); Kokoro local `ef_dora .85 + af_bella .15`; paleta `#0A151F` / `#C9A227` / `#EDE5D8` |
| Calendarios | `snarai-2026-12` (39 piezas), `snarai-fundadora-2027-01` (14 piezas), Camino B en `content_publications` (12 piezas aprobadas) |
| Estrategia y medición | `docs/SNARAI-ESTRATEGIA-DUAL-2026-12.md` (roles, cadencia, A/B a 24/72/168 h, decisión a 4 semanas) |
| Copy y doctrina | scan de términos prohibidos; aprobación humana; claims policy de Hermes |

**Estado:**
- S'Narai: `IMPLEMENTED + WIRED` en calendario DB y publicaciones; F01–F03 producidas; Camino B aprobado en `content_publications`.
- Genérico por tenant: `IMPLEMENTED — NOT WIRED` (no existe aún UI/config self-serve para que un tenant elija voces/paletas/plantillas).

**Problema que resuelve:** fatiga visual de una sola plantilla/voz, marca que suena igual en todos los formatos, y falta de método para saber qué lenguaje retiene y convierte.

**Diferencial vendible:** no se vende «posts»; se vende un **sistema de producción dual con calendario, gobernanza y experimento medible**.

---

### 1.2 Landing interactiva de descubrimiento

**Qué es:** un render oficial del activo convertido en experiencia interactiva:
- video generado con Remotion (zoom, retícula, barrido, grano, loop suave);
- hotspots clicables sobre zonas del render;
- scroll narrativo que activa cada capa;
- rail de etapas (Fundadora → Estratégica → Pública) que ordena la oferta;
- CTA al checkout/portal/expediente sin prometer inventario ni rendimiento.

| Componente | Base real |
|---|---|
| Render animado | `snarai-studio/src/scenes/founder-explorer.tsx` (`Founder-Explorer`) → `Narai/apps/web/public/videos/founder-stage-explorer.mp4` |
| Componente Next.js | `Narai/apps/web/src/components/founder/FounderStageExplorer.tsx` (variantes `fundador`, `expediente`, `descubre`) |
| Rutas | `/fundador`, `/fundador/expediente`, `/fundador/descubre` (local, sin deploy) |
| Documento | `docs/SNARAI-LANDING-INTERACTIVA-2026-12.md` |

**Estado:**
- Implementado y cableado en local en las tres landings; `bun x tsc --noEmit` y build local OK; capturas QC OK.
- Producción: `NOT DEPLOYED` al cierre de este documento.
- Genérico por tenant: `IMPLEMENTED — NOT WIRED`; requiere pipeline de assets y un `scene spec` para que un tenant lo genere sin tocar código.

**Problema que resuelve:** landings estáticas que no explican la diferencia entre etapas, poca permanencia en página y flujos que no conectan descubrimiento con checkout.

**Diferencial vendible:** «Interactive Landing Lab»: un render/plano del activo convertido en recorrido de descubrimiento con hotspots y CTA, sin inventar disponibilidad.

---

### 1.3 Embudo keyword → DM → WhatsApp → CRM

**Qué es:** un post sin link clicable pide una palabra (`FUNDADOR`, `ETAPA`, `EXPEDIENTE`, `HOJA`, `SNARAI`…); el webhook de Instagram recibe comentario/DM, responde en privado con el material/landing y el puente a WhatsApp; el lead queda atribuido y entra al CRM.

| Componente | Base real |
|---|---|
| Keywords → entregable | `projects.extra_config.community` (`keywords`, `deliverables`, `dmTemplatesByKeyword`, `dmTemplatesByDeliverable`) |
| Webhook + DM | `apps/dashboard/src/lib/social/instagram.ts`; `social_dm_log` idempotente; templates con `{{deliverableUrl}}`, `{{captureUrl}}`, `{{wa}}` |
| Atribución | `/l/<code>` + cookie `nx_src` → `marketing_leads.source`; UTMs por pieza/campaña |
| Captura | `/c/<slug>` + consentimiento; `email_consents` |
| Medición | `content_metrics` a 24/72/168 h; `marketing_leads` |

**Estado:** `IMPLEMENTED + WIRED` para S'Narai (con credenciales IG de S'Narai configuradas). Para Pandora's: `BLOCKED` por acceso Meta (`@pandorasfinance`); para otros tenants: `DEPENDENT` de sus credenciales y de la configuración de su `extra_config.community`. El conector WhatsApp de tenant genérico sigue siendo stub según `docs/PANDORAS-SAAS-EMBUDO.md` §3.2; no vender como incluido universal.

---

### 1.4 SEO clásico + AEO/GEO + schema/FAQ

**Qué es:** descubrimiento orgánico y para motores de respuesta:
- SEO técnico (canonical, hreflang, sitemap, robots, metadata).
- AEO/GEO: respuestas directas, FAQs visibles + `FAQPage`/JSON-LD, `llms.txt`/`llms-full.txt`, entidades y páginas de soporte.
- Landings con datos estructurados y contenido rastreable.

**Base real:** `docs/SEO-Y-AEO.md`, `docs/smav-360/CONTENIDO-AEO-BORRADORES.md`, piezas AEO en `apps/nextjs` y `Narai/apps/web`, FAQs/schema en landing fundadora y dashboard.

**Estado:** implementado en repos y parcialmente desplegado según el sitio; cobertura por tenant requiere configuración. Se vende como **capacidad incluida en Growth/Operación** o como sprint de add-on; no como garantía de posiciones.

---

### 1.5 Hermes Journeys

**Qué es:** motor de objetivos dinámicos con definiciones versionadas, estados persistidos por actor y transiciones explícitas; el LLM propone, la gobernanza valida y el runtime ejecuta.

**Base real:** `docs/architecture/ADR-001-hermes-journeys-domain.md`.

**Estado:** `IMPLEMENTED — NOT WIRED` a producción: la fundación de dominio está construida y probada, pero no se conecta al runtime de Hermes hasta pasar un gate explícito de activación. En venta se presenta como **diseño/arquitectura y roadmap de implementación**, nunca como función viva actual.

---

### 1.6 Content Studio y calendario gobernado

**Qué es:** planner local + DB para calendarios, pipelines, aprobaciones y publicación; estados `idea → draft → approved → scheduled → published`; aprobación humana antes de publicar.

**Base real:** `scripts/local/content-studio/`, `content_calendar_items`, `content_publications`, `apps/dashboard/src/app/admin/approvals`, crons de publicación.

**Estado:** `IMPLEMENTED + WIRED` local para Pandora's/S'Narai; `IMPLEMENTED — NOT WIRED` para tenants (ruta portal y migración de planner a Postgres documentadas en `docs/PANDORAS-CONTENT-STUDIO-LOCAL-2026-12.md` §4).

---

### 1.7 Gobernanza de contenido y claims

**Qué es:** reglas deterministas antes de publicar: política de claims, términos prohibidos, cobertura de promesas, aprobación humana y auditoría. El LLM puede redactar o proponer, pero no autoriza ni publica.

**Base real:** `packages/hermes-core/src/knowledge/claim-contract-engine.ts`, tests de transparencia/claims, `docs/SNARAI-CONTENT-SYSTEM-2026-12.md`, aprobaciones por tenant.

**Estado:** `IMPLEMENTED + WIRED` en los flujos de contenido de S'Narai/Pandora's; base para ofrecer contenido seguro como diferencial frente a agencias que publican sin controle.

---

## 2. Empaquetado comercial

Sin cifras: los importes van como `{{precio}}` hasta que negocio los defina. Alineado a `docs/PANDORAS-SAAS-EMBUDO.md` (Piloto / Operación / Institucional) y al `product-registry.ts` (`GROWTH_OS`, `MEDIA_CO`).

### 2.1 Matriz: incluido vs add-on

| Técnica | Piloto / Starter | Operación / Growth | Institucional / Enterprise | Add-on dedicado |
|---|---|---|---|---|
| Contenido Dual (2 plantillas + 2 voces) | 1 plantilla/voz + calendario semilla | **Incluido** | **Incluido** multi-marca | **Content Studio Dual Pack**: voces/plantillas adicionales, producción por lote |
| Landing interactiva de descubrimiento | — | **Incluido** 1 plantilla (1 activo) | **Incluido** multi-activo | **Interactive Landing Lab**: escenas/personajes/activos extra, variantes de CTA |
| Keyword → DM → WhatsApp → CRM | **Incluido** base (1 canal) | **Incluido** | **Incluido** | Canal/país extra o flujo conversacional dedicado |
| SEO + AEO/GEO + schema | Base técnica (robots, sitemap, canonical) | **Incluido** | **Incluido** | **AEO/GEO Sprint**: auditoría, FAQs, llms, piezas de respuesta |
| Hermes Journeys | — | Roadmap (no vender como activo) | **Diseño + activación** (gate) | **Journey Design Pack**: modelado e implementación |
| Content Studio + aprobaciones | Calendario semilla | **Incluido** | **Incluido** | Migración/plantillas de portal para tenant |
| Gobernanza de claims | **Incluido** | **Incluido** | **Incluido** | Política/claims pack sectorial |
| Vigía 24/7 (monitor) | — | — | Roadmap F0–F5 | **Dependiente:** no vender hasta implementar |

### 2.2 Cómo se presenta

- **No vender «contenido» como commodity.** Vender **método**: dos lenguajes para diversificar y comparar, calendario que no se desfasa, aprobaciones humanas, claims gate, medición a 24/72/168 h y aterrizaje en lead/CRM.
- **Incluido en paquetes grandes:** Operación/Growth e Institucional/Enterprise reciben el sistema como parte del bundle Hermes + Growth OS; no se cotiza por pieza.
- **Add-ons:** producción extra (más voces/plantillas/activos), Interactive Landing Lab, AEO/GEO Sprint, Journey Design Pack, Content Studio para tenants. Cada uno con `{{precio}}` y `{{alcance}}` a definir por negocio.
- **Diferencial frente a agencias:** sistema propio (Remotion + estudio local + calendarios + aprobaciones + claims + CRM) y capacidad de producir dos pistas en paralelo midiendo cuál gana, sin inventar precios, inventario ni rendimientos.

**Frases de venta permitidas:**
- «Producimos con dos lenguajes visuales y dos voces para saber qué retiene y qué convierte, no por moda.»
- «Cada pieza tiene keyword, landing, atribución y medición hasta CRM.»
- «La etapa fundadora es la puerta de entrada; las etapas estratégica y pública van después.»
- «El contenido se aprueba y se mide; el LLM no publica solo.»

**Frases prohibidas:** prometer resultados/rendimientos, inventar disponibilidad de inventario, decir que un sistema no cableado «ya funciona», o vender WhatsApp de tenant como incluido cuando el conector sea stub.

---

## 3. Qué falta para venderlo como producto Pandora's

`SPECIFICATION ONLY` hasta ejecutar:

1. **Product registry:** agregar capacidades/feature flags (p. ej. `content_dual`, `interactive_landing`, `aeo_geo`, `journeys`) en `ProductDef.capabilities` y su gating por plan; evaluar si va dentro de `GROWTH_OS` o como producto/add-on tipo `MEDIA_CO`.
2. **Config por tenant:** llevar voces, paletas, plantillas, assets y calendarios a `projects.tenantRuntimeConfig.content` (misma llave aditiva de `docs/METODOLOGIA-CONTENIDO-HERMES.md`), con resolver y UI de portal.
3. **Scene spec / renderer:** parametrizar escenas de video y landing interactiva para que un tenant produzca sin tocar código (hoy el copy/escena se escribe a mano).
4. **Panel online:** migrar Content Studio local a `/portal/[slug]/content-studio` y `/admin/content-studio` con aislamiento por `canonical_org_id`.
5. **Paquete comercial:** página/one-pager de técnicas y add-ons con `{{precio}}`, `{{alcance}}`, `{{duración}}`; demo con `/fundador` + `/fundador/descubre` y calendario dual.
6. **Validación real:** publicar el lote dual, medir 24/72/168 h y declarar ganador por red; no usar números inventados.

---

## 4. Evidencia y referencias

- `docs/SNARAI-ESTRATEGIA-DUAL-2026-12.md` — estrategia dual y calendario.
- `docs/SNARAI-LANDING-INTERACTIVA-2026-12.md` — concepto y archivos de la landing interactiva.
- `docs/SNARAI-ETAPA-FUNDADORA-ESTRATEGIA.md` y `docs/SNARAI-ETAPA-FUNDADORA-CONTENIDO.md` — campaña y copies.
- `docs/SEO-Y-AEO.md`, `docs/smav-360/CONTENIDO-AEO-BORRADORES.md` — SEO/AEO/GEO.
- `docs/architecture/ADR-001-hermes-journeys-domain.md` — Journeys.
- `docs/METODOLOGIA-CONTENIDO-HERMES.md` — método por tenant y parámetros.
- `docs/PANDORAS-SAAS-EMBUDO.md` — paquetes Piloto/Operación/Institucional.
- `packages/shared/src/platform/product-registry.ts` — registro de productos/capacidades.
