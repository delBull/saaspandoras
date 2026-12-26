# Plan · Agent testers para Pandora's en staging gratuito

Fecha: 2026-12-24. Estado: **plan y template listos, nada ejecutado todavía**.

## 1. Decisión técnica

- **Herramienta principal:** [`pierridotite/web-agent-testers`](https://github.com/pierridotite/web-agent-testers) (MIT).
  - Personas desktop y teléfono (Chrome, WebKit/Safari, Firefox), `wat` CLI, reportes con capturas, chequeos medidos de accesibilidad y compilación de caminos a **Playwright tests** que se replayan sin modelo.
  - Corre local; no requiere servidor ni API de pago aparte si lo opera el agente/OpenCode actual. Node local `v24.3.0` cumple el requisito `>=22.18`.
  - `wat setup` descarga Playwright 1.63 y navegadores a `~/.web-agent-testers` / caché de Playwright (gratuito, ocupa espacio en disco).
- **Herramienta complementaria:** [`pierridotite/mobile-agent-testers`](https://github.com/pierridotite/mobile-agent-testers) (MIT) solo para su **modo web** (`web_personas` + `web_url`) en GitHub Actions sobre navegadores de teléfono.
  - No aplica su modo nativo porque los portales de Pandora's son web.
  - Gratuito únicamente si el repo template es público y los minutos de Actions son de repo público; en repo privado los minutos macOS cuentan x10.
  - Necesita una URL de staging públicamente alcanzable; se puede evaluar después con túnel temporal gratuito (`cloudflared`) o un staging remoto.
- **No ejecutado aún:** no se instaló Playwright, no se levantó staging, no se creó tenant, no se corrió ningún tester.

## 2. Revisión de staging y costos (sólo lectura, sin cambios)

### Railway
- `railway` 5.90.8 instalado; sesión actual: `donaldmatute8@gmail.com`.
- `railway list` muestra 7 proyectos (`ark-platform`, `rabbitty-audit`, `sofia-control-plane`, `bioguard`, `Panroa's Media Co`, `Rabbitty-Oracle`, `FiscoMind`). **No aparecen `pandoras-production` ni `pandoras-staging`** en esta sesión.
- El repo no tiene proyecto Railway vinculado (`railway status`: "No linked project found"); solo existe `nixpacks.toml`.
- `docs/RAILWAY-SERVICIOS.md` documenta que `pandoras-staging` existía con `saaspandoras`, `deployer`, `bullslab-webhooks`, Postgres/Redis y dos servicios fallidos; no es verificable desde esta cuenta y Railway cobra por uso (el doc de optimización muestra ~$1.81/día en producción el 19 nov 2026).
- **Conclusión:** Railway staging **no está disponible de forma gratuita ni verificable con la sesión actual**. Para usar Railway haría falta que el usuario cambie a la cuenta/team dueña de `pandoras-staging` (o dé acceso) y aceptar el costo de uso. Se deja fuera de la ruta gratuita inicial.

### Base de datos staging existente
- `apps/dashboard/.env.staging` apunta a un Neon **distinto de producción**:
  - staging: `ep-red-mud-amivnhxo-pooler.c-5.us-east-1.aws.neon.tech`
  - producción: `ep-floral-tooth-av6lvxqv-pooler.c-11.us-east-1.aws.neon.tech`
- Pero el esquema de staging está **muy desactualizado**: 179 tablas públicas, 27 migraciones, faltan `content_publications`, `content_calendar_items`, `seo_visibility_snapshots`, `tenant_subscriptions`, `hermes_portal_activity`, `facebook_posts`, `x_posts`, `content_settings`, `hermes_credit_deposits`; `installed_products` tiene 0 filas; solo 3 proyectos antiguos. No sirve tal cual para los portales actuales.

### Vercel Preview
- Existe un entorno Preview con variables `(staging)` (`DATABASE_URL`, `JWT_SECRET`, `NEXT_PUBLIC_APP_URL`, etc.), pero Preview también comparte varias llaves de producción (p. ej. `RESEND_API_KEY`) y no está claro el aislamiento por rama. **No se usará sin separar secretos**, porque un tester podría disparar correos reales o efectos laterales.

### Ruta gratuita recomendada: staging local aislado
- El Mac tiene Postgres local instalado (`/opt/homebrew/bin/initdb`, `postgres`, `pg_ctl`, `psql`; versiones 14–18). Docker no está corriendo.
- `apps/dashboard/drizzle.config.ts` apunta a `packages/db-core/src/schema.ts`; `drizzle-kit push` puede crear el esquema completo en un cluster temporal local.
- Plan:
  1. Cluster Postgres temporal en carpeta temp (`initdb` + `pg_ctl -o "-p 55432"`), sin tocar Neon ni Railway.
  2. Aplicar esquema con `drizzle-kit push` contra ese Postgres local.
  3. Sembrar un tenant temporal (`agent-test-<timestamp>`) con `HERMES` + `GROWTH_OS` + `TOKENIZATION`/Dev Access, roles owner/admin/viewer y datos mínimos; nada de datos reales.
  4. Levantar el dashboard en local con env local (DB local, `PORTAL_JWT_SECRET` local, sin credenciales de producción). En `next dev`, el endpoint de magic-link devuelve `magicLink` en desarrollo; el tester puede entrar con el enlace mostrado sin enviar correo. Se puede preferir seed directo de token/`portal_token` y/o helper local de login.
  5. Correr `web-agent-testers` contra `http://localhost:<puerto>` con `block_hosts` para analytics/externos y briefs acotados (sin pagos, mainnet, correos, canales, destrucción de datos).
  6. Al terminar: detener Next/Postgres y borrar cluster/temp; si se usara un Neon staging migrado, limpiar tenant por slug/UUID igual que el smoke E2E.

## 3. Cobertura propuesta

| Portal | Rutas / flujos | Personas y foco |
|---|---|---|
| Hermes | `/portal/[slug]/overview`, `knowledge`, `policies`, `audience/journeys`, `audience/channels`, `conversations`, `settings`, `settings/whitelabel`, `developers`, `calendar`, `activity`, `addons`, `billing`, `colaboradores`, etc. | Owner real; viewer intenta escribir; estados vacíos/con datos; responsive, dark, teclado, 200 %, contraste |
| Growth | `/growth-os/organizations/[slug]/pipeline`, `email`, `approvals`, `finance`, `governance`, `growth/*`, `missions`, `nft-lab`, `smav`, `developer`, `activity` | Flujos de lectura/escritura segura en tenant de prueba; sin pagos, NFT mainnet ni correos reales |
| RWA | `/ecosystem/[slug]`, `/ecosystem/[slug]/capital`, `/ecosystem/[slug]/developers`, `/portal/[slug]/ecosystem` | Navegación, dashboard founder, estados vacíos; sin firmar wallet, deployar contratos ni operar fondos |
| Developer Hub | `/portal/[slug]/developers`, `/ecosystem/[slug]/developers`, `/growth-os/organizations/[slug]/developer`, `/developers`, `/developers/docs` | Alta/listado/revocación de API keys de prueba; docs, permisos, UX de credenciales |
| Otros proyectos Pandora's | Plantilla genérica con `{{PROJECT_NAME}}`, `{{BASE_URL}}`, `{{TENANT_SLUG}}`, rutas parametrizables | Reutilizable para futuros proyectos/tenants; briefs y configuración por proyecto |

## 4. Fases de ejecución (cuando se apruebe)

1. **Fase 0 — preparación (gratis):** instalar `web-agent-testers` en `~/.web-agent-testers` (Playwright + Chromium/WebKit/Firefox); no toca el repo ni producción.
2. **Fase 1 — staging local:** Postgres temporal + esquema + tenant de prueba + app local + login local; verificación de que no hay conexiones a prod (revisar env).
3. **Fase 2 — piloto web-agent-testers:** 3 personas (`nadia` desktop Chrome, `ines` Firefox español, `tom` iPhone SE o `arjun` Android alto contraste) sobre Hermes, Growth, RWA y Developer Hub; leer reportes, triage manual, corregir bugs reales.
4. **Fase 3 — Playwright tests:** compilar caminos (`wat save`) y replay local con `@playwright/test`; opcionalmente workflow de replay en CI contra preview.
5. **Fase 4 — matriz móvil opcional (gratis con repo público):** crear repo público desde `mobile-agent-testers`, correr solo `web_personas` contra URL de staging pública (túnel temporal o preview aislado); no usar secretos de producción.
6. **Cierre:** limpiar DB/cluster local, archivos temporales, sign-ins (`web-agent-testers/signin/`) y cualquier tenant/API key de prueba.

## 5. Salvaguardas

- Sólo staging local o DB staging aislada; **cero conexiones a `DATABASE_URL` de producción** en el proceso de testers.
- No copiar secretos de producción al entorno local; usar secretos locales de prueba y `block_hosts` (`app.posthog.com`, `graph.facebook.com`, `api.resend.com`, `api.telegram.org`, `wa.me`, dominios de pago/onchain, etc.).
- Briefs prohíben pagos, deploys, firmas wallet, envíos reales, borrado de datos y cambios de credenciales reales.
- Las cuentas de prueba viven en `accounts.json` solo con nombres de variables de entorno; `wat` no imprime valores y oculta secretos en capturas. `signin/` queda fuera de git.
- Los agentes no son deterministas ni bloqueantes; los hallazgos se revisan a mano y solo los Playwright tests verificados pasan a CI.

## 6. Decisiones pendientes para ejecutar

1. ¿Apruebas el **staging local gratuito en este Mac** (Postgres temporal + Next local) como entorno de pruebas, sin Railway ni Vercel?
2. ¿Autorizas instalar `web-agent-testers` + Playwright/browsers (~cientos de MB, gratis) y correr el piloto con el agente actual sin contratar Claude Code/API de pago?
3. Si se quiere Railway staging además: hay que iniciar sesión en la cuenta/team dueña de `pandoras-staging` (la sesión actual no lo ve) y confirmar que se acepta el costo por uso de Railway.
4. ¿Mantengo el template en `docs/agent-testers-template/` y lo commiteo localmente (sin push/deploy) para revisarlo?

## 7. Estado

- Plan y template creados en el repo, sin ejecutar tests ni tocar producción/Railway/staging remoto.
- Pendiente de aprobación para pasar a Fase 1.


## 8. Ejecución local realizada (hasta el paso de Railway)

- **Postgres local temporal:** cluster en `/private/var/folders/.../opencode/pandoras-agent-pg` (puerto 55432), 255 tablas creadas con Drizzle.
  - Hallazgo: `drizzle-kit push` falla por nombres duplicados `nexus_collaborators_email_unique` / `nexus_collaborators_token_unique` (columna `.unique()` + uniqueIndex explícito). Se resolvió localmente con una copia temporal del schema sin los índices duplicados; no se modificó el repo.
  - Hallazgo: `portal_magic_link_limits` no está en el schema Drizzle; se aplicó `0132_magic_link_limit.sql` en local.
- **Tenant temporal local:** `agent-test-my2gszzk` (projectId 1, org `fefe0de1-641a-4bb1-8339-5948edf296fe`), productos `HERMES`, `GROWTH_OS`, `TOKENIZATION` + `DEV_ACCESS`, roles owner/admin/viewer. Solo DB local.
- **App local:** Next dev en puerto 3210 (3100 estaba ocupado), con env sanitizado (sin secretos de producción, DB local, sin Resend). El flujo dev de magic-link devolvió `magicLink` y permitió iniciar sesión sin correo.
  - Hallazgo bloqueante de dev: `next dev` falla por conflicto de rutas dinámicas `api/v1/tenant/[tenantId]` vs `[tenantSlug]`. Se movió temporalmente el webhook para el piloto y se restauró; no se corrigió en código.
  - Páginas verificadas 200 en local: Hermes overview/knowledge/policies/audience-journeys/developers/settings/colaboradores, Growth overview/pipeline/developer/email/approvals, RWA ecosystem/capital/developers, `/developers`, `/developers/docs` (algunas con primera compilación lenta).
- **web-agent-testers instalado:** Playwright 1.63 + Chromium/WebKit/Firefox en `~/.web-agent-testers` y caché de Playwright; `wat setup --check` OK.
- **Piloto `nadia` (Desktop Chrome):** login local con magic-link, navegación a Hermes knowledge/developers, Growth pipeline y RWA capital; capturas y hallazgos:
  - Hidratación fallida en `/portal/:slug/developers` (page error de React hydration mismatch).
  - Botones de tabs de Developer Hub con target <24 px (81x20, 93x20, 147x20 en desktop); en móvil login también targets pequeños y campo de email solo con placeholder (sin label accesible).
  - Overlay “Gamification Debugger” visible en dev.
- **Piloto móvil:** `tom` (iPhone SE/WebKit) no pudo cargar la app local por CSP `upgrade-insecure-requests` que fuerza HTTPS en `http://localhost:3210` y rompe assets; `arjun` (Galaxy Chromium) quedó esperando hidratación por lentitud del dev server. Se detuvieron sesiones y servidor.
- **No se tocó producción, Railway, Vercel ni Neon.** La DB local quedó detenida; el siguiente paso es Railway con la cuenta/team correcta.

## 9. Validación local de fixes Hermes (2026-12-25)

- Rama local `main`, commits `4cdf766b` y `d4bd8619` (sin push ni deploy).
- Staging local reutilizado: Postgres temporal en `127.0.0.1:55432` (`pandoras-agent-pg`), DB `pandoras_agent`, tenant `agent-test-my2gszzk`; app Next local en `http://localhost:3210` con env sanitizado y sin secretos de producción.
- Corrección local de DB: se aplicaron `apps/dashboard/drizzle/0127_content_calendar.sql` y `0128_content_calendar_publish.sql` en la DB temporal porque faltaba `content_calendar_items` (el resto del esquema ya estaba).
- Smoke local autenticado con magic-link dev: **19/19 páginas 200** en Hermes portal (overview, knowledge, policies, developers, settings, colaboradores, calendar, activity, addons, billing), Growth OS (pipeline, developer, email, approvals), RWA/ecosystem (root, capital, developers) y `/developers`, `/developers/docs`.
- Validación Hermes con DB local: `InterlocutorResolver` con `tenantSlug=agent-test-my2gszzk` y teléfono del fundador devolvió `TENANT_OWNER` (`isTenantOwner=true`, `isPlatformBoss=false`, sin `governance.admin` ni `platform.decrees`); `CognitiveContextAdapter` marcó `isPlatformTenant=false` y aplicó restricciones `TENANT CHANNEL SCOPE` / `TENANT OWNER SCOPE`; `HermesPromptBuilder` no inyectó directiva suprema ni plano ejecutivo; `OperationalClaimGate` bloqueó la respuesta operativa fabricada y permitió la negativa honesta.
- Tests: `snarai-whatsapp-tenant-scope.test.ts`, `snarai-transparency.test.ts`, `clearance-failclose.test.ts` → **31/31 passed**; suite previa de Hermes (43/43) y dashboard WhatsApp (9/9) en verde.
- El servidor local y Postgres se detuvieron y los archivos `.env`/`.env.local` y la ruta temporal `[tenantSlug]` se restauraron. Sin cambios en producción, Railway, Vercel ni Neon.
