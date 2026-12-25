# Ejecución — Auditoría Portal Hermes + Growth (2026-12-24)

Punto de rollback: tag `checkpoint-pre-portal-fixes-20261224` (`e99ae9e2`).
Estado: cambios implementados y commiteados en local; **sin push ni deploy** (pendiente de autorización explícita).

## Commits (uno por cambio lógico)

| Hash | Cambio |
|---|---|
| `0e4e910d` | Plan y doble auditoría documentados |
| `b3a425a9` | Auth: `getAuth` sin confianza en wallet por header; `admin-auth`, admin layout, verify, deploy-protocol, deployment-job, internal/api-keys, shortlinks, actions/resources |
| `ae74553f` | Hermes settings (`growth-os/hermes/settings`) protegido por `resolvePortalContext` + permiso; página server + cliente separado; Zod |
| `bb8f3fe5` | APIs sin auth por wallet raw: control-plane/overview, growth/email, portal/session, onboarding/provision, hermes/chat; portal sin token en localStorage |
| `dca7b026` | Integraciones: `integrationGuard` exige secret key (`sk_`); permisos default separados pk/sk; `webhooks/test` solo `callbackUrl`; intake no dispara WhatsApp con pk; Developer service emite `sk_` con entitlement; webhook secret cifrado `enc:v1:` compatible |
| `fc3429ba` | Tool gateway admin-only; kernel routes admin + datos honestos; analytics admin; health público mínimo + detalle con secreto; `ask` sin fallback falso; `commerce/propose` `autoActivate` solo admin |
| `6fd8d277` | SIWE: nonce ligado a address; allowlist de dominio/URI estricta (vercel.app solo preview/dev) |
| `7490de30` | Webhook legacy `[channel]` fail-closed (secret obligatorio) |
| `14aea763` | Resolver canónico soporta colaborador firmado `pcs.*` con membresía y permisos; rutas Hermes usan `resolveHermesApiSession`; `requireGrowthPermission` evalúa permisos de portal; POST pipeline con guard |
| `415e2371` | Knowledge: techo `INTERNAL_OPERATIONAL` por defecto, excluye SUPERSEDED/DEPRECATED/REVOKED/SHADOW_VERIFIED; updateFactStatus respeta techo |
| `cfcc935a` | Developer Hub por sesión de portal; docs a `/api/v1/marketing/leads/register`; defaults de permisos de acciones |
| `1e93980b` | Grants baseline `demand.*` para todo tenant resuelto; tests de canales reales (sin bot/WABA fabricados); fallbacks honestos en overview/knowledge/growth |
| `b54f6720` + `6b57b055` | `React.cache` en `resolvePortalContext`; reenvío de IP real en DashApi; middleware sin rateLimits duplicados y sin localhost CORS en prod; cache 15 s de `getTenantProfile` |
| `97d984e8` | Reply de escalaciones falla cerrado si falta edge outbound |
| `533ed964` | Permiso de escritura en acciones de canales y plantillas (viewer bloqueado) |
| `0fe66176` | Evidencia de ejecución y Vigía 47 checks |
| `a3f1c5e5` | Webhook secret con llave dedicada `WEBHOOK_SECRETS_ENC_KEY` (rotación sin tocar KEK del vault) |
| `9f25baa4` | Fase 2 colaboradores: growth capabilities/analytics/automations/email/wallet, control-plane overview/intents y Developer Hub (staff fallback preservado) |
| `66614d1d` | Fase 2 eficiencia: `dashFetch` invoca route handlers en proceso en servidor (sin self-fetch HTTP/middleware) |

## Doble auditoría — correcciones al informe inicial

- **P1-3 Developer Hub:** la "public key" existente sí era utilizable: para `pk_` el fingerprint guarda la llave completa (`lib/integrations/auth.ts`). Se mantiene el fix de acceso por portal, pero no era un bug de llave truncada.
- **P1-1 colaboradores:** `P0_1_COLLABORATORS_ENABLED` existe en Vercel; se implementó soporte `pcs.*` en `resolveCanonicalAuthSession` + refactor de 7 resolvers duplicados.
- **P2 self-fetch DashApi:** no se reemplazó por servicios directos (blast radius 17 páginas/acciones). Se mitigó con cache de contexto + IP real; queda como fase 2 documentada.
- **Webhooks legacy:** los 4 secretos HMAC existentes siguen en formato legacy (hash/whsec) porque `HERMES_KMS_KEK` no está disponible en local para cifrarlos sin riesgo; los nuevos/rotados se guardan con `enc:v1:`. Vigía lo reporta como warn hasta rotación.
- **Llave pública con events:write:** se degradó en DB la llave `Pandoras Core (Live Public)` (y otra pk) a `["read","intake:write","analytics:read"]`; el guard además rechaza toda `pk_` en endpoints server-side.

## Base de datos (cambios aplicados)

- `integration_clients`: 2 llaves `pk_%` sin `events:write`.
- `hermes_knowledge`: sin filas `UNCLASSIFIED` (fix previo de auditoría Hermes), 36 ACTIVE; sin fixtures `cert*`/`tenant_A|B`.
- No se hicieron migraciones destructivas ni cambios de schema en esta iteración.

## Vigía (Mac Mini) — escalado a 47 checks

Backup remoto: `~/vigia/vigia.py.bak-<timestamp>` (se conserva el archivo previo).
Nuevos checks (read-only):
- `portal_auth_exposure` (180 s): rutas sensibles deben responder 401/403 sin sesión; `growth-os/hermes/settings` no 200 público; health público sin `components`.
- `portal_security_headers` (1800 s): `X-Content-Type-Options`, `X-Frame-Options`/CSP, `Referrer-Policy`, HSTS, CORS sin `localhost` en prod.
- `db_portal_invariants` (300 s): clasificación inválida, `PUBLIC` con teléfono, fixtures de test, `pk_` con `events:write`, secretos webhook sin cifrar.
- `portal_latency` (180 s): latencia de `/portal/login`, `/developers` y `/api/v1/hermes/health` (>3 s warn; error/5xx crit).

Resultado inmediato (antes del deploy): `crit` por `portal_auth_exposure` (4 rutas aún expuestas en producción actual: kernel, analytics, tools/execute, settings 200), warn por CORS localhost; `db_portal_invariants` quedó solo en `webhook_secret_sin_cifrar=4` tras degradar las llaves `pk_`; `portal_latency` pasó a OK (<3 s) en la última corrida. Tras deploy deben pasar a verde auth exposure y CORS (excepto legacy secrets).

## Validación local ejecutada

- `packages/auth-sdk`: `bunx vitest run src/__tests__/get-auth.test.ts` → 3/3.
- `apps/dashboard`: tests whatsapp + portal + health + integrations events/phase3/webhooks/config + intake + onboarding provision → 107 passed, 1 skipped, 1 fallo preexistente (`conversational-4-paths.test.ts > PATH-04`, flujo de calificación de leads, ajeno a estos cambios).
- `packages/hermes-core`: channel-mesh, clearance-failclose, firewall, throttle, knowledge-service-ingest, media-governance → 38 passed, 5 skipped.
- `apps/dashboard`: `bunx tsc --noEmit` → 19 errores preexistentes, ninguno en archivos tocados.
- `packages/hermes-core`: `bunx tsc --noEmit` mantiene errores preexistentes del monorepo; sin errores nuevos en lógica tocada.
- `apps/dashboard`: tests finales de portal/settings/health/webhook config → 25 passed.
- Build local final (incluye fase 2 colaboradores + `dashFetch`): `vercel build --prod` → **rc 0**, Build completed successfully; sin deploy. `tsc` posterior se mantiene en 19 errores preexistentes y 0 en lo tocado.

## Rotación de secretos (2026-12-24)

- Se creó `WEBHOOK_SECRETS_ENC_KEY` en Vercel Production (valor cifrado, nunca impreso).
- Rotación aplicada en `integration_clients`:
  - 3 llaves sin `callback_url`: secreto `whsec_` nuevo generado y guardado `enc:v1:`.
  - 1 llave con `callback_url` activo: secreto existente cifrado en sitio `enc:v1:` (mismo valor para no romper el receptor HMAC).
- Verificación SQL: `legacy=0 · encrypted=4 · pk_events=0`.
- `webhook-secret.ts` usa AES-256-GCM con AAD por `client.id` y llave dedicada; processor descifra; valores legacy sin prefijo siguen funcionando hasta rotar.
- Vigía `db_portal_invariants` → **OK**.

## Fase 2 completada

- **Colaboradores:** `resolveHermesApiSession` aplicado a `growth/capabilities`, `growth/analytics`, `growth/automations`, `growth/email`, `growth/wallet`, `control-plane/overview` y `control-plane/intents` (POST exige `growth.strategy`; wallet POST exige owner/admin). Developer Hub conserva acceso staff Nexus y acceso por portal.
- **Eficiencia:** `dashFetch` en `lib/dash-api/utils.ts` invoca el route handler en proceso cuando corre en servidor (mapping de 21 rutas, `NextRequest` con cookies/headers/IP reales); en cliente usa `fetch`. Elimina el self-fetch HTTP por página/action y el paso por middleware/Edge.
- **Vigía:** corregido `_pg_connect` duplicado que tumbó `rabbitty_db`; renombrado helper de portal a `_portal_pg_connect`. `rabbitty_db` OK (`core=8/450 · restaurant=9/450`).

## Vigía — revisión de alertas (2026-12-24)

- **Crit Rabbitty DB corregido:** el helper nuevo `_pg_connect()` (0 args) hizo sombra al `_pg_connect(raw)` existente y rompió `rabbitty_db`; renombrado a `_portal_pg_connect()`. `rabbitty_db` → **OK** (`core=8/450 · restaurant=9/450`).
- **Falso warn `whatsapp_health`:** contaba `last_error` histórico en recordatorios ya `sent/done`; ahora solo cuenta estados activos (`pending/processing/failed/partial`). → **OK**.
- Estado tras reinicio: **47 checks · 42 OK · 4 warn · 1 crit**.
  - `portal_auth_exposure` (crit) y `portal_security_headers` (warn): esperados hasta deploy; se limpian con el código nuevo.
  - `forge_vercel` y `rabbitty_vercel` (warn): `VERCEL_DELTOROS_TOKEN` del Mini inválido para `team_IiQT…`; requiere renovar token en `~/.openclaw/.env.secrets` del Mini (acción de credenciales externa; no se tocó).
  - `github_security` (warn): 717 alertas Dependabot abiertas (378 high/crit); se mantiene en amarillo según el criterio acordado de esperar escalamiento rojo antes de actuar.
- `db_portal_invariants` → **OK**; `portal_latency` → **OK**.

## Pendientes antes de producción

1. Push + deploy controlado del dashboard (requiere autorización explícita en el turno). Tras deploy, re-ejecutar Vigía y verificar `portal_auth_exposure` y `portal_security_headers` en verde.
2. Renovar `VERCEL_DELTOROS_TOKEN` en el Mac Mini si se quiere volver a medir deployments de Forge/Rabbitty desde Vigía.
3. Validar en producción el nuevo `dashFetch` en un flujo autenticado de portal (build/tsc cubiertos; prueba funcional post-deploy).


## Deploy y verificación post-deploy (2026-12-24)

- Push a `main`: `387b9864` (incluye smoke test).
- Deploy prebuilt: `dpl_7t7TmnwJNFPXHbDWe531RHC6wVfT` → `https://pandoras-dashboard-36jwh2gml-deltoros-projects.vercel.app` **READY**; alias producción `https://dash.pandoras.finance` y `https://www.pbox.dev` → 200.
- Smoke test: `node apps/dashboard/scripts/smoke-portals.mjs` → **45/45 OK** (4 páginas públicas, 7 guards de portal/growth redirigen a login, 26 APIs sensibles 401/403, health público mínimo, magic-link inválido 400, headers de seguridad y CORS sin localhost).
- Vigía tras reinicio post-deploy: **47 checks · 44 OK · 3 warn · 0 crit**.
  - `portal_auth_exposure` → **OK**; `portal_security_headers` → **OK**; `rabbitty_db` → **OK**; `db_portal_invariants` → **OK**; `portal_latency` → **OK**.
  - Warns restantes: `forge_vercel` y `rabbitty_vercel` (token Vercel del Mini inválido, renovar) y `github_security` (717 Dependabot, 378 high/crit; se mantiene en amarillo según criterio acordado).
- Smoke script persistido en `apps/dashboard/scripts/smoke-portals.mjs` (`bun run smoke:portals` / `node scripts/smoke-portals.mjs`).


## Tenant real de prueba E2E, bugs corregidos y limpieza (2026-12-24/25)

### Alcance
- Tenant temporal `e2e-smoke-my298q63` (projectId 189, organizationId `cda9f448-…`), aprovisionado con el camino canónico (`lib/platform/tenant-provisioning`) con productos `HERMES` + `GROWTH_OS` en plan `enterprise`, estado production-like, sesión de portal `ps_*` y colaboradores `ADMIN` + `VIEWER` vía `nexus_collaborators`/`project_collaborators`.
- Datos reales creados por APIs: 2+2 fuentes de conocimiento (aprobadas), política, journeys con etapas, invitación de identidad, addon activado/desactivado, canal newsletter conectado/revocado, lead de pipeline y etapa, campaña de email con aprobación (`nexus_approvals`), intents de governance simulados/rechazados, API key `sk_live_*` + evento idempotente en `/api/v1/integrations/events`, conversación de chat Hermes, snapshot SEO/AEO/GEO real con auditoría de `dash.pandoras.finance` y tarea Nexus.
- Todo se eliminó al terminar: **167 filas en 36 tablas** borradas en transacción; verificación posterior por escaneo de columnas de tenant/org/slug/email: **0 coincidencias**.

### Bugs reales encontrados y corregidos
1. **`tenant_subscriptions` inexistente en producción** → `/portal/[slug]/billing` devolvía **HTTP 500** (`relation "tenant_subscriptions" does not exist`). Se aplicó de forma idempotente la migración existente `apps/dashboard/drizzle/0093_tenant_subscriptions.sql` (tabla + 2 índices). También se aplicaron `0092_hermes_portal_activity.sql` y `0088_hermes_credit_deposits.sql` (migraciones del repo ausentes en la base de producción; la actividad del portal fallaba silenciosamente en cada layout).
2. **Colaboradores del tenant sin acceso a Growth** (`resolveGrowthActor`): `nexus_collaborators.canonical_org_id` guarda el UUID canónico y `tenant-actor.ts` lo usaba como si fuera slug; `/api/v1/growth/pipeline` respondía 401/403 a `ADMIN` del tenant. Se resuelve el slug vía `OrganizationSDK.resolve` y se valida pertenencia por slug. Verificado: `ADMIN` GET/POST pipeline 200/201; `VIEWER` POST 403.
3. **Setup progress no reconocía los productos del tenant** (`packages/shared/src/mesh/setup-progress.service.ts`): `HERMES` y `GROWTH_OS` comparten `productFamily = GROWTH_OS`, así que Hermes aparecía `AVAILABLE` y Growth tomaba la fila de Hermes; además contaba knowledge por UUID cuando se guarda bajo slug y daba “Business Persona” por configurada solo por `email/companyName` del provisioning. Se clasifica por `normalizeProductKey`, se cuentan facts por `slug`/UUID/`org_slug` y se exige config real de persona. Verificado: `HERMES ACTIVE 50%`, `GROWTH_OS ACTIVE 25%`, módulos activos 2.
4. **Hermes overview no reflejaba datos reales** (`packages/hermes-core/src/overview/service.ts`): journeys se consultaban solo por UUID (se guardan por slug), knowledge por UUID (se guarda por slug), execution buscaba `status = 'ACTIVE'` (DB usa `'active'`) y canales ignoraba `tenant_social_integrations`. Corregido con alias de tenant, `KnowledgeService.getTenantKnowledge`, comparación `lower(status)` y conteo de canales sociales conectados. Verificado: `knowledge=READY`, `journeys=READY`, `execution=READY`, `channels=READY` con canal conectado y `connectedChannels=1`.
5. **Control-plane overview y Growth analytics/automations con cifras inventadas**: `stats` y `metrics` estaban hardcodeados (`activeMissionsCount: 1`, `governanceScore: 100`, `activeJourneys: 0`, `knowledgeSourcesCount: 0`), analytics devolvía CAC/LTV/canales/revenue fijos (`45.5`, `2850`, `$45,000`, etc.) y automations devolvía 2 workflows ficticios con 84/22 ejecuciones. Se reemplazaron por conteos reales de DB / ceros honestos / lista vacía sin persistencia todavía. Verificado: overview `totalInteractions=4`, `activeJourneys=2`, `knowledgeSourcesCount=4`, `pendingIntentsCount=0`; analytics `avgCacUsdc=0`, `estimatedLtvUsdc=0`, canales agrupados por `source` real; automations `workflows=[]`.
6. **Growth capabilities devolvía UUID como `organizationSlug`** cuando se consultaba por UUID; ahora usa `project.slug`. Verificado: `profile.organizationSlug = e2e-smoke-my298q63`.

Commits: `eed1330f`, `08fc7b3f`, `0aa643ca`, `29c60f84`. Deploy prebuilt producción: `dpl_A9467jL5F5szccPsUxvxVA3THydc` READY (dash.pandoras.finance). `vercel build --prod` rc 0; `vitest` capability/collaborator tests: 10 passed (1 suite skipped); `tsc --noEmit`: 20 errores preexistentes, 0 en archivos tocados.

### Smoke E2E autenticado contra producción (post-deploy)
- **Páginas:** 48/48 OK — 28 páginas `/portal/:slug/*` + 19 `/growth-os/organizations/:slug/*` + `/ecosystem/:slug`, siguiendo redirects internos (incluye `/billing` ya 200).
- **APIs GET:** 30/30 OK — Hermes (overview, settings, knowledge, policies, identity, journeys, addons, conversations, activity, channels, notifications, demand, billing subscription, setup progress), control-plane (overview, intents), Growth (overview, capabilities, analytics, automations, email, wallet, pipeline, nft-lab, smav, market-attack), portal (session, auth, collaborators), y `tenant-project` correctamente 401 para sesión de portal (endpoint es wallet/admin).
- **Escrituras + verificación:** 40/40 OK — settings PUT, API key `sk_live`, knowledge POST + aprobación PATCH, policy POST, journey POST/PATCH, identity invite POST, addon toggle POST/GET, channel connect/GET sin fuga de secretos/revoke, overview con canal, pipeline lead POST/PATCH/GET, email campaign + approval, intents SIMULATE/REJECT, chat POST (1.0 s), integrations/events POST + replay idempotente, y verificaciones de overview/control-plane/analytics/automations/capabilities/setup-progress.
- **Colaboradores + adversarial:** 28/28 OK — claim `pcs` (un solo uso, reuso rechazado), ADMIN lee/escribe policy y pipeline, VIEWER solo lectura (POST policy/journey/pipeline y PUT settings → 403), cross-tenant `pandoras` bloqueado (APIs 401/403 y página redirige a `unauthorized`).
- **SEO/AEO/GEO:** auditoría real de 2 páginas públicas (`/portal/login`, `/developers`): 2/2 OK, salud promedio 83, GEO citability 79, 1 issue crítico → 1 tarea Nexus creada por la automatización; snapshot guardado y luego eliminado.
- Nota de ejecución: una corrida combinada de las 4 fases en 33 s recibió 429 del edge de Vercel al final de la fase de colaboradores; la fase de colaboradores re-ejecutada tras enfriamiento dio 28/28 y las fases páginas/APIs/escrituras ya habían pasado completas en la corrida combinada.

### Verificación final posterior a limpieza
- `smoke-portals.mjs`: **45/45 OK**.
- Escaneo de residuos del tenant: **0 coincidencias** (`TABLES_WITH_MATCHES` vacío).
- Vigía Mac Mini: **47 checks · 43 OK · 4 warn · 0 crit**; warns: `forge_vercel`, `rabbitty_vercel` (token Vercel del Mini), `github_security` (717 Dependabot) y `github` (último run CI falló en Dependabot Updates, ajeno al deploy).
- Scripts temporales del E2E eliminados del repo; estado/tokens temporales borrados.
