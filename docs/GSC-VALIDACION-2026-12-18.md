# Google Search Console — validación con OAuth (2026-12-18)

Cuenta autorizada con OAuth Desktop client (scope `webmasters.readonly`). Token local en
`~/Library/Application Support/PandoraGSC/token.json` (permisos 600, fuera del repo).

## Propiedades visibles (`sites` → 200)
| Propiedad | Permiso |
|---|---|
| `sc-domain:pandoras.finance` | `siteOwner` |
| `sc-domain:snarai.aztecaz.xyz` | `siteOwner` |
| `sc-domain:pandoras.foundation` | `siteOwner` |

## Sitemaps en `sc-domain:pandoras.finance`
- Registrado actualmente: `https://dash.pandoras.finance/sitemap.xml`
  - `lastSubmitted`: 2026-12-10
  - `lastDownloaded`: 2026-12-17
  - `errors`: 0 · `warnings`: **30** · `contents`: web submitted 30, indexed 0.
- **Falta registrar** `https://pandoras.finance/sitemap.xml` (el sitemap público responde `200 application/xml`).
  - El token actual es `webmasters.readonly`; `PUT sitemap` devolvió `403 insufficient authentication scopes`.
  - Acción: agregarlo en Search Console → Sitemaps → “Añadir un sitemap” con `https://pandoras.finance/sitemap.xml`
    (o volver a autorizar con scope `https://www.googleapis.com/auth/webmasters` para hacerlo por API).

## Inspección de URL (URL Inspection)
Probadas el 2026-12-18:
- `https://pandoras.finance/es/aprendizaje/agentes-ia-autorizacion-humana`
- `https://pandoras.finance/en/aprendizaje/agentes-ia-autorizacion-humana`
- `https://pandoras.finance/es/hermes`
- `https://pandoras.finance/en/hermes`

Resultado: `verdict: NEUTRAL`, `coverageState: "URL is unknown to Google"`, `indexingState: INDEXING_STATE_UNSPECIFIED`, sin `lastCrawlTime`.
Interpretación: Google aún no rastrea/indexa esas URLs (las AEO son nuevas y el sitemap de `pandoras.finance` no está registrado). No es un error de la página; se destraba al registrar el sitemap y pedir indexación (URL Inspection → Request indexing en la UI).

## Search Analytics (28 días)
`searchAnalytics/query` respondió `200` sin filas para `sc-domain:pandoras.finance` en la ventana consultada (sin impresiones registradas aún en esa propiedad/ventana).

## Pendiente
1. Registrar `https://pandoras.finance/sitemap.xml` en Search Console (o re-auth con scope write).
2. Re-inspeccionar las 4 URLs AEO y `/es|en/hermes|growth|rwa` tras el deploy de landings.
3. Revisar los 30 warnings del sitemap de `dash.pandoras.finance` (no bloquean indexación, pero conviene limpiarlos).

## Auditoría extra de sitemaps y SEO (misma fecha)
- `https://pandoras.finance/sitemap.xml`: 27 URLs; **2 devolvían error** (`/es/blog` y `/en/blog`: 307→login y 404). Corregido en código: `blog` agregado a rutas públicas del middleware; tras deploy deben quedar 27/27 en 200.
- `https://dash.pandoras.finance/sitemap.xml`: 30 URLs, todas responden 200; GSC reporta 0 errores y 30 warnings (sin detalle por API; no bloquea indexación).
- `sc-domain:snarai.aztecaz.xyz`: sitemap `https://snarai.aztecaz.xyz/sitemap.xml` submitted (`isPending: true`, 0 errores 0 warnings).
- `sc-domain:pandoras.foundation`: sin sitemaps registrados.
- `robots.txt` de `pandoras.finance` permite todo y declara el sitemap; `llms.txt` responde 200; se agregó `llms-full.txt` (antes 404).
- Verificaciones de dominio: las 3 propiedades de dominio ya están verificadas como `siteOwner`; no hay que tocar DNS para lo pendiente (solo registrar el sitemap de `pandoras.finance` en Search Console una vez desplegado si no se reautoriza con scope write).
