# Pandora's · Blog: estado, triangulación a redes y plan editorial (2026-12-22)

**Estado:** revisión + propuesta (`SPECIFICATION ONLY`). No se modificó el blog ni se publicó nada.

## 1. Estado real verificado

- `blog.pandoras.finance` → **200** en `/` y `/posts/79-cpu-hours` (versión en inglés/archivo).
- `/en/`, `/es/` y `/es/posts/79-cpu-hours` → **404** en producción; el código de `apps/blog` ya tiene rutas `[lang]`, pero el deploy actual no las sirve. **Falta deploy de `apps/blog`.**
- `/sitemap.xml` y `/robots.txt` del blog → **404**.
- `blog_posts` en DB: **3 publicados, todos `lang='en'`**:
  - `79-cpu-hours` (16 dic)
  - `we-do-not-automate-linkedin` (17 dic)
  - `25-databases-one-setting` (17 dic)
- **0 posts en español**; no hay filas `es` ni traducciones en DB.
- El blog no está en el calendario social ni en `x_posts`/`launch_events`; no hay piezas derivadas programadas.
- La home de `pandoras.finance` ya tiene sitemap (31 URLs), pero el blog es otro dominio (`blog.pandoras.finance`) y hoy no expone sitemap/robots.

## 2. Estrategia de triangulación

Cada post del blog es una **pieza madre**. De ahí salen derivados con UTM y un solo CTA:

| Derivado | Qué cambia | CTA |
|---|---|---|
| LinkedIn página | Tesis + 1 aprendizaje + link en primer comentario | `/v3` o landing vertical |
| LinkedIn founder | Primera persona: cómo lo construimos/aprendimos | Blog o landing |
| X hilo | Gancho + 3 beats; enlace en el último tuit | Blog con UTM |
| IG historia (3 placas) | Pregunta → dato/idea → “link en bio / lee el post” | Blog o `/v3` |
| WhatsApp/Newsletter | Resumen + enlace al post | Blog |
| HN (solo técnico) | Sin CTA comercial, cuenta personal, link al post técnico | Blog (sin UTM) |

Regla de enlaces: `utm_source=<canal>&utm_medium=organic_social&utm_campaign=blog-<slug>-2027-01&utm_content=<pieza>&utm_term=<vertical>`. Un CTA por pieza; sin precios/rendimientos.

**Cadencia propuesta:** 1 post/semana o 2/mes al arranque; cada post se traduce a ES (borrador revisado, no auto-publicado) y se convierte en 1 LinkedIn + 1 X + 1 historia + 1 WhatsApp.

## 3. Líneas editoriales

1. **Informativo/educativo:** explica un mecanismo (atribución, consentimiento, due diligence, gobernanza de agentes).
2. **Técnico/build-in-public:** cómo se construyó algo y qué límites tiene (va a HN/X/LinkedIn founder).
3. **Promocional con evidencia:** qué hace Hermes/Growth/RWA, con límites explícitos y landing.
4. **Caso/operación:** proceso real sin datos confidenciales ni métricas inventadas.

## 4. Próximos 6 posts propuestos (con CTA)

| # | Tipo | Título / slug propuesto | Tesis | Keyword / landing | Derivados |
|---|---|---|---|---|---|
| 1 | Educativo | `consentimiento-no-es-una-casilla` | Consentimiento y atribución son registros distintos | `GROWTH` · `/es/growth` | LinkedIn página + X hilo + IG historia |
| 2 | Educativo | `que-delegar-a-un-agente` | Qué automatizar y qué debe autorizar una persona | `SISTEMA` · `/es/hermes` | LinkedIn founder + X hilo + IG historia |
| 3 | Informativo | `due-diligence-antes-de-digitalizar` | Expediente, derechos, reglas y evidencia antes de revisar un activo | `RWA` · `/es/rwa/aplicar` | LinkedIn página + X hilo + IG historia |
| 4 | Técnico | `un-filtro-que-ordena-no-que-agenda` | Reglas en servidor para calificar sin prometer cierres | `FILTRO` · `/es/growth#como-opera` | HN + X hilo + LinkedIn founder |
| 5 | Promocional con evidencia | `que-hace-hermes-y-que-no` | Qué propone Hermes, qué autoriza la persona y qué queda registrado | `SISTEMA` · `/es/hermes` | LinkedIn página + X + IG historia + WhatsApp |
| 6 | Caso/operación | `medir-sin-inventar` | Qué se mide, con qué fuente y qué se marca `UNKNOWN` | `GROWTH` · `/es/growth` | LinkedIn founder + X + IG historia |

## 5. Arreglos previos necesarios

1. **Deploy de `apps/blog`** para que funcionen `/en/` y `/es/` (hoy 404 en producción).
2. **Publicar traducciones ES** de los 3 posts existentes (flujo admin `translatePost`; revisar antes de publicar).
3. **Sitemap y robots del blog** (`blog.pandoras.finance/sitemap.xml` y `robots.txt`) + enlazar desde `pandoras.finance` y desde el blog a `/v3`.
4. **Medición:** UTM en cada derivado y enlaces desde el blog a la landing/lead magnet; revisar clics en Search Console/GA.
5. **No duplicar** el post completo en redes: extracto + enlace al blog.

## 6. Qué no hacer

- No publicar traducciones automáticas sin revisar.
- No usar el blog para promesas de rendimiento, precios inventados o “casos” sin evidencia.
- No copiar el mismo texto en LinkedIn/X/IG; adaptar el ángulo y mantener un solo CTA.

## 7. Publicado en DB (2026-12-23)

Los 6 borradores ES se insertaron en `blog_posts` (Neon) como `status='published'`, `lang='es'`, `author='Marco Del Toro'`, sin `translated_auto`:
- `consentimiento-no-es-una-casilla`
- `due-diligence-antes-de-digitalizar`
- `medir-sin-inventar`
- `que-delegar-a-un-agente`
- `que-hace-hermes-y-que-no`
- `un-filtro-que-ordena-no-que-agenda`

Se quitó la metadata interna (`Tipo/Keyword/Estado`) antes de publicar. La API pública `/api/blog/posts?lang=es` ya los sirve; las rutas `/es/` del blog requieren el deploy de `apps/blog`. Las traducciones ES de los 3 posts EN siguen pendientes de revisión humana.
