# Estrategia de contenido y decisiones de plataforma

**Última actualización:** 2026-12-21
**Estado:** guía maestra local. Sin deploy ni push.

Este documento concentra las decisiones tomadas sobre canales, prioridades y
pendientes para no perder el hilo entre sesiones.

---

## 1. Decisiones tomadas

### Pandora's (tenant maestro)

| Decisión | Estado | Detalle |
|---|---|---|
| LinkedIn | **Principal** | 13 piezas `P01–P13`; publicación manual desde perfil/página; B2B. |
| X | **Principal** | 13 piezas `X01–X13` espejo de LinkedIn; cola `x_posts` + cron `publish-x` corregido para todos los tenants. |
| Instagram | **Secundario** | 4 reels (`R01–R04`) + 30 historias; requiere credenciales propias de Pandora's; la página de FB aún no tiene cuenta IG vinculada. |
| Discord | **CTA específico en X** | `X01` y `X11` derivan a `https://discord.gg/mAhnd7pXZW` (override `NEXT_PUBLIC_PANDORAS_DISCORD_URL`) con UTM de pieza/vertical. |
| Facebook | **Activo (Pandora's)** | Página `Pandora's` creada y verificada por Graph API (id `1423913487481809`, `Finance`, 0 fans, 0 posts); system user `Pandoras Bot` válido (`SYSTEM_USER`, sin expiración, `pages_manage_posts`). Reel largo como fuente → extractos IG/FB + posts. Publicación `SPECIFICATION ONLY`: no hay publicador de video/reels ni cola FB cableados. Ver `docs/PANDORAS-PRIMER-CICLO-2027.md` §2.2. S'Narai sigue diferido. |
| UTMs | **Aplicado** | `utm_source`=canal, `utm_medium=organic_social`, `utm_campaign=pandoras-<vertical>-2026-12`, `utm_term`=vertical, `utm_content=pandoras-<pieza>`; el CRM filtra por `hermes`/`growth`/`rwa`. |
| Calendario | **Sembrado** | `pandoras-2026-12`: 60 piezas (13 LinkedIn, 13 X, 4 reels IG, 30 historias). |

Detalle operativo: `docs/PANDORAS-CHANNEL-STRATEGY.md`.

### S'Narai

| Decisión | Estado | Detalle |
|---|---|---|
| Canales actuales | Vigentes | Instagram, X, WhatsApp, Telegram y Discord ya operan. Facebook diferido. |
| Sitio público legacy | **Limpiado en local, sin deploy** | Home conforme, JSON-LD sin precio/certificado, mensajes y componentes saneados, rutas v1-v4/campaign/deck redirigidas, `llms.txt` actualizado. Cero términos prohibidos en `src`, `messages` y `public/*.txt`. |
| AEO/GEO | **Implementado en local, sin deploy** | 4 piezas ES/EN + FAQs/schema en white-paper y campaign + FAQs en home. |
| Copy de etapa inicial | **Revisión lista, pendiente aprobar cambios** | `docs/SNARAI-COPY-REVIEW-2026-12-19.md`: tiempo verbal y piezas «Punto de partida»; no explica rendimientos, promesas ni reglas. |
| Material real | **Pendiente de captura** | Guía y checklist en `docs/SNARAI-GUIA-MATERIAL-REAL.md` y `docs/snarai-material-shotlist.csv`. Nada se sustituye con IA/stock/Google. |
| Cola de publicación | Lista | `content_publications`: 48 piezas pendientes aprobadas; `x_posts`: 28 pendientes aprobadas. Crons de IG/X corregidos para procesar todos los tenants. |
| PDFs históricos | Pendiente | `apps/web/public/docs/*.pdf` siguen siendo binarios old; no referenciados en código. Retirar o regenerar antes de exponerlos. |

### AEO/GEO (ambas marcas)

- **Pandora's:** 5 piezas ES/EN en `saaspandoras/apps/nextjs/src/lib/content/aeo-articles.ts`; FAQs visibles + `FAQPage` schema en landings verticales y en `dash.pandoras.finance/pricing`.
- **S'Narai:** 4 piezas ES/EN en `apps/web/src/lib/content/aeo-articles.ts`; FAQs + schema en home, white-paper y campaign.
- La pieza «Caso S'Narai» en Pandora's quedó fuera a propósito: requiere autorización explícita.
- **Pendiente de deploy** para que sea visible en producción.

### Medición y atribución

- `content_calendar_items` guarda `publish_config.attribution` con vertical, link, UTM y CTA.
- Pipeline CRM de Pandora's filtra por vertical (`hermes`, `growth`, `rwa`).
- Publicador y colector de métricas de Instagram resuelven credenciales por organización; ya no comparten el token de S'Narai.
- Crons de X, IG y métricas procesan todos los tenants.
- Meta Pixel/CAPI: **en pausa** hasta decisión de Facebook + consentimiento/dominio/credenciales.
- Watchlist: **pendiente de datos manuales** del usuario (12 cuentas; métricas vacías a propósito).

### Hermes (gobernanza de respuestas)

- Bug detectado y corregido el 2026-12-19: un guion de contenido con `Izquierda: Chat lleno de "Precio?"` disparaba `UNSUPPORTED_CLAIM_COMPOSITION` y bloqueaba la respuesta. Ahora los fragmentos entre comillas/preguntas de pantalla no asertivos no cuentan como claim material; una promesa o cifra dura dentro de un guion sigue bloqueada.
- Commit: `0d24cc72`. Prueba: `packages/hermes-core/src/runtime/__tests__/pandoras-content-script-policy.test.ts`.

---

## 2. Por qué no abrir Facebook ahora (contexto histórico)

**Actualización 2026-12-21:** decisión revisada para Pandora's. La página
`Pandora's` ya existe (id `1423913487481809` en `PANDORAS_META_PAGE_ID`) y el
system user token fue verificado con `pages_manage_posts`,
`pages_read_engagement` e `instagram_*` (lectura Graph API). La planificación
de FB (reel largo como fuente → extractos IG/FB → posts) vive en
`docs/PANDORAS-PRIMER-CICLO-2027.md` §2.2. Siguen abiertos: Pixel/CAPI,
responsable de comunidad y el publicador de video/reels + cola FB (hoy
`SPECIFICATION ONLY`). Para S'Narai, Facebook continúa diferido. El texto
siguiente se conserva como contexto de la decisión original:

Recomendación vigente: **no abrir Facebook todavía ni para Pandora's ni para
S'Narai**. Razones:

1. **Sin medición lista:** no hay Pixel/CAPI ni decisión de consentimiento;
   abrir una página sin medición crea contenido que no se puede leer.
2. **Foco:** Pandora's tiene dos canales principales (LinkedIn/X) y uno
   secundario (IG); S'Narai tiene IG/X/WhatsApp/Telegram/Discord. Añadir
   Facebook antes de estabilizar lo actual multiplica frentes sin retorno claro.
3. **Operación:** una página implica moderación y respuesta; hoy no hay
   responsable asignado para Facebook.
4. **Decisión bloqueada:** aún no se definió si la página sería de Pandora's, de
   S'Narai o de ambas. Sin esa definición no se crean activos ni credenciales.

**Criterios para reabrirlo:** operación estable en canales primarios, Pixel/CAPI
con consentimiento/dominio verificado, responsable de comunidad y primer lote de
contenido publicado y medido.

---

## 3. Camino decidido (fases)

### Fase 0 — Hecho en local (esta semana)

- AEO/GEO y FAQs/schema en ambas marcas.
- Calendario Pandora's con LinkedIn/X/IG/Discord y UTMs.
- Limpieza del sitio legacy de S'Narai.
- Publicación/métricas IG multi-organización y crons X/IG corregidos.
- Guía de material real de S'Narai y revisión de copy de etapa inicial.
- Fix de Hermes para guiones desde WhatsApp.

### Fase 1 — Próximos pasos inmediatos

1. **Credenciales Instagram Pandora's** (pendiente del usuario): cargar
   `META_IG_ACCESS_TOKEN_PANDORAS` y `META_IG_USER_ID_PANDORAS` (o plataforma
   `META_IG_ACCESS_TOKEN` / `META_IG_USER_ID`).
2. **Deploy autorizado** de `dash.pandoras.finance`, `pandoras.finance` y
   sitio S'Narai para publicar AEO, FAQs y limpieza.
3. **Aprobar cambios de copy S'Narai** (tiempo verbal / «Punto de partida») y
   decidir qué piezas DRAFT se reemplazan.
4. **Capturar material real S'Narai** (T1–T9) seguir `SNARAI-GUIA-MATERIAL-REAL.md`.
5. **Entregar watchlist** (capturas/export con fecha y fuente).
6. **Revisar que la cola S'Narai siga publicando** con crons activos y medir
   primeras ventanas; confirmar que no hay piezas bloqueadas por audio.

### Fase 2 — Producción y medición

1. Producir el primer lote de Pandora's: `P01–P03` (LinkedIn + X) y `R01`
   (IG cuando existan credenciales).
2. Revisar los resultados con UTMs y CRM por vertical (Hermes/Growth/RWA).
3. Producir la primera tanda S'Narai con la nueva regla de tiempo verbal y
   material real.

### Fase 3 — Expansión (solo después de baseline)

1. Facebook (Pandora's): ya activo en planificación (página y token verificados); falta implementar publicador de video/reels + cola FB, vincular IG a la página y cerrar Pixel/CAPI.
2. Si se decide abrir: Pixel/CAPI, dominio verificado, responsable y calendario
   propio.
3. Pauta pagada solo con baseline orgánico y medición funcionando.

---

## 3.0 Estrategia dual S'Narai (Verde/Marto + Azul/voz femenina)

**Estado:** activa. Documento completo: `docs/SNARAI-ESTRATEGIA-DUAL-2026-12.md`.
Empaquetado comercial como técnica Pandora's: `docs/PANDORAS-TECNICAS-PROPIETARIAS.md`.

- **Pista A · Verde noche / Marto:** reels 22–26 s, carruseles y founder campaign; conversión y lanzamiento.
- **Pista B · Azul noche / `sn_oficial`:** reels largos 85–121 s (series S1–S3 de Camino B); autoridad y objeción.
- Calendario base `snarai-2026-12` podado y sembrado (39 piezas, 4 historias rojas reemplazadas por FS01–FS04, 0 historias duplicadas).
- `snarai-fundadora-2027-01` sembrado en paralelo (14 piezas; F01–F03 producidas).
- Camino B azul sigue aprobado en `content_publications` (12 piezas; `b-s1-01` publicada, 11 pendientes).
- Cola S'Narai reconciliada el 19 dic: F01–F03 insertadas con media pública; piezas viejas verdes re-aprobadas; `C4` en hold; X reordenado. Ver `docs/SNARAI-COLA-RECONCILIACION-2026-12-19.md`.
- **Producido 19 dic (GO):** F04/F05/FS/X y los 16 reels paralelos (`PA01–PA08` verde/Marto + `PB01–PB08` azul con voz Gemini `es-419-podcaster-2`) subidos y encolados; FW01–FW02 manuales. La pista B del paralelo se re-voz con Gemini el mismo día (reemplaza a Kokoro `sn_oficial`). Ver `docs/SNARAI-LOTE2-PRODUCCION-2026-12-19.md` y `docs/SNARAI-PARALELO-DUAL-2027.md` §7.5.
- Camino paralelo dual 2027 planificado como DRAFT (`snarai-paralelo-2027`, 16 piezas / 8 pares A verde/Marto vs B azul/voz femenina, 11 ene–4 mar, horas 11:00/16:00 CDMX): `docs/SNARAI-PARALELO-DUAL-2027.md`.
- Estrategia y copy de Etapas Estratégica y Pública documentados (no activadas): `docs/SNARAI-ETAPAS-ESTRATEGICA-Y-PUBLICA.md`.
- Fechas base reacomodadas para no chocar con Camino B (ver tabla en el documento dual).

## 3.1 Campaña «Etapa Fundadora: el punto de partida» (S'Narai)

**Estado:** sembrada en paralelo en `snarai-fundadora-2027-01`; F01–F03 producidas; landings en producción con la versión previa al rediseño visual (rediseño aprobado, sin deploy).

| Pieza | Dónde vive | Estado |
|---|---|---|
| Estrategia | `docs/SNARAI-ETAPA-FUNDADORA-ESTRATEGIA.md` | Lista |
| Banco de copy | `docs/SNARAI-ETAPA-FUNDADORA-CONTENIDO.md` | Listo |
| Landing principal | `apps/web/src/app/[locale]/fundador/page.tsx` (S'Narai) | Local, pendiente deploy |
| Landing de apoyo/prueba | `apps/web/src/app/[locale]/fundador/expediente/page.tsx` (S'Narai) | Local, pendiente deploy |
| Checkout y portal | CTA checkout vía `useCheckout('Fundador')` (`origin` + UTMs + `ref`) y enlace permanente a `/portal` en Navbar, Footer y landings | Auditado en local; `CheckoutClient` usa fallback a `projects.website` de S'Narai |
| Home principal | Hero y sección «Etapa fundadora» con enlaces a `/fundador`, `/fundador/expediente` y `/portal`; sección «Comunidad y contacto» con Instagram `@snaraibucerias` y agente WhatsApp (+18336529213) | Local, pendiente deploy |
| Calendario fundador | `apps/dashboard/src/lib/content/snarai-founder-calendar.ts` (14 piezas, `snarai-fundadora-2027-01`) | Fuente lista, no sembrado |
| Keywords/material | DB `projects.extra_config.community`: `D9` + keywords `FUNDADOR`, `ETAPA`, `PARTIDA` → `https://snarai.aztecaz.xyz/fundador`; plantillas DM configuradas | Aplicado en DB (backup en `scratch/backups/snarai-extra-config-before-founder-keywords-2026-12-19.json`) |
| Decisión | Reemplazar piezas de `snarai-2026-12` o correr en paralelo | Pendiente de decisión |

Reglas de la campaña: comunicar etapa fundadora, por qué existe, qué se gana y
por qué no es permanente; sin precios, retornos, fechas prometidas, garantías ni
términos prohibidos. La obra aún no inicia.

## 4. Pendientes en un solo lugar

| # | Pendiente | Dueño | Estado / dónde vive |
|---|---|---|---|
| 1 | Credenciales Instagram de Pandora's (`META_IG_ACCESS_TOKEN_PANDORAS`, `META_IG_USER_ID_PANDORAS`) | Marco | **Pendiente de pasar**; recordar en siguiente mensaje |
| 2 | Material real S'Narai: T1–T9 | Marco | Pendiente de captura; `docs/SNARAI-GUIA-MATERIAL-REAL.md`, `docs/snarai-material-shotlist.csv`, `docs/PENDIENTES-MATERIALES.md` |
| 3 | Watchlist manual (12 cuentas) | Marco | Pendiente de métricas/capturas; `docs/smav-360/cuentas-watchlist.csv` (ignorado) y `WATCHLIST-PENDIENTE.md` |
| 4 | Pixel / CAPI Meta | Marco + equipo | Pendiente: faltan `META_PIXEL_ID`, `META_CAPI_ACCESS_TOKEN`, `META_TEST_EVENT_CODE` y decisiones Business/Dataset; la página FB de Pandora's ya existe |
| 5 | Facebook (Pandora's / S'Narai) | Marco | Pandora's: página creada y verificada (id `1423913487481809`), token system user válido; falta vínculo IG, publicador de video/reels, cola FB y métricas (`SPECIFICATION ONLY`). S'Narai: diferido. Ver `docs/PANDORAS-PRIMER-CICLO-2027.md` §2.2 |
| 6 | Deploy / push de cambios locales | Marco autoriza | No ejecutado: dulse, saaspandoras, S'Narai |
| 7 | Aprobar ajustes de copy S'Narai (tiempo verbal) | Marco | Propuesta en `docs/SNARAI-COPY-REVIEW-2026-12-19.md`; `docs/SNARAI-CONTENT-SYSTEM-2026-12.md` §12 |
| 8 | PDFs históricos en `apps/web/public/docs/` | Marco | Binarios legacy; no referenciados; retirar/regenerar antes de exponerlos |
| 9 | GSC / Search Console | Marco | Sin acceso verificado; pendiente |
| 10 | Aviso de privacidad S'Narai | Marco / S'Narai | Pendiente de crear/enlazar (ya detectado antes) |
| 11 | Material de apoyo Pandora's (plantillas visuales del primer lote) | Equipo | Por producir al arrancar Fase 2 |
| 12 | Publicar primeras piezas de Pandora's en X/LinkedIn/IG | Equipo | Calendario listo; requiere aprobación y producción |
| 13 | Deploy de landings S'Narai `/fundador` y `/fundador/expediente` | Marco autoriza | Local; sin deploy |
| 14 | Decidir si campaña fundadora reemplaza piezas o corre en paralelo | Marco | Calendario fundador listo (14 piezas), no sembrado |

---

## 5. Documentos relacionados

- `docs/PANDORAS-CHANNEL-STRATEGY.md` — detalle de canales y UTMs de Pandora's.
- `docs/SNARAI-GUIA-MATERIAL-REAL.md` — cómo y qué grabar.
- `docs/snarai-material-shotlist.csv` — checklist de tomas.
- `docs/PENDIENTES-MATERIALES.md` — bloqueos de material consolidados.
- `docs/SNARAI-COPY-REVIEW-2026-12-19.md` — revisión de copy y etapa inicial.
- `docs/SNARAI-CONTENT-SYSTEM-2026-12.md` — sistema editorial S'Narai (incluye §12 tiempo verbal).
- `docs/smav-360/PLAN-EJECUCION.md` — estado privado SMAV/SEO (ignorado por git).
- `docs/smav-360/CONTENIDO-AEO-BORRADORES.md` — borradores y estado AEO/GEO (privado).
