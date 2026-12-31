# Agora · Identidad nativa-first y separación de DBs (Telegram como canal de soporte)

**Fecha:** 31 dic 2026.
**Objetivo:** cuando la app nativa (Expo) sea la entrada principal, que funcione sin Telegram, sin duplicar usuarios y manteniendo Telegram/TMA como canal de soporte opcional.
**Estado actual:** diagnóstico + diseño objetivo (`SPECIFICATION`); la base ya existe (Core/Edge separados + link Telegram↔Core).

---

## 1. Topología actual (evidencia)

| Sistema | DB | Tablas de identidad | Rol |
|---|---|---|---|
| **Core** (`saaspandoras/apps/dashboard`, Vercel) | Neon Postgres (`neondb`) | `users` (`id`, `walletAddress` único, `telegram_id` único), `user_identities` (`provider`, `provider_id`), `telegram_bindings`, `portal_passkey_links` | Identidad canónica de plataforma, marketplace, Growth CRM, ledger PBOX, claims, contenido, tenants. |
| **Edge** (`pandoras-edge-api`, Railway) | Railway Postgres (`railway`, `postgres.railway.internal`) — **NO compartida con Core** | `users` legacy local, `telegram_users` (`telegramId` único, `linkedCoreUserId`), `user_balances` (wallet única), `telegram_sessions`, `pbox_balance` legacy | Adaptador Telegram/TMA: sesión Telegram, gamificación/misiones/actividad, cache de protocolos; PBOX ahora delega a Core. |

**Conclusión:** hoy **no hay DB compartida** entre Core y Edge. No existe riesgo de filas duplicadas entre ambas DBs; el riesgo sería de *identidad lógica* (dos cuentas para la misma persona) si el link no se conserva. En Core: 71 usuarios, 1 con `telegram_id`, 0 duplicados (31 dic 2026); índices únicos en `users.telegram_id`, `users.walletAddress`, `telegram_users.telegramId` y `user_balances.address`.

### Flujo actual de vinculación Telegram ↔ Core
1. TMA pide `GET /auth/link-challenge` a Edge → token de un solo uso (10 min).
2. Usuario abre Core; `validateTelegramLinkAction` (Core) envía `POST /auth/validate-link-internal` a Edge con `linkToken` + `coreUserId: walletAddress`.
3. Edge valida challenge atómico: resuelve wallet local (o crea `User` local + wallet); guarda `telegram_users.linkedCoreUserId = userId local`; devuelve `telegramId`.
4. Core actualiza `users.telegram_id` por `walletAddress` (sincronización por HTTP).
5. Fix 31 dic: al migrar un `User` legacy de Edge a `TelegramUser` se conserva `linkedCoreUserId: legacyUser.id` para no duplicar la identidad local.

**Riesgos residuales (documentados):**
- `validateTelegramLinkAction` en Core loguea warning si el `UPDATE users` falla (p. ej. `telegram_id` ya pertenece a otro usuario) pero responde `success: true`; el `UNIQUE` evita duplicados, pero Edge y Core podrían quedar desincronizados en silencio.
- El arranque de Edge registra `TelegramService: 401 Unauthorized` al setear comandos del bot (posible `TELEGRAM_BOT_TOKEN` desactualizado). No afecta la API de salud ni el claim Core, sí notificaciones Telegram.
- `linkedCoreUserId` en Edge guarda realmente el `User.id` local de Edge (histórico), no el id de Core; funciona internamente pero el nombre es engañoso y complica el desacople.

---

## 2. Diseño objetivo: nativo primero, Telegram como adaptador

```text
App nativa (Expo) / Agora web
        │  passkey · email · Apple · Google (wallet opcional)
        ▼
Core · Identidad canónica (Neon)
  users(canonical_id)
  user_identities(provider, provider_id)  ← único por (provider, provider_id)
  wallet links (opcional, passkey/embedded o WalletConnect)
        ▲
        │  link explícito de canal (token un solo uso, firmado, TTL)
        │
Edge (Telegram adapter, Railway DB propia)
  telegram_users(telegramId único) ──► identity_link(core_user_id)
  sesiones Telegram, gamificación/misiones/actividad, cache protocolos
        ▲
        │ Telegram initData (sólo cuando el usuario entra por TMA/bot)
TMA / Bot
```

### Reglas de autoridad y no duplicación
1. **Core es la única identidad canónica** para consumidor nativo/web: `canonical_user_id` estable; proveedor externo (`google`, `apple`, `email`, `passkey`, `telegram`, `wallet`) es una credencial, no la identidad.
2. **Unicidad por credencial**: `(provider, provider_id)` único en Core (`user_identities`); `users.telegram_id` y `users.walletAddress` siguen únicos. Un segundo intento de vincular la misma credencial a otro usuario falla cerrado (conflicto reportado, no sobrescritura).
3. **Edge no copia PII ni identidad canónica**: guarda sólo `telegram_users` + una referencia (`core_user_id`) mediante link explícito; no crea usuarios Core desde Edge ni viceversa.
4. **Native-first**: la app nativa autentica directo contra Core; nunca requiere Telegram. Wallet es opcional hasta reclamar/transferir; PBOX summary/claim serán endpoints de consumidor autenticados en Core (passkey/email/Apple/Google), no atados a Telegram.
5. **Telegram sigue soportado**: la TMA sigue entrando con `initData` → Edge; si el usuario ya tiene cuenta Core, se le ofrece vincular (link token) y Edge usa `core_user_id` para PBOX/beneficios; si no, puede seguir usando TMA en modo canal con identidad Edge local y vincular después. No se obliga a migrar de golpe.
6. **Una persona = una cuenta canónica**: si un usuario nativo decide conectar Telegram, el flujo debe resolver por `telegram_id`/`wallet` existente antes de crear; si hay conflicto, se muestra y se resuelve con soporte, no se fusionan datos automáticamente.
7. **Datos por dominio**:
   - Core: identidad canónica, marketplace/listings, leads/CRM, Growth, contenido, PBOX ledger/claims/outbox, tenants.
   - Edge: sesión Telegram, gamificación/misiones/referidos de TMA, actividad, cache de protocolos/artefactos; cualquier dato económico/PBOX se consulta/escribe en Core vía API S2S autenticada.
   - Sin sincronización bidireccional de usuarios completa; sólo link de identidad y eventos económicos idempotentes.

## 3. Plan de desacople (cuando la nativa sea prioridad)

1. **Core consumer auth**: exponer/consolidar login passkey/email/Apple/Google y sesión HttpOnly para consumidor Agora (reutilizar `portal/passkey` + `auth` existentes donde aplique); wallet opcional.
2. **API pública de consumo** en Core: `GET /api/v1/me/pbox/summary`, `POST /api/v1/me/pbox/claim`, historial; auth por sesión de consumidor (no Telegram, no wallet obligatoria).
3. **Tabla/contrato de link** en Core: `identity_links(core_user_id, channel, channel_user_id, linked_at, revoked_at)` o reutilizar `user_identities` con `provider='telegram'`; Edge guarda `core_user_id` en `telegram_users` (renombrar semántica de `linkedCoreUserId` en migración compatible).
4. **Edge como BFF de Telegram**: `POST /internal/identity/resolve` recibe `initData` y devuelve/crea sesión Edge + `core_user_id` si existe; nunca crea `users` Core.
5. **Migración de UI**: TMA mantiene bóveda/actividad; agrega enlace a Agora/nativo y “vincular cuenta” opcional. La app nativa muestra “Conectar Telegram” como opción, no requisito.
6. **PBOX**: sacar `getWallet`/PBOX de Edge a Core; Edge sólo consume `summary/claim` con `core_user_id`; eliminar espejo local `pbox_balance` cuando no queden datos legacy.
7. **Deprecaciones controladas**: `/wallet/deposit` ya eliminado; `PboxBalance` local neutralizado tras migración; no compartir DB ni credenciales entre Core y Edge.

## 4. Checklist para cuando estemos desacoplados

- [ ] Un usuario nuevo puede registrarse en la app nativa y usar catálogo/perfil/PBOX sin Telegram ni wallet.
- [ ] El mismo email/passkey/Apple/Google no crea dos `users` (índice único por credencial).
- [ ] Conectar Telegram desde nativo usa link de un solo uso con TTL y no duplica `user` ni `telegram_user`.
- [ ] Un usuario que sólo entra por TMA sigue funcionando (login Telegram, misiones, actividad) y puede migrar/vincular después.
- [x] PBOX summary/claim responden con sesión de consumidor Core (`/api/v1/me/pbox/summary`, `/api/v1/me/pbox/claim`, UI web `/pbox`); Edge no guarda saldo PBOX propio. (Falta exponer login/sesión en la app Expo; el login Core existente es `/api/auth/login` thirdweb.)
- [ ] Revocar link Telegram no borra la cuenta canónica ni el historial Core.
- [ ] Logs/alertas de conflicto de identidad (misma credencial, distinto usuario) visibles para soporte.
- [ ] Ninguna tabla/credencial de Core es accesible desde Edge salvo por API S2S autenticada con `PANDORA_CORE_KEY`.
