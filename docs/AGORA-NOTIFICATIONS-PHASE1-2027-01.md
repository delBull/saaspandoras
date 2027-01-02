# Agora — Notificaciones in-app Fase 1 (2027-01)

**Estado:** `IMPLEMENTED — NOT DEPLOYED` (código y migración listos; sin aplicar a producción ni deploy en esta iteración).
**Objetivo:** bandeja in-app por usuario Core para compras/artefactos, gobernanza, PBOX, seguridad y legal, con preferencias por categoría y push derivado best-effort.

## 1. Fuente de verdad y modelo

- Tabla `user_notifications` (migración `apps/dashboard/drizzle/0158_user_notifications.sql`, schema `packages/db-core/src/schema.ts`):
  - `id`, `user_id` (FK users, cascade), `wallet_address`, `category`, `type`, `title`, `body`, `deep_link`, `data jsonb`, `read_at`, `dedupe_key`, `created_at`.
  - Índices: `(user_id, created_at desc)`, `(user_id, read_at)`, único `(user_id, dedupe_key)`.
- Preferencias persistidas en `users.tags` con prefijo `agora_notif_pref:` (mismo patrón que preferencias de perfil, sin tabla extra):
  - `inApp` y `push` por categoría (`governance`, `marketplace`, `wallet`, `rewards`, `security`, `legal`).
  - `security` y `legal` quedan siempre activas; no se pueden desactivar.
- Servicio: `apps/dashboard/src/lib/agora-notifications/index.ts` (categorías, preferencias, `createNotification`, dedupe, push Expo best-effort, listado/lectura).

## 2. APIs

| Ruta | Método | Uso |
|---|---|---|
| `/api/v1/me/notifications?limit=&cursor=` | GET | Lista paginada + `unreadCount` (sesión verificada) |
| `/api/v1/me/notifications/[id]/read` | PATCH | Marca una notificación propia como leída (UUID validado) |
| `/api/v1/me/notifications/read-all` | POST | Marca todas como leídas |
| `/api/v1/me/notification-preferences` | GET/PATCH | Lee/actualiza preferencias por categoría y canal |

Todas resuelven identidad con `getAuth` + `normalizePboxWallet` + `resolveCoreUser`; nunca confían en wallet del body.

## 3. Eventos cableados

- **Artefacto emitido** (`notifyArtifactMinted`): `confirm-artifact-payment` (checkout USDC) y aprobación admin de compras; incluye dedupe por `txHash`.
- **Reclamo PBOX en cola** (`notifyPboxClaimQueued`): `POST /api/v1/me/pbox/claim`; dedupe por `claimId`.
- **Gobernanza** (cron `/api/cron/governance-notifications`, `CRON_SECRET`/`X_BOOTSTRAP_KEY`, `?dry=1`): lee `proposalCount`/`proposals` del `W2EGovernor` de proyectos con DAO y notifica propuestas/ejecuciones recientes a miembros registrados en `dao_members`; dedupe por `(chainId, governor, proposalId, tipo)`.
  - Añadido a `apps/dashboard/vercel.json` cada 15 minutos.
  - Limitación honesta: destinatarios = miembros en `dao_members` con usuario Core (no todos los holders on-chain si no están registrados en Core).
- **“X adquirió Y”**: no se emite broadcast de comunidad en Fase 1; requiere decisión de consentimiento/opt-in y moderación.

## 4. UI

- **Nativa:** `app/notifications.tsx` (bandeja, no leídas, leer todo, preferencias con switches) + campana con badge en `BrandHeader`; API `src/notifications/api.ts`; ruta en `app/_layout.tsx`.
- **Web:** `/marketplace/notifications` (`AgoraNotificationsClient`) + enlace “Avisos” en `AgoraWebShell`.
- En nativa, deep links de notificación abren equivalentes nativos cuando existe (`/marketplace/daos/...` → `/governance`, `/marketplace/wallet` → `/wallet`, `/listing/...` → ficha); el resto abre la URL Core.

## 5. Migración y verificación

- Migración SQL aditiva creada; **pendiente de aplicar** a Neon prod con `scripts/db/apply-pending-migrations.sh` (requiere `DATABASE_URL`; no ejecutar sin deploy autorizado).
- Tests añadidos:
  - `src/lib/agora-notifications/__tests__/preferences.test.ts`
  - `src/lib/agora-notifications/__tests__/service.test.ts`
  - `src/app/api/v1/me/notifications/__tests__/route.test.ts`
- Verificación ejecutada: `npx vitest run` de esos 3 archivos → 13 tests passed; `npx tsc --noEmit` dashboard → 0 errores.

## 6. Pendientes Fase 1.5 / Fase 2

- Aplicar migración + deploy web y build nativo.
- Probar en dispositivo: badge, apertura, marcar leída, preferencias, push real con APNs/FCM.
- Emitir notificaciones de claim confirmado/fallido (worker de outbox) y broadcast de compra opt-in.
- Push para web/PWA si se decide; hoy push es Expo (iOS/Android).
