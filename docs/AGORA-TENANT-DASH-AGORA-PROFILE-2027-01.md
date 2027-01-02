# Agora — Perfil público del tenant desde dash + readiness (2027-01)

**Estado:** `IMPLEMENTED — NOT DEPLOYED` (código listo; migraciones no aplicadas y scripts en dry-run por defecto).
**Decisión:** Agora queda 100% para clientes finales. El tenant configura su ficha pública desde su dash (`/portal/<organizationSlug>/agora`). La gestión de llaves/canales sigue en `/portal/<slug>/developers` (Developer Hub).

## 1. Qué se implementó

### Portal del tenant (`dash.pandoras.finance`)
- Nueva página `/portal/[organizationSlug]/agora`:
  - Edita identidad pública: título, tagline, descripción, categoría, logo, portada, capturas, plataformas.
  - Edita enlaces: web, Discord, X, Telegram, Instagram, YouTube, LinkedIn, App Store, Google Play, deep link.
  - Edita oferta/acceso: CTA label/mode, tipo de oferta (`access`/`membership`), modelo de acceso (`free`/`license`/`gated`/`premium`), precio público USD (aprobado por el tenant).
  - Guarda en `projects` + `marketplace_listings` (transacción); conserva `status`, `featured`, `approved_by` y badges de verificación (no los puede falsificar el tenant). Incrementa `version`.
  - Añade automáticamente el host de la web oficial a `projects.allowed_domains` para que el catálogo acepte el enlace.
- Permisos nuevos: `agora.profile.read` (todos los roles) y `agora.profile.write` (owner/admin/operator). Viewer sólo lectura.
- Navegación: el ítem “Agora” del sidebar del portal ahora lleva a “Perfil Agora” (`/agora`); el enlace a la ficha pública queda dentro de la página.

### Readiness Agora (opcional, sincronizado con el hub global)
- `computeAgoraReadiness()` en `apps/dashboard/src/lib/agora/tenant-profile.ts`:
  - **Perfil Agora (80%)**: identidad, logo/portada, web, enlace de acceso, Discord/comunidad, redes sociales, capturas, oferta/acceso listos (sin “Próximamente”), plataformas.
  - **Readiness global del hub (20%)**: `setupProgressService.getEcosystemSetupState(slug)` (módulos Hermes/Growth/RWA y su avance real).
  - `combinedPercentage = 80% Agora + 20% global`; `isReady = agora >= 80 && global >= 50`.
  - **Nunca bloquea guardar**; es informativo e incentiva completar la ficha.
- La UI muestra porcentaje combinado, barras separadas Agora/Hub global, checklist con pesos y módulos del hub.

### Enlaces sociales y Discord en el contrato público
- `MarketplaceListingLinks` (shared) y `normalizeLinks` ahora aceptan `discord`, `x`, `telegram`, `instagram`, `youtube`, `linkedin` con validación HTTPS + host allowlist por red.
- La ficha web y la app nativa muestran “Comunidad y redes” (Discord primero) incluso en fichas “Próximamente”.
- El DAO web muestra botón “Discusiones en Discord” si el proyecto tiene `discord_url`; la app móvil muestra Discord en la ficha y en el modal de gobernanza (comunidad Pandora's).
- Registro `DISCORD_TENANTS` ampliado a `forge-os`, `rabbitty`, `ark` (además de `snarai`), con lookup runtime de projectId. La invitación por defecto es `NEXT_PUBLIC_PANDORAS_DISCORD_URL` o `https://discord.gg/mAhnd7pXZW`.

## 2. Tenant enablement en dash (Hermes, Growth, RWA, Developer Hub)

Script nuevo `scripts/enable-agora-tenants.mjs` (idempotente, **dry-run por defecto**):

```bash
# Simular (no escribe)
node --env-file=apps/dashboard/.env.production scripts/enable-agora-tenants.mjs

# Aplicar (requiere autorización de deploy)
node --env-file=apps/dashboard/.env.production scripts/enable-agora-tenants.mjs --apply \
  --emails='{"forge-os":"owner@dominio","rabbitty":"owner@dominio","ark":"owner@dominio"}'
```

Qué hace por tenant (`forge-os`, `rabbitty`, `ark`, `snarai`):
- `installed_products` upsert con `plan=enterprise`, `status=active`, capabilities/connectors liberados:
  - `HERMES` (knowledge, runtime, analytics, voice, multiagent, todos los conectores)
  - `GROWTH_OS` (growth, audience, content, analytics, multiagent, conectores)
  - `TOKENIZATION` (blockchain, dao, marketplace, cross_chain, conectores)
  - `DEV_ACCESS` (api_access, webhooks, events_spine, leads_ingest, commerce_api, hermes_a2a; conector api_keys)
  - `MEDIA_CO` (content, distribution, analytics)
- `projects.tenant_type='PRODUCTION'`, `is_simulation_mode=false`.
- `projects.discord_url` y `marketplace_listings.links` con web + Discord comunitario; S'Narai añade Instagram `@snaraibucerias` y Telegram `t.me/snaraiassit_bot` (URLs verificadas en docs del repo). El CTA “Próximamente” no se cambia en teasers.
- `--emails` opcional rellena `config.email` / `runtime_manifest.context.adminEmail` para que el login mágico del portal pueda resolver al owner del tenant.

**Developer Hub keys:** una vez activo `DEV_ACCESS` (enterprise), el owner entra a `/portal/<slug>/developers` y genera sus llaves `pk_/sk_` de staging/producción; el secreto se muestra una sola vez y nunca se imprime en scripts. No se generan llaves por script para no saltarse la autoridad del portal.

## 3. Cómo entra un tenant a configurar su perfil

1. Operador Pandora's/admin o wallet autorizada accede a `/portal/<slug>/agora` (o el tenant recibe magic link si su email está configurado).
2. Completa ficha y guarda; ve su readiness y su ficha pública en `/marketplace/<slug>`.
3. Si necesita API keys, va a `/portal/<slug>/developers`.
4. Precios a usuarios finales: los aprueba el tenant desde `/portal/<slug>/agora` (precio público). Asignaciones de productos/canales de Pandora's a tenants: se aprueban en admin/Nexus (no en el dash del tenant).

## 4. Pendientes operativos (no ejecutados en esta iteración)

- Aplicar `scripts/enable-agora-tenants.mjs --apply` a producción (requiere deploy autorizado) y definir emails/wallets de owner de cada tenant.
- Aplicar migración `0158_user_notifications.sql` (notificaciones Fase 1) y deploy web/nativo.
- Sembrar S'Narai desde `enable-agora-tenants.mjs --apply` para dejar `discord_url`, Instagram y Telegram en DB.
- Probar en navegador el portal de cada tenant (sesión admin/wallet o magic link) y generar sus primeras llaves DEV_ACCESS.
- Los teasers ya están publicados en producción (Forge OS, Rabbitty, Ark) y seguirán como “Próximamente” hasta liberar acceso/membresía real.
