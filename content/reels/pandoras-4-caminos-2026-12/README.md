# Pandora's · ReelsStudio `out/pandoras` — inventario, keywords, flujos y triangulación

Fecha: 2026-12-21. Revisión de `/Users/Marco/Studio/ReelsStudio/out/pandoras` + `src/templates/pandoras/presets` + `public/audio/pandoras`.
**Estado:** revisión y planificación. **No se publicó nada ni se insertaron piezas en colas de publicación.** Hay bloqueantes de copy, credenciales IG y publicador FB antes de programar.

## 1. Inventario de media (26 MP4, todos 1080×1920, 30 fps)

| Camino | Keyword | Base (render → preset) | Variantes disponibles | Audio | Faltantes |
|---|---|---|---|---|---|
| **M1 · Sistema Operativo** | `SISTEMA` | `pandoras-drawer-v3.mp4` (35.5 s) → `pandoras-sistema.json` | `m1-b-autoempleo` 24.5 s · `m1-c-caos` 21.5 s · `m1-d-arquitectura` 20.5 s · `m1-e-soberania` 20.0 s · `m1-f-fundadora` 21.5 s | `pandoras-voice.mp3` + 5 mp3 | — |
| **M2 · Filtro Pandora's** | `FILTRO` | `pandoras-filtro-v2.mp4` (27.5 s) → `pandoras-filtro.json` | `m2-b-chatbot` 20.5 s · `m2-c-contraste` 17.2 s · `m2-d-mecanismo` 18.0 s · `m2-e-agenda` 17.5 s · `m2-f-fundadora` 17.3 s | `pandoras-filter.mp3` + 5 mp3 | — |
| **M3 · Growth OS** | `GROWTH` | `pandoras-growth-v4.mp4` (24.7 s) → `pandoras-growth.json` | `m3-a-ceguera` 19.7 s · `m3-c-reportes` 18.5 s · `m3-d-mecanismo` 16.7 s · `m3-e-soberania` 20.5 s · `m3-f-fundadora` 18.3 s | `pandoras-growth.mp3` + 5 mp3 | **`m3-b` sin preset/audio/render** |
| **M4 · Activos RWA** | `RWA` | `pandoras-rwa-v3.mp4` (25.3 s) → `pandoras-rwa.json` | `m4-a-escritura` 21.5 s · `m4-b-mito` 22.3 s · `m4-c-evolucion` 19.2 s · `m4-e-institucional` 20.3 s · `m4-f-fundadora` 18.2 s | `pandoras-rwa.mp3` + 5 mp3 | **`m4-d` sin preset/audio/render** |
| Sin asignar | — | `pandoras-hermes-v2.mp4` (29.0 s) · `pandoras-os.mp4` (26.0 s) | — | — | Sin preset vigente con ese nombre; no usar hasta identificar su copy |

**Keywords:** los 24 presets existentes declaran keyword en su escena CTA (`SISTEMA` ×6, `FILTRO` ×6, `GROWTH` ×6, `RWA` ×6). **No encontré archivos de caption/descripción separados** en el Studio: el copy está en los presets (texto en pantalla) y en el audio. Se añadieron captions borrador en `captions-borrador.md`.

## 2. Auditoría de copy — bloqueante antes de publicar

Los guardrails de Pandora's prohíben métricas, cifras, rendimientos y promesas no verificadas. Varios presets incluyen cifras o claims que **no deben publicarse tal cual** (están quemados en el video; corregir preset y re-renderizar, o descartar la pieza):

| Preset(s) | Claim/cifra a corregir |
|---|---|
| `pandoras-sistema`, `pandoras-rwa`, `pandoras-filtro` (bases) | `42%` fuga; `28` leads; `1.2s` latencia; `Hotel Boutique Tulum · $2.4M USD`; `ROI exacto`; `$4.8M USD`; `$10,000 USD`; `100%`; `notarizado`; `Fase Fundadora` |
| `m1-c-caos` | `-$180,000`, `$55,000`, `$75,000`, `$50,000`, `45 MIN`, `1 SEG`, `100% trazable` |
| `m1-d-arquitectura` | `100% ROI`, `360`, hash `QmP9x…` inventado, `Notariza`, `Respaldo IPFS Verificado`, `Todo Bajo Tu Control` |
| `m1-f-fundadora` | `100% control institucional`, `ROI`, `Fase Fundadora` |
| `m2-c-contraste` | `100 mensajes`, `28 listos`, `4h`, `4 HRS/DÍA`, `100% calificados` |
| `m2-f-fundadora` | `0%`, `Fase Fundadora` |
| `m3-a-ceguera` | `-$125,000`, `$45,000`, `$50,000`, `$30,000` |
| `m3-c-reportes` | `24 horas`, `100%`, `ROI`, `CPL` |
| `m3-d-mecanismo` | `100% DATA`, hash `QmGrowth…` inventado, `Retorno Verificado en Automático` |
| `m3-f-fundadora` | `0%`, `100%`, `ROI`, `Fase Fundadora` |
| `m4-a-escritura` | `-$850,000`, `$350,000`, `$280,000`, `$220,000`, `90 DÍAS`, `notarizado` |
| `m4-c-evolucion` | `100% notarizado`, `Notarizado` |
| `m4-f-fundadora` | `0%`, `100%`, `Fase Fundadora activa`, `Notarizado` |
| `m1-b`, `m2-b`, `m2-d`, `m2-e`, `m3-e`, `m4-b`, `m4-e` | Revisar `100%`/odómetro y claims de “Notarizado/IPFS/24-7”; también el CTA “Comenta y te enviamos…” (ver §3) |

**Recomendación:** re-renderizar una versión “limpia” de al menos una pieza por camino (sin cifras, sin ROI, sin “Fase Fundadora”, sin “Notarizado” no demostrado), o publicar sólo piezas cuyo copy se valide. `pandoras-growth` es la base más cercana a copy permitido, pero su CTA sigue siendo “Comenta… y te enviamos el acceso”.

## 3. Keywords → landings → flujos → embudos (estado real)

| Keyword | Camino | Landing principal | Flujo de captura | Programa de correo |
|---|---|---|---|---|
| `SISTEMA` | Hermes | `https://pandoras.finance/es/hermes` (apoyo `/es/hermes#cto`; prueba `/hermes/experience`) | `/api/verticals/lead` (`vertical=hermes`) → CRM tenant `pandoras` + consentimiento `landing_hermes` | `pandoras_saas` |
| `FILTRO` | Growth | `https://pandoras.finance/es/growth#como-opera` | `/api/verticals/lead` (`vertical=growth`) → CRM + `landing_growth` | `pandoras_saas` |
| `GROWTH` | Growth | `https://pandoras.finance/es/growth` | mismo flujo Growth | `pandoras_saas` |
| `RWA` | RWA | `https://pandoras.finance/es/rwa` · aplicación `https://pandoras.finance/es/rwa/aplicar` | `/api/verticals/lead` (`vertical=rwa`, `formType=rwa_due_diligence`) → CRM + `landing_rwa` | `pandoras_rwa` |

**Bloqueantes de flujo detectados:**

1. **IG comentario → DM: `NOT_CONFIGURED`.** El proyecto `pandoras` no tiene `igHandle`, `igUserId`, `keywords`, `dmTemplates` ni `captureUrl` en `extra_config.community`; la página FB no tiene cuenta de Instagram vinculada; faltan `META_IG_ACCESS_TOKEN_PANDORAS` y `META_IG_USER_ID_PANDORAS`. Por eso **“Comenta X y te enviamos…” no se puede cumplir hoy en IG**. Opciones: (a) vincular IG + credenciales + configurar keywords/DM; (b) re-renderizar CTA a “Solicita acceso en pandoras.finance/es/redes” y usar link en caption FB/LinkedIn/X.
2. **FB comentario → DM: no existe** automatización Messenger configurada. En FB el CTA debe ser enlace UTM en el copy/descripción del post o reel.
3. **Publicación automática IG:** `content_publications` de `pandoras` = 0 filas; el publisher existe pero `instagramPublisherCredentials('pandoras')` devuelve `null` (faltan ambos envs). Sin credenciales, el cron marcaría `failed`.
4. **Publicación automática FB:** no existe publicador de video/reels ni cola `facebook_posts`; `FacebookPagePublisher` sólo publica texto/foto. Para reels FB hoy sería **manual** o falta implementar cola/publicador.
5. **X:** `x_posts` de `pandoras` = 0 filas; el cron `publish-x` existe pero el token de `pandorasfinance` estaba bloqueado por clave `sensitive` de Vercel (ver docs de perfiles). No hay piezas encoladas.
6. **LinkedIn:** publicación manual por diseño (página + perfil personal). El calendario y copys existen en `content/linkedin/` y `docs/LINKEDIN-CALENDARIO-2026-12_2027-02.md`.
7. **HN:** manual; sólo cuando haya ángulo técnico/build-in-public real (no por cada reel).

## 4. Propuesta de programación y triangulación (separando objetivos y flujos)

Ventana propuesta: las 4 semanas ya reservadas en el calendario `pandoras-2026-12` para reels IG (R01–R04), con triangulación a la página LinkedIn, perfil de Marco, X y HN. **No se modificó DB; fechas a confirmar por Marco.**

| Semana | Reel IG/FB (slot DB) | Keyword / landing | LinkedIn página | LinkedIn Marco (founder) | X | HN (sólo si aplica) |
|---|---|---|---|---|---|---|
| **27 dic – 2 ene** | `R01` 27 dic · M1 `SISTEMA` (`pandoras-drawer-v3` o variante aprobada) | `/es/hermes` | `P04` 28 dic · Qué delegar a un agente y qué no | `F00/F01` 5–6 ene · declaración sistémica | `X04` 28 dic · Qué delegar a un agente | No (guardar para ensayo técnico de gobernanza) |
| **3 – 9 ene** | `R02` 3 ene · M3 `GROWTH` (`pandoras-growth-v4` o variante) | `/es/growth` | `P07` 4 ene / `P08` 6 ene · Canales/medición | `F02/F03` 7–12 ene · IA sin límites / sistemas | `X07/X08` 4–6 ene · Canales/medición | Sí si hay writeup técnico de atribución/consentimiento |
| **10 – 16 ene** | `R03` 10 ene · M4 `RWA` (`pandoras-rwa-v3` o variante) | `/es/rwa` (aplicar si CTA) | `P09` 8 ene / `P12` 15 ene · Activos reales / due diligence | `F04` 19 ene · confianza y construcción | `X09/X12` 8–15 ene · Activos/due diligence | No (RWA no es tema HN; sólo si hay paper técnico) |
| **17 – 23 ene** | `R04` 17 ene · M2 `FILTRO` (`pandoras-filtro-v2` o variante) | `/es/growth#como-opera` | `P10` 11 ene / `P11` 13 ene · Seguimiento y pipeline | `F05/F06` 21–26 ene · conectar sistemas / qué construimos | `X10/X11` 11–13 ene · Seguimiento/pipeline | Sí si hay writeup de filtro/agente |

**Objetivos separados:** IG/FB = alcance y tráfico al keyword/landing; LinkedIn página = autoridad institucional; Marco founder = narrativa build-in-public; X = tesis corta/hilo; HN = credibilidad técnica y feedback (sin CTA comercial).
**Regla de UTMs:** `utm_source=<canal>&utm_medium=organic_social&utm_campaign=pandoras-<vertical>-2027-01&utm_content=pandoras-c1-<canal><nn>&utm_term=<vertical>`; un solo CTA por pieza; en LinkedIn el enlace va en primer comentario; en X en el último tuit; en HN sin UTM comercial (link al writeup).

## 5. Captions borrador

Ver `captions-borrador.md` (4 caminos; sin cifras/rendimientos; listas para adaptar cuando se corrija copy/CTA de los videos).
