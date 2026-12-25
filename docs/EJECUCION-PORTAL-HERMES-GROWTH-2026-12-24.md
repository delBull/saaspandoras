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
