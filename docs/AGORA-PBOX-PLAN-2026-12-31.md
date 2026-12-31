# Agora · PBOX — plan de economía, reclamo y experiencia sin fricción (2026-12-31)

**Estado:** P0–P2 implementados (`IMPLEMENTED`, pendiente deploy de Core/Edge). Detalle en §7.
**Objetivo:** que PBOX sea la moneda de participación del ecosistema Agora/Pandora's: acumulación automática, saldo visible, reclamo/uso sin fricción y en el fondo (background), con seguridad y sin simulación silenciosa.

---

## 1. Estado actual (evidencia)

| Pieza | Dónde | Observación |
|---|---|---|
| Saldo PBOX en Core | `pbox_balances`, `pbox_claims` en Postgres core; endpoints `/api/v1/internal/pbox/claim`, `/api/v1/external/gamification/leaderboard`, `/api/v1/external/growth-os/telegram/status` | Hay ledger/estado en Core; el status expone `POINTS_PER_PBOX`, `PBOX_CLAIM_ENABLED`. |
| Saldo PBOX en Edge | Prisma `PboxBalance` (`walletAddress`, `totalEarned`, `reserved`, `claimed`), `ActionLog` (`claim_pbox`), `PboxService.processClaimRequest` | Claim por wallet vinculada; tope `MAX_CLAIM_PER_TX=10000`; idempotencia por `ActionLog PENDING`; alerta Discord si ≥500. |
| Claim on-chain | `pandoras-edge-api/src/pbox/pbox.service.ts` usa `ADMIN_PRIVATE_KEY` + `PBOX_CONTRACT_ADDRESS`, RPC default `baseSepolia`; función `mint(address,uint256)`; espera receipt 60s y confirma/falla | **Riesgo crítico:** si faltan `ADMIN_PRIVATE_KEY`/`PBOX_CONTRACT_ADDRESS`, **simula éxito** con `simulated_tx_hash`. Inaceptable en producción. |
| Feature flag / auth | `PboxController` con `TelegramAuthGuard`, `pbox_claim_enabled`, `linkedCoreUserId` obligatorio | La TMA exige vincular cuenta Core antes de reclamar; en Agora el onboarding será más simple. |
| Frontend TMA | Rutas Perfil/Logros/Ranking/Misiones/Actividad; thirdweb/wallet | Hoy el claim está atado a Telegram + wallet; hay fricción para usuario nuevo. |

---

## 2. Principios de diseño

1. **Core = fuente de verdad** del ledger PBOX (earned/reserved/claimed/claims/auditoría). Edge/TMA/app nativo son clientes/adaptadores; nunca dos saldos que puedan divergir.
2. **Nada de simulación en producción:** si falta configuración o el relayer falla, el claim queda `PENDING/RETRY` y se dice; nunca `simulated_tx_hash` ni “reclamado” falso.
3. **Background y asíncrono:** el usuario no espera una transacción on-chain en la request. Se registra la intención, se encola y un worker idempotente hace el mint/transfer y actualiza el estado.
4. **Cero fricción:** PBOX se acumula automáticamente por acciones verificadas; explorar Agora no requiere wallet ni Telegram. El login es passkey/email/Apple/Google; wallet es opcional para reclamar/transferir.
5. **Seguridad primero:** llaves en vault/KMS, límites por transacción y por día, allowlist de operaciones, rate limit/anti-sybil, idempotencia por `(org, action, idempotencyKey)`, auditoría en `hermes_action_ledger`/`pbox_claims`.
6. **Sin promesas financieras:** PBOX es moneda de utilidad/participación; no prometer rendimiento, liquidez, precio ni convertibilidad. La comunicación debe cumplir las reglas de copy.

---

## 3. Arquitectura objetivo

```text
Acciones de usuario/tenant (misiones, aprendizaje, referrals, marketplace, contenido)
        │  eventos verificados en servidor (no confiar en cliente)
        ▼
Core · PBOX Ledger (Postgres)
  pbox_accounts(org, subject_id, canonical_user_id, wallet?)
  pbox_ledger(id, account_id, type: EARN|RESERVE|CLAIM|ADJUST|BURN, amount, source, ref, idempotency_key, created_at)
  pbox_claims(id, account_id, amount, status: REQUESTED|QUEUED|SUBMITTING|CONFIRMED|FAILED, tx_hash, error, attempts, timestamps)
  pbox_outbox(id, claim_id, payload, available_at, locked_by, locked_until, status)
        │
        ▼
Worker background (cron/queue, idempotente, reintentos con backoff)
  ├─ toma outbox con `for update skip locked`
  ├─ firma con relayer (KMS/vault, límites)
  ├─ envía mint/transfer on-chain
  └─ watcher confirma tx → CONFIRMED (o FAILED con motivo y reintento)
        │
        ▼
Agora (web / TMA / nativo): saldo, historial, estado de claim, siguiente recompensa
```

### Reglas de negocio
- **Acumulación:** `EARN` sólo desde eventos server-side (`gamification_events`, misión completada, referral válido, acción de marketplace/tenant verificada). Sin auto-acreditación por cliente.
- **Reserva:** al pedir claim se mueve `EARN → RESERVE` atómicamente (una transacción); no se puede gastar dos veces.
- **Claim:** `pbox_claims` + `pbox_outbox`; estados visibles; reintentos; si el relayer falla no se marca confirmado.
- **Wallet:** en Agora el usuario puede reclamar a wallet connectada (passkey/embedded wallet o WalletConnect) o mantener saldo interno para usar en el marketplace (descuentos/accesos) si el negocio lo define. No obligar wallet para empezar.
- **Topes:** máximo por claim, por día, por cuenta; señales de riesgo (mismo dispositivo/IP/wallet, velocidad) y revisión; congelar cuenta ante abuso.
- **On-chain:** PBOX token/contrato existente; red definida por entorno (no Base Sepolia por defecto en prod); gas patrocinado por relayer con presupuesto diario; dirección del contrato validada por entorno.

---

## 4. Experiencia seamless (cero fricción)

1. **Descubrir Agora:** catálogo abierto sin login; PBOX se explica como recompensa de participación, no como inversión.
2. **Entrar:** passkey/email/Apple/Google (o Telegram initData si viene de la TMA); enlace opcional de wallet más tarde.
3. **Ganar:** por acciones verificadas (misión, curso, explorar/instalar una app socia, referir, publicar feedback). El saldo se actualiza en background; notificación suave, sin modal intrusivo.
4. **Reclamar:** botón “Reclamar PBOX” (o automático por umbral, configurable); si no hay wallet, se guía una sola vez para crearla/vincularla; si el claim tarda, se muestra estado (`En cola`, `Confirmando`, `Listo`) y no se pide repetir.
5. **Usar:** PBOX en el marketplace/beneficios del ecosistema (accesos, misiones, perks de tenants) según reglas de negocio; historial visible y auditable.
6. **Telegram:** la TMA conserva su flujo actual como adaptador; el mismo saldo/claims del Core (sin doble contabilidad).

---

## 5. Fases

| Fase | Trabajo | Entregable |
|---|---|---|
| **P0** | Auditoría y limpieza: quitar `simulated_tx_hash` de producción (fail-closed + cola), definir red/contrato por entorno, inventariar tablas Core/Edge, unificar cuenta PBOX por identidad canónica | Diagnóstico + flag de seguridad |
| **P1** | Ledger Core + cuenta PBOX unificada + eventos EARN desde gamificación/misiones/acciones verificadas; API `GET /api/v1/agora/pbox/summary` y `POST /api/v1/agora/pbox/claim` (auth passkey/email/telegram, no wallet obligatoria) | Saldo/claim backend |
| **P2** | Outbox + worker background idempotente + relayer con límites + watcher de confirmación + reintentos + alertas | Mint confiable |
| **P3** | UI Agora (web/nativo/TMA adaptada): saldo, historial, recompensas, claim sin fricción, estados; push/notificaciones | Experiencia usuario |
| **P4** | Economía: reglas de emisión por tenant/app socia, referrals, caps, presupuesto, panel admin/auditoría, conciliación | Economía operable |
| **P5** | Anti-abuso, pruebas adversariales, revisión legal/compliance de comunicación y términos | Go producción |

---

## 6. Métricas y controles

- **Métricas:** usuarios con saldo activo; PBOX ganado por fuente; tiempo a primer PBOX; % claims completados; tiempo de confirmación; reintentos/fallos; PBOX usado en marketplace; retención D7/D30; conversión explorar→cuenta→primera recompensa.
- **Controles:** presupuesto diario de mint, alertas por anomalía, ledger append-only con auditoría, conciliación Core↔cadena, límites por cuenta, revisión humana de ajustes manuales y de montos altos (usar `hermes_action_ledger` con acción sensible `payment.execute`/`state.change`).
- **Regla de oro:** un estado `CONFIRMED` sólo existe con tx verificada on-chain (receipt success); si falta configuración, el sistema dice `NOT_CONFIGURED`/`PENDING` y no inventa éxito.

---

## 7. Implementación P0–P2 (31 dic 2026 · local + DB; sin deploy todavía)

### Core (`saaspandoras`, fuente única del ledger y del mint)
- **Migración `0154_pbox_ledger_claims.sql` (aplicada):**
  - `pbox_claims` += `error`, `attempts`, `submitted_at`, `confirmed_at`, `source` + índices por wallet/status.
  - Nueva tabla `pbox_ledger_entries` (append-only, `idempotency_key` único) para EARN / RESERVE / CLAIM_CONFIRMED / CLAIM_FAILED.
- **`apps/dashboard/src/lib/pbox/config.ts`:** resolución fail-closed de config; alias `PBOX_TOKEN_ADDRESS|NEXT_PUBLIC_PBOX_TOKEN_ADDRESS|PBOX_CONTRACT_ADDRESS`, `PBOX_MINTER_PRIVATE_KEY|MINTER_PRIVATE_KEY`, `PBOX_RPC_URL|RPC_URL|NEXT_PUBLIC_RPC_URL`, `PBOX_CHAIN_ID|CHAIN_ID`; sin config devuelve `configured:false` con nombres faltantes (nunca valores). Helpers puros de monto/tope.
- **`lib/pbox/ledger.ts`:** `creditPbox` idempotente; `getPboxStatus` (saldo + claims); `requestPboxClaim` valida flag `PBOX_CLAIM_ENABLED`/paranoia/config, bloquea saldo `FOR UPDATE`, reserva atómicamente, crea `pbox_claims` PENDING y encola `outbox_events` (`pbox_claim::pbox.mint`); reconciliación de claims PENDING viejos sin outbox activo (nunca libera SUBMITTING con txHash).
- **`lib/pbox/mint.ts`:** ethers v5 sobre RPC+chainId configurados; ABI correcta `mint(address,uint256,uint8 reason=0)`; sólo `CONFIRMED` con receipt `status=1`; `SUBMITTING` con txHash sólo verifica receipt (no reenvía); sin config lanza `PBOX_NOT_CONFIGURED`; **cero simulación**.
- **Outbox/worker:** `lib/pbox/register.ts` registra `pbox_claim::pbox.mint`; `/api/cron/process-outbox` acepta GET+POST (Vercel Cron), fail-closed con `CRON_SECRET` en producción; cron cada 5 min en `apps/dashboard/vercel.json`. Confirmación registra auditoría en `hermes_action_ledger`.
- **Endpoints S2S (Bearer `PANDORA_CORE_KEY`):**
  - `POST /api/v1/internal/pbox/claim` → 202 `{ claimId, amount, status:'PENDING', queued:true }`; 409 `CLAIM_IN_PROGRESS`; 503 `PBOX_NOT_CONFIGURED` / 403 flags.
  - `GET /api/v1/internal/pbox/status` → saldo canónico + claims.
  - `POST /api/v1/internal/pbox/credit` → acreditación verificada idempotente.
- **Deprecados (410 Gone):** `POST /api/pbox/claim` (minteo síncrono/mock + segundo ledger con `gamification_profiles`) y `POST /api/pbox/claim-request` (HMAC que reservaba sin conciliación). Se eliminó el `mock_tx` de desarrollo.
- **Leaderboard:** corrige suma de PBOX reclamado (`amount` + `status='CONFIRMED'`).

### Edge/TMA (`pandoras_tgApp`, adaptador delgado; sin llaves de minteo)
- `pbox.service.ts`: sin viem/ADMIN_PRIVATE_KEY/`simulated_tx_hash`; valida wallet/frozen y delega a Core `POST /internal/pbox/claim`, responde claim en cola y notifica inicio.
- `core.service.ts`: `requestPboxClaim(userId, walletAddress)`, `getPboxStatus`, `creditPbox`.
- `wallet.service.ts`: saldo PBOX se lee de Core; migración idempotente del disponible legacy de Edge (`totalEarned - reserved - claimed`) y neutralización del espejo local para evitar doble uso; `GET /wallet` devuelve forma compatible (`address`, `pboxBalance`, `claims`, `configured`).
- `wallet.controller.ts`: **eliminado `POST /wallet/deposit`** (cualquier usuario autenticado podía inflar su PboxBalance local).
- `core.controller.ts`: callback legacy `CLAIM_PBOX` ya no toca `PboxBalance` local (sólo ActionLog + notificación).

### Variables de entorno necesarias antes de deploy
- Core/Vercel: `PBOX_TOKEN_ADDRESS` (o alias), `PBOX_MINTER_PRIVATE_KEY` (o `MINTER_PRIVATE_KEY`), `PBOX_RPC_URL` (o alias), `PBOX_CHAIN_ID` (o `CHAIN_ID`), `PBOX_CLAIM_ENABLED=true` (o flag admin `telegram_claims_enabled`), `CRON_SECRET`, `PANDORA_CORE_KEY`.
- Edge: `PANDORA_CORE_URL` apuntando al Core productivo y `PANDORA_CORE_KEY`.
- **Sin estas variables el claim responde 503/PENDING honesto y no reserva saldo.**

### Pendiente de esta línea
- Deploy coordinado Core (Vercel) + Edge (su pipeline) y smoke test; rotar `ADMIN_PRIVATE_KEY` de PBOX en Edge si ya no se usa para PBOX (revisar otros usos del relayer).
- Economía/emisión automática por eventos verificados (P3–P5), UI de saldo/claim en Agora (web/nativo) y topes anti-abuso configurables.
