# Plan de ejecución — Auditoría Portal Hermes + Growth (2026-12-24)

**Punto de rollback:** tag `checkpoint-pre-portal-fixes-20261224` → commit `e99ae9e2`.
**Regla:** un commit por cambio lógico, verificación antes de cada commit, sin deploy hasta autorización explícita.

## 1. Doble auditoría — veredicto de hallazgos

Verificado en código, docs, ADRs y contratos (`AGENTS.md`, `.agents/rules/FROZEN_CONTRACTS.md`, `DIRECTIVAS_PERMANENTES_PRODUCCION.md`, ADR-002/003/017/021, `docs/PORTALES-Y-FLUJO.md`, `docs/TENANT-DEVELOPER-HUB.md`).

### Confirmados P0 (se corrigen)
| ID | Hallazgo | Veredicto | Nota de ejecución |
|---|---|---|---|
| P0-1 | `getAuth(userAddress)` devuelve `isVerified:true` sin JWT; `validateAdminSession`, `admin layout`, `admin/verify`, `deploy-protocol`, `deployment-job`, `internal/api-keys` confían en header/cookie wallet | Confirmado. Ampliado: `deploy-protocol` y `deployment-job` además aceptan `unverifiedAddress`; `internal/api-keys` tiene "Method 3" por header | Fix en `auth-sdk.getAuth` + callers. No tocar flujos de login SIWE; solo exigir JWT verificado para autoridad |
| P0-2 | `growth-os/hermes/settings/actions.ts` lee/escribe `tenantRuntimeConfig` sin sesión; página pública | Confirmado | Convertir página en server component protegido por `resolvePortalContext` + permiso; acciones con contexto de portal y validación |
| P0-3 | Auth por header/cookie wallet sin firma en `control-plane/overview`, `growth/email`, `portal/session`, `internal/onboarding/provision`, `hermes/chat` | Confirmado | Eliminar ramas raw wallet; usar `getAuth` verificado/JWT o cookie de portal; `portal/session` lee cookie `pandoras_portal_session` |
| P0-4 | `pk_` con permisos de secret (`events:write`), `integrationGuard` no valida `keyType`; fuga leads, eventos, webhook test, intake WhatsApp | Confirmado revisando tests existentes (`webhooks/test`, `dev/webhook config`): los tests mockean `validateKey` sin `keyType`, se actualizan | `integrationGuard` exige `keyType==='secret'`; permisos default separados pk/sk; `webhooks/test` solo `callbackUrl`; intake sin auto-WhatsApp por pk sin consentimiento verificado/rate limit |
| P0-5 | `/api/hermes/tools/execute` sin auth | Confirmado; sin callers en repo (huérfano) | Exigir sesión admin/verificada + capability; no aceptar `organizationId/actorId/clearanceLevel` como autoridad |
| P0-6 | `/api/v1/hermes/tenant/[tenantId]/kernel/*` sin auth y métricas fábricadas; `/analytics`, `/health` exponen datos internos | Confirmado. `health` lo consume `lib/ops/service-health.ts` → mantener público mínimo sin detalles sensibles y detalle solo admin | Gate admin + tenant scope; quitar estáticos (`subscribers:5`, `peak:5`, fallback `active`); health público solo `{ok, checkedAt}` |
| P0-7 | Login SIWE: nonce no ligado a address; allowlist `*.vercel.app`/Host | Confirmado | Añadir `address` al query de challenge; allowlist estricta en prod (preview conserva host si no prod) |
| P0-8 | `/api/v1/hermes/webhook/[channel]` acepta Telegram si no hay `storedSecret`, WhatsApp sin firma | Confirmado; sin callers en repo (ruta legacy) | Fail-closed: Telegram exige secreto configurado/matching; otros canales exigen `HERMES_WEBHOOK_SECRET`; si falta secreto → 503 |
| P0-9 | Extra de doble auditoría: `admin/shortlinks`, `admin/analytics/shortlinks` solo comprueban `session?.address` (no `isAdmin`); `admin/migrations/migrate-campaigns` retirada (410 ok); `actions/resources` acepta `unverifiedAddress` | Confirmado parcial | Corregir auth de shortlinks a `validateAdminSession`; `getProjectResources` solo `session.address` verificado |

### Confirmados P1 (se corrigen)
| ID | Hallazgo | Veredicto / alcance |
|---|---|---|
| P1-1 | Colaborador `pcs.*` no soportado por `resolveCanonicalAuthSession` ni `validatePortalSession`-only routes | Confirmado. `P0_1_COLLABORATORS_ENABLED` existe en env prod; fix aditivo en `canonical-resolver` (verificar token `pcs.*` + DB membership + rol/permisos) y refactor de los `resolveTenant` duplicados de Hermes a resolver canónico |
| P1-2 | `/api/v1/hermes/knowledge` devuelve `SECRET/CONFIDENTIAL` y no-ACTIVE con contenido | Confirmado. Solo caller es la API. Añadir `maxClassification` (default INTERNAL_OPERATIONAL) y excluir `SUPERSEDED/DEPRECATED/REVOKED`; conservar candidatos PENDING/DISCOVERED para UI de aprobación |
| P1-3 | Developer keys: portal genera `pk_` con `api.full_access` incompatible con guard; settings keys permisos arbitrarios; Growth Developer Hub pide Nexus auth; fingerprint como llave; docs `/api/v1/leads/register` inexistente; secreto webhook en claro | Confirmado. Separar prefijos/permisos; Hub dentro de portal; docs a `/api/v1/marketing/leads/register`; secretos HMAC con envelope vault compatible (legacy plaintext se mantiene hasta rotación) |
| P1-4 | Grants `demand.*` solo baseline para `snarai/pandoras/default/exp-*` | Confirmado. Sembrar grants baseline por plan en provisioning y/o baseline para tenants activos; verificar impacto en tests de capability |
| P1-5 | Tests falsos en canales, fallbacks `READY/STARTER/progress 100`, kernel fabricado | Confirmado. Devolver `NOT_CONFIGURED/UNKNOWN/error` visible; tests llaman proveedor real o fallan explícito |
| P1-6 | `POST /growth/pipeline` sin `requireGrowthPermission`; guard portal no evalúa permisos | Confirmado. Añadir guard a POST/PATCH/GET y evaluar rol/permisos del actor de portal |
| P1-7 | Auth duplicada en Hermes; `ask` con fallback falso sin Gemini; `/commerce/propose` `autoActivate` público; `escalations` fail-open edge | Confirmado. Unificar resolutor; `ask` falla 503 si no hay provider (nunca respuesta inventada); revisar `autoActivate` solo admin; edge reply falla cerrado |

### P2 (se ejecuta incremental sin romper UI)
- `React.cache` en `resolvePortalContext`/`tryResolvePortalContext` para deduplicar layout+page.
- Reenviar `x-forwarded-for`/`x-real-ip` en `getServerAuthHeaders` para que el rate limit del middleware use IP del cliente y no la IP de egress de la función.
- `middleware.ts`: eliminar bloque duplicado de rate limit; quitar `localhost` de CORS en producción.
- Cache corto (30 s) de `getTenantProfile` en `capability-registry` para evitar RPC on-chain + counts por cada `assertCapability`.
- **No se hace** refactor masivo de DashApi self-fetch en esta iteración (17 páginas + actions): se mitiga con IP forwarding + cache; queda documentado como siguiente fase para no arriesgar regresiones.
- Verificación de headers de seguridad en Vigía.

### Descartado / ajustado
- `P0-4` no requiere migrar/rotar todas las llaves actuales: el guard rechazando `pk_` en endpoints server-side mitiga de inmediato; nuevas llaves nacen con permisos separados.
- `P1-4` no se hace UPDATE masivo de grants de todos los tenants sin revisar plan; se resuelve en código y se siembra en provisioning para altas nuevas.
- Envelope de webhook secret se hace compatible: si `callbackSecretHash` no tiene prefijo `enc:v1:` se usa como legacy para firmar; los nuevos se guardan cifrados y el processor descifra.

## 2. Orden de ejecución y commits

| Paso | Commit | Contenido | Verificación |
|---|---|---|---|
| 1 | `fix(auth): exigir JWT verificado y eliminar confianza en wallet por header` | `packages/auth-sdk/src/index.ts`, `lib/admin-auth.ts`, `admin/verify`, `admin/deploy-protocol`, `admin/deployment-job`, `admin/layout`, root `()/layout`, `actions/resources`, `internal/api-keys`, `admin/shortlinks` | tests auth/admin + grep `getAuth(...,` + tsc |
| 2 | `fix(portal): proteger Hermes settings con contexto de portal` | `growth-os/hermes/settings/{page,actions}.tsx/ts`, split client component | test unitario acción sin sesión = denegado; tsc |
| 3 | `fix(api): eliminar ramas de autenticación por wallet sin verificar` | `control-plane/overview`, `growth/email`, `portal/session`, `internal/onboarding/provision`, `hermes/chat` | tests rutas + tsc |
| 4 | `fix(integrations): separar permisos pk/sk y endurecer guard/webhooks/intake` | `lib/integrations/{guard,auth,webhook-processor}.ts`, `developers.service.ts`, `dev/bootstrap`, `dev/keys/activate-live`, `dev/webhooks/config`, `webhooks/test`, intake, settings POST, tests | tests dev/events/webhooks/intake |
| 5 | `fix(hermes): autenticar tool gateway, kernel, analytics y sanear health` | `api/hermes/tools/execute`, `api/v1/hermes/tenant/[tenantId]/kernel/*`, `analytics`, `health`, `commerce/propose`, `ask`, tests | tests health/firewall + probes curl locales |
| 6 | `fix(auth): ligar nonce SIWE a wallet y endurecer dominio` | `api/auth/login/route.ts` | test unitario o script de verificación de challenge/allowlist |
| 7 | `fix(hermes): fail-closed webhook de canales legacy` | `api/v1/hermes/webhook/[channel]/route.ts` | test 401/503 sin secreto |
| 8 | `fix(portal): resolver único de sesión con colaboradores y permisos growth` | `canonical-resolver.ts`, refactor `resolveTenant` hermes routes, `require-growth-permission.ts`, `growth/pipeline` POST | tests `portal-multiuser`, canonical resolver, growth |
| 9 | `fix(knowledge): aplicar techo de clasificación y estados en API de portal` | `knowledge/service.ts`, `api/v1/hermes/knowledge` | test knowledge service/route |
| 10 | `fix(developer): unificar llaves, Developer Hub y docs` | `developers.service.ts`, `growth developer page/client`, `developers/docs`, portal settings/identity actions, webhook secret envelope | tests dev + tsc |
| 11 | `fix(growth): grants baseline por plan y resultados honestos` | `capability-grant-service.ts`/`tenant-provisioning.ts`, `audience/channels/actions.ts`, overview/growth fallbacks, kernel metrics | tests + tsc |
| 12 | `perf(portal): cache de contexto, IP real y limpieza de middleware/CORS/capability cache` | `resolve-portal-context.ts`, `dash-api/utils.ts`, `middleware.ts`, `capability-registry.service.ts` | tsc + tests portal/middleware si existen |
| 13 | `feat(vigia): checks de seguridad, funcionamiento y eficiencia` | Mac Mini `~/vigia/vigia.py` (backup previo), doc en repo | `/api/status` con checks nuevos OK; probar detección con endpoint real |
| 14 | `docs: evidencia de ejecución y rollback` | doc cierre | suite + tsc + build local (sin deploy) |

## 3. Contratos preservados
- FC-001/FC-006: slug y body nunca autoridad; resolver canónico server-side.
- FC-003: Identity → Membership → Capability → Policy → Scope.
- FC-005: `projects.tenantRuntimeConfig` sigue siendo la config canónica; solo se protege su escritura.
- FC-011: sin métricas/estados fabricados.
- FC-013: secretos nunca al cliente ni en claro si se puede cifrar.
- No se cambian DTOs públicos ni tablas; cambios compatibles.

## 4. Rollback
- Tag `checkpoint-pre-portal-fixes-20261224` en `e99ae9e2`.
- Cada commit se puede revertir con `git revert <hash>` sin tocar DB (esta iteración no hace migraciones destructivas).
- En Mac Mini, backup de `vigia.py` antes de editar (`vigia.py.bak-<timestamp>`).

## 5. Vigía — escalamiento propuesto (se ejecuta al final)
Checks nuevos (read-only):
1. `portal_auth_exposure`: GET públicos que deben estar protegidos (`/api/v1/hermes/tenant/1/kernel/overview`, `/api/v1/hermes/analytics`) deben devolver 401/403; `/api/v1/hermes/health` solo público mínimo (sin claves `components`/`pending`).
2. `portal_auth_matrix`: verifica que rutas sensibles sin credenciales devuelven 401/403 (`/api/v1/hermes/chat`, `/api/v1/hermes/knowledge`, `/api/v1/control-plane/overview`, `/api/v1/growth/email`, `/api/v1/webhooks/test`, `/api/hermes/tools/execute`, `/growth-os/hermes/settings` redirige/no 200 público tras fix).
3. `security_headers`: HSTS, `X-Content-Type-Options`, `X-Frame-Options`/CSP en dash y pandoras; CORS no refleja `localhost` en producción.
4. `db_portal_invariants`: SQL sobre Neon: filas `hermes_knowledge` con clasificación inválida; `PUBLIC` con patrón teléfono; tenants de prueba `cert*`/`tenant_A|B`; `integration_clients` públicas (`pk_%`) con permisos `events:write` activas; `hermes_capability_grants` faltantes para tenants activos; `callback_secret_hash` con prefijo no cifrado (informativo hasta rotación).
5. `portal_latency`: tiempo de respuesta de `/portal/login`, `/developers`, `/api/v1/hermes/health`, `/api/v1/hermes/overview` sin auth (esperado 401 rápido) y `/api/v1/public/...` públicos; warn si > umbral.
6. `hermes_knowledge_security`: conteo de eventos `DISCLOSURE_BLOCKED`/`TOOL_UNAUTHORIZED` por severidad y `webhook_security_events` rechazos (ya existe `webhook_rejections`).
Los checks se añaden con sus intervalos y severidades, reiniciando `com.bullslab.vigia` y verificando `/api/status`.
