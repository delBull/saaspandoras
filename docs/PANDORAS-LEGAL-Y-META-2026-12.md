# Pandora's — Legal y Meta: URLs, estado de deploy y datos pendientes

Fecha: 2026-12-21. Documento interno de trabajo. **Cierre del 21 dic:** los cambios legales se commitearon en local (`saaspandoras` `09b4964c`, sin push) y se desplegaron a producción con autorización de Marco (`vercel build --prod` local + `vercel deploy --prebuilt --prod --yes` → `dpl_BbQzGQL1LA2HL6vhnEU2oCpxgNj2`, READY). Las URLs legales de Meta quedaron **live 200**. No se imprimen secretos: sólo nombres de variables. La verificación HTTP, de Graph API (sólo lectura) y de código se ejecutó en esta sesión.

**Nota de landing (21 dic, tarde, sin deploy nuevo):** la **landing activa de campaña es `https://pandoras.finance/v3`** (`curl` → 200; canonical `https://pandoras.finance/v3`; con UTM 200). `https://pandoras.finance/es` queda **DEPRECATED** y se conserva (sigue respondiendo 200; canonical `https://pandoras.finance`; no se elimina ni se redirige). El posicionamiento vigente de Pandora's es el v2 del asesor: **«Pandora's convierte operaciones complejas en sistemas conectados, verificables y gobernables»**; identidad **«Infrastructure for what comes next. AI · BUSINESS SYSTEMS · REAL-WORLD ASSETS»**; capacidades Hermes, Growth y RWA (detalle en `docs/PANDORAS-PERFILES-IG-X-LINKEDIN-2026-12.md` §0.1 y §3). Las rutas legales de §2 no cambian.

## 1. Resumen para terminar la app de Meta (Pandora's)

| Campo que pide Meta | URL a usar hoy | Estado |
|---|---|---|
| **Privacy Policy URL** | `https://pandoras.finance/v2/legal/privacy` | **Live · HTTP 200** |
| **Terms of Service URL** | `https://pandoras.finance/v2/legal/terms` | **Live · HTTP 200** |
| **User Data Deletion Instructions URL** | `https://pandoras.finance/v2/legal/data-deletion` | **Live · HTTP 200** (post-deploy 21 dic) |
| Data Deletion Callback URL | No aplica / no implementado | No configurar: la eliminación se pide por correo y desde la app de Meta (instrucciones en la página) |
| App ID / App Secret | En `.env.local` (`PANDORAS_META_APP_ID`, `PANDORAS_META_APP_SECRET`) | Presentes (no se imprimen) |
| System Access Token / Page ID | En `.env.local` (`PANDORAS_META_SYSTEM_ACCESS_TOKEN`, `PANDORAS_META_PAGE_ID`) | Presentes (no se imprimen). Token y página verificados en §2.1 |

**Importante:** el deploy `dpl_BbQzGQL1LA2HL6vhnEU2oCpxgNj2` (commit `09b4964c`, build local) ya incluye los cambios legales: `/v2/legal/data-deletion` y `/[lang]/privacy` (es, en, ja, ko, zh) responden **200** en producción. Ya se puede pegar la URL de eliminación de datos en Meta. Antes del deploy estas rutas devolvían 404 (§2 conserva la foto previa).

## 2. Verificación HTTP (`curl -s -L`)

**Pre-deploy (esta sesión, antes de desplegar):**

| URL | HTTP | Final |
|---|---|---|
| `https://pandoras.finance/es/terms` | 200 | misma |
| `https://pandoras.finance/v2/legal/privacy` | 200 | misma |
| `https://pandoras.finance/v2/legal/terms` | 200 | misma |
| `https://pandoras.finance/es` | 200 | misma |
| `https://pandoras.finance/v2/legal/data-deletion` | **404** | misma |
| `https://pandoras.finance/es/privacy` | **404** | misma |
| `https://pandoras.finance/en/privacy` | **404** | misma |
| `https://pandoras.finance/ja/privacy` | **404** | misma |
| `https://pandoras.finance/ko/privacy` | **404** | misma |
| `https://pandoras.finance/zh/privacy` | **404** | misma |
| `https://dash.pandoras.finance/c/pandoras` | 200 | misma |
| `https://discord.gg/mAhnd7pXZW` | 200 | `https://discord.com/invite/mAhnd7pXZW` |
| `https://www.facebook.com/1423913487481809` (enlace devuelto por Graph API) | No verificada por HTTP en esta corrida | — |

**Post-deploy (21 dic, tras `dpl_BbQzGQL1LA2HL6vhnEU2oCpxgNj2`):**

| URL | HTTP |
|---|---|
| `https://pandoras.finance/v2/legal/privacy` | **200** |
| `https://pandoras.finance/v2/legal/terms` | **200** |
| `https://pandoras.finance/v2/legal/data-deletion` | **200** |
| `https://pandoras.finance/es/privacy` | **200** |
| `https://pandoras.finance/en/privacy` | **200** |
| `https://pandoras.finance/ja/privacy` | **200** |
| `https://pandoras.finance/ko/privacy` | **200** |
| `https://pandoras.finance/zh/privacy` | **200** |
| `https://pandoras.finance/es/terms` | **200** |
| `https://pandoras.finance/en/terms` | **200** |

Las rutas localizadas `/[lang]/privacy` (en, es, ja, ko, zh) existen en código y ya están desplegadas.

### 2.1 Estado Meta verificado (Graph API, sólo lectura)

| Elemento | Resultado |
|---|---|
| App ID | `1821673332459243` (`debug_token`) |
| System user | `Pandoras Bot` (id `122225535002858790`) |
| `PANDORAS_META_SYSTEM_ACCESS_TOKEN` | `type: SYSTEM_USER`, `is_valid: true`, `expires_at: 0` (sin expiración) |
| Permisos relevantes | `pages_manage_posts`, `pages_read_engagement`, `pages_manage_engagement`, `pages_manage_metadata`, `pages_read_user_content`, `pages_messaging`, `pages_utility_messaging`, `page_events`, `pages_manage_ads`, `pages_show_list`, `instagram_basic`, `instagram_content_publish`, `instagram_manage_contents`, `instagram_manage_comments`, `instagram_manage_insights`, `instagram_manage_messages`, `instagram_branded_content_ads_brand`, `instagram_branded_content_brand`, `instagram_shopping_tag_products`, `threads_business_basic`, `whatsapp_business_messaging`, `whatsapp_business_management`, `whatsapp_business_manage_events`, `business_management`, `ads_management`, `ads_read`, `read_insights`, `catalog_management`, `paid_marketing_messages`, `facebook_branded_content_ads_brand`, `manage_app_solution`, `public_profile` |
| Página (`PANDORAS_META_PAGE_ID`) | `1423913487481809` · `Pandora's` · `Finance` · `https://www.facebook.com/1423913487481809` |
| Username de la página | No devuelto → `UNKNOWN` |
| Fans / verificación / posts | `fan_count: 0` · `not_verified` · `0` posts |
| Instagram vinculada a la página | **Ninguna** (`instagram_business_account` y `connected_instagram_account` ausentes en la respuesta) |
| Page access token | Derivable con el system user token (`GET /{page-id}?fields=access_token` → `has_page_token: true`; valor no impreso) |
| `me/accounts` | Sólo la página `1423913487481809` (`Pandora's`) |

**Lectura para el código:** `PANDORAS_META_SYSTEM_ACCESS_TOKEN` y `PANDORAS_META_PAGE_ID` **no se usan en ninguna parte del repo** (`grep` en `apps/`, `packages/`, `scripts/` → 0 coincidencias). El `FacebookPagePublisher` de `hermes-core` sólo publica texto/foto y no está cableado a la cola de contenido; no soporta video/reels. No se probó ninguna llamada de escritura a Graph API en esta corrida.

## 3. Cambios legales (`saaspandoras`, commit `09b4964c` local, deploy `dpl_BbQzGQL1LA2HL6vhnEU2oCpxgNj2`)

Repo: `/Users/Marco/Documents/Company/Crypto/Pandoras/DApps/saaspandoras/saaspandoras` · fast-forward a `origin/main` (`1c986d40`) y commit local `09b4964c feat(legal): privacidad por idioma y eliminación de datos para Meta` (sin push). Build local `vercel build --prod` OK; deploy `dpl_BbQzGQL1LA2HL6vhnEU2oCpxgNj2` READY con alias `https://pandoras.finance`, `https://www.pandoras.finance`, `https://saaspandoras.vercel.app`, `https://saaspandoras-deltoros-projects.vercel.app` (`vercel inspect`). Proyecto Vercel `saaspandoras` (`prj_9ldnOki8ZBrmRDVREuvugeHawNgc`, root `apps/nextjs`). Los `.bak` untracked no se incluyeron.

| Archivo | Tipo | Qué hace |
|---|---|---|
| `apps/nextjs/src/app/v2/legal/privacy/page.tsx` | modificado | En §7 “Retención de Datos” enlaza a `/v2/legal/data-deletion`. |
| `apps/nextjs/src/app/v2/legal/terms/page.tsx` | modificado | Footer con enlaces a privacidad y eliminación de datos. |
| `apps/nextjs/src/components/marketing/verticals/LegalPage.tsx` | modificado | Prop `defaultTab` (`terms` \| `privacy`); footer con `${base}/privacy` y `https://pandoras.finance/v2/legal/data-deletion`; pasa `defaultTab` a `TermsContent`. |
| `apps/nextjs/src/components/terms-content.tsx` | modificado | Prop `defaultTab` para abrir la pestaña de privacidad o términos. |
| `apps/nextjs/src/app/[lang]/privacy/page.tsx` | **nuevo** | Ruta localizada de privacidad (`generateStaticParams`: en, es, ja, ko, zh), `defaultTab="privacy"`, metadata y canonical. |
| `apps/nextjs/src/app/v2/legal/data-deletion/page.tsx` | **nuevo** | Página de **Eliminación de Datos** para Meta. |

Contenido de la página de eliminación (`/v2/legal/data-deletion`):

- **Qué datos se reciben** de canales Meta (ID público, usuario visible, contenido del comentario/mensaje, correo/teléfono si se comparte, pieza/campaña de origen).
- **Cómo solicitarlo:** correo a `privacy@pandoras.finance` con asunto «Eliminación de datos» (enlace `mailto:` con asunto prellenado) indicando usuario de Instagram/Facebook o correo/teléfono compartido; alternativa: retirar la app desde Configuración → Aplicaciones y sitios web en Instagram/Facebook.
- **Qué se elimina / qué puede conservarse:** datos personales de la interacción y comunicaciones; se conserva sólo lo exigido por obligación legal/regulatoria/defensa de derechos; los registros on-chain públicos no se borran desde sistemas propios.
- **Confirmación:** respuesta al correo conforme a la legislación aplicable. **No** se inventan plazos (días) ni callback automático.

Enlaces cruzados: privacidad v2 → eliminación; eliminación → privacidad v2 y términos v2; footer legal → privacidad, términos y eliminación.

**Verificación de tipos:** `./node_modules/.bin/tsc --noEmit -p apps/nextjs/tsconfig.json --pretty false` → `exit=2`, 57 líneas de error **preexistentes** (p. ej. `apps/nextjs/src/components/marketing/Framer3dIcon.tsx`); `grep -E "privacy|data-deletion|LegalPage|terms-content"` sobre la salida → **0 coincidencias**. **Build de Next y deploy: ejecutados** (`vercel build --prod` → `/v2/legal/data-deletion`, `/[lang]/privacy` en, es, ja, ko, zh generadas; deploy `dpl_BbQzGQL1LA2HL6vhnEU2oCpxgNj2` READY; `curl` post-deploy 200 en §2).

## 4. Checklist para completar Meta (Pandora's)

### 4.1 Lo que ya está en `.env.local` (sólo nombres)

- `PANDORAS_META_APP_ID`
- `PANDORAS_META_APP_SECRET`
- `PANDORAS_META_SYSTEM_ACCESS_TOKEN`
- `PANDORAS_META_PAGE_ID`
- (S'Narai conserva las suyas, no se tocan: `META_IG_ACCESS_TOKEN_SNARAI`, `META_IG_APP_SECRET_SNARAI`, `IG_USER_ID`, `IGUSERID`.)

No existen hoy en `.env.local`: `META_IG_ACCESS_TOKEN`, `META_IG_USER_ID`, `META_IG_ACCESS_TOKEN_PANDORAS`, `META_IG_USER_ID_PANDORAS`, `META_IG_APP_SECRET_PANDORAS`, `INSTAGRAM_WEBHOOK_VERIFY_TOKEN`, `META_WEBHOOK_VERIFY_TOKEN`, `META_IG_API_BASE`, `META_PIXEL_ID`, `META_CAPI_ACCESS_TOKEN`, `META_TEST_EVENT_CODE`.

### 4.2 Lo que falta pedir/decidir (sin valores aquí)

| Dato | Para qué | Fuente en código |
|---|---|---|
| **Handle real de Instagram de Pandora's** | Identidad de cuenta y `projects.extra_config.community.igHandle` | Hoy `UNKNOWN` |
| **IG User ID de Pandora's** (API id) | Publicar/medir y recibir webhooks | `META_IG_USER_ID_PANDORAS` o `META_IG_USER_ID`; o `community.igUserId` |
| **Token de IG de Pandora's** | Publicar y leer métricas | `META_IG_ACCESS_TOKEN_PANDORAS` o `META_IG_ACCESS_TOKEN` (social también acepta `INSTAGRAM_ACCESS_TOKEN` como plataforma) |
| **App Secret de Instagram** (si es app de Instagram Login) | Validar firma HMAC del webhook | Plataforma: `META_APP_SECRET` o `WHATSAPP_APP_SECRET`; slug: `META_IG_APP_SECRET_PANDORAS` o `META_APP_SECRET_PANDORAS` |
| **`META_IG_API_BASE`** (opcional) | Host Graph correcto según tipo de token | `lib/social/instagram.ts` (`GRAPH` por defecto) |
| **Webhook verify token** | Verificación GET de Meta | `INSTAGRAM_WEBHOOK_VERIFY_TOKEN` o `META_WEBHOOK_VERIFY_TOKEN` (o `INSTAGRAM_WEBHOOK_VERIFY_TOKEN_PANDORAS`) |
| **Webhook Ig User ID** (si Meta manda un id distinto al de la API) | Enrutar `entry[0].id` al tenant correcto | `community.webhookIgUserId` |
| **Vínculo cuenta de Instagram ↔ página de Facebook existente** | Que la página tenga `instagram_business_account` y se pueda publicar/medir IG | La página `1423913487481809` existe y es la del env; hoy **no** tiene IG vinculada. El Page ID no cambia salvo que se cree otra página |
| **Webhook callback URL** en la app de Meta | Recibir comentarios/DMs | Ruta en repo: `/api/v1/external/instagram/webhook` (archivo `apps/dashboard/src/app/api/v1/external/instagram/webhook/route.ts`); dominio público a confirmar en el deploy |
| **Campos de webhook suscritos** (`messages`, `comments`, etc.) | Recibir eventos del flujo DM | Verificar en Meta App y probar con evento real; no verificado en esta corrida |

Dos formas de configurar la identidad IG de Pandora's (elegir una; no mezclar con S'Narai):

- **Ruta A — cuenta de plataforma:** `META_IG_USER_ID` (o `INSTAGRAM_USER_ID` para identidad de webhook), `META_IG_ACCESS_TOKEN` (o `INSTAGRAM_ACCESS_TOKEN`), `META_APP_SECRET`/`WHATSAPP_APP_SECRET`, `META_IG_API_BASE` opcional, `INSTAGRAM_WEBHOOK_VERIFY_TOKEN`/`META_WEBHOOK_VERIFY_TOKEN`.
- **Ruta B — slug `pandoras`:** llenar `projects.extra_config.community` de `pandoras` con `igHandle`, `igUserId`, `webhookIgUserId`, `igApiBase` (como ya los tiene S'Narai, pero con datos propios de Pandora's) y variables `META_IG_ACCESS_TOKEN_PANDORAS`, `META_IG_USER_ID_PANDORAS`, `META_IG_APP_SECRET_PANDORAS` (o `META_APP_SECRET_PANDORAS`), `INSTAGRAM_WEBHOOK_VERIFY_TOKEN_PANDORAS`.

Nota: `tenant_social_integrations` tiene **0 filas** para `pandoras`; no hay credencial cifrada por portal. El resolvedor de publicación/métricas es `apps/dashboard/src/lib/content/instagram-credentials.ts`; el de webhook/identidad es `apps/dashboard/src/lib/social/instagram.ts`.

### 4.3 Para publicar en Facebook (Pandora's) — lo que falta implementar

La página y el token ya existen; lo que no existe es el cableado al contenido:

| Pieza | Estado hoy | Qué falta |
|---|---|---|
| Resolución de credenciales FB por org | `SPECIFICATION ONLY` | Leer `PANDORAS_META_PAGE_ID` + `PANDORAS_META_SYSTEM_ACCESS_TOKEN` y derivar el page token (o guardar fila vault `tenant_social_integrations` channel `facebook`). Ningún archivo del repo lee `PANDORAS_META_*` |
| Publicador FB de video/reels | `SPECIFICATION ONLY` | `FacebookPagePublisher` sólo hace texto/foto (`/feed`, `/photos`); falta el flujo de video/reels de la página y validarlo contra Graph API v21 |
| Cola de publicación FB | `SPECIFICATION ONLY` | **Decisión (Marco, 21 dic):** tabla nueva `facebook_posts` análoga a `x_posts`; no se migra `content_publications` (IG-only, sin canal, kinds `reel\|carousel\|story`). Columnas propuestas en `docs/PANDORAS-PRIMER-CICLO-2027.md` §2.2 |
| Calendario FB | `SPECIFICATION ONLY` | `pandoras-calendar.ts` tiene `facebook: 'DEFERRED'`; `content_calendar_items.channel` es varchar libre (se pueden sembrar filas `facebook` sin migración) |
| Métricas FB | `SPECIFICATION ONLY` | No hay colector de insights de FB |
| Content Studio | `SPECIFICATION ONLY` | La cobertura sólo evalúa `instagram` |

Plan de contenido y cadencia de FB: `docs/PANDORAS-PRIMER-CICLO-2027.md` §2.2.

### 4.4 Pasos sugeridos (cuando el usuario lo autorice)

1. ~~**Deploy** de `saaspandoras` con los cambios legales~~ — **hecho** el 21 dic con autorización: commit `09b4964c` (local, sin push), `vercel build --prod`, `dpl_BbQzGQL1LA2HL6vhnEU2oCpxgNj2` READY.
2. ~~Verificar en producción~~ — **hecho**: `/v2/legal/data-deletion` 200, `/es|en|ja|ko|zh/privacy` 200, `/es|en/terms` 200, `/v2/legal/privacy` 200, `/v2/legal/terms` 200.
3. En Meta App Settings → Basic: pegar Privacy Policy URL, Terms of Service URL y User Data Deletion Instructions URL (las live verificadas). **Pendiente (acción manual de Marco).**
4. Vincular la cuenta de Instagram profesional de Pandora's a la página de Facebook existente (`1423913487481809`); entregar handle, IG User ID y token (por canal seguro, nunca en chat plano ni en docs).
5. Cargar variables de la ruta A o B y `projects.extra_config.community`; configurar webhook (verify token + callback URL) y suscribir eventos; probar con un comentario/DM real.
6. Recién entonces el publicador IG y el colector de métricas de Pandora's pueden operar; el flujo DM por keyword de Pandora's sigue `NOT_CONFIGURED` hasta definir keywords/DM templates propios.
7. Para FB: implementar resolvedor de page token + publicador de video/reels + cola FB (decisión de migración) y probar con una pieza aprobada.

### 4.5 Pendientes Meta fuera de esta entrega

- **Pixel/CAPI (`meta-pixel-capi`, tarea pendiente del Content Studio):** faltan `META_PIXEL_ID`, `META_CAPI_ACCESS_TOKEN`, `META_TEST_EVENT_CODE` y decisiones sobre Business portfolio/Dataset; la página de FB de Pandora's ya existe (`1423913487481809`). No se implementa ni configura aquí. La cola FB será la tabla nueva `facebook_posts` (decisión 21 dic); el publicador de video/reels y las métricas FB siguen `SPECIFICATION ONLY`.
- **Buzón `privacy@pandoras.finance`:** es el contacto que muestran las páginas legales; no se verificó su recepción en esta corrida (`NOT VERIFIED`).
- **Refresco del token X de `pandorasfinance` (fuera de Meta):** intentado en local el 21 dic → `BLOCKED` (`Unsupported state or unable to authenticate data`; `X_TOKEN_KEY`/`CRON_SECRET` de producción marcados `sensitive` en Vercel, no legibles; 56 archivos `.env*` locales sin coincidencia). Fila DB `expires_at 2026-12-20 08:00:37Z`, `updated_at 2026-12-20 06:00:37Z` (refresh de producción del 20 dic). `vercel crons run /api/cron/x-metrics` se disparó sin candidatos. Próximo refresh automático: cron `x-metrics` 06:00 UTC o `publish-x` cuando haya pieza debida.
- **GSC (fuera de Meta):** inspección masiva 21 dic en `docs/GSC-INDEXACION-2026-12-21.md` — S'Narai: 37 URLs ES → 2 PASS (`/`, `/white-paper`), 1 rastreada sin indexar (`/dao-rules`), 34 desconocidas; 37 EN → 0 PASS; sitemap `isPending:true` sin `lastDownloaded`. Pandora's: 35 URLs → 2 PASS (home + artículo EN de aprendizaje), 2 canónicas alternativas (`/es`, `/v3`), 1 rastreada sin indexar (`/en`), 13 descubiertas sin indexar, 17 desconocidas; 13 URLs del sitemap canonizan a la home. Token readonly: sin escritura en GSC; no se cambió canonical/sitemap.

## 5. Clasificación

| Claim | Evidencia | Sello | Estado |
|---|---|---|---|
| Privacidad, términos y eliminación de datos implementados en código | 6 archivos en `saaspandoras` (2 nuevos, 4 modificados); commit `09b4964c` | [NUEVO] | `IMPLEMENTED + WIRED` (commit local, sin push) |
| `/v2/legal/privacy`, `/v2/legal/terms`, `/es/terms` live | `curl` 200 | [PREEXISTENTE] | `IMPLEMENTED + WIRED` (en producción) |
| `/v2/legal/data-deletion` y `/[lang]/privacy` (es, en, ja, ko, zh) | deploy `dpl_BbQzGQL1LA2HL6vhnEU2oCpxgNj2` READY; `curl` post-deploy → **200** en las 7 URLs | [NUEVO] | `IMPLEMENTED + WIRED` (live) |
| Token system user Meta | `debug_token` → `SYSTEM_USER`, `is_valid:true`, `expires_at:0`, scopes de §2.1 | [VERIFICADO] | Válido; sin uso en código |
| Página FB `Pandora's` | Graph `/{id}` → `Pandora's`, `Finance`, `fan_count 0`, `not_verified`, 0 posts, sin IG vinculada | [VERIFICADO] | Activa; sin publicador cableado |
| Tipos de Next | `tsc` exit 2 con 57 errores preexistentes; 0 en archivos tocados | [VERIFICADO] | Parcial: build `OK` (`vercel build --prod`), deploy READY |
| Variables Meta de Pandora's | `.env.local` (nombres) + `instagram-credentials.ts` + grep `PANDORAS_META_` = 0 | [INSPECCIÓN] | Parcial: faltan vínculo IG y token/ID IG de Pandora's (`BLOCKED`) |
| Webhook IG de Pandora's | ruta existe en repo; sin verify token ni identidad IG de Pandora's | [INSPECCIÓN] | `NOT_CONFIGURED` |
| Publicador FB video/reels y cola FB | no existe en repo; `content_publications` IG-only; decisión 21 dic: tabla nueva `facebook_posts` | [INSPECCIÓN] | `SPECIFICATION ONLY` |
| Pixel/CAPI | `pending.json` (`meta-pixel-capi`) | [PREEXISTENTE] | `DEPENDENT` / `BLOCKED` |
| Refresco local token X `pandorasfinance` | `getValidAccessToken('pandoras')` → `Unsupported state or unable to authenticate data`; 56 archivos `.env*` sin clave; `vercel env` production `sensitive`; `vercel crons run /api/cron/x-metrics` sin candidatos | [VERIFICADO] | `BLOCKED` (clave `sensitive`); refresh de producción del 20 dic OK |
| Inspección GSC S'Narai y Pandora's | `docs/GSC-INDEXACION-2026-12-21.md`; JSON en `$TMPDIR/opencode/gsc-*-inspect.json` | [NUEVO] | `SPECIFICATION ONLY` (lectura; sin cambios de canonical/sitemap) |
| Landing activa `/v3` y `/es` deprecated | `curl` `/v3` → 200 (canonical `/v3`, UTM 200); `/es` → 200 (canonical `https://pandoras.finance`); `/es` se conserva marcada deprecated | [VERIFICADO] | `/v3` activa; `/es` deprecated (sin deploy nuevo) |
| Aprobación de 21 pendientes S'Narai | `UPDATE content_publications` → 21 filas `approved=true`, `approved_by='marco (aprobación 21 dic)'`; verificación 88/21/23 | [NUEVO] | `IMPLEMENTED + WIRED` (DB verificada) |

**No ejecutado:** push a GitHub, prueba de webhook, llamadas de escritura a Graph API o publicación IG/FB, configuración de URLs en Meta App Settings, verificación del buzón `privacy@pandoras.finance`, cambios de canonical/sitemap. `NOT VERIFIED`.
