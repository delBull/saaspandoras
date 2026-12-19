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

Consultado el 2026-12-19 con el token local de solo lectura:

- Sitemap registrado: `https://snarai.aztecaz.xyz/sitemap.xml`
  - `lastSubmitted`: 2026-08-05
  - `isPending`: `true`
  - `errors`: 0 · `warnings`: 0
- URL Inspection de las 4 URLs principales:
  - `/fundador`, `/fundador/expediente`, `/fundador/descubre`, `/en/fundador/descubre`
  - Resultado: `verdict: NEUTRAL`, `coverageState: "Google no reconoce esta URL"`, `indexingState: INDEXING_STATE_UNSPECIFIED`.

**Interpretación:** no es un error de la página; Google simplemente todavía no descubre/rastrea las URLs nuevas. El sitemap está pendiente desde agosto, así que conviene reenviarlo.

---

## 3. Acción manual pendiente (requiere permiso de escritura / UI)

El token actual es `webmasters.readonly`; no puede hacer `PUT` ni solicitar indexación. Hacer en Search Console con la cuenta dueña:

1. **Sitemaps** → propiedad `sc-domain:snarai.aztecaz.xyz` → enviar de nuevo `https://snarai.aztecaz.xyz/sitemap.xml`.
2. **Inspección de URLs** → pegar cada URL de la lista de §1 → **Solicitar indexación**.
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
