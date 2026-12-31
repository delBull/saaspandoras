# Agora · Auditoría pre-mainnet PBOX (ronda final, 31 dic 2026)

**Alcance:** contrato PBOXToken, script de deploy, Safes multisig, Core ledger/outbox/worker, EARN Harvest Credits→PBOX, Edge/TMA auth, topes diarios, economía, variables y llaves.
**Resultado:** **GO condicional para staging/testnet**; mainnet PBOX **no desplegado** a la espera de fondos/confirmación final. Producción sigue en Ethereum Sepolia testnet.

---

## 1. Hallazgos corregidos en esta ronda

| # | Hallazgo | Riesgo | Corrección | Evidencia |
|---|---|---|---|---|
| 1 | `deploy-pbox.ts` intentaba `grantRole(MINTER_ROLE, worker)` desde el deployer cuando `admin` es el Safe → habría revertido por `missing role DEFAULT_ADMIN_ROLE` | **CRÍTICO** para mainnet | El constructor usa deployer como admin temporal; el script grant MINTER al worker, grant `DEFAULT_ADMIN_ROLE`+`ADMIN_ROLE` al Safe, verifica, revoca MINTER del deployer si aplica y renuncia a roles admin del deployer | Test real en Ethereum Sepolia: contrato `0xA936aE8409F856c93daf93A508D9526B169162aD`; verify on-chain: deployer roles `[false,false,false]`, admin `0x00c9…` roles `[true,true,true]`, worker `0xDB79…` `MINTER_ROLE=true` |
| 2 | `loginTelegramStandalone` y `linkTelegramWalletFromSignedMessage` no validaban `auth_date` (replay de `initData` viejo); link aceptaba mensaje sin `Timestamp` | **MEDIO/ALTO** auth | TTL 24h en `initData` para standalone y link; `Timestamp` obligatorio y ventana 10 min en mensaje firmado | Live Edge: initData viejo → `401 Telegram InitData expired`; initData fresco → `200`; link sin timestamp → `400`; link válido → `200` |
| 3 | `FEATURE_PBOX_CLAIM_ENABLED` faltaba en Railway (sólo `FEATURE_PBOX_CLAIM=true`) → claim Edge daba 403 | **ALTO** funcional | Variable añadida + controller acepta ambos nombres | `FEATURE_PBOX_CLAIM_ENABLED=true`; EARN E2E completo `201` |
| 4 | `FEATURE_TELEGRAM_GAMIFICATION` faltaba en Railway → `record-by-wallet` devolvía `disabled` | **MEDIO** funcional/EARN | Variable añadida y Edge redeployado | `record` → `201 accepted`; 10 créditos acreditados |
| 5 | Falta de tope diario real por wallet | **MEDIO** abuso/gas | Implementado `pbox_daily_cap_per_wallet` (`platform_settings` o env); default operativo **1,000 PBOX/día**; `DAILY_CAP_REACHED` 429 | Unit tests `remainingDailyCap/parseDailyCap`; Core deploy `dpl_FFCCszgYhuHC2puhK9jZhKpBnyS4` |
| 6 | Worker `JsonRpcProvider` fallaba en Vercel (`could not detect network`); gasPrice RPC podía quedar bajo `baseFee` | **ALTO** operativo | Worker migrado a JSON-RPC por `fetch`; `gasPrice=max(baseFee*2+priority, rpcGasPrice, 0.001 gwei)`; timeout receipt 20s | E2E testnet: tx `0x27849b…`, `0xcfe158…`, `0xb1242f…` confirmadas `status=0x1` |

## 2. Multisig y custodia

- **Admin/Factory Safe (2/3):** `0x02CDc20598aD244ED675A59C294801e81A5c7d9b`; owners `0x00c9…E7C9`, `0xc52BB…5954`, signer A `0x3a55…3976`.
- **Treasury/rootTreasury Safe (2/3):** `0xe258c60ab56FD3eE60AbF0efcc476C8B80E5751f`; owners `0x00c9…E7C9`, `0xc52BB…5954`, signer B `0x60AF…d927`.
- Safes verificados on-chain (`eth_getCode` 344 chars, `getOwners`, `getThreshold=2`); deploy txs en Base mainnet bloques 77747055/77747066.
- `0x00c9f7EE6d1808C09B61E561Af6c787060BFE7C9` **sólo se usó como address owner**; nunca se manejó su llave privada. Es la cuenta más protegida del stack.
- Llaves signer A/B y direcciones en `/Users/Marco/Documents/Company/Crypto/Pandoras/DApps/saaspandoras/.pbox-multisig-secrets.env` (`chmod 600`, fuera del repo). Config mainnet en `/Users/Marco/Documents/Company/Crypto/Pandoras/DApps/saaspandoras/.pbox-mainnet-secrets.env` (`chmod 600`). **Backup offline/password manager obligatorio antes de mainnet.**
- Worker mainnet nuevo `0x97aDe1840547b3718E2B33358CfD286c9Ec86806` (no reutiliza testnet `0xDB79…`); llave sólo en el archivo local/`PBOX_MINTER_PRIVATE_KEY` sensitive al desplegar.

## 3. Verificaciones on-chain / funcionales

- Contrato testnet Ethereum Sepolia `0x6B33C2A7429e49b5e229779914a1eDaA7f41Aa66`: `eth_getCode` OK, `name/symbol/decimals` OK, `MAX_TOTAL_SUPPLY=100M`, `paused=false`; `mint` desde cuenta aleatoria **revierte** `AccessControl: missing role MINTER_ROLE`; `convertToLiquidity` no expuesto.
- E2E 1 (claim directo) y E2E 2 (autoprovision por wallet) y E2E 3 (EARN real Telegram: auth→link→reward→credit→claim→worker→receipt→balance 1 PBOX) confirmados; ledger `EARN/RESERVE/CLAIM_CONFIRMED`, outbox `processed`, `hermes_action_ledger` `payment.execute EXECUTED`.
- E2E EARN: wallet `0x37beadb060292430e86ac2f33a67ec86b06f74ba`, tx `0xcfe15820913eb65f48b994c526d9b1edbb5b085bb4195274ce08c59455bab905`, `balanceOf=1.0 PBOX`.

## 4. Dry-run mainnet final (script corregido, Safes nuevos)

- Red `8453`, RPC Alchemy Base.
- Deployer `0xc52BB…5954`, balance `0.000860826838 ETH`.
- Factory/Admin final `0x02CD…7d9b`, rootTreasury `0xe258…751f`, minter `0x97aD…6806`, constructor admin temporal `0xc52BB…`.
- `estimatedDeployGas=2,563,482`; `estimatedRoleSetupGas=300,000`; `gasPrice=6,000,000 wei`; `estimatedCostEth=0.00001538`, `estimatedTotalCostEth=0.00001718`; `sufficientBalance=true`.
- El gas real de Base puede variar; 0.00086 ETH cubre ~50× el costo estimado.

## 5. Riesgos residuales / no bloqueantes antes de mainnet

- **Fondos worker mainnet:** `0x97aD…` tiene 0 ETH; requiere gas para claims. Costo medido ~247,286 gas/claim ≈ `0.00000148 ETH` a 6M wei (~6,700 claims con 0.01 ETH; a gas 0.1 gwei ~400 claims con 0.01 ETH). **Enviar 0.01 ETH Base a `0x97aD…` (recomendado; recargar con alerta <0.002 ETH).**
- **Deployer `0xc52BB…`:** ya tiene `0.0008608 ETH`, suficiente para deploy + roles (~0.000017 ETH). Opcional enviar 0.001 ETH extra como margen; no es obligatorio.
- `0x00c9` / `0xc52BB` son owners de Safes; cualquier acción admin posterior al deploy (grant/revoke/pause) requiere 2/3 firmas vía Safe UI/API.
- `convertToLiquidity` sigue en bytecode pero no se expone ni usa; no anunciar; revisar legal/económico si algún día se usa.
- Panel admin de conciliación/claims y `pbox_daily_earn_cap_per_wallet` quedan como siguiente iteración operativa (no bloquean deploy).
- Producción sigue en **testnet Ethereum Sepolia**; cambiar env PBOX a mainnet sólo al ejecutar el deploy aprobado.

## 6. GO / NO-GO

- **GO staging/testnet:** validado E2E completo + roles + TMA auth/link + Safe ownership + Core worker.
- **GO mainnet técnico:** script de deploy corregido y dry-run OK; Safes deployados; worker configurado.
- **Pendiente para ejecutar mainnet:** (1) backup de archivos `.pbox-*.env` por Marco; (2) enviar ETH Base al worker `0x97aD…` (0.01 ETH) y opcional 0.001 ETH al deployer `0xc52BB…`; (3) confirmación explícita de Marco para ejecutar deploy mainnet y cambiar env Vercel a `PBOX_CHAIN_ID=8453`/contrato nuevo.
