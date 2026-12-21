# Google Search Console — inspección masiva de indexación (2026-12-21)

**Método:** URL Inspection API (`searchconsole.googleapis.com/v1/urlInspection/index:inspect`) con el token OAuth readonly local (`webmasters.readonly`), para todas las URLs de los sitemaps públicos. **Sin escritura** (no se pidió indexación ni se reenviaron sitemaps por API; el token no tiene scope de escritura).

**Script usado (temporal, fuera del repo):** `gsc-inspect-all.mjs` (concurrencia 4, salida JSON por URL).

**Resumen ejecutivo:** la API no reproduce el «14 indexadas / 28 sin efecto» que muestra la UI para S'Narai: sobre las 37 URLs del sitemap, la API devuelve **2 indexadas** (`/` y `/white-paper`), **1 rastreada sin indexar** (`/dao-rules`) y **34 desconocidas para Google**. El sitemap de S'Narai sigue `isPending: true` sin `lastDownloaded` 2 días después del reenvío. En Pandora's, sobre 35 URLs: **2 indexadas**, **2 canónicas alternativas**, **1 rastreada sin indexar**, **13 descubiertas sin indexar** y **17 desconocidas**; además **13 URLs del sitemap canonizan a la home** (no se indexarán como páginas separadas mientras eso siga así).

---

## 1. S'Narai — `sc-domain:snarai.aztecaz.xyz`

### 1.1 Sitemap

`bun scripts/local/gsc-oauth.mjs --sitemaps "sc-domain:snarai.aztecaz.xyz"`:

| Campo | Valor |
|---|---|
| path | `https://snarai.aztecaz.xyz/sitemap.xml` |
| lastSubmitted | `2026-12-19T20:57:29.081Z` |
| isPending | `true` |
| lastDownloaded | **ausente** (Google aún no lo descarga/procesa) |
| errors / warnings | `0` / `0` |

El sitemap tiene **37 URLs ES**; cada una declara alternates `es`, `en`, `x-default` (37 URLs EN adicionales). Las 37 URLs ES responden **200**, con `<meta name="robots" content="index, follow">` y canonical propio (verificado con `curl -s -L` + regex sobre el HTML). `robots.txt` permite todo salvo `/admin` y `/api` y declara el sitemap.

### 1.2 Inspección URL por URL (37 URLs del sitemap ES)

| verdict | coverageState | URLs |
|---|---|---|
| `PASS` | Enviada e indexada | **2**: `https://snarai.aztecaz.xyz/` (crawl `2026-12-10T05:02:53Z`), `https://snarai.aztecaz.xyz/white-paper` (crawl `2026-12-10T05:02:53Z`) |
| `NEUTRAL` | Rastreada: actualmente sin indexar | **1**: `https://snarai.aztecaz.xyz/dao-rules` (crawl `2026-08-05T06:24:12Z`; `pageFetchState: SUCCESSFUL`, `robotsTxtState: ALLOWED`) |
| `NEUTRAL` | Google no reconoce esta URL | **34**: todas las demás, incluidas `/fundador`, `/fundador/descubre`, `/fundador/expediente`, `/institutional` y sus subrutas, `/docs/*`, `/gestores`, `/aprendizaje/*` |

Ninguna URL devolvió error de inspección ni `pageFetchState` fallido. Las 34 desconocidas no tienen `lastCrawlTime`, `googleCanonical` ni `userCanonical`: Google todavía no las ha rastreado.

### 1.3 Alternates EN (37 URLs)

Se inspeccionaron también las 37 URLs `hreflang="en"` del sitemap:

| verdict | coverageState | URLs |
|---|---|---|
| `PASS` | Enviada e indexada | **0** |
| `NEUTRAL` | Rastreada: actualmente sin indexar | **1** |
| `NEUTRAL` | Google no reconoce esta URL | **36** |

### 1.4 Por qué las solicitudes no surten efecto

1. **Sitemap pendiente de descarga:** 2 días después del reenvío, `isPending: true` y sin `lastDownloaded`. Mientras Google no procese el sitemap, la señal principal de descubrimiento está en cola.
2. **URLs desconocidas, no errores:** «Google no reconoce esta URL» significa que no está en el índice ni en la cola de rastreo; no es un `noindex`, un 404 ni un bloqueo de `robots.txt` (las 37 responden 200, `index, follow`, canonical propio).
3. **Solicitudes manuales en cola:** «Solicitar indexación» en la UI encola la URL; no garantiza rastreo inmediato. Para un dominio joven y con poca autoridad, Google suele tardar días o semanas, y no todas las solicitudes se procesan a la misma velocidad.
4. **Discrepancia con la UI:** la API es por URL y es la fuente que se pudo consultar con el token readonly. El informe «Páginas» de la UI (donde aparecerían las 14 indexadas) no se puede enumerar por API con este scope; puede incluir URLs fuera del sitemap actual o una foto distinta. No se afirma que la UI mienta: se reporta lo que la API devuelve para las 37 URLs del sitemap y las 37 EN.
5. **`/dao-rules`:** rastreada una sola vez en agosto 2026 y no indexada; es la única con rastreo previo. Revisar contenido/valor único y enlazado interno si se quiere promover.

### 1.5 Acciones recomendadas (requieren UI o scope de escritura)

- Revisar en Search Console → Sitemaps si el sitemap sale de `isPending` en 48–72 h; si sigue pendiente, reenviarlo desde la UI.
- Volver a inspeccionar en 48–72 h las 5 landings prioritarias (`/fundador`, `/fundador/expediente`, `/fundador/descubre`, `/en/fundador`, `/en/fundador/expediente`) y en 7 días el informe «Páginas».
- No duplicar solicitudes manuales sobre las 37 URLs en el mismo día; priorizar las 5 landings y `/institutional`.
- Aumentar enlazado interno desde la home y desde piezas ya indexadas hacia `/fundador*` y `/institutional` (la home está indexada desde el 10 de diciembre).
- Mantener el sitemap en 37 URLs; no fragmentarlo sin necesidad.

---

## 2. Pandora's — `sc-domain:pandoras.finance`

### 2.1 Sitemaps

`bun scripts/local/gsc-oauth.mjs --sitemaps "sc-domain:pandoras.finance"`:

| path | lastSubmitted | lastDownloaded | isPending | errors / warnings | contents |
|---|---|---|---|---|---|
| `https://pandoras.finance/sitemap.xml` | `2026-12-18T23:55:15.895Z` | `2026-12-21T03:03:35.714Z` | `false` | `0` / `0` | web: submitted **35**, indexed **0** |
| `https://dash.pandoras.finance/sitemap.xml` | `2026-12-18T23:57:52.294Z` | `2026-12-20T17:36:15.628Z` | `false` | `0` / `0` | web: submitted **21**, indexed **0** |

El sitemap público ya fue descargado por Google (21 dic). Aun así reporta `indexed: 0` en el sitemap, coherente con que la mayoría de URLs son nuevas.

### 2.2 Inspección URL por URL (35 URLs del sitemap)

| verdict | coverageState | N | URLs |
|---|---|---|---|
| `PASS` | Enviada e indexada | **2** | `https://pandoras.finance` (crawl `2026-12-10T06:35:57Z`), `https://pandoras.finance/en/aprendizaje/costo-por-lead-calificado-sin-inflar-reportes` (crawl `2026-12-20T04:37:40Z`) |
| `NEUTRAL` | Página alternativa con etiqueta canónica adecuada | **2** | `/es` (crawl `2026-12-11T20:49:52Z`, `userCanonical` → home), `/v3` (crawl `2026-12-10T06:35:57Z`, `userCanonical` → home) |
| `NEUTRAL` | Rastreada: actualmente sin indexar | **1** | `/en` (crawl `2026-12-09T20:55:23Z`, fetch OK) |
| `NEUTRAL` | Descubierta: actualmente sin indexar | **13** | `/zh`, `/ko`, `/ja/invest`, `/es/hermes`, `/en/hermes`, `/es/rwa`, `/es/aprendizaje/agentes-ia-autorizacion-humana`, `/en/aprendizaje/agentes-ia-autorizacion-humana`, `/es/aprendizaje/consentimiento-lfpdp-y-atribucion-de-leads`, `/en/aprendizaje/estructuracion-rwa-expediente-gobierno-salida`, `/es/aprendizaje/prueba-72-horas-hermes-growth`, `/en/aprendizaje/prueba-72-horas-hermes-growth`, `/es/terms` |
| `NEUTRAL` | Google no reconoce esta URL | **17** | `/ja`, `/invest`, `/es/invest`, `/en/invest`, `/zh/invest`, `/ko/invest`, `/es/growth`, `/en/growth`, `/en/rwa`, `/es/rwa/aplicar`, `/en/rwa/apply`, `/en/aprendizaje/consentimiento-lfpdp-y-atribucion-de-leads`, `/es/aprendizaje/costo-por-lead-calificado-sin-inflar-reportes`, `/es/aprendizaje/estructuracion-rwa-expediente-gobierno-salida`, `/es/blog`, `/en/blog`, `/en/terms` |

### 2.3 Hallazgo crítico: 13 URLs del sitemap canonizan a la home

`curl -s -L` sobre el HTML actual:

| URL | canonical actual |
|---|---|
| `/` | `https://pandoras.finance/v3` |
| `/v3` | `https://pandoras.finance/v3` |
| `/es` | `https://pandoras.finance` |
| `/en` | `https://pandoras.finance` |
| `/zh` | `https://pandoras.finance` |
| `/ko` | `https://pandoras.finance` |
| `/ja` | `https://pandoras.finance` |
| `/invest` | `https://pandoras.finance` |
| `/es/invest` | `https://pandoras.finance` |
| `/en/invest` | `https://pandoras.finance` |
| `/zh/invest` | `https://pandoras.finance` |
| `/ko/invest` | `https://pandoras.finance` |
| `/ja/invest` | `https://pandoras.finance` |
| `/es/blog` | `https://pandoras.finance` |
| `/en/blog` | `https://pandoras.finance` |

Son **14 URLs contando `/`**, o **13 además de `/`**. Todas están en `pandoras.finance/sitemap.xml`. Google no las indexará como páginas separadas mientras su canonical apunte a la home; en el mejor caso las trata como alternativas (es lo que ya pasa con `/es` y `/v3`). Además hay una inconsistencia en la home: el HTML actual de `/` declara canonical `https://pandoras.finance/v3`, mientras `/v3` declara canonical `https://pandoras.finance/v3`; la inspección de Google (último crawl 10 dic) todavía reporta `userCanonical` de `/v3` → `/` y de `/` → `/`. Conviene unificar la canónica de `/` y `/v3` en una sola URL.

**Consecuencia:** de las 35 URLs del sitemap, 14 no pueden indexarse como URLs únicas por decisión/canonical actual. Si `/invest` y las home localizadas deben posicionar, hay que cambiar su canonical a sí mismas (y darles contenido único); si son sólo variantes de la home, sacarlas del sitemap. `/es/blog` y `/en/blog` también deberían salir del sitemap o servir una página de blog real con canonical propio.

### 2.4 Resto de URLs

- Las 13 «Descubiertas: actualmente sin indexar» están en el sitemap y fueron descubiertas por Google, pero aún no rastreadas/indexadas; es normal en URLs publicadas hace pocos días.
- Las 17 «Google no reconoce esta URL» no tienen rastreo; varias son variantes de idioma o landings nuevas. Con el sitemap ya descargado (21 dic), deberían empezar a aparecer en la cola en los próximos días.
- Solo 2 URLs están indexadas: la home (10 dic) y un artículo EN de aprendizaje (20 dic, el más reciente rastreado). Ese artículo es la prueba de que Google sí está rastreando el sitio cuando descubre la URL.

### 2.5 Acciones recomendadas (cambios de código, requieren aprobación/deploy aparte)

1. Unificar canonical de `/` y `/v3` en una sola URL (la que se quiera posicionar) y alinear sitemap + enlaces internos.
2. Corregir canonical de `/es`, `/en`, `/zh`, `/ko`, `/ja`, `/invest`, `/[lang]/invest` para que sean self-canonical si deben indexarse; si no, retirarlas del sitemap.
3. Resolver `/es/blog` y `/en/blog`: página real con canonical propio o fuera del sitemap.
4. Mantener el sitemap en 35 URLs solo cuando todas sean indexables; mientras tanto, un sitemap limpio (solo URLs self-canonical) acelera la señal.
5. Re-inspeccionar en 48–72 h las 13 descubiertas y las 2 indexadas; pedir indexación manual solo a las prioritarias.

---

## 3. Evidencia y límites

| Claim | Evidencia | Sello |
|---|---|---|
| Inspección de 37 URLs S'Narai + 37 EN | `gsc-inspect-all.mjs` contra URL Inspection API; JSON en `$TMPDIR/opencode/gsc-snarai-inspect.json` y `gsc-snarai-en-inspect.json` | [NUEVO] |
| Inspección de 35 URLs Pandora's | `gsc-inspect-all.mjs`; JSON en `$TMPDIR/opencode/gsc-pandoras-inspect.json` | [NUEVO] |
| Sitemap S'Narai `isPending:true`, sin `lastDownloaded` | `--sitemaps sc-domain:snarai.aztecaz.xyz` | [VERIFICADO] |
| Sitemap Pandora's descargado 21 dic, `indexed:0` | `--sitemaps sc-domain:pandoras.finance` | [VERIFICADO] |
| 37/37 URLs S'Narai responden 200, `index, follow`, canonical propio | `curl -s -L` + regex HTML | [VERIFICADO] |
| 13 URLs Pandora's canonizan a la home | `curl -s -L` + regex HTML (tabla §2.3) | [VERIFICADO] |
| 14 indexadas / 28 sin efecto (UI S'Narai) | no reproducible por API readonly; la API da 2 PASS en el sitemap | [NO VERIFICADO] / discrepancia documentada |

**No ejecutado:** escritura en GSC (solicitar indexación, reenviar sitemap), cambios de canonical/sitemap en código, nuevo deploy de saaspandoras por SEO. `NOT VERIFIED`.
