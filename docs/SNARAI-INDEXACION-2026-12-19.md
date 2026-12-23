# S'Narai — Indexación Google y estado SEO de las landings (2026-12-19)

**Alcance:** `snarai.aztecaz.xyz` y landings nuevas `/fundador`, `/fundador/expediente`, `/fundador/descubre` (+ versiones EN).
**Estado:** SEO técnico listo y desplegado; falta acción manual en Google Search Console para pedir indexación.

---

## 1. Qué ya está implementado y verificado en producción

| Elemento | Estado / evidencia |
|---|---|
| `robots.txt` | `Allow: /`, `Disallow: /admin` y `/api`, declara sitemap |
| `sitemap.xml` | Incluye `/fundador`, `/fundador/expediente`, `/fundador/descubre` con alternates `es`, `en`, `x-default` |
| Canonical / hreflang | `/fundador/descubre` sirve canonical propio y hreflang es/en/x-default |
| Meta robots | `index, follow` |
| Verificación de Google | `<meta name="google-site-verification" ...>` presente en producción; propiedad `sc-domain:snarai.aztecaz.xyz` ya es `siteOwner` |
| Títulos | Corregido el sufijo duplicado (`| S'Narai | S'Narai Bucerías`) en las tres landings |
| Open Graph / Twitter | Título, descripción, URL e imagen 1200×630 por landing |
| Datos estructurados | `FAQPage` (6 preguntas/respuestas) + `Organization`, `WebSite`, `RealEstateListing` del layout |
| `llms.txt` / `llms-full.txt` | Incluyen `/fundador`, `/fundador/expediente` y `/fundador/descubre` |
| Enlazado interno | Home enlaza `/fundador`, `/fundador/expediente`, `/fundador/descubre` y `/portal`; `/fundador` enlaza expediente y vista interactiva |

**URLs a indexar:**
1. `https://snarai.aztecaz.xyz/fundador`
2. `https://snarai.aztecaz.xyz/en/fundador`
3. `https://snarai.aztecaz.xyz/fundador/expediente`
4. `https://snarai.aztecaz.xyz/en/fundador/expediente`
5. `https://snarai.aztecaz.xyz/fundador/descubre`
6. `https://snarai.aztecaz.xyz/en/fundador/descubre`

El sitemap declara las versiones EN como `alternate hreflang` dentro de la URL ES; no hace falta crear entradas separadas.

---

## 2. Estado en Google Search Console (lectura con OAuth readonly)

### 2.1 Re-consulta 2026-12-19 (posterior al reenvío del sitemap)

`bun scripts/local/gsc-oauth.mjs --sitemaps "sc-domain:snarai.aztecaz.xyz"`:

- Sitemap `https://snarai.aztecaz.xyz/sitemap.xml`
  - `lastSubmitted`: **2026-12-19T20:57:29Z** (14:57 hora local) — se reenvió hoy
  - `isPending`: `true` · `errors`: 0 · `warnings`: 0 · sin `lastDownloaded` todavía
  - Nota: el token local es `webmasters.readonly`, no puede hacer `PUT`; el reenvío salió de la UI de Search Console (o de otra credencial). El reenvío queda hecho; falta que Google lo rastree.

`bun scripts/local/gsc-oauth.mjs --inspect <url>` (URL Inspection API, `sc-domain:snarai.aztecaz.xyz`):

| URL | verdict | coverageState | lastCrawlTime |
|---|---|---|---|
| `https://snarai.aztecaz.xyz/` | PASS | Enviada e indexada | 2026-12-10T05:02:53Z |
| `/fundador` | NEUTRAL | Google no reconoce esta URL | — |
| `/fundador/expediente` | NEUTRAL | Google no reconoce esta URL | — |
| `/fundador/descubre` | NEUTRAL | Google no reconoce esta URL | — |
| `/en/fundador` | NEUTRAL | Google no reconoce esta URL | — |
| `/en/fundador/descubre` | NEUTRAL | Google no reconoce esta URL | — |

**Interpretación:** la home está indexada; las 3 landings (+2 EN) siguen sin rastrear. El sitemap ya está reenviado hoy con 0 errores y pendiente de descarga por Google. El estado `NEUTRAL` es ausencia de rastreo, no un error de la página. Los pendientes de indexación de las landings NO están cerrados: sólo se cierra cuando Google las rastree (o tras «Solicitar indexación» manual).

### 2.2 Primera consulta (2026-12-19, antes del reenvío)

- Sitemap: `lastSubmitted`: 2026-08-05, `isPending: true`, `errors: 0`, `warnings: 0`.
- URL Inspection de las 4 URLs principales: `verdict: NEUTRAL`, `coverageState: "Google no reconoce esta URL"`, `indexingState: INDEXING_STATE_UNSPECIFIED`.

---

## 3. Acción manual pendiente (requiere permiso de escritura / UI)

El token actual es `webmasters.readonly`; no puede hacer `PUT` ni solicitar indexación. Hacer en Search Console con la cuenta dueña:

1. **Sitemaps** → propiedad `sc-domain:snarai.aztecaz.xyz` → ~~enviar de nuevo `https://snarai.aztecaz.xyz/sitemap.xml`~~ **HECHO** (2026-12-19T20:57Z, `isPending: true`, 0 errores).
2. **Inspección de URLs** → pegar cada URL de la lista de §1 → **Solicitar indexación**. **PENDIENTE** (las 5 landings siguen `NEUTRAL`).
3. Revisar en 48–72 h el estado de las URLs y en 7 días la sección **Páginas** (indexadas / rastreadas no indexadas).
4. Opcional: revisar en el mismo panel `pandoras.finance` si sigue pendiente el sitemap de Pandora's (fuera de este cambio).

---

## 4. Cambios aplicados y despliegue

- Se corrigió el título duplicado en `fundador`, `fundador/expediente` y `fundador/descubre`.
- Se agregó enlace desde la home a `/fundador/descubre` («Vista interactiva»).
- Deploy controlado `narai-web`:
  - Deployment: `dpl_3T3m14iJamQDZ4jUqKw84aZEVKga`
  - Alias: `https://snarai.aztecaz.xyz`
  - Estado: `Ready`
- Push `main` de Narai: `2c18c2b..f2740e1`.
