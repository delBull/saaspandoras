# SEO clásico y AEO/GEO del dashboard

Estado al **2026-12-09**. Aplica a `dash.pandoras.finance` (este repositorio,
`apps/dashboard`). No cubre `pandoras.finance` ni `snarai.aztecaz.xyz`: son otros
despliegues y otros repositorios.

Este documento registra qué se auditó, qué se cambió, qué falta y qué puede hacer
Hermes sin supervisión. Toda afirmación de la sección 1 salió de una petición real
contra producción; lo que no se ejecutó está marcado como **NOT VERIFIED**.

---

## 1. Auditoría con evidencia

Comandos usados (2026-12-09, ~21:30 CDMX):

```
curl -s  https://dash.pandoras.finance/robots.txt
curl -s  https://dash.pandoras.finance/sitemap.xml
curl -s  https://dash.pandoras.finance/llms.txt
curl -s  https://dash.pandoras.finance/            # metadatos
curl -s  https://dash.pandoras.finance/c/snarai    # metadatos
curl -s  https://dash.pandoras.finance/gracias/snarai
curl -s  https://dash.pandoras.finance/pitch/snarai
curl -sI https://dash.pandoras.finance/og-image.jpg
curl -s  https://dash.pandoras.finance/api/v1/mcp  # POST tools/list
```

| # | Hallazgo | Evidencia | Impacto |
|---|---|---|---|
| 1 | `robots.txt` bloqueaba **todo** el sitio | `User-Agent: *` / `Disallow: /` | Ningún buscador ni agente podía indexar nada, incluido el contenido público de los tenants |
| 2 | `sitemap.xml` publicaba 3 URLs y una era un 404 blando | `/explore` responde `200` con `<title>Not Found` (lo captura el catch-all de shortlinks) | Se anunciaba a Google una página inexistente |
| 3 | `sitemap.xml` no listaba tenants | Sin `/c/<slug>`, `/gracias/<slug>` ni `/projects/<slug>` | El embudo público no era descubrible |
| 4 | `llms.txt` se servía desde `app/llms.txt/route.ts`, no desde `public/` | Header `x-matched-path: /llms.txt`, `x-vercel-cache: MISS`, cuerpo con `## Overview` y `## Topics` vacíos | El archivo era dinámico, dependía de un manifiesto Hermes sin contenido y dejaba `public/llms.txt` inútil (shadowed) |
| 5 | `/c/<slug>` y `/gracias/<slug>` no tenían metadatos propios | `<title>` y `description` idénticos a la portada; `og:url=https://pandoras.finance` | Contenido duplicado entre tenants y vista previa social equivocada |
| 6 | `/pitch/snarai` tenía título propio pero heredaba el Open Graph de la portada | `og:title` = "Pandora's \| The Premier Work-to-Earn Ecosystem" en la ficha del proyecto | La ficha más importante compartía mal en WhatsApp/LinkedIn/X |
| 7 | Cero datos estructurados en el sitio | `0` bloques `application/ld+json` en `/`, `/c/snarai`, `/gracias/snarai`, `/pitch/snarai` | Sin entidad de organización ni migas para buscadores y modelos |
| 8 | `metadataBase` fijo en `https://pandoras.finance` | `layout.tsx`: `new URL("https://pandoras.finance")` | Cada canonical y `og:url` generado apuntaba a otro sitio |
| 9 | `og:image` roto | `/og-image.jpg` responde `200` con `content-type: text/html` (no existe en `public/`) | Las vistas previas sociales caían a la imagen por defecto del cliente |
| 10 | Caché de descubrimiento | `robots.txt` y `sitemap.xml`: `cache-control: public, max-age=0, must-revalidate`, `x-vercel-cache: PRERENDER`; `llms.txt`: `public, max-age=3600` | Correcto para descubrimiento; se mantiene |
| 11 | Superficie para agentes ya existente | `/.well-known/x402.json`, `/.well-known/mcp.json`, `/.well-known/security.txt` responden `200`; `POST /api/v1/mcp` (`tools/list`) responde `200` con `pandoras_get_nav`, `pandoras_get_protocol_details`, `pandoras_get_governance_proposals` | Activo. **No se tocó** |
| 12 | Cualquier ruta inexistente devuelve `200` | `/explore` y cualquier slug sin shortlink renderizan "Not Found" con estado 200 | 404 blandos: inflan el índice. Ver §7 |

---

## 2. Lo que quedó implementado

| Archivo | Cambio | Sello |
|---|---|---|
| `apps/dashboard/src/app/robots.ts` | Permite `/`, bloquea panel/API/portal/pagos/firma, declara rastreadores de IA por nombre | [NUEVO] |
| `apps/dashboard/src/app/sitemap.ts` | Dinámico: 21 rutas públicas verificadas + `/projects/<slug>`, `/c/<slug>`, `/gracias/<slug>` de tenants en estado público | [NUEVO] |
| `apps/dashboard/public/llms.txt` | Documento llmstxt.org en español, sin precios, con enlaces canónicos y sección de agentes | [NUEVO] |
| `apps/dashboard/src/app/llms.txt/route.ts` | **Eliminado**: se comía a `public/llms.txt` y devolvía un manifiesto vacío | [NUEVO] |
| `apps/dashboard/src/lib/seo/site.ts` | Dominio canónico desde `NEXT_PUBLIC_APP_URL`, rutas públicas, estados indexables, rutas privadas, utilidades de texto | [NUEVO] |
| `apps/dashboard/src/lib/seo/structured-data.ts` | Constructores `Organization`, `WebSite`, `WebPage`, `BreadcrumbList` y organización de tenant | [NUEVO] |
| `apps/dashboard/src/components/seo/JsonLd.tsx` | Serialización en servidor con escape de `<` (un tenant no puede cerrar el `<script>`) | [NUEVO] |
| `apps/dashboard/src/lib/seo/tenant.ts` | Perfil público del tenant: título, resumen corto, logo, portada, sitio, estado y overrides de `extra_config.seo` | [NUEVO] |
| `apps/dashboard/src/app/layout.tsx` | `metadataBase` desde entorno, `lang="es-MX"`, `locale: es_MX`, título/descripción en español, `og:image` real con dimensiones reales, JSON-LD global | [NUEVO] |
| `apps/dashboard/src/app/c/[slug]/page.tsx` | `generateMetadata` por tenant: título, descripción, canonical, Open Graph, Twitter; JSON-LD `BreadcrumbList` + `WebPage` + `Organization` | [NUEVO] |
| `apps/dashboard/src/app/gracias/[slug]/page.tsx` | Igual que `/c`, con canonical propio y sin `Organization` duplicada | [NUEVO] |
| `apps/dashboard/src/app/pitch/snarai/page.tsx` | Canonical, Open Graph y Twitter propios + `BreadcrumbList` | [NUEVO] |

Decisiones que conviene conocer:

- **El dominio sale del entorno.** `SITE_URL` usa `NEXT_PUBLIC_APP_URL` (en producción
  resuelve a `https://dash.pandoras.finance`, comprobable en el `sitemap.xml` anterior).
  Si la variable no existe, el respaldo es `https://dash.pandoras.finance`, nunca el
  sitio de marketing: un canonical cruzado desindexa.
- **La imagen social es la que existe.** `public/og-image.jpg` no existe, así que se
  declara `/images/pkey.png` (800×651) con sus dimensiones reales. **Pendiente**: generar
  un PNG/JPG de 1200×630 para `og:image` (no se inventó un archivo ni se declaró un
  tamaño falso).
- **`/gracias/<slug>` se indexa** porque así se pidió en el brief, pero es una página
  delgada: si empieza a canibalizar a `/c/<slug>`, la palanca es `robots.index` en su
  `generateMetadata`, no borrarla.
- **Un tenant no publicado no se indexa.** `draft`, `pending`, `active_client` y
  `approved` quedan fuera del sitemap y con `robots.index: false` en `/c` y `/gracias`;
  la URL sigue funcionando para compartirla a mano.
- **`public/llms.txt` es la fuente única.** Se eliminó la ruta dinámica porque producía un
  manifiesto vacío y bloqueaba el archivo estático. El descubrimiento por tenant sigue
  disponible en `/api/public/discovery/<slug>/llms` y `.../sitemap`.
- **`/api/public/` es la única excepción dentro de `/api/`.** `robots.txt` bloquea `/api/`
  salvo esa rama, donde viven los manifiestos de descubrimiento que cita `llms.txt`. La
  regla más específica gana; el resto de las APIs no se rastrea (y sigue respondiendo a
  cualquier cliente HTTP: `robots.txt` no es un control de acceso).

---

## 3. Validación ejecutada

```
bun x tsc --noEmit -p apps/dashboard/tsconfig.json
```

- Resultado: **0 errores** en los archivos de este cambio (`src/lib/seo/**`,
  `src/components/seo/**`, `app/robots.ts`, `app/sitemap.ts`, `app/c/[slug]`,
  `app/gracias/[slug]`, `app/pitch/snarai/page.tsx`, `app/layout.tsx`).
- El repositorio arrastra **20 errores previos** ajenos a este cambio:
  `scripts/upload-tenant-media.ts` (falta `@types/bun`, 2),
  `nexus/NexusLoginGate.tsx` (3), `components/CustomSwap.tsx` (1),
  `components/swap/TokenRoutes.tsx` (1) y `packages/shared/dist/nexus-phone.js` (13).
  No se tocaron.
- Se borraron `.next/types` y `.next/tsconfig.tsbuildinfo` (artefactos generados) porque
  referenciaban la ruta `llms.txt` eliminada; `next build` los regenera.
- Prueba de los helpers (bun, ejecución directa): `SITE_URL` resuelve a
  `https://dash.pandoras.finance`; los `@id` de `Organization`/`WebSite` son estables;
  `BreadcrumbList` numera 1..n; `WebPage` omite `description` cuando es `null`; el escape
  de `<` impide cerrar el `<script>` desde el nombre de un tenant.

**No verificado** (requiere deploy): el XML final del sitemap, el contenido servido de
`robots.txt` y `llms.txt`, y los metadatos renderizados por tenant. Ver §8.

---

## 4. Herencia de metadatos a los tenants

La ficha pública de un tenant se arma en una sola consulta
(`src/lib/seo/tenant.ts`) y de ahí salen metadatos y JSON-LD:

| Campo | Origen |
|---|---|
| Título de página | `projects.extra_config.seo.title` (máx. 70) o `Solicitar información — <projects.title>` |
| Descripción | `projects.extra_config.seo.description` (máx. 160) o `projects.tagline` o los primeros 160 caracteres de `projects.description` |
| Imagen social | `projects.cover_photo_url`, si no `logo_url`, si no `/images/pkey.png` |
| Logo en JSON-LD | `projects.logo_url`, si no `extra_config.whitelabel.logoUrl` |
| `sameAs` | `projects.website` (sólo si existe) |
| `robots.index` | `true` únicamente si `projects.status` es `live` o `completed` |
| Canonical | `/c/<slug>` y `/gracias/<slug>`, absolutos vía `metadataBase` |

Notas de implementación:

- `extra_config.seo` **no se escribe todavía** desde ninguna UI. El lector valida tipo y
  longitud y lo ignora si no es texto: mientras nadie lo configure, manda la columna
  canónica. Cuando se agregue un editor, debe validar con Zod y vivir en
  `extra_config.seo`, no en una tabla nueva.
- `extra_config.whitelabel` ya existe (`{ domain, brandColor, logoUrl }`, ver
  `app/actions/admin/whitelabel.actions.ts`) y se usa como respaldo del logo.
- **Nada de precios.** La metadata no incluye `token_price_usd`, `target_amount`,
  `estimated_apy` ni `raised_amount`. El resumen se recorta a 160 caracteres, pero el
  texto libre de la descripción es del tenant: si publica cifras ahí, se publican. La
  revisión editorial es humana.

---

## 5. Deeplinks, app links y `pandoras://`

- Las rutas cortas estables ya existen y se conservan: `/c/<slug>` y `/gracias/<slug>`.
  `/c` es la captura; `/gracias` es la confirmación y la URL de conversión.
- **`assetlinks.json` / `apple-app-site-association`: no aplica todavía.** En este
  repositorio no hay app móvil: no existe `capacitor.config`, ni `android/`, ni `ios/`,
  ni referencias a dominio de app. Publicar esos archivos exige datos reales que no
  están aquí:
  - `assetlinks.json`: `package_name` de Android y huella SHA-256 del keystore de firma.
  - `apple-app-site-association`: `appID` (`TEAMID.bundle.id`) y rutas a asociar.
  Inventarlos produce archivos inválidos que rompen la verificación. Cuando exista la
  app, los archivos van en `public/.well-known/` (mismo lugar que `x402.json`).
- **`pandoras://` no existe en el repositorio.** No hay handler de esquema propio ni
  referencias en código. Por eso no se documenta un esquema que no está implementado: un
  deeplink a un esquema inexistente abre un error en el dispositivo.
- Lo que sí es deeplink en producción hoy: `/[slug]` (shortlinks con tracking) y `m/[code]`
  (QR). Si en el futuro se agrega app, el orden es: esquema registrado en la app, luego
  `assetlinks`, luego rutas cortas que redirijan al esquema.

---

## 6. Qué falta, por repositorio

### `narai-web` (repo de `snarai.aztecaz.xyz`, **no disponible en esta sesión**)

No se pudo auditar ni modificar. Lo que hay que llevar allá, con el mismo criterio:

1. `robots.txt` que permita lo público y bloquee rutas privadas (hoy se desconoce).
2. `sitemap.xml` con las rutas reales del sitio.
3. `llms.txt` en `public/` (formato llmstxt.org) con el resumen del proyecto S'Narai y
   enlaces canónicos.
4. JSON-LD `Organization` + `BreadcrumbList`; si publica fichas de inmueble,
   `RealEstateListing` sin precios ni rendimientos.
5. Canonical y Open Graph propios, con `metadataBase` desde entorno.
6. **No** replicar el `Disallow: /` del dashboard anterior.

### `pandoras.finance` (sitio de marca)

Tampoco está en este repositorio. Debe declarar su propio `llms.txt` y su sitemap, y
**no** competir por las mismas consultas que `dash.pandoras.finance`: el sitio de marca
habla de la empresa; el dashboard, de producto y de tenants.

### Pendientes en este repositorio

| Pendiente | Por qué | Riesgo si no se hace |
|---|---|---|
| Imagen OG 1200×630 | Hoy se usa `pkey.png` (800×651) | Recorte en X/LinkedIn; sin impacto en indexación |
| Metadatos de `/projects/[slug]` | Es una página cliente que consume `/api/projects/<slug>`; hereda el título raíz | Duplicados entre fichas de tenants |
| Metadatos de las otras 6 páginas `/pitch/*` | Sólo `pitch/snarai` se corrigió | OG genérico al compartirlas |
| Soft 404 del catch-all `/[slug]` | Cualquier ruta inexistente responde `200` con "Not Found" | Infla el índice y canibaliza señales |
| `robots.txt` por host | `app/robots.ts` es una sola respuesta para todos los subdominios que sirve esta app | Un `admin.*` o `nexus.*` hereda las reglas del dashboard |
| Idioma por página | El layout declara `es-MX`; hay páginas en inglés (`/developers`) | Señal de idioma imprecisa, no bloqueante |

---

## 7. Capacidad para Hermes

Hermes **propone**; una persona autoriza. Igual que en el resto del sistema: el agente no
es una frontera de publicación.

### Lo que puede hacer sin aprobación (sólo lectura y borrador)

- **Auditar**: pedir `robots.txt`, `sitemap.xml`, `llms.txt` y el HTML de una página, y
  reportar diferencias contra las rutas reales del código.
- **Detectar páginas huérfanas**: enlazadas internamente pero ausentes del sitemap, o
  presentes en el sitemap sin contenido real (el caso `/explore`).
- **Proponer títulos y descripciones** por tenant (≤70 y ≤160 caracteres), en español de
  México, sin precios ni promesas, listos para pegar en `extra_config.seo`.
- **Generar JSON-LD borrador** (`Organization`, `WebPage`, `BreadcrumbList`) a partir de
  datos que ya existen en `projects`, marcando los campos ausentes como `UNKNOWN` en
  lugar de rellenarlos.
- **Detectar canibalización**: dos URLs que compiten por la misma intención (`/c` vs
  `/projects` vs `/pitch` de un mismo tenant) y proponer canonical o `noindex`.
- **Revisar el `llms.txt`** contra el sitemap y avisar de enlaces muertos o rutas nuevas.
- **Reportar datos faltantes**: `og:image` inexistente, `assetlinks` sin llave, metadatos
  heredados.

### Lo que no puede hacer

- Publicar, desplegar o hacer commit de cambios de SEO. Todo pasa por revisión humana.
- Editar `robots.txt`, el sitemap o el estado de un tenant para "mejorar la indexación".
- Marcar un proyecto como `live` o `completed`, ni cambiar `isDeleted`.
- Escribir en `extra_config.seo` sin aprobación explícita en el turno.
- Inventar datos estructurados: precios, reseñas, calificaciones, direcciones, cifras de
  avance o `sameAs` de redes que no estén declaradas en el repositorio.
- Prometer posiciones, tráfico o citas en modelos.

Flujo esperado para un cambio de metadatos:

```
Hermes propone (diff + justificación)
  → persona revisa
  → persona autoriza
  → se aplica el cambio (código o extra_config.seo)
  → se valida en producción (§8)
  → queda registrado en este documento
```

---

## 8. Qué comprobar después del deploy

Nada de esto se pudo verificar en local: `robots.ts`, `sitemap.ts` y los `generateMetadata`
se resuelven en el servidor de Next y dependen de `NEXT_PUBLIC_APP_URL` y de la base.

```bash
# 1. robots.txt ya no bloquea todo
curl -s https://dash.pandoras.finance/robots.txt
#    esperado: "Allow: /" (+ "Allow: /api/public/"), Disallow /admin, /api/, /portal…,
#    Sitemap y Host

# 2. sitemap con tenants
curl -s https://dash.pandoras.finance/sitemap.xml | grep -c "<url>"
#    esperado: 21 rutas estáticas + 3 por cada tenant live/completed
curl -s https://dash.pandoras.finance/sitemap.xml | grep "/c/snarai"

# 3. llms.txt estático
curl -sI https://dash.pandoras.finance/llms.txt | grep -i content-type
curl -s  https://dash.pandoras.finance/llms.txt | head -5
#    esperado: text/plain y el contenido de public/llms.txt (sin "Hermes Discovery Compiler")

# 4. metadatos por tenant
curl -s https://dash.pandoras.finance/c/snarai | grep -o '<title>[^<]*</title>'
curl -s https://dash.pandoras.finance/c/snarai | grep -o 'rel="canonical" href="[^"]*"'
curl -s https://dash.pandoras.finance/c/snarai | grep -c 'application/ld+json'
#    esperado: título con el nombre del tenant, canonical a /c/snarai y 3 bloques JSON-LD

# 5. imagen social existente y con tipo correcto
curl -sI https://dash.pandoras.finance/images/pkey.png | grep -i content-type

# 6. no se rompió lo que ya funcionaba
curl -s -o /dev/null -w "%{http_code}\n" https://dash.pandoras.finance/api/v1/mcp -X POST \
  -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Después:

1. **Search Console**: enviar `https://dash.pandoras.finance/sitemap.xml` y pedir
   indexación de `/pricing`, `/litepaper`, `/pitch/snarai`, `/c/snarai`.
2. **Validador**: `https://validator.schema.org/` y Rich Results Test sobre `/` y
   `/pitch/snarai`.
3. **Vista previa social**: pegar `https://dash.pandoras.finance/pitch/snarai` en el
   depurador de Facebook/LinkedIn.
4. Si algo falla, el retroceso es limpio: `git checkout` de `robots.ts`, `sitemap.ts` y
   `layout.tsx`. La eliminación de `app/llms.txt/route.ts` se revierte restaurando el
   archivo, aunque volvería a dejar `public/llms.txt` inerte.

---

## 9. Checklist mensual

| Frecuencia | Tarea | Cómo se cierra |
|---|---|---|
| Mensual | **Search Console**: estado del sitemap, páginas no indexadas, motivos | Captura del panel + lista de URLs afectadas |
| Mensual | **Indexación real**: `site:dash.pandoras.finance` en Google y Bing | Comparar contra el sitemap; anotar faltantes |
| Mensual | **Errores de rastreo**: 404 blandos, 5xx, redirecciones encadenadas | Revisar "Cobertura" y probar 5 URLs al azar del sitemap |
| Mensual | **`llms.txt`**: rutas vigentes, sin enlaces muertos, fecha de actualización | `curl` + diff contra el sitemap |
| Mensual | **Datos estructurados**: validar `/`, `/pitch/snarai`, `/c/<slug>` | 0 errores en validator.schema.org |
| Mensual | **Canibalización**: `/c/<slug>` vs `/projects/<slug>` vs `/pitch/<slug>` | Revisar consultas en Search Console; si compiten, canonical o `noindex` |
| Mensual | **Metadatos de tenants**: títulos ≤70, descripciones ≤160, sin precios | Revisión manual de los tenants activos |
| Trimestral | **Robots y rastreadores de IA**: ¿sigue permitido GPTBot/ClaudeBot/PerplexityBot? | Decisión de negocio documentada aquí |
| Trimestral | **Revisión de hosts**: que `admin.`/`nexus.` no hereden reglas incorrectas | Verificar `robots.txt` por subdominio |

---

## 10. Reglas que no se negocian

- Nada de precios, rendimientos ni promesas en metadatos, `llms.txt` o JSON-LD.
- Un dato que no existe se omite o se marca `UNKNOWN`; no se rellena.
- `robots.txt` no es una frontera de seguridad: las rutas privadas siguen protegidas por
  autenticación y capability. Bloquear el rastreo no autoriza nada.
- Un canonical apunta al dominio que realmente sirve la página.
- Ningún cambio de SEO se publica sin autorización explícita en el turno.
