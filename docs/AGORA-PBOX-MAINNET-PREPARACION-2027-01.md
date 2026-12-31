# PBOX · Preparación deploy Base Mainnet (2027-01)

**Estado:** preparado y validado en dry-run; **NO desplegado en mainnet**.
**Prerrequisito:** E2E completo en testnet (Ethereum Sepolia) ejecutado el 31 dic 2026 (ver `docs/AGORA-PBOX-ACTIVACION-REVISION-2026-12-31.md` §5).

---

## 1. Dry-run real en Base Mainnet (sin enviar transacción)

Comando ejecutado con `PBOX_DRY_RUN=1`, `PBOX_CHAIN_ID=8453`, `PBOX_RPC_URL=https://mainnet.base.org`:

```json
{
  "dryRun": true,
  "chainId": 8453,
  "deployer": "0xc52BB6f53C91ff7134e7508B102E5A22BA415954",
  "factory": "0x00c9f7EE6d1808C09B61E561Af6c787060BFE7C9",
  "rootTreasury": "0x1e92270332F1BAa9c98679c44792997c1A33bD50",
  "admin": "0x00c9f7EE6d1808C09B61E561Af6c787060BFE7C9",
  "minter": "0xDB798e90256C2FDD341ef525C9AFc48d9c7B90Fd",
  "estimatedGas": "2563458",
  "gasPriceWei": "6000643",
  "estimatedCostEth": "0.000015382396303494",
  "balanceEth": "0.000928139357200978",
  "sufficientBalance": true
}
```

- El script `packages/protocol-deployer/scripts/deploy-pbox.ts` **ahora exige en mainnet** `PBOX_ADMIN_ADDRESS`, `PBOX_ROOT_TREASURY_ADDRESS`, `PBOX_FACTORY_ADDRESS` y `PBOX_MINTER_ADDRESS` explícitos (no permite usar el deployer como admin por default). `PBOX_DRY_RUN=1` permite estimar sin firmar/enviar.
- Candidatos usados en dry-run: admin/factory = `SUPER_ADMIN/ADMIN_WALLET` (`0x00c9…`), rootTreasury = `ROOT_TREASURY_ADDRESS` (`0x1e92…`), minter = worker testnet (`0xDB79…`). **Pendiente confirmación de Marco**, idealmente admin/factory en multisig y un worker minter nuevo dedicado para mainnet.

## 2. Prácticas de seguridad ya verificadas en testnet

- `PBOXToken` desplegado con bytecode (`eth_getCode` 20,222 chars), `name=Pandora's BOX Token`, `symbol=PBOX`, `decimals=18`, `MAX_TOTAL_SUPPLY=100,000,000e18`, `paused=false`.
- `DEFAULT_ADMIN_ROLE` y `ADMIN_ROLE` presentes para admin; `MINTER_ROLE` sólo worker minter (en testnet el deployer también quedó minter porque `factory=deployer`; en mainnet el constructor otorga `MINTER_ROLE` a `factory` = admin/multisig, **no al deployer**).
- `eth_call`/`eth_estimateGas` de `mint` desde una cuenta aleatoria **revierte** con `AccessControl: missing role MINTER_ROLE` (prueba adversarial real).
- `mint` on-chain desde worker vía outbox confirmó receipt `status=1`, `balanceOf=5 PBOX`, sin simulación (y segunda E2E autoprovision con 1 PBOX confirmada).
- Roles verificados en testnet: `DEFAULT_ADMIN_ROLE`/`ADMIN_ROLE` = admin; `MINTER_ROLE` = worker; `eth_call mint` desde cuenta aleatoria revierte `AccessControl: missing role`.
- `convertToLiquidity` no se expone ni se usa (quema sin transferir backing asset on-chain; revisión legal/económica pendiente).

## 3. Checklist antes de enviar mainnet

- [ ] Confirmar `admin`/`factory` (preferible multisig), `rootTreasury`, y `minter` worker **nuevo** (no reutilizar llave admin; no reutilizar necesariamente la de testnet).
- [ ] Confirmar red Base 8453 y RPC de producción (`PBOX_RPC_URL`, idealmente Alchemy/QuickNode con API key en Vercel sensitive; `https://mainnet.base.org` sirve para deploy/dry-run).
- [ ] Confirmar balance del deployer en Base (dry-run: 0.000928 ETH; costo estimado 0.000015 ETH; suficiente; considerar margen si sube baseFee).
- [ ] Confirmar tasa EARN Harvest Credits→PBOX 10:1 y presupuesto/daily cap inicial de emisión.
- [ ] Ejecutar `PBOX_DRY_RUN=1` de nuevo inmediatamente antes del deploy real y revisar `sufficientBalance`.
- [ ] Deploy real (sólo tras aprobación explícita):
  ```bash
  # desde packages/protocol-deployer con env cargado (sin imprimir llaves)
  PBOX_CHAIN_ID=8453 PBOX_RPC_URL=https://mainnet.base.org \
  PBOX_ADMIN_ADDRESS=... PBOX_ROOT_TREASURY_ADDRESS=... \
  PBOX_FACTORY_ADDRESS=... PBOX_MINTER_ADDRESS=... \
  bun scripts/deploy-pbox.ts
  ```
- [ ] Verificar bytecode/ABI en explorador (BaseScan), `name/symbol/decimals/maxSupply`, roles (`hasRole(MINTER_ROLE, worker)=true`, `hasRole(MINTER_ROLE, deployer)=false`), `paused=false`.
- [ ] Probar `eth_call mint` desde cuenta aleatoria → debe revertir; `grantRole` sólo desde admin; no `renounce`/transferir ownership sin plan.
- [ ] Cambiar en Vercel Production: `PBOX_TOKEN_ADDRESS`, `PBOX_MINTER_PRIVATE_KEY` (worker mainnet), `PBOX_RPC_URL`, `PBOX_CHAIN_ID=8453`, `PBOX_CLAIM_ENABLED=true`; redeem/restart Core y verificar `/internal/pbox/status` con `configured:true`.
- [ ] Smoke test mainnet con monto mínimo (1-5 PBOX) → receipt `status=1`, `balanceOf` coincide; luego habilitar emisión masiva.
- [ ] Presupuesto de gas del worker + alerta de saldo bajo + conciliación Core↔Base + pausa de emergencia (`pause()` admin) documentada.
- [ ] Rollback: pausar token + `PBOX_CLAIM_ENABLED=false`; los claims pendientes quedan en cola/fail-closed sin simulación.

## 3.b Configuración mainnet guardada (preparada, NO desplegada)

Guardada localmente con permisos `600` en `/Users/Marco/Documents/Company/Crypto/Pandoras/DApps/saaspandoras/.pbox-mainnet-secrets.env` (fuera del repo; no commitear):
- `PBOX_CHAIN_ID=8453`
- `PBOX_RPC_URL` = RPC Alchemy Base mainnet ya usado por Edge (sensitive)
- `PBOX_ADMIN_ADDRESS` y `PBOX_FACTORY_ADDRESS` = `0x00c9f7EE6d1808C09B61E561Af6c787060BFE7C9`
- `PBOX_ROOT_TREASURY_ADDRESS` = `0x1e92270332F1BAa9c98679c44792997c1A33bD50`
- `PBOX_MINTER_ADDRESS` = **worker mainnet nuevo** `0x97aDe1840547b3718E2B33358CfD286c9Ec86806` (no reutiliza el worker de testnet `0xDB79…`); llave privada sólo en el archivo local y se cargará a Vercel sensitive al desplegar.
- `PBOX_DRY_RUN=1` (cambiar a 0 sólo al aprobar el deploy).

⚠️ **Hallazgo de seguridad a confirmar antes de mainnet:** `0x00c9…` y `0x1e9227…` **no tienen bytecode en Base mainnet** (`eth_getCode=0x`; son EOA/cuenta delegada en Sepolia). Si se esperaba un Safe multisig, hay que desplegar el Safe en Base mainnet o cambiar `PBOX_ADMIN_ADDRESS`/`PBOX_FACTORY_ADDRESS` por la dirección multisig real antes del deploy. No desplegar mainnet con admin EOA si se quiere multisig.

## 4. Bloqueos funcionales aún abiertos (no de contrato)
- **EARN productivo:** ✅ puente Edge Harvest Credits→PBOX 10:1 implementado y validado E2E con Telegram real en testnet (ver doc de revisión §5); falta definir otras fuentes EARN (misiones nativas, marketplace) y presupuesto/época formal.
- **Daily cap:** ✅ implementado y activo (`pbox_daily_cap_per_wallet=1000` inicial, configurable en admin/economy); sólo tope por tx 10,000 + tope diario.
- **Panel admin/conciliación** de claims pendientes/fallidos y métricas de emisión: pendiente (API/UI).
- **Legal/compliance** de copy y términos para token de utilidad en mainnet y revisión del modelo económico (`AGORA-ECONOMIA-PBOX-SOSTENIBLE-2027-01.md`).
