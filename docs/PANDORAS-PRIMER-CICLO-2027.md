# Pandora's — Primer ciclo 2027: Reels largos en Facebook → extractos IG/FB → X y LinkedIn

Fecha: 2026-12-21. Documento interno de trabajo. **Planificación: `SPECIFICATION ONLY`.** No se insertaron piezas en la base, no se programaron publicaciones, no se publicó nada, no se hicieron llamadas de escritura a Graph API y no se modificó la configuración de Meta/IG. La verificación HTTP, de Graph API (sólo lectura) y de DB de este documento se ejecutó en esta sesión.

**Cierre del 21 dic (decisiones y estado):** duración del macro largo de FB fijada en **240 s** (decisión de Marco); cola FB será **tabla nueva `facebook_posts`** análoga a `x_posts` (no se migra `content_publications`); LinkedIn confirmado como umbrella (`https://www.linkedin.com/company/pandoras-finance/?viewAsMember=true`, guardado en `projects.linkedin_url` de `pandoras`); 21 pendientes S'Narai aprobadas en DB; deploy legal de `saaspandoras` live (legales 200); `narai-web` redeployado; inspección GSC de ambos dominios documentada en `docs/GSC-INDEXACION-2026-12-21.md`; refresco del token X de `pandorasfinance` **bloqueado** por clave `sensitive` en Vercel (ver `docs/PANDORAS-PERFILES-IG-X-LINKEDIN-2026-12.md` §1).

**Actualización 21 dic (tarde):** **landing activa de campaña = `https://pandoras.finance/v3`**; `https://pandoras.finance/es` queda **DEPRECATED** pero se conserva (no se elimina ni se redirige). El posicionamiento de Pandora's se actualiza con la versión optimizada del asesor: **Pandora's convierte operaciones complejas en sistemas conectados, verificables y gobernables**; identidad **«Infrastructure for what comes next. AI · BUSINESS SYSTEMS · REAL-WORLD ASSETS»**; capacidades Hermes (inteligencia y agentes gobernados), Growth (infraestructura comercial) y RWA (protocolos y activos reales). Calendario unificado LinkedIn (Marco + página), copys y media en `docs/LINKEDIN-CALENDARIO-2026-12_2027-02.md`, `content/linkedin/marco-founder/` y `content/linkedin/pandoras-page/`.

## 0. Invariantes del ciclo

- **Pandora's ≠ S'Narai.** Este ciclo es sólo de Pandora's (tenant interno/umbrella). No reutiliza material, copy ni cuentas de S'Narai; cuando X amplifique un tenant, va etiquetado como caso/spotlight y no se presenta su proyecto como de Pandora's.
- **Nada se publica sin aprobación humana explícita por pieza.** No se alteran `approved`, `status` ni `scheduled_at` de filas existentes.
- **No se inventan datos.** Sin métrica o sin asset: `UNKNOWN`, `N/D` o no se muestra. Sin precios, rendimientos ni promesas.
- **Sólo URLs verificadas** (§1.3).
- **Facebook es canal activo de Pandora's** (página y token verificados en §1.0). El **reel largo de FB es la pieza fuente (macro)** de la semana; de ahí salen extractos para IG y reels cortos de FB, y de su tesis salen X y LinkedIn. La publicación en FB es `SPECIFICATION ONLY`: hoy no existe publicador de video/reels ni cola de FB cableados al contenido.
- **Instagram de Pandora's sigue `BLOCKED`:** la página de FB no tiene cuenta de Instagram vinculada (`instagram_business_account` ausente en la lectura de Graph) y `.env.local` no tiene credenciales IG de Pandora's. Handle `UNKNOWN`.
- **Un CTA por pieza.** El keyword del reel (`SISTEMA`/`FILTRO`/`GROWTH`/`RWA`) dispara una landing (X/LinkedIn/FB post) o un flujo DM (IG, hoy `NOT_CONFIGURED`). En FB no hay auto-DM configurado: el CTA de FB es enlace con UTM en el post; en el reel, keyword hablado/pantalla sin prometer respuesta automática.

---

## 1. Punto de partida verificado

### 1.0 Estado Meta verificado (sólo lectura, esta sesión)

| Elemento | Resultado |
|---|---|
| App ID | `1821673332459243` (desde `debug_token`) |
| System user | `Pandoras Bot` (id `122225535002858790`) |
| Token (`PANDORAS_META_SYSTEM_ACCESS_TOKEN`) | `type: SYSTEM_USER`, `is_valid: true`, `expires_at: 0` (sin expiración) |
| Permisos del token | `pages_manage_posts`, `pages_read_engagement`, `pages_manage_engagement`, `pages_manage_metadata`, `pages_read_user_content`, `pages_messaging`, `pages_utility_messaging`, `page_events`, `pages_manage_ads`, `pages_show_list`, `instagram_basic`, `instagram_content_publish`, `instagram_manage_contents`, `instagram_manage_comments`, `instagram_manage_insights`, `instagram_manage_messages`, `instagram_branded_content_ads_brand`, `instagram_branded_content_brand`, `instagram_shopping_tag_products`, `threads_business_basic`, `whatsapp_business_messaging`, `whatsapp_business_management`, `whatsapp_business_manage_events`, `business_management`, `ads_management`, `ads_read`, `read_insights`, `catalog_management`, `paid_marketing_messages`, `facebook_branded_content_ads_brand`, `manage_app_solution`, `public_profile` |
| Página (`PANDORAS_META_PAGE_ID`) | `1423913487481809` · nombre `Pandora's` · categoría `Finance` · enlace `https://www.facebook.com/1423913487481809` |
| Página: username | No devuelto por la API → `UNKNOWN` |
| Página: fans / verificación / posts | `fan_count: 0` · `not_verified` · `0` posts |
| Cuenta de Instagram vinculada a la página | Ninguna: `instagram_business_account` y `connected_instagram_account` ausentes en la respuesta |
| Page access token | Derivable con el system user token (`GET /{page-id}?fields=access_token` → `has_page_token: true`; valor no impreso) |
| `me/accounts` | Sólo la página `1423913487481809` (`Pandora's`) |

Nota: los permisos están concedidos al token; **no se probó ninguna llamada de escritura** (publicar post/reel) en esta corrida.

### 1.1 ReelsStudio (`/Users/Marco/Studio/ReelsStudio`)

- Bun + Remotion; renders verticales `1080×1920`, 30 fps.
- 4 composiciones Pandora's en `src/Root.tsx`: `PandoraDrawerOS`, `PandoraTerminalOS`, `PandoraBlueprintOS`, `PandoraKineticEditorialOS` (más `ReelBase` y `ExplainerOS` genéricas).
- `src/templates/pandoras/presets/`: **19 JSON** (4 base + 15 variantes).
- `public/audio/`: **18 MP3**; `out/`: **20 MP4**.
- **No existe ningún preset, audio ni render de reel largo para Facebook**: todo el material es vertical corto (12.0–35.5 s). Tampoco existe una variante de composición long-form.

| Camino | Keyword | Voz (README) | Plantilla base | Base (preset → render, duración) | Variantes producidas | Faltantes |
|---|---|---|---|---|---|---|
| **M1 · Sistema Operativo** | `SISTEMA` | Variada / `Orus` | `PandoraDrawerOS` | `pandoras-sistema.json` → `out/pandoras-drawer-v3.mp4` (35.5 s) | `m1-b-autoempleo`, `m1-c-caos`, `m1-d-arquitectura`, `m1-e-soberania`, `m1-f-fundadora` (5) | — |
| **M2 · Filtro Pandora's** | `FILTRO` | `Puck` | `PandoraTerminalOS` | `pandoras-filtro.json` → `out/pandoras-filtro-v2.mp4` (27.5 s) | `m2-b-chatbot`, `m2-c-contraste`, `m2-d-mecanismo`, `m2-e-agenda`, `m2-f-fundadora` (5) | — |
| **M3 · Growth OS** | `GROWTH` | `Kore` | `PandoraKineticEditorialOS` | `pandoras-growth.json` → `out/pandoras-growth-v4.mp4` (24.7 s) | `m3-a-ceguera`, `m3-c-reportes`, `m3-d-mecanismo`, `m3-e-soberania` (4) | `m3-b` y `m3-f-fundadora` (ver abajo) |
| **M4 · Activos RWA** | `RWA` | `Charon` | `PandoraBlueprintOS` | `pandoras-rwa.json` → `out/pandoras-rwa-v3.mp4` (25.3 s) | — | `m4-b` … `m4-f` (sin preset, audio ni render) |

Hallazgos comprobados en archivos:

- `m3-b`: **sin preset, sin audio y sin MP4**. Sólo existen frames de inspección `out/frames/m3-b/frame-001..006.jpg`.
- `m3-f-fundadora.json`: el preset **sí existe** (2 escenas, 180+180 = 360 frames → 12.0 s; keyword `GROWTH`; `audioFile: audio/m3-f-fundadora.mp3`). **No existe** `public/audio/m3-f-fundadora.mp3` y no hay MP4.
- M4: sólo el base renderizado; faltan `m4-b` a `m4-f` (preset, audio y render).
- Dos renders extra sin preset vigente con ese nombre en `presets/`: `out/pandoras-hermes-v2.mp4` (29.0 s) y `out/pandoras-os.mp4` (26.0 s). No se asignan a este ciclo sin identificar su props.
- **No existe `src/x/` ni tarjetas 16:9** (`1600×900`): todo el material es vertical 9:16. Tampoco hay carruseles/documentos de LinkedIn producidos para Pandora's.
- Los presets base declaran su keyword en la escena CTA: `drawer-cta` (`SISTEMA`), `pulse-cta` (`FILTRO`), `editorial-cta` (`GROWTH`), `blueprint-cta` (`RWA`).

### 1.2 Calendario, DB y código (sólo lectura)

- `content_calendar_items` de `pandoras`: `calendar_key = 'pandoras-2026-12'`, **60 filas** del **2026-12-21 al 2027-01-19**:
  - Instagram: 34 (30 historias + 4 reels `R01–R04`).
  - LinkedIn: 13 (`P01–P13`).
  - X: 13 (`X01–X13`).
  - **Facebook: 0 filas.**
  - `is_produced = true` en **6** filas (`P01–P03`, `X01–X03`).
- `content_calendar_items.channel` es `varchar(32)` **sin constraint de check** (y `status` tampoco tiene check): se pueden sembrar filas `channel='facebook'` sin migración de esquema. El seed (`apps/dashboard/scripts/seed-content-calendar.ts`) usa `channelConfig[item.channel] ?? {mode: 'manual', human_steps: []}`.
- `content_publications` de `pandoras`: **0 filas**. La tabla **no tiene columna de canal** y su check de `kind` sólo permite `reel | carousel | story` (status: `pending | publishing | published | failed | skipped`). **Decisión (Marco, 21 dic):** la cola FB será una **tabla nueva `facebook_posts`** análoga a `x_posts`; no se migra `content_publications`.
- `x_posts` de `pandoras`: **0 filas**. `content_metrics` / `x_metrics` de `pandoras`: **0 filas**.
- `tenant_social_integrations`: **0 filas** para `pandoras` (sólo existe la fila de S'Narai, que no se comparte).
- `projects.extra_config.community` de `pandoras`: **sólo 10 URLs** (`hermesUrl`, `growthUrl`, `rwaUrl`, `embudoUrl`, `panelUrl`, `agendaUrl`, `arquitecturaUrl`, `auditoriaUrl`, `rwaAuditoriaUrl`, `rwaEstructuraUrl`). **Sin** `keywords`, `deliverables`, `igHandle`, `igUserId`, `fbPageId`, `dmTemplates`, `captureUrl`. `projects.socials` es `null`; `projects.linkedin_url` quedó en `https://www.linkedin.com/company/pandoras-finance/?viewAsMember=true` (`UPDATE 1`, 21 dic).
- **`PANDORAS_META_*` no se usa en ninguna parte del código**: `grep` en `apps/`, `packages/` y `scripts/` → 0 coincidencias.
- **Publicador de contenido (`apps/dashboard/src/lib/content/publisher.ts`)**: sólo Instagram (`https://graph.instagram.com/v21.0`), kinds `reel | carousel | story`; cron `publish-content`. Sin FB.
- **`FacebookPagePublisher`** (`packages/hermes-core/src/channels/publishers/facebook-publisher.ts`): publica **sólo texto o foto** (`POST /{pageId}/feed` o `/{pageId}/photos`, Graph `v21.0`). **No soporta video ni reels.** Está registrado en `DirectChannelPublisher`, pero el flujo que lo usa (`community-publisher.ts`, vía `apps/dashboard/src/app/api/nexus/approvals/route.ts`) resuelve FB únicamente con una fila `CONNECTED` en `tenant_social_integrations` (vault); el fallback por entorno (`buildInstagramEnvCredentials`) sólo aplica a `platform === 'instagram'`. `distribution-orchestrator.service.ts` sólo tipa `telegram | x | newsletter`. `/api/v1/hermes/channels/publish` exige `integrationId` (fila vault) y capability `demand.distribute`.
- **Calendario en código**: `apps/dashboard/src/lib/content/pandoras-calendar.ts` declara `channels: ['linkedin', 'x', 'instagram']` y `facebook: 'DEFERRED'`.
- **Content Studio local v3** (`http://127.0.0.1:4179`): `GET /api/content?project=pandoras` → `dbConnected: true`, 20 piezas del planner, 60 filas de calendario, 0 etapas, 0 keywords, 0 entregables, pendientes `meta-pixel-capi` y `watchlist-captura`. La cobertura de canales del server sólo evalúa `instagram` (líneas 431 y 707); FB no está en cobertura.
- `integration_credentials`: única fila `canonical_org_id='pandoras' | provider='x' | account_handle='pandorasfinance' | account_id='1465845823443333120'`. `expires_at = 2026-12-20 08:00:37 UTC`, `updated_at = 2026-12-20 06:00:37 UTC` (refresh de producción del 20 dic), `refresh_token` presente. `getValidAccessToken` existe en `apps/dashboard/src/lib/integrations/x-oauth.ts`; **refresco local intentado el 21 dic → `Unsupported state or unable to authenticate data`** (la fila está cifrada con `X_TOKEN_KEY`/`CRON_SECRET` de producción, marcados `sensitive` en Vercel y no legibles; 56 archivos `.env*` locales probados sin coincidencia). `vercel crons run /api/cron/x-metrics` se disparó sin candidatos. Próximo refresh automático: `x-metrics` 06:00 UTC o `publish-x` cuando haya pieza debida (`snarai` pending desde 2026-12-24).
- Credenciales IG de Pandora's: no existen en `.env.local` `META_IG_ACCESS_TOKEN`, `META_IG_USER_ID`, `*_PANDORAS` ni `INSTAGRAM_*`; `tenant_social_integrations`: 0 filas → publicación y métricas IG de Pandora's **`BLOCKED`**. (Las de S'Narai existen y no se comparten.)

### 1.3 Landings y URLs verificadas (`curl -s -L`, esta sesión)

| Uso | URL | HTTP |
|---|---|---|
| **Landing activa de campaña** | `https://pandoras.finance/v3` | 200 (canonical `https://pandoras.finance/v3`; con UTM 200) |
| Home Pandora's (vieja) | `https://pandoras.finance/es` | 200 — **DEPRECATED**, se conserva; no usar en copy nuevo (canonical `https://pandoras.finance`) |
| Hermes | `https://pandoras.finance/es/hermes` | 200 (subpágina; verificar vigencia antes de usar en campaña) |
| Hermes · arquitectura | `https://pandoras.finance/es/hermes#cto` | 200 |
| Growth | `https://pandoras.finance/es/growth` | 200 |
| Growth · embudo | `https://pandoras.finance/es/growth#como-opera` | 200 |
| RWA | `https://pandoras.finance/es/rwa` | 200 |
| RWA · aplicar | `https://pandoras.finance/es/rwa/aplicar` | 200 |
| RWA · estructura | `https://pandoras.finance/es/rwa#capabilities` | 200 |
| RWA · auditoría | `https://pandoras.finance/es/rwa#como-opera` | 200 |
| Panel | `https://dash.pandoras.finance` | 200 |
| Agenda estrategia | `https://dash.pandoras.finance/schedule/pandoras?type=strategy` | 200 |
| Prueba Hermes 72 h | `https://dash.pandoras.finance/hermes/experience` | 200 |
| Pricing | `https://dash.pandoras.finance/pricing` | 200 |
| Portal Pandora's | `https://dash.pandoras.finance/c/pandoras` | 200 |
| Discord | `https://discord.gg/mAhnd7pXZW` (redirige a `discord.com/invite/mAhnd7pXZW`) | 200 |
| Página de Facebook | `https://www.facebook.com/1423913487481809` (devuelta por Graph API; username `UNKNOWN`) | No verificada por HTTP en esta corrida |

Nota: los `#ancla` son navegación del cliente; `curl` sólo prueba el 200 de la página. **Landing de campaña:** usar `https://pandoras.finance/v3`; `/es` (home) está deprecated y se conserva. Las subpáginas `/es/<vertical>` siguen respondiendo 200; confirmar con Marco si se usan como destino de una vertical o si todo enlace de campaña va a `/v3`.

---

## 2. Propuesta del Ciclo 1 (`SPECIFICATION ONLY`)

**Ventana propuesta:** lunes **2027-01-25** → domingo **2027-02-21** (4 semanas). La semana del 2027-01-20 al 24 queda como colchón de aprobación y producción, porque `pandoras-2026-12` termina el 2027-01-19. Una semana por camino, con su keyword y su vertical.

**Cada semana tiene un reel largo en Facebook (macro) del camino de esa semana.** De ese macro se extraen las piezas cortas de IG y los reels cortos de FB; de su tesis salen el hilo de X y los posts de LinkedIn. Si el macro no está producido, la semana cae a los reels cortos existentes y FB queda sin pieza fuente.

| Semana | Fechas | Camino | Keyword | Vertical | Landing principal | Landing apoyo | CTA comunidad (X/FB) |
|---|---|---|---|---|---|---|---|
| 1 | 25–31 ene 2027 | M1 · Sistema Operativo | `SISTEMA` | `hermes` | `/es/hermes` | `/es/hermes#cto` | — |
| 2 | 1–7 feb 2027 | M2 · Filtro Pandora's | `FILTRO` | `growth` | `/es/growth#como-opera` | `/es/growth` | — |
| 3 | 8–14 feb 2027 | M3 · Growth OS | `GROWTH` | `growth` | `/es/growth` | `dash.pandoras.finance/schedule/pandoras?type=strategy` | Discord (1 pieza) |
| 4 | 15–21 feb 2027 | M4 · Activos RWA | `RWA` | `rwa` | `/es/rwa` | `/es/rwa#capabilities` y `/es/rwa#como-opera` | Discord (1 pieza) |

### 2.1 Plan semanal por canal

| Canal | Cadencia propuesta | Total ciclo | Material disponible / faltante | Estado |
|---|---|---|---|---|
| **Facebook · reel largo (macro, pieza fuente)** | 1/semana (sugerido mié 20:00 CDMX; a confirmar) | 4 macros | **0 producidos.** Requiere guion, voz del camino, preset/composición long-form en ReelsStudio, audio y render. | `SPECIFICATION ONLY` · publicación `SPECIFICATION ONLY` (sin publicador video/reels ni cola FB) |
| **Facebook · reel corto (extracto del macro)** | 2/semana | 8 extractos | Derivados del macro (mismo master, distinto corte/entrada). **0 producidos.** | `SPECIFICATION ONLY` |
| **Facebook · post con enlace UTM** | 1/semana | 4 posts | Copy adaptado por semana; enlace a landing verificada. El publisher de texto/foto existe en `hermes-core`, pero no está cableado a contenido ni resuelve env de FB. | `SPECIFICATION ONLY` (copy) · `IMPLEMENTED — NOT WIRED` (publisher texto/foto) |
| **IG reels (Pandora's)** | 3/semana (lun · mié · vie 19:00 CDMX sugerido) | 12 reels | S1: base M1 + 2 de `m1-b..f`; S2: 3 de `m2-b..f`; S3: 3 de `m3-a..e` (hay 4 producidos); S4: sólo 1 M4 producido → **faltan ≥2 reels M4** (`m4-b..f`). Opcional: cerrar `m3-f` (audio + render). Los extractos del macro de FB pueden alimentar la semana si el macro se produce. | `SPECIFICATION ONLY` · publicación `BLOCKED` (credenciales/handle IG) |
| **X (@pandorasfinance, umbrella)** | 4–5 posts + 1 hilo/semana | 16–20 posts + 4 hilos | Hilos y fichas derivados de la tesis de los reels de la semana (y del macro de FB). **Tarjetas 16:9 no producidas** (`src/x/` no existe). | `SPECIFICATION ONLY`; media `SPECIFICATION ONLY`; publicación existente en código pero sin probar para `pandoras` (token X con `expires_at 2026-12-20 08:00:37Z`; refresco local `BLOCKED` por clave `sensitive`) |
| **LinkedIn página Pandora's** | 2 posts/semana (mar · jue 09:00 CDMX sugerido) + 1 carrusel/documento en el ciclo | 8 posts + 1 carrusel | Copy adaptado por ángulo (no copiar/pegar). **Carrusel/documento no producido**. Publicación **manual** por diseño (sin automatizar comentarios/invitaciones). | `SPECIFICATION ONLY` · URL de página confirmada (`linkedin.com/company/pandoras-finance`, umbrella) |
| **Discord** | 1 CTA de comunidad en 2 piezas X (S3 y S4) | 2 piezas | Invitación verificada 200 | `SPECIFICATION ONLY` |

Reglas de adaptación (tomadas de `docs/PANDORAS-ESTRATEGIA-CONTENIDO-MULTICANAL-2026-12.md` y `docs/X-ESTRATEGIA.md`):

1. **FB reel largo (macro):** pieza de consumo largo con hook en el primer segundo, 3–5 beats desarrollados y cierre sin promesa. Es la fuente: se produce una vez y se corta.
2. **FB reel corto e IG reel (extractos):** cada extracto debe entenderse solo (hook propio + 1 beat + CTA). No es un corte ciego del macro.
3. **FB post:** texto + enlace UTM a la landing de la semana; sin precios ni rendimientos.
4. **IG** conserva el reel vertical y el CTA hablado/pantalla con el keyword. Sin enlaces en el video.
5. **X**: un hilo de 4–6 posts por semana (gancho + 3 beats + cierre); el enlace UTM va en el **último** tuit, nunca en el primero; fichas/citas como posts de 2–4 líneas. Sin hashtags decorativos.
6. **LinkedIn**: 2 publicaciones por semana con ángulo distinto al de X/IG; sin enlace en el cuerpo (primer comentario o DM); institucional, primera persona plural, sin precios ni rendimientos.
7. **Trazabilidad**: cada pieza publicada conserva su `utm_content` y su keyword; el calendario/cola registra URL y fecha cuando exista.

### 2.2 Sistema Facebook: reel largo → extractos IG/FB → posts

**Diseño propuesto (`SPECIFICATION ONLY`):**

| Paso | Pieza | Formato | Destino | Regla |
|---|---|---|---|---|
| 1 | **Macro largo** | Vertical 1080×1920, **240 s** (decisión de Marco, 21 dic) | Página FB `Pandora's` | 1 por semana, camino de la semana, voz del camino (M1 variada/`Orus`, M2 `Puck`, M3 `Kore`, M4 `Charon`) |
| 2 | **Extracto IG** (2 por macro) | Vertical 20–45 s | IG Pandora's (cuando exista cuenta/credenciales) | Hook propio, subtítulos quemados, CTA keyword (`SISTEMA`/`FILTRO`/`GROWTH`/`RWA`) |
| 3 | **Reel corto FB** (1–2 por macro) | Vertical 20–45 s | Página FB `Pandora's` | Mismo master que el extracto IG, distinto corte/entrada; CTA hablado/pantalla |
| 4 | **Post FB** (1 por macro) | Texto + enlace (imagen opcional) | Página FB `Pandora's` | Enlace UTM a la landing de la semana; sin enlace en reel si no está permitido/verificado |
| 5 | **Hilo X + posts LinkedIn** | Texto + tarjetas 16:9 / carrusel | X `@pandorasfinance` · LinkedIn página Pandora's | Tesis del macro reescrita por ángulo; enlace UTM en último tuit / primer comentario |
| 6 | **CTA Discord** | Texto/enlace | X (S3 y S4) | Invitación verificada |

**Estrategia del macro de 240 s (decisión de Marco, 21 dic — `SPECIFICATION ONLY`):**

El macro es la pieza fuente de la semana: se produce una vez por camino (M1–M4), dura **240 s** (4:00) en vertical 1080×1920 a 30 fps (7 200 frames) y se diseña en bloques modulares para que los extractos IG/FB salgan del mismo master sin reescribir guion. Cada bloque tiene principio y fin propios y un hook de 3 s, de modo que un corte de 20–45 s se sostiene solo.

**Estructura por timecodes (plantilla común a M1–M4):**

| Timecode | Bloque | Función | Contenido / beats | Extraíble |
|---|---|---|---|---|
| 0:00–0:12 | **Hook** | Detener el scroll; promesa concreta del camino | Pregunta o afirmación de tensión (p. ej. M1: “Un agente no debería ejecutar nada sin permiso”; M2: “Tu chatbot no filtra, contesta”; M3: “Si no sabes de dónde vino el lead, no tienes embudo”; M4: “El activo no falla; falla el expediente”). Texto en pantalla + voz, sin logo largo | Sí (entrada de extracto) |
| 0:12–0:35 | **Contexto / apuesta** | Por qué importa; qué se pierde si no | Escena del problema cotidiano del camino (decisión sin evidencia, lead sin origen, activo sin orden). Sin métricas inventadas | Sí (corte 0:12–0:45 con bloque 3) |
| 0:35–1:20 | **Diagnóstico** | Nombrar el mecanismo que falla | 3 beats de 15 s: síntoma → causa → consecuencia. Pattern interrupt cada 8–12 s (cambio de escena, dato en pantalla, diagrama) | Sí (extracto 1: 0:35–1:10 aprox.) |
| 1:20–2:10 | **Mecanismo** | Cómo opera Pandora's en ese camino | 4 beats: identidad → contexto → capability/policy → resource scope/ejecución (M1); captación → atribución → seguimiento → CRM (M2/M3); expediente → gobierno → evidencia → salida (M4). Aquí vive la tesis que se reescribe en X y LinkedIn | Sí (extracto 2: 1:25–2:05 aprox.) |
| 2:10–2:55 | **Prueba de operación** | Mostrar cómo se ve en la práctica | Pantalla/demo conceptual del flujo del camino (sin cifras ni casos inventados; si no hay demo real, escena de arquitectura). Evidencia = mecanismo visible, no promesa | Parcial (reel corto FB 2:15–2:50) |
| 2:55–3:30 | **Límites y gobierno** | Qué NO es y quién autoriza | “Hermes propone, Governance autoriza, Operations ejecuta”; lo sensible requiere autorización humana y queda auditado. Sin precios, rendimientos ni promesas | No (se usa como quote/cita para X/LinkedIn) |
| 3:30–3:55 | **CTA** | Una sola acción | Keyword del camino (`SISTEMA`/`FILTRO`/`GROWTH`/`RWA`) hablada y en pantalla + landing de la semana con UTM. En FB: enlace en el post; en IG: keyword (flujo DM `NOT_CONFIGURED` hasta configurar) | Sí (cierre de reel corto) |
| 3:55–4:00 | **End card / loop** | Cierre visual y retención | Marca Pandora's + reenganche al hook (“vuelve al inicio si…”); sin “link en bio” | — |

**Reglas de retención:** hook en los primeros 3 s; un pattern interrupt cada 8–12 s (corte de escena, rótulo, diagrama, cambio de plano); open loop en el hook que se cierra en 2:55; subtítulos quemados en todo el macro; cero aire muerto; capítulos en la descripción del post de FB; el bloque de límites/gobierno funciona como objeción resuelta antes del CTA.

**Marcas de extracción (mismo master, sin re-render del macro):**

| Pieza derivada | Ventana sugerida | Regla de corte |
|---|---|---|
| Extracto IG 1 | 0:35–1:10 (±5 s) | Entra por el diagnóstico con su propio hook de 3 s; 20–45 s; subtítulos quemados; CTA keyword al final |
| Extracto IG 2 | 1:25–2:05 (±5 s) | Entra por el mecanismo; hook propio; mismo CTA |
| Reel corto FB 1 | 0:12–0:45 | Corte con entrada distinta al extracto IG 1; CTA hablado/pantalla |
| Reel corto FB 2 (opcional) | 2:15–2:50 | Prueba de operación; CTA al final |
| Post FB | — | Texto con la tesis del bloque 1:20–2:10 + enlace UTM a la landing |
| Hilo X / posts LinkedIn | — | Reescritura por ángulo de los bloques 1:20–2:10 y 2:55–3:30; enlace UTM en último tuit / primer comentario |

**Producción del macro:** guion y beats por semana → aprobación humana → audio TTS con la voz del camino (`scripts/tts-gemini.ts`) → preset/composición long-form nueva en ReelsStudio (`1080×1920`, 30 fps, 240 s) → render → QA (duración exacta 240 s, subtítulos, sin términos prohibidos, sin precios/rendimientos, CTA y UTM correctos) → subida a Blob → alta en calendario y cola. Material faltante: 4 guiones, 4 audios, preset long-form y 4 renders.

**Keywords y UTM para Facebook:** misma convención existente (`publish_config.attribution`) cambiando `utm_source=facebook`:

```
https://<landing>?utm_source=facebook&utm_medium=organic_social
  &utm_campaign=pandoras-<vertical>-<YYYY-MM>&utm_content=pandoras-c1-fb-<macro|r|p><nn>&utm_term=<vertical>
```

`utm_campaign`: `pandoras-<vertical>-2027-01` (S1–S2) y `pandoras-<vertical>-2027-02` (S3–S4). `ctaTarget`: `link` (post FB y descripción) o `discord` (1 pieza en S3/S4). **No** hay flujo DM automático en FB: comentarios→DM de FB requeriría Messenger/automatización no configurada; no se promete respuesta automática.

**Pipeline operativo (cuando se autorice implementar):**

1. Guion y beats del macro por semana → aprobación humana.
2. Audio TTS (voz del camino) y render del macro largo (ReelsStudio: composición/preset long-form nuevos).
3. Extracción de cortes (IG y FB corto) + covers + tarjetas 16:9 para X.
4. Subida a Blob y alta de URLs.
5. Alta en `content_calendar_items` con `channel='facebook'`, formatos propuestos `reel_largo`, `reel`, `post` (sin migración: `channel` es varchar libre) y `publish_config.attribution` con UTM de FB.
6. Cola de publicación FB: **tabla nueva `facebook_posts`** análoga a `x_posts` (decisión de Marco, 21 dic; **no** se migra `content_publications`, que sigue IG-only) → aprobación por pieza → publicación con page token → permalink. Columnas propuestas: `id uuid pk`, `canonical_org_id text not null`, `series text not null`, `format text not null` (`reel_largo | reel | post`), `caption text not null`, `media_url text`, `thumbnail_url text`, `permalink text`, `scheduled_at timestamptz not null`, `status text not null default 'pending'` (`pending | publishing | published | failed | skipped`), `fb_post_id text`, `error text`, `created_at timestamptz default now()`, `updated_at timestamptz default now()`, `approved boolean not null default false`, `approved_by text`, `approved_at timestamptz`, con `unique (canonical_org_id, series)`. Métricas: tabla `fb_metrics` análoga a `x_metrics` (`fb_post_id uuid fk`, `window_hours in (24,72,168)`, `impressions`, `reach`, `likes`, `comments`, `shares`, `clicks`, `video_views`, `avg_watch_time_sec`, `captured_at`, `unique (fb_post_id, window_hours)`).
7. Métricas FB (insights) y seguimiento semanal en Content Studio.

**Gap técnico para FB (lo que falta construir):**

| Pieza | Estado | Qué falta |
|---|---|---|
| Publicador FB de video/reel | `SPECIFICATION ONLY` | El `FacebookPagePublisher` actual sólo publica texto/foto (`/feed`, `/photos`). Falta flujo de video/reels de página (Graph API v21) validado contra documentación de Meta al implementarlo |
| Cola de publicación FB | `SPECIFICATION ONLY` | **Decisión (Marco, 21 dic):** tabla nueva `facebook_posts` análoga a `x_posts` (columnas propuestas arriba); no se migra `content_publications` |
| Resolución de credenciales FB por org | `SPECIFICATION ONLY` | Resolver `PANDORAS_META_PAGE_ID` + `PANDORAS_META_SYSTEM_ACCESS_TOKEN` → page token (o fila vault `tenant_social_integrations` channel `facebook`); hoy `PANDORAS_META_*` no se lee en código |
| Métricas FB | `SPECIFICATION ONLY` | Colector de insights por pieza (hoy no existe); tabla propuesta `fb_metrics` |
| Calendario `pandoras-2027-01` con FB | `SPECIFICATION ONLY` | Seed con `channel='facebook'`; cambiar `facebook: 'DEFERRED'` en `pandoras-calendar.ts` |
| Content Studio cobertura FB | `SPECIFICATION ONLY` | Hoy la cobertura sólo evalúa `instagram` |
| ReelsStudio long-form | `SPECIFICATION ONLY` | Preset/composición de reel largo (1080×1920, **240 s** fijados) y guiones |
| Vínculo IG ↔ página FB | `BLOCKED` | La página no tiene `instagram_business_account`; sin vínculo ni credenciales IG de Pandora's |
| URL de eliminación de datos para Meta | **Live · 200** | `https://pandoras.finance/v2/legal/data-deletion` desplegada el 21 dic (deploy `dpl_BbQzGQL1LA2HL6vhnEU2oCpxgNj2`); lista para pegar en Meta (ver `docs/PANDORAS-LEGAL-Y-META-2026-12.md`) |

### 2.3 Keywords → landings, UTM y flujos

Convención existente en `content_calendar_items.publish_config.attribution` (filas `P01`, `R01`, `X01`, `X11` de `pandoras-2026-12`):

```
https://<landing>?utm_source=<instagram|facebook|linkedin|x>&utm_medium=organic_social
  &utm_campaign=pandoras-<vertical>-<YYYY-MM>&utm_content=pandoras-<serie>&utm_term=<vertical>
```

`utm_content` propuesto: `pandoras-c1-<canal><n>` (p. ej. `pandoras-c1-r01`, `pandoras-c1-fb-macro01`, `pandoras-c1-fb-r01`, `pandoras-c1-fb-p01`, `pandoras-c1-x01`, `pandoras-c1-li01`).

| Keyword | Camino | Vertical (`utm_term`) | Landing (verificada 200) | CTA por canal | Flujo |
|---|---|---|---|---|---|
| `SISTEMA` | M1 | `hermes` | `/es/hermes` · apoyo `/es/hermes#cto` | IG: comentar `SISTEMA`; FB post: enlace UTM; X/LinkedIn: enlace UTM | Landing → `/hermes/experience` (72 h) o agenda |
| `FILTRO` | M2 | `growth` | `/es/growth#como-opera` · apoyo `/es/growth` | IG: comentar `FILTRO`; FB post: enlace UTM; X/LinkedIn: enlace UTM | Landing → diagnóstico / agenda |
| `GROWTH` | M3 | `growth` | `/es/growth` · apoyo `dash.pandoras.finance/schedule/pandoras?type=strategy` | IG: comentar `GROWTH`; FB post: enlace UTM; X: enlace UTM (1 pieza con CTA Discord); LinkedIn: enlace en comentario | Landing → agenda o panel |
| `RWA` | M4 | `rwa` | `/es/rwa` · apoyo `/es/rwa#capabilities`, `/es/rwa#como-opera` | IG: comentar `RWA`; FB post: enlace UTM; X: enlace UTM (1 pieza con CTA Discord); LinkedIn: enlace en comentario | Landing → `/es/rwa/aplicar` |

**Nota de landing (21 dic, tarde):** la landing activa de campaña es `https://pandoras.finance/v3`; `https://pandoras.finance/es` queda deprecated y se conserva. Las landings por vertical de la tabla (`/es/hermes`, `/es/growth`, `/es/rwa`) respondieron 200 en la verificación previa; antes de programar una pieza, confirmar si el enlace va a `/v3` o a la subpágina de vertical.

**Flujos de captura — estado real:**

- **IG comentario → DM (keyword):** el mecanismo existe en `apps/dashboard/src/lib/social/instagram.ts` (webhook con verificación de firma HMAC, respuesta privada/DM, `social_dm_log` idempotente por `(network, external_id)`; keyword desde `extra_config.community.keyword` → `COMMUNITY_DM_KEYWORD` → default `SNARAI`). Para **Pandora's está `NOT_CONFIGURED`**: no hay `keywords`, `dmTemplates`, `captureUrl`, `igHandle`, `igUserId` ni credenciales propias. Mientras no se configure, el CTA hablado de IG queda `DEPENDENT` y no se promete respuesta automática.
- **FB → landing/Discord:** el post de FB lleva enlace con UTM; el reel corto/largo lleva keyword hablado/pantalla y el enlace va en el post/descripción cuando la pieza lo permita. No hay flujo comentario→DM de FB configurado (`NOT_CONFIGURED`).
- **X → landing/Discord:** enlace con UTM en el último tuit; perfil con enlace `https://pandoras.finance/v3` (landing activa; `/es` deprecated). La cola `x_posts` y el cron `publish-x` existen en código (`apps/dashboard/vercel.json`); `publish_config` de las piezas actuales marca `mode: manual` con pasos humanos. Para `pandoras` hay 0 filas y no se probó el publicador en esta corrida.
- **LinkedIn → landing/DM:** publicación manual en la página de empresa confirmada (`https://www.linkedin.com/company/pandoras-finance/?viewAsMember=true`, guardada en `projects.linkedin_url` de `pandoras`) y en el perfil personal de Marco (carril separado); el enlace UTM va en primer comentario o DM y apunta a `https://pandoras.finance/v3` (landing activa). No hay API de publicación en el flujo actual. Calendario, copys y media: `docs/LINKEDIN-CALENDARIO-2026-12_2027-02.md` y `content/linkedin/`.
- **Landing → Growth CRM:** las landings existen; el CRM de Pandora's filtra el pipeline por `hermes`, `growth` y `rwa` (según `docs/PANDORAS-CHANNEL-STRATEGY.md`). La medición de clics/leads por pieza queda `NOT VERIFIED` mientras no haya piezas publicadas con UTM.

### 2.4 Material faltante antes de arrancar

| Falta | Camino/canal | Detalle | Acción mínima |
|---|---|---|---|
| **4 macros largos FB** (M1–M4) | FB / fuente del ciclo | 0 producidos; sin preset/audio/render long-form | Definir guion + **240 s** (fijado), voz del camino, preset long-form en ReelsStudio, audio y render |
| **Extractos IG/FB y posts FB** | IG / FB | Derivados de los macros; 0 producidos | Cortar 2 extractos IG + 1–2 reels cortos FB + 1 post FB por macro; copy de posts |
| `m3-b` | M3 / IG | Sin preset, audio ni render | Definir guion + preset, generar audio (`scripts/tts-gemini.ts`, voz `Kore` según README) y render |
| `m3-f-fundadora` | M3 / IG | Preset existe; falta `public/audio/m3-f-fundadora.mp3` y MP4 | Generar audio (`Kore`) y renderizar con `PandoraDrawerOS` |
| `m4-b` … `m4-f` | M4 / IG | Sin preset, audio ni render; con el base solo no alcanza para 3 reels en S4 | Producir al menos 2 reels M4 antes de S4 (ideal 5 para completar el camino) |
| Tarjetas 16:9 X | X | `src/x/` no existe; `X-ESTRATEGIA` define 4 variantes (`X-Ficha`, `X-Cita`, `X-Dato`, `X-Plano`, 1600×900) | Construir plantilla y renderizar 1 tarjeta por post |
| Carrusel/documento LinkedIn | LinkedIn | **Producido el 21 dic (tarde):** 6 carruseles PDF + slides 1080×1350 (P02, P04, P06, P08, P11 y el carrusel de identidad P14) + 12 tarjetas estáticas 1080×1350 en `content/linkedin/pandoras-page/media/`; 7 tarjetas personales en `content/linkedin/marco-founder/media/` | `IMPLEMENTED — NOT WIRED` (archivos listos; publicación manual pendiente de aprobación) |
| Copy de piezas del ciclo | FB/X/LinkedIn/IG | No escrito en este documento; LinkedIn sí tiene copys y calendario unificado en `docs/LINKEDIN-CALENDARIO-2026-12_2027-02.md` y `content/linkedin/` | Redactar por semana FB/X/IG y aprobar por pieza antes de programar |
| Vínculo IG ↔ página FB + credenciales IG | IG | Handle `UNKNOWN`; página sin `instagram_business_account`; sin token/user id de IG | Vincular cuenta IG profesional a la página y cargar credenciales (ver `docs/PANDORAS-LEGAL-Y-META-2026-12.md`) |

### 2.5 Pipeline y seguimiento

**Existe y está verificado (lectura):**

- `content_calendar_items` (planificación con `publish_config.attribution`, pasos humanos y `is_produced`; `channel` admite `facebook` sin migración).
- `content_publications` / `x_posts` (cola y estado) — para `pandoras` hoy **0 filas**; `content_publications` es IG-only (sin canal; kinds `reel|carousel|story`). La cola FB será **tabla nueva `facebook_posts`** análoga a `x_posts` (decisión de Marco, 21 dic; columnas propuestas en §2.2), sin migrar `content_publications`.
- `content_metrics` / `x_metrics` (ventana por pieza; columnas como `reach`, `impressions`, `saves`, `shares`, `comments`, `profile_visits`, `follows`, `dm_started`, `leads_created`, `retention_pct`) — para `pandoras` hoy **0 filas**; no hay métricas FB.
- `social_dm_log` (idempotencia de DMs) y `marketing_leads` (leads).
- Content Studio local v3 separado por proyecto: lee la DB en vivo cada 20 s, muestra Pipeline (planner), Calendario, Cola y producción, Keywords y Pendientes de `pandoras`; **sólo lectura** sobre la DB (edita `planner.json` / `pending.json` locales). No tiene cobertura FB.
- Crons/endpoints en código (`apps/dashboard/vercel.json`): `publish-x`, `x-metrics`, `ig-metrics`, `publish-content`, `launches`, entre otros. No ejecutados para `pandoras` en esta corrida.
- Pendientes activos de Pandora's en Content Studio: `meta-pixel-capi` y `watchlist-captura`.

**Seguimiento propuesto del ciclo (a ejecutar cuando existan piezas publicadas):**

1. **Semanal (lunes):** abrir Content Studio `project=pandoras`; revisar planificadas vs producidas vs publicadas por canal y semana (incluido FB cuando exista cola); ninguna pieza pasa a publicada sin URL/fecha real.
2. **Por pieza (cuando haya datos):**
   - IG: vistas, retención 3 s, guardados, compartidos, comentarios con keyword, `dm_started`, `leads_created`.
   - **FB:** vistas/alcance, retención y tiempo medio de visualización del reel largo, vistas de los extractos, clics en enlace del post, seguidores nuevos, comentarios/compartidos.
   - X: impresiones, clics en enlace, respuestas, reposts, visitas al perfil.
   - LinkedIn (manual): impresiones, comentarios, visitas al perfil, conversaciones iniciadas con pregunta concreta.
   - Landings/CRM: clics con UTM y leads con vertical (`hermes`/`growth`/`rwa`) y pieza de origen.
3. **Datos faltantes:** se registran como `UNKNOWN`/`N/D`; no se rellena con 0 ni con estimaciones.
4. **Cierre de ciclo:** comparar contra la mediana de las últimas 10 piezas cuando existan (regla de `X-ESTRATEGIA`); decidir si se repite la estructura de 4 semanas con nuevo material o se ajusta cadencia; para FB, evaluar si el macro largo sostiene retención y si los extractos rinden por sí solos.

### 2.6 Clasificación de la entrega

| Elemento | Evidencia | Sello | Estado |
|---|---|---|---|
| ReelsStudio: 20 MP4 verticales y 19 presets | `ls` + `ffprobe` (tabla §1.1) | [PREEXISTENTE] | `IMPLEMENTED — NOT WIRED` (sin entrega a canales) |
| `m3-f-fundadora.json` (preset 12.0 s) | archivo existe; audio ausente | [PREEXISTENTE] | `IMPLEMENTED — NOT WIRED` |
| `m3-b`, `m4-b..f` | ausentes en `presets/`, `public/audio/`, `out/` | [INSPECCIÓN] | `SPECIFICATION ONLY` (faltante) |
| Reel largo FB (macro) y extractos | 0 presets/audios/render long-form en ReelsStudio | [INSPECCIÓN] | `SPECIFICATION ONLY` |
| Tarjetas 16:9 X | `src/x/` no existe | [INSPECCIÓN] | `SPECIFICATION ONLY` |
| Media y copys LinkedIn (página + founder) | `content/linkedin/` + `scripts/local/content-studio/data/linkedin-media.json`; render `rsvg-convert`/`magick`; 19 PNG estáticos, 37 slides de carrusel, 6 PDF; 12 copys | [NUEVO] | `IMPLEMENTED — NOT WIRED` (publicación manual, sin aprobación ni publicación) |
| Plan del Ciclo 1, UTMs y flujos (incluye FB) | este documento | [NUEVO] | `SPECIFICATION ONLY` (no insertado en DB ni agendado) |
| Landings y URLs de `extra_config.community` | `curl` 200 (tabla §1.3) | [PREEXISTENTE] | `IMPLEMENTED + WIRED` |
| Content Studio v3 separado por proyecto | `/api/content?project=pandoras` → 200, `dbConnected:true`, 20 piezas / 60 calendario / 0 keywords | [NUEVO] | `IMPLEMENTED + WIRED` (local; sin cobertura FB) |
| Calendario `pandoras-2026-12` | 60 filas DB; 6 producidas; 0 publicadas; 0 FB | [PREEXISTENTE] | `IMPLEMENTED — NOT WIRED` (aún sin publicar) |
| Token system user Meta (`PANDORAS_META_SYSTEM_ACCESS_TOKEN`) | `debug_token` → `SYSTEM_USER`, `is_valid:true`, `expires_at:0`, scopes con `pages_manage_posts` | [VERIFICADO] | Válido; **sin uso en código** (`IMPLEMENTED — NOT WIRED`) |
| Página FB `Pandora's` (`PANDORAS_META_PAGE_ID`) | Graph `/{id}` → `Pandora's`, `Finance`, `fan_count 0`, `not_verified`, 0 posts, sin IG vinculada | [VERIFICADO] | Activo como activo; **sin publicador cableado** (`IMPLEMENTED — NOT WIRED`) |
| `FacebookPagePublisher` (texto/foto) en `hermes-core` | `packages/hermes-core/src/channels/publishers/facebook-publisher.ts`; usado sólo vía `community-publisher` con fila vault | [PREEXISTENTE] | `IMPLEMENTED — NOT WIRED` a contenido; sin fallback env para FB; sin video/reels |
| Publicador FB de video/reels | no existe en repo | [INSPECCIÓN] | `SPECIFICATION ONLY` |
| Cola de publicación FB | `content_publications` sin canal y kinds sólo IG; 0 filas `pandoras`; **decisión 21 dic:** tabla nueva `facebook_posts` análoga a `x_posts` | [INSPECCIÓN] + decisión Marco | `SPECIFICATION ONLY` (no creada) |
| Credenciales/identidad IG Pandora's | sin env `META_IG_*` de Pandora's; página sin IG vinculada; handle `UNKNOWN` | [INSPECCIÓN] | `BLOCKED` |
| Publicador X para `pandoras` | credencial existe; `expires_at` 2026-12-20 08:00:37Z; refresco local intentado el 21 dic → `Unsupported state or unable to authenticate data` (clave `sensitive` en Vercel); `vercel crons run /api/cron/x-metrics` sin candidatos | [VERIFICADO] | `BLOCKED` (refresco local); cron de producción refrescó el 20 dic |
| Flujo DM por keyword de Pandora's (IG/FB) | `community` sin keywords/dmTemplates; FB sin flujo | [INSPECCIÓN] | `NOT_CONFIGURED` / `DEPENDENT` |
| Meta Pixel/CAPI | pendiente `meta-pixel-capi` | [INSPECCIÓN] | `DEPENDENT` (faltan tokens/decisiones) |
| Páginas legales para Meta (`/v2/legal/data-deletion`, `/[lang]/privacy`) | deploy `saaspandoras` `dpl_BbQzGQL1LA2HL6vhnEU2oCpxgNj2` READY; `curl` 200 en `/v2/legal/data-deletion`, `/es\|en\|ja\|ko\|zh/privacy`, `/es\|en/terms` | [VERIFICADO] | `IMPLEMENTED + WIRED` (live) |
| Inspección GSC S'Narai y Pandora's | `docs/GSC-INDEXACION-2026-12-21.md`; 37+37 EN URLs S'Narai, 35 Pandora's; token readonly | [NUEVO] | `SPECIFICATION ONLY` (sin cambios de canonical/sitemap; acciones requieren UI o scope de escritura) |
| Aprobación 21 pendientes S'Narai | `content_publications` `status='pending' AND approved=false` → `approved=true`, `approved_by='marco (aprobación 21 dic)'`; 88 pending aprobadas / 21 published / 23 skipped | [NUEVO] | `IMPLEMENTED + WIRED` (DB verificada; no es pieza de este ciclo Pandora's) |

### 2.7 Evidencia ejecutada en esta sesión

| Comando / consulta | Resultado |
|---|---|
| `python3` sobre `presets/*.json` + `ffprobe` sobre `out/*.mp4` | 19 presets, 20 MP4, duraciones y keywords de la tabla §1.1 |
| `grep` de `keyword` en presets | `SISTEMA`/`FILTRO`/`GROWTH`/`RWA` presentes; `m3-f-fundadora.json` sin audio en `public/audio/` |
| Graph `GET /debug_token` (sólo campos, sin token) | `type: SYSTEM_USER`, `is_valid: true`, `expires_at: 0`, scopes de §1.0 |
| Graph `GET /{page-id}?fields=id,name,username,link,category,fan_count,instagram_business_account,connected_instagram_account,verification_status` | `1423913487481809`, `Pandora's`, `Finance`, `fan_count 0`, `not_verified`; sin username ni IG vinculada |
| Graph `GET /me?fields=id,name` y `GET /me/accounts` | `Pandoras Bot` (`122225535002858790`); `me/accounts` sólo la página `Pandora's` |
| Graph `GET /{page-id}?fields=access_token` | `has_page_token: true` (valor no impreso) |
| Graph `GET /{page-id}/posts?limit=5` | `0` posts |
| `grep -rn "PANDORAS_META_" apps packages scripts` | 0 coincidencias |
| `psql`: `content_calendar_items where organization_id='pandoras'` | 60 filas (34 IG / 13 LinkedIn / 13 X / 0 FB), 2026-12-21 → 2027-01-19, 6 `is_produced` |
| `psql`: constraints de `content_calendar_items` y `content_publications` | calendario: sin check de `channel`; publicaciones: `kind` sólo `reel\|carousel\|story` |
| `psql`: `content_publications` / `x_posts` / `content_metrics` / `x_metrics` de `pandoras` | 0 / 0 / 0 / 0 |
| `psql`: `projects.extra_config->'community'` de `pandoras` | sólo 10 URLs; sin keywords/deliverables/IG/FB |
| `psql`: `tenant_social_integrations` | 0 filas `pandoras` |
| `psql`: `integration_credentials where canonical_org_id='pandoras'` | `x · pandorasfinance`, `expires_at` 2026-12-18 08:00:37 UTC, `refresh_token` presente |
| `curl -s -L -w '%{http_code}'` a 16 URLs | todas 200 (tabla §1.3) |
| `curl -s -L -w '%{http_code}'` a legales (antes del deploy) | `/v2/legal/privacy` 200, `/v2/legal/terms` 200, `/es/terms` 200; `/v2/legal/data-deletion`, `/es/privacy`, `/en/privacy`, `/ja/privacy`, `/ko/privacy`, `/zh/privacy` → **404** |
| `curl http://127.0.0.1:4179/api/content?project=pandoras` | 200, `dbConnected:true`, 20 piezas, 60 calendario, 0 etapas/keywords/deliverables |
| Deploy `saaspandoras` (21 dic) | `vercel build --prod` OK; `vercel deploy --prebuilt --prod --yes` → `dpl_BbQzGQL1LA2HL6vhnEU2oCpxgNj2` READY; `curl` 200 en `/v2/legal/privacy`, `/v2/legal/terms`, `/v2/legal/data-deletion`, `/es\|en\|ja\|ko\|zh/privacy`, `/es/terms`, `/en/terms` |
| Deploy `narai-web` (21 dic) | `vercel build --prod` OK (`✓ Compiled successfully in 11.8s`); `dpl_3inSrnFEGaTLVqmdFsdrMGWnnbJH` READY; alias `https://snarai.aztecaz.xyz`; home, `/fundador`, `/fundador/expediente`, `/fundador/descubre`, `/en/fundador`, `/en/fundador/descubre`, `/institutional`, `/sitemap.xml`, `/robots.txt` → 200 |
| GSC — inspección masiva (21 dic) | URL Inspection API readonly: S'Narai 37 URLs → 2 PASS (`/`, `/white-paper`), 1 rastreada sin indexar (`/dao-rules`), 34 desconocidas; EN 37 → 0 PASS; sitemap `isPending:true` sin `lastDownloaded`. Pandora's 35 URLs → 2 PASS (home + artículo EN de aprendizaje), 2 canónicas alternativas (`/es`, `/v3`), 1 rastreada sin indexar (`/en`), 13 descubiertas sin indexar, 17 desconocidas; 13 URLs del sitemap canonizan a la home (`docs/GSC-INDEXACION-2026-12-21.md`) |
| `projects.linkedin_url` de `pandoras` | `UPDATE 1` → `https://www.linkedin.com/company/pandoras-finance/?viewAsMember=true` |
| Refresco local token X `pandorasfinance` | `getValidAccessToken('pandoras')` → `Unsupported state or unable to authenticate data`; 56 archivos `.env*` probados sin clave; `vercel env` production `sensitive` (valor vacío); `vercel crons run /api/cron/x-metrics` sin candidatos; fila DB `expires_at 2026-12-20 08:00:37Z`, `updated_at 2026-12-20 06:00:37Z` |

**No ejecutado en esta corrida:** inserción de piezas en DB, migraciones (incluida `facebook_posts`), publicación en cualquier canal, llamadas de escritura a Graph API, cambios de canonical/sitemap, push a GitHub, pruebas de refresco X exitoso. `NOT VERIFIED`.
