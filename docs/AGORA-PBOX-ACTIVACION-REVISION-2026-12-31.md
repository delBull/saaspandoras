# Agora · PBOX — revisión de contratos, ADRs y plan de activación (2026-12-31)

**Estado:** revisión y plan (`SPECIFICATION`); sin deploy de contrato en este turno.
**Contexto:** Agora ya está activo en `app.pandoras.finance`; PBOX estaba apagado a propósito. Este documento recupera lo pactado antes de activarlo.

---

## 1. Lo que ya estaba previsto (fuente de verdad documental)

| Fuente | Qué dice |
|---|---|
| `docs/AGORA-PBOX-PLAN-2026-12-31.md` | Core = fuente única del ledger; outbox/worker background; sin simulación; Approach A (mint patrocinado) → Approach B (EIP-712) cuando el token tenga valor económico; PBOX = utility/participación, sin promesas financieras. |
| `pandoras_tgApp/docs/telegram-pbox-flow.md` | Edge/TMA **no** manejan lógica económica: sólo visualización, intención y retención. Edge jamás mintea/quema/firma vouchers/calcula supply; Approach A: Core/relayer mintea `mint` patrocinado; Approach B (voucher EIP-712) vivirá sólo en Core. |
| `pandoras_tgApp/docs/artifacts_economy_v2.md` | PBOX y Artefactos son **activos de participación**, no inversión. PBOX evoluciona: Alpha engagement points → Beta utility token → Mainnet coordination token. Usos v2+: comprar/upgrade artefactos, fees, governance soft. Supply elástico con hard caps por epoch, daily mint cap, límites por usuario y kill switches. **DB Ledger = source of truth; Blockchain = settlement/proof; Mini App = UX/intención.** |
| `pandoras_tgApp/docs/ALPHA_STRATEGY.md` | Alpha: referidos y actividad generan PBOX (on-chain points); Pass con multiplicador; recompensas por racha. |
| ADRs relacionados | **ADR-014 Transactional Outbox** (PostgreSQL outbox, at-least-once, consumidores idempotentes, reintentos, dead-letter): es el mecanismo que ya usa nuestro worker PBOX. **ADR-018 Tenant Sovereignty / Authority Manifest**: autoridad en servidor, tenant-scope. **ADR-015 Production Readiness**: gates de producción. **ADR-007 Artifact Model**: artefactos como activos de participación (no equity/yield). No existe un ADR específico de PBOXToken; este documento + `AGORA-PBOX-PLAN` cubren ese vacío operativo. |

## 2. Revisión del contrato PBOXToken

**Fuente recuperada:** el `.sol` no estaba en el árbol de fuentes; vivía embebido en el build-info de Hardhat `packages/protocol-deployer/artifacts/build-info/43da792e4307b2bc5d0ef05d70a3483a.json` (`contracts/core/PBOXToken.sol`). Se extrajo a `packages/protocol-deployer/contracts/core/PBOXToken.sol` (31 dic 2026) para que sea reproducible y verificable. Artefacto: `packages/protocol-deployer/artifacts/contracts/core/PBOXToken.sol/PBOXToken.json`; copia legacy sin bytecode en `contracts/pbox_deploy/artifacts/PBOXToken.sol/PBOXToken.json`.

### 2.1 Diseño real del contrato

- ERC20 `Pandora's BOX Token` (`PBOX`), 18 decimales, `ERC20Burnable`, `AccessControl`, `Pausable`, `ReentrancyGuard`.
- Constructor: `(address _factory, address _rootTreasury, address admin)`.
- Roles: `DEFAULT_ADMIN_ROLE`/`ADMIN_ROLE` (admin), `MINTER_ROLE` (inicialmente `_factory`), `BURNER_ROLE` (inicialmente `_factory`).
- `mint(address to, uint256 amount, uint8 reason)`:
  - `onlyRole(MINTER_ROLE)`, `whenNotPaused`, `nonReentrant`.
  - `MAX_TOTAL_SUPPLY = 100,000,000 * 10^18` (100M PBOX).
  - `MintReason`: `REWARD=0, GAMIFICATION=1, STAKING=2, MIGRATION=3, VOUCHER_CLAIM=4, OTHER=5`.
  - Emite `TokensMinted(to, amount, reason)`.
- `grantRole`/`revokeRole` de AccessControl permiten al admin otorgar `MINTER_ROLE` a una dirección trabajadora dedicada (o `updateFactory` cambia factory y revoca/otorga `MINTER_ROLE`/`BURNER_ROLE`).
- `burn`/`burnFrom` están restringidos a `BURNER_ROLE`; `burnFromAuthorized(from, amount, reason)` también.
- `pause()`/`unpause()` sólo admin; `withdrawETH` sólo admin.
- `convertToLiquidity(amount, backingAsset)`: **quema PBOX del usuario y emite evento, pero no transfiere el backing asset on-chain** (el comentario dice que la tesorería recibe el equivalente vía relayer/oráculo). No usar ni exponer esta función en Agora sin revisión legal/económica y sin el flujo de settlement real.
- `receive()` acepta ETH (para operaciones de respaldo); el contrato no debería acumular ETH en operación normal.

### 2.2 Compatibilidad con el Core que ya existe

- `lib/pbox/mint.ts` usa exactamente `mint(address,uint256,uint8 reason)` con `reason=0 (REWARD)` y `ethers.parseUnits(amount, 18)`. **Compatible**.
- `lib/pbox/config.ts` exige `PBOX_TOKEN_ADDRESS`, `PBOX_MINTER_PRIVATE_KEY`, `PBOX_RPC_URL`, `PBOX_CHAIN_ID`. Sin los cuatro, `configured:false` y claim fail-closed.
- **El contrato actual configurado en Edge/Vercel (`0x3e86A0E06D0edA4561EA2BDd0A52072fc59aE2dC`) no tiene bytecode** en Base mainnet ni Base Sepolia (`eth_getCode = 0x`): no es un contrato desplegado. No sirve para mintear.
- `PBOXProtocolTreasury` existe como artefacto separado (tesorería multisig con confirmaciones Pandora/DAO, límites diarios, propuestas). **No es necesario para el mint del token**; sólo recibiría el `_rootTreasury` si se decide usarla.

### 2.3 Scripts de despliegue: cuál sirve y cuál no

| Script | Veredicto |
|---|---|
| `packages/protocol-deployer/scripts/deploy-pbox.ts` | **Correcto para PBOXToken**: lee el artefacto PBOXToken, despliega en Base (`chainId 8453`), constructor `(factory=deployer, rootTreasury=ROOT_TREASURY_ADDRESS||deployer, admin=deployer)`, usa `PANDORA_ORACLE_PRIVATE_KEY || PROTOCOL_ADMIN_PRIVATE_KEY`. |
| `scripts/deploy_pbox.ts` | **NO usar**: despliega thirdweb `TokenERC20` estándar ("Pandoras Box Governance" / PBOX), otro bytecode/constructor, sin `mint(to,amount,reason)` ni roles PBOXToken. Es legado/confuso; hay que marcarlo como deprecado o eliminarlo. |

**Riesgo del script correcto:** deja `factory` y `admin` en la misma wallet deployer. Para producción conviene: `admin` = multisig/tesorería (`PANDORAS_ADMIN_WALLET`/`PANDORAS_TREASURY_WALLET` o similar), `_factory`/`_rootTreasury` = dirección de tesorería/multisig, y **otorgar `MINTER_ROLE` a una dirección caliente dedicada del worker Core** (no usar la llave admin como `PBOX_MINTER_PRIVATE_KEY`). Con `grantRole(MINTER_ROLE, worker)` el worker puede mintear sin ser admin.

### 2.4 Hallazgos/gaps antes de activar

1. **No hay contrato desplegado** (dirección actual sin bytecode).
2. **No hay llave minter válida**: Railway Edge `ADMIN_PRIVATE_KEY`/`RELAYER_PRIVATE_KEY` son placeholders de 19 chars; Vercel no tiene `PBOX_MINTER_PRIVATE_KEY`.
3. **No hay emisión (EARN) cableada en producción**: `creditPbox` / `POST /api/v1/internal/pbox/credit` existe y es idempotente, pero **ningún caller de producción lo invoca**. `pbox_balances` quedaría en 0 para usuarios nuevos. Edge premia `Harvest Credits`/XP en su DB y TMA muestra `harvestCredits / 10 ≈ ePBOX`; hay que decidir y cablear la conversión verificada (10:1 según `POINTS_PER_PBOX=10` y UI de TMA) desde eventos server-side, con idempotencia.
4. **Migración legacy Edge→Core**: `WalletService.getWallet` acredita una vez el disponible legacy (`totalEarned - reserved - claimed`) y neutraliza el espejo local; funciona, pero sólo al consultar wallet desde Edge. No cubre wallets que sólo entren por Agora/nativo.
5. **Tope diario por wallet**: existe `pbox_daily_cap_per_wallet` en admin/`platform_settings`, pero el ledger Core aún no lo aplica; sólo hay `PBOX_MAX_CLAIM_PER_TX` (10,000). Añadir enforcement antes de abrir emisión masiva.
6. **Legal/compliance**: mantener copy “utility/participación”, sin precio/rendimiento/liquidez. `convertToLiquidity` no debe anunciarse ni usarse.
7. **TMA copy**: FAQ dice “Base Sepolia”; actualizar a la red real cuando se active mainnet.
8. **Observabilidad**: alertas por claim alto, presupuesto diario de mint, conciliación Core↔cadena (`pbox_claims.tx_hash` vs receipt) y panel admin de claims pendientes.

---

## 3. Plan de activación (orden recomendado)

### Etapa A — Preparación técnica (sin fondos reales)
- Extraer `PBOXToken.sol` desde build-info a `contracts/` (fuente reproducible) y compilar con la versión de Solidity del artefacto (0.8.20); conservar artefacto/ABI.
- Marcar `scripts/deploy_pbox.ts` como deprecado para evitar despliegues del token equivocado.
- Deploy en **Base Sepolia (84532)** con wallet de prueba; `admin`/`factory`/`rootTreasury` = wallet de prueba; `grantRole(MINTER_ROLE, workerTest)`.
- Configurar staging: `PBOX_TOKEN_ADDRESS`, `PBOX_MINTER_PRIVATE_KEY` (workerTest), `PBOX_RPC_URL=https://sepolia.base.org`, `PBOX_CHAIN_ID=84532`, `PBOX_CLAIM_ENABLED=true`.
- E2E: `creditPbox` de prueba con idempotencia → `POST /internal/pbox/claim` → outbox worker `pbox_claim::pbox.mint` → receipt `status=1` → `pbox_claims CONFIRMED` + `pbox_ledger_entries` + `hermes_action_ledger`. Probar fallo (contrato pausado) → claim FAILED y reserva liberada.

### Etapa B — Producción Base Mainnet (8453)
1. Decidir direcciones (Marco): `admin`/multisig, `factory`, `rootTreasury`, y **worker minter dedicado** (wallet nueva, con límite de gas y presupuesto). No reutilizar la llave admin.
2. Deploy `PBOXToken` en Base mainnet con `admin` = multisig/tesorería. Verificar bytecode/ABI en explorador.
3. `grantRole(MINTER_ROLE, worker)` desde admin; opcionalmente `revokeRole(MINTER_ROLE, deployer)` si no es el worker.
4. Cargar en Vercel Production (sensitive): `PBOX_TOKEN_ADDRESS`, `PBOX_MINTER_PRIVATE_KEY`, `PBOX_RPC_URL` (Alchemy/Base), `PBOX_CHAIN_ID=8453`, `PBOX_CLAIM_ENABLED=true`.
5. Financiar gas del worker (ETH en Base) con presupuesto y alerta de saldo bajo.
6. Smoke test con monto pequeño y luego abrir claims.

### Etapa C — Emisión y experiencia
- Cablear `EARN` verificado: decidir si la fuente es `gamification_events`/`telegramPoints.harvestCredits`/misiones/referidos/acciones de marketplace y llamar `POST /internal/pbox/credit` desde servidor con `idempotencyKey` determinista (p. ej. `edge-reward:<eventId>` o `gamification:<eventId>`).
- Aplicar tope diario por wallet (`pbox_daily_cap_per_wallet`) en ledger/claim; límites por cuenta; anti-sybil.
- UI Agora web/nativo: saldo, historial, estado de claim (`PENDING/SUBMITTING/CONFIRMED/FAILED`), CTA sin fricción; wallet opcional hasta reclamar.
- TMA: sigue mostrando su bóveda; el claim delega a Core; actualizar copy de red.
- Panel admin: claims pendientes/fallidos, conciliación, pausa de emergencia.

### Etapa D — Fases de producto (según `artifacts_economy_v2`)
- Alpha: engagement/recompensas (lo actual).
- Beta: utility (artefactos, fees, upgrades) con caps.
- Mainnet: coordination/governance soft; Approach B EIP-712 sólo en Core si aplica.

## 4. Decisiones que necesita Marco antes de Etapa A/B

1. ¿Primero testnet (Base Sepolia) y luego mainnet, o directo mainnet? (recomendado: testnet E2E primero).
2. ¿Qué dirección será `admin`/multisig y cuál `rootTreasury`?
3. ¿Qué wallet dedicada será el worker minter y cómo se custodia su llave (KMS/Vercel sensitive)?
4. ¿La emisión nace de Harvest Credits (10:1) o de eventos Core/gamificación? ¿Hay presupuesto/daily cap inicial?
5. ¿Se retira `scripts/deploy_pbox.ts` legacy y `convertToLiquidity` queda deshabilitado/no anunciado?

**Regla hasta completar Etapas A–C:** PBOX sigue `configured:false`; los claims no reservan saldo y no se simula éxito.

---

## 5. Ejecución testnet (31 dic 2026)

**Red elegida:** Ethereum Sepolia (`chainId 11155111`) porque había saldo disponible en las wallets de despliegue (Base Sepolia no tenía ETH; el testnet es desechable, mainnet previsto sigue siendo Base 8453).

### Contrato desplegado
- `PBOXToken`: `0x6B33C2A7429e49b5e229779914a1eDaA7f41Aa66`
- `name`: `Pandora's BOX Token` · `symbol`: `PBOX` · `decimals`: 18 · `MAX_TOTAL_SUPPLY`: 100,000,000
- `factory` y `admin`: `0xc52BB6f53C91ff7134e7508B102E5A22BA415954` (deployer, `PANDORA_ORACLE_PRIVATE_KEY`)
- `rootTreasury`: `0x1e92270332F1BAa9c98679c44792997c1A33bD50` (`ROOT_TREASURY_ADDRESS`)
- `MINTER_ROLE` otorgado a worker dedicado `0xDB798e90256C2FDD341ef525C9AFc48d9c7B90Fd` (`PRIVATE_KEY_ORACLE_RELAYER`; no es admin)
- Bytecode verificado vía `eth_getCode` (20,222 chars); `paused=false`; `totalSupply=0` al desplegar.
- Script: `packages/protocol-deployer/scripts/deploy-pbox.ts` parametrizado con `PBOX_CHAIN_ID`, `PBOX_RPC_URL`, `PBOX_ADMIN_ADDRESS`, `PBOX_ROOT_TREASURY_ADDRESS`, `PBOX_MINTER_ADDRESS`.

### Configuración Core (Vercel Production)
- `PBOX_TOKEN_ADDRESS=0x6B33C2A7429e49b5e229779914a1eDaA7f41Aa66`
- `PBOX_CHAIN_ID=11155111`
- `PBOX_RPC_URL=https://sepolia.drpc.org` (se cambió desde publicnode: desde Vercel fallaba `could not detect network`; además el worker pasó de `JsonRpcProvider` a JSON-RPC por `fetch`)
- `PBOX_MINTER_PRIVATE_KEY` = llave del worker dedicado (sensitive, no se imprime)
- `PBOX_CLAIM_ENABLED=true`
- `PANDORA_CORE_KEY` alineada con Edge (la anterior devolvía 401)
- Deployments Core: `dpl_Bs8U79mmSXvodEetd1SKAMSFLJQv` (worker RPC fetch/gasPrice) y `dpl_CspN29R7DVAEpCPpkAEb8YdeEyDU` (env); alias `app.pandoras.finance` / `dash.pandoras.finance`.

### E2E ejecutado (real, sin simulación)
- Usuario de prueba Core: `e2e-pbox-testnet-20261231` · wallet `0x2a63dee2e514bc765b00197a8ad7a3781cd10787`.
- `POST /internal/pbox/credit` 5 PBOX → `201 applied:true`; reintento idempotente → `200 applied:false`.
- `POST /internal/pbox/claim` → `202 PENDING`, `claimId=00a9a3da-e0f1-444c-96d7-2748822f881e`, reserva 5.
- Worker background (cron outbox cada 5 min) minteó on-chain:
  - `txHash=0x27849bf170ebe4586df7b90b9c32239bf363dcaff5eb9f7d3fae85163250883c`
  - receipt `status=0x1`, bloque `12450361`, `to=0x6b33…aa66`
  - `balanceOf(testWallet)=5.0 PBOX` en Sepolia
- Estado final DB: `pbox_claims.status=CONFIRMED`; `pbox_balances` total_earned 5 / reserved 0 / claimed 5; ledger `EARN → RESERVE → CLAIM_CONFIRMED`; `outbox_events.status=processed`; `hermes_action_ledger` `payment.execute EXECUTED`.
- Incidente resuelto durante la prueba: primer tx quedó atascado con gasPrice reportado por RPC por debajo de baseFee; se canceló/reemplazó por nonce y el worker ahora calcula `max(baseFee*2+priority, gasPrice, 0.001 gwei)` y usa timeout de receipt de 20s (cabe en `maxDuration=60` del cron).
- **Segunda E2E (autoprovision TMA/nativo):** wallet nueva `0x0cbb454abc2b9a54526a77ccb625e77ea6d31837` sin usuario Core; `POST /internal/pbox/credit` 1 PBOX → `POST /internal/pbox/claim` sólo con `walletAddress` → Core creó usuario canónico `pbox-c399a6a6-31dc-4e71-9b70-c9ce9968be95`, claim `29dac6bb-7edf-49d4-bf16-76ef8d12da75` → worker minteó `tx=0xb1242febe9cabe613a31b4052a69d63cdd29665068ff441190affaedcd20f3e7` → `CONFIRMED`; `balanceOf=1.0 PBOX` on-chain y ledger `EARN/RESERVE/CLAIM_CONFIRMED`.

### EARN · Harvest Credits → PBOX (cierre 31 dic 2026)
- Edge `processUnlock` ahora acredita `claimableCredits` (antes `lockedCredits` quedaba bloqueado sin proceso de unlock que lo liberara; se corrigió además el doble conteo de `harvestCredits` en el primer upsert).
- Edge `PboxService.processClaimRequest`: antes de pedir el claim a Core, convierte créditos disponibles + legacy locked a PBOX con tasa `10:1` (`convertHarvestCredits`), llama `POST /internal/pbox/credit` con `source=telegram_harvest` e `idempotencyKey` determinista por `(telegramUser, harvestCredits lifetime, snapshot saldo)`, y sólo entonces descuenta los créditos en Edge con update optimista. Si el credit ya se aplicó y el update local falla, el reintento no duplica.
- TMA Home muestra `claimable + locked` como reclamable y habilita el botón con ambos; el claim sigue siendo 100% Core (outbox + worker + receipt).
- Edge `FEATURE_PBOX_CLAIM_ENABLED=true` configurado en Railway (antes sólo existía `FEATURE_PBOX_CLAIM=true` y el guard dejaba todo en 403); el controller acepta ambos nombres.
- Core `POST /internal/pbox/claim`: si el usuario sólo existe en Edge pero tiene wallet válida con saldo PBOX en el ledger, aprovisiona un usuario canónico Core por wallet (`onConflictDoNothing` sobre `users.walletAddress` único) para que usuarios nativos/TMA-only puedan reclamar sin duplicar identidad.
- **Pruebas E2E EARN completo con Telegram real (testnet, 31 dic 2026):** `POST /api/v1/tma/auth` con initData firmado (usuario Telegram de prueba) → `200` token; `POST /tma/auth/link` con wallet nueva y firma → `200`; `POST /gamification/record-by-wallet` con S2S (`FEATURE_TELEGRAM_GAMIFICATION=true`) → `201 accepted`; `onboarding_completed` otorgó 10 créditos → `auth/me` mostró `claimableCredits:10`; `POST /pbox/claim` → `201 {convertedPbox:1, claimedAmount:1, status:PENDING, claimId:40216334-d23f-465f-a2fd-4600ecde9ac6}`; Core creditó `EARN 1 source=telegram_harvest` y auto-aprovisionó usuario Core; cron worker minteó `tx=0xcfe15820913eb65f48b994c526d9b1edbb5b085bb4195274ce08c59455bab905` → `CONFIRMED`; `balanceOf(wallet)=1.0 PBOX` on-chain; ledger `EARN/RESERVE/CLAIM_CONFIRMED`.
- **Tope diario:** implementado `pbox_daily_cap_per_wallet` (platform_settings con fallback env `PBOX_DAILY_CAP_PER_WALLET`); configurado **1,000 PBOX/día** para el arranque; tests de helper `remainingDailyCap/parseDailyCap` ok.
- **Pruebas:** conversión pura verificada (0/10/15/50/7+8 casos), `tsc` Edge/Core 0 errores, builds OK; Core deploy `dpl_FFCCszgYhuHC2puhK9jZhKpBnyS4` (tope diario).

### Pendiente para mainnet Base (8453)
- Preparación mainnet en `docs/AGORA-PBOX-MAINNET-PREPARACION-2027-01.md` (dry-run real Base 8453 OK: gas 2,563,458; costo 0.000015 ETH; balance deployer 0.000928 ETH). **Hoy producción apunta a Ethereum Sepolia (testnet)**; mainnet NO desplegado.
- Confirmar admin/multisig/rootTreasury/worker mainnet y ejecutar checklist; luego cambiar `PBOX_*` a chain 8453.
- Aplicar tope diario por wallet (`pbox_daily_cap_per_wallet`) y panel admin/conciliación antes de emitir a escala; definir otras fuentes EARN (nativas/marketplace) y revisión legal/compliance mainnet.
