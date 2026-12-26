# Auditoría Developer Hub del tenant (dash) — 2026-12-26

Alcance: `/portal/[organizationSlug]/developers` (canónico), `/growth-os/organizations/[slug]/developer`,
`/ecosystem/[slug]/developers`, `/developers`, `/developers/docs`, paquete `DEV_ACCESS`,
entitlement, llaves, webhooks, logs y consumo. Sin tocar el Developer Hub interno de Nexus.

## 1. Paquete existente

`DEV_ACCESS` ya existe en `packages/shared/src/platform/product-registry.ts`:
planes `sandbox` (trial), `starter` ($99/mes), `growth` ($199/mes), `enterprise` (custom);
capacidades `api_access`, `webhooks`, `events_spine`, `leads_ingest`, `commerce_api` (growth+),
`hermes_a2a` (enterprise); conectores `webhook_dispatcher`, `api_keys`, `crypto_gateway` (growth+).

Producción (lectura, 2026-12-26):
- `pandoras`: `DEV_ACCESS` enterprise active.
- `coffree`: `DEV_ACCESS` **pro** active (plan legado).

## 2. Hallazgos confirmados (y corregidos en esta iteración)

| # | Hallazgo | Veredicto |
|---|---|---|
| 1 | `coffree` con `plan='pro'` quedaba bloqueado para llaves live porque los checks sólo aceptaban `starter/growth/enterprise`. `lib/billing/subscription.ts` ya mapeaba `pro→growth`. | Corregido con normalización única (`lib/platform/dev-access.ts`, `dev-access-plan.ts`). |
| 2 | `DeveloperDomainService` no leía entitlement del paquete; cualquier owner/admin emitía `sk_test_` sin DEV_ACCESS instalado y sin separar entitlement de permiso de portal. | Corregido: `developer.api` + entitlement activo; live exige plan comercial activo. |
| 3 | `/portal/[slug]/developers` tenía tabs Webhooks y Conectar con botones decorativos («Add Endpoint», «Vincular Agente Externo») sin handler ni backend portal-scoped. | Corregido: tabs funcionales con Server Actions portal-scoped (config webhook, rotar secreto, ping firmado, logs, consumo). Botones falsos eliminados. |
| 4 | Webhooks no podía configurarse desde sesión de portal (la ruta `/api/v1/dev/webhooks/config` exige wallet) y seleccionaba el primer `integration_clients` activo, que podía ser una llave `pk_`; `/webhooks/test` y el dispatcher autentican con `sk_`. | Corregido: servicio/portal selecciona llaves secretas activas del entorno; ruta legacy filtra `sk_` y `revokedAt is null`; secreto HMAC compartido sellado por `client.id`. |
| 5 | Logs y consumo sólo eran consultables vía API con `sk_` cruda (imposible desde la UI sin guardar el secreto en el navegador). | Corregido: `getLogs`/`getUsage` server-side por `projectId` del contexto autorizado; UI muestra entregas y cuota reales. |
| 6 | Growth OS `/growth-os/.../developer` mostraba una llave secreta ficticia `sk_live_************************` y creaba la llave pública en cada GET. | Corregido: la ruta redirige al hub canónico del portal; el snippet real está en el hub. |
| 7 | `/ecosystem/[slug]/developers` tragaba el error de permisos (`catch → keys=[]`), mostraba «sin llaves» a un viewer y permitía ver el hub sin gate de página. | Corregido: redirige al hub canónico con gate de portal. |
| 8 | `/developers` público llamaba `/api/admin/projects`, `/api/admin/projects/[slug]/keys` y `/api/v1/webhooks/test` con la llave pública (`pk_`), que por contrato responde `FORBIDDEN_KEY_TYPE`; además enlazaba a `/nexus/checkout/new` inexistente y mostraba «API STATUS: OPERATIONAL» estático. | Corregido: landing pública real hacia `/developers/docs` y `/portal/login`, sin APIs admin ni secretos; docs actualizadas a endpoints/contratos reales. |
| 9 | `/api/v1/hermes/settings` POST emitía llaves `sk_` sin verificar DEV_ACCESS ni plan comercial, y permitía pedir `hermes_a2a` sin entitlement. | Corregido: entitlement activo + plan live + filtro de `hermes_a2a` por capability. |
| 10 | Consola admin de Growth `/api/admin/projects/[slug]/keys` no reconocía plan `pro`. | Corregido: `pro` incluido en el entitlement live. |
| 11 | `EndpointsCard` listaba rutas de sesión de portal como si aceptaran API key (`/tenant/{slug}/media-assets`, `/notification-channels`, `/nexus/approvals`) y una ruta `/hermes/media/render` sólo portal; los docs públicos usaban `x-api-key: pk_grow_live_...` para REST. | Corregido: catálogo separado por auth (`sk_`, `pk_`, sesión de portal), capabilities y rutas reales. |

## 3. Funcionalidad implementada

- `src/lib/platform/dev-access.ts` + `dev-access-plan.ts`: resolución canónica del entitlement
  DEV_ACCESS (estado, plan normalizado `pro→growth`, `canUseSandbox`, `canUseLive`, capabilities y
  conectores).
- `src/lib/platform/developers.service.ts`: servicio de dominio tenant-scoped:
  - `getEntitlement`, `activateSandbox` (plan sandbox/trial gratis, sólo owner con `settings.write`),
  - `getKeys` (públicas/secretas/legacy, sin secretos crudos), `ensurePublicKey`, `generateKey`
    (validación de nombre, límite 12 llaves secretas activas por entorno, herencia de webhook,
    transición a producción al emitir primera `sk_live_`),
  - `activateProduction` (plan live requerido, `isSimulationMode=false`, llaves `sk_live_`/`pk_live_`),
  - `revokeKey` (scoped a `projectId` del contexto),
  - `getWebhookConfig`, `configureWebhook` (Anti-SSRF, HTTPS en producción, secreto `whsec_` cifrado
    con `sealWebhookSecret` por `client.id`), `testWebhook` (ping firmado con `@pandoras/core-webhooks`),
  - `getLogs` / `getUsage` reales por proyecto/entorno activo.
- `src/app/portal/[organizationSlug]/developers/`: página SSR + cliente bilingüe ES/EN con estados
  honestos (sin entitlement, errores por sección, sin llave secreta), modal bloqueante de secreto de
  un solo uso, copiar snippet público, revocar, configurar/rotar webhook, ping, logs y cuota.
- `src/app/portal/[organizationSlug]/developers/actions.ts`: Server Actions con
  `resolvePortalContext` (sesión/colisión verificada) y re-validación en servicio.
- Rutas históricas Growth/Ecosystem redirigen al hub canónico.
- `/developers` y `/developers/docs` reescritos con contenido veraz.
- Gate de entitlement en `/api/v1/hermes/settings` POST.

## 4. Lo que NO se hizo / pendiente explícito

- **Compra self-serve de plan comercial (IMPLEMENTADO):** el owner solicita Starter/Growth desde el
  Developer Hub; se guarda `installed_products.config.pendingPlan` (sin activar el plan), la
  facturación mensual (`lib/billing/subscription.ts`) factura el plan destino y el checkout
  on-chain existente del portal cobra 30 días; al verificar el pago, `markSubscriptionPaid` ejecuta
  `applyPendingProductPlan` y activa plan/capabilities. No hay prorrateo; Enterprise se pacta.
- **A2A de agentes para tenants (IMPLEMENTADO):** panel self-serve en Developer Hub (Enterprise)
  sobre `hermes_agents` + `a2a_agent_limits` + `createAgent` de hermes-core. El owner auto-aprueba
  (`settings.write`), alcance por `canonicalOrgId` del proyecto (slug, convención existente), wallet
  EIP-191 obligatoria, secreto HMAC mostrado una sola vez, rotación y revocación con scope de tenant,
  máximo 3 agentes activos / 90 días / 120 req·h / 1000 req·d. Capacidades: catálogo operativo del
  tenant (status, knowledge.query, contacts.read, deals.read, artifact.share/request, escalation,
  agenda.meeting.create, tasks.read/write, community.publish_post, deals.create, dealPods.create);
  se excluye la elevada `hermes.knowledge.grant`. No se crean agentes internos de Nexus.
- **Canales sociales del tenant — Fase B inicial (IMPLEMENTADO):** pestaña Canales en Developer Hub
  sobre `tenant_social_integrations` + `channelVaultAdapter` (AES-256-GCM con AAD del tenant):
  lista sanitizada, conexión de Telegram (getMe), Instagram (Graph API/Instagram API) y Newsletter
  (API key), revocación con destrucción criptográfica; secretos nunca vuelven al navegador.
  **Fase C implementada en `3efa75f9`:** rotación atómica con estado `NEEDS_REAUTH`,
  verificación de newsletter contra Resend antes de guardar, verificación manual + cron
  `/api/cron/channel-health`, y error explícito `NEEDS_REAUTH` en publisher/webhook de
  Instagram. Sigue pendiente X (OAuth/scopes) y SMTP directo (el publisher habla Resend).
  La fila legada `tsi_snarai_instagram` se migra al vault rotando desde el Hub con el token
  vigente. **Voz:** se queda como está (Whisper); no se abre superficie de voz ElevenLabs.
- **`/api/v1/hermes/settings` GET/DELETE** siguen existiendo por compatibilidad; POST está gateado
  por entitlement. Las tabs de API keys en Settings/Identity ya no emiten/revocan llaves: muestran
  un enlace al hub canónico `/portal/<slug>/developers`.
- **Iteración 2 aplicada:** `POST /api/v1/dev/webhooks/config` legacy ahora exige DEV_ACCESS activo
  (y plan live en producción); las Server Actions del hub tienen rate-limit fail-closed
  (`checkRateLimit` por organización/acción); la configuración de webhook sobre múltiples llaves
  usa transacción atómica.
- No se tocó la lógica de Nexus ni contratos de auth/pagos.

## 5. Validación

- `bunx vitest run` (dev-access + developers-service + dev routes + webhooks config + launches) → 8 files / 44 tests passed.
- `bunx tsc --noEmit` (`apps/dashboard`) → 26 errores preexistentes; 0 en archivos tocados.
- `vercel build --prod` → Build completed successfully (12/12 tasks, 2m32s) en la revisión pre-deploy.
- Smoke autenticado local (Next dev + Postgres staging local, tenant `agent-test-my2gszzk`):
  `/portal/agent-test-my2gszzk/developers` HTTP 200, sin errores de página; generación de llave
  `Smoke DevHub` por UI con modal de secreto de un solo uso, listado actualizado, tab Webhooks y
  tab Logs/consumo con datos reales (Enterprise, 0/∞ eventos, rate limit 0/5000). Llave de prueba
  eliminada de la DB local y entorno restaurado.

## 6. Revisión pre-deploy (auditoría de seguridad, eficiencia y funcionamiento)

Hallazgos adicionales de la revisión del diff y correcciones aplicadas antes de deploy:

| Área | Hallazgo | Corrección |
|---|---|---|
| Seguridad / side effects | `getHubData()` creaba una `pk_` en cada GET (write-on-GET y potencial carrera de llaves públicas duplicadas). | `getPublicKeyInfo()` sólo lee; la llave pública se crea con acción explícita `ensurePublicKeyAction` y botón en UI. |
| Seguridad / autoridad | La transición simulación→producción (y emitir la primera `sk_live_`) podía hacerla un `admin` de portal sin ser owner. | `activateProduction` y la primera llave live en simulación exigen `settings.write` (owner). En proyecto ya live, `developer.api` puede crear llaves adicionales. |
| Seguridad / entitlement | `/api/v1/dev/keys/rotate` y `POST /api/admin/projects/[slug]/keys` emitían/rotaban llaves sin entitlement DEV_ACCESS (bypass de paquete). | Ambos exigen DEV_ACCESS activo; admin keys exige plan live en producción. Tests actualizados. |
| Seguridad / secretos | Si fallaba la herencia del secreto HMAC al crear una llave nueva, el insert ya se había hecho y se perdía el raw secret sin devolverlo. | La herencia es no-fatal con log; la llave nueva siempre devuelve su secreto una vez. |
| Auditoría | El hub no registraba eventos de ciclo de vida de credenciales. | `SecurityAuditLogger` best-effort en alta de llave pública/secreta, activación live, revoke y configuración/rotación de webhook (sin secretos en metadata). |
| Funcionalidad | Tenant con DEV_ACCESS `suspended`/`churned` veía botón «Activar sandbox» que no hacía nada. | UI muestra estado y pide reactivación; sólo ofrece sandbox si el paquete no está instalado. |
| Eficiencia | Cada sección del hub resolvía de nuevo proyecto + entitlement y las cargas eran secuenciales (~14 queries). | Caché por instancia de servicio (proyecto/entitlement) con invalidación tras mutaciones + `Promise.allSettled` para las secciones independientes. |
| Tests | Seguridad del servicio sin cobertura directa. | `developers-service.test.ts`: 5 pruebas de permiso, PAYMENT_REQUIRED, owner-only en live, activateProduction y revoke inválido. |

Riesgos residuales aceptados (documentados, no bloquean deploy):
- `generateKey` inserta la llave y luego hereda webhook en pasos separados; si falla la herencia se registra y la llave sigue siendo válida (el tenant reconfigura webhook). `configureWebhook` ya es transaccional.
- `/api/v1/hermes/settings` GET/DELETE legacy conserva contrato; sus tabs UI ya no emiten llaves.
- El checkout self-serve Starter/Growth está implementado sobre `pendingPlan` + facturación
  existente; A2A de tenants y la primera fase de canales sociales también. Quedan pendientes de
  canales: rotación atómica/NEEDS_REAUTH, verificación de newsletter y X OAuth; voz no se toca.
- `pk_live_` legadas con permisos `["read","deploy"]` (S'Narai) o `["deploy","read"]` (test-client) siguen en DB; `integrationGuard` rechaza toda `pk_` en rutas server-side, pero conviene degradar permisos en próxima limpieza.
