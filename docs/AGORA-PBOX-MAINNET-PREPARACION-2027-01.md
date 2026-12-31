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

- [x] Admin/factory = Safe Admin `0x02CDc20598aD244ED675A59C294801e81A5c7d9b`; rootTreasury = Safe Treasury `0xe258c60ab56FD3eE60AbF0efcc476C8B80E5751f`; minter worker mainnet nuevo `0x97aDe1840547b3718E2B33358CfD286c9Ec86806` (no reutiliza testnet `0xDB79…`).
- [x] Red Base 8453 y RPC Alchemy de producción guardados en `.pbox-mainnet-secrets.env`.
- [ ] Confirmar balance/fondos del deployer `0xc52BB…5954` (0.0008608 ETH; costo ~0.0000154 ETH; suficiente; Marco puede enviar más ETH Base ahí como margen).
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

## 3.b Multisig Safes desplegados en Base mainnet (31 dic 2026) y configuración guardada

Se desplegaron **dos Safe multisig 2-of-3** con Safe v1.4.1 (factory `0x4e1D…ec67`, singleton SafeL2 `0x29fc…C762`, fallback `0xfd07…Ec99`), usando como deployer `0xc52BB…5954` (admin wallet, gas mínimo):

| Safe | Address | Owners (2/3) | Deploy tx | Bloque |
|---|---|---|---|---|
| **PBOX Admin/Factory** | `0x02CDc20598aD244ED675A59C294801e81A5c7d9b` | `0x00c9…E7C9` (super admin protegido), `0xc52BB…5954`, signer A `0x3a555b0ed9278051b8cfA52EFb7D21395B763976` | `0xa778943063fd1c7e65fa60a4d0cd4bcfef6e1924e2035b2678d443926a6881ec` | 77747055 |
| **PBOX Treasury (rootTreasury)** | `0xe258c60ab56FD3eE60AbF0efcc476C8B80E5751f` | `0x00c9…E7C9`, `0xc52BB…5954`, signer B `0x60AFF5f7bFEf26c3a3FD99E969C053C1BE85d927` | `0x1644f084ded93d5c956910e6172b22b5ec2b9bffd4557abb3475a22516c40df7` | 77747066 |

- `eth_getCode` = 344 chars en ambos; `getOwners`/`getThreshold=2` verificados on-chain.
- La dirección **`0x00c9f7EE6d1808C09B61E561Af6c787060BFE7C9`** se usó **sólo como owner**; nunca se accedió ni expuso su llave privada. Es el activo más sensible: no pedirla, no imprimirla, no guardarla en repo.
- Llaves nuevas de signer A/B guardadas en `/Users/Marco/Documents/Company/Crypto/Pandoras/DApps/saaspandoras/.pbox-multisig-secrets.env` (`chmod 600`, fuera del repo) junto con las direcciones Safe; **hacer backup offline/password manager**. Si se pierde ese archivo, aún se puede operar con `0x00c9` + `0xc52BB` (2/3).
- Config mainnet actualizada en `/Users/Marco/Documents/Company/Crypto/Pandoras/DApps/saaspandoras/.pbox-mainnet-secrets.env` (`chmod 600`, no commitear):
  - `PBOX_CHAIN_ID=8453`, `PBOX_RPC_URL` = Alchemy Base mainnet
  - `PBOX_DEPLOYER_ADDRESS` = `0xc52BB6f53C91ff7134e7508B102E5A22BA415954` (admin wallet; aquí se puede enviar ETH Base para el deploy)
  - `PBOX_ADMIN_ADDRESS` = `PBOX_FACTORY_ADDRESS` = `0x02CDc20598aD244ED675A59C294801e81A5c7d9b`
  - `PBOX_ROOT_TREASURY_ADDRESS` = `0xe258c60ab56FD3eE60AbF0efcc476C8B80E5751f`
  - `PBOX_MINTER_ADDRESS` = worker mainnet nuevo `0x97aDe1840547b3718E2B33358CfD286c9Ec86806`; llave privada sólo en ese archivo local (se cargará a Vercel sensitive al desplegar).
  - `PBOX_DRY_RUN=1` (cambiar a `0` sólo al aprobar el deploy).

**Dry-run con Safes, script corregido y contrato sin `convertToLiquidity` (Base 8453, 1 ene 2027):** deployer `0xc52BB…5954`, balance `0.0008608268 ETH`, factory/admin final `0x02CD…7d9b`, rootTreasury `0xe258…751f`, minter `0x97aD…6806`; gas deploy `1,956,982` + roles `300,000`; gasPrice `6,000,000 wei`; costo total estimado **`0.00001354 ETH`**; `sufficientBalance: true`. El deployer `0xc52BB` puede recibir ETH Base adicional si Marco quiere margen. Ver auditoría completa en `docs/AGORA-AUDITORIA-PRE-MAINNET-2027-01.md` y compliance en `docs/AGORA-LEGAL-COMPLIANCE-MAINNET-2027-01.md`.

## 3.c Deploy MAINNET ejecutado (1 ene 2027)

- **Contrato PBOX en Base mainnet (chainId 8453):** `0xA936aE8409F856c93daf93A508D9526B169162aD` (misma dirección determinística que el contrato limpio de Sepolia porque el deployer compartió nonce; redes distintas).
- **Deployer:** `0xc52BB6f53C91ff7134e7508B102E5A22BA415954`; gas price legacy `11,000,000 wei` fijado por el script (`baseFee*2 + 0.001 gwei`). El `eth_maxPriorityFeePerGas` del RPC (1.5 gwei) hacía fallar la estimación por balance insuficiente; corregido en `packages/protocol-deployer/scripts/deploy-pbox.ts`.
- **Verificación on-chain Base:**
  - `factory = 0x02CDc20598aD244ED675A59C294801e81A5c7d9b` (Safe Admin/Factory)
  - `rootTreasury = 0xe258c60ab56FD3eE60AbF0efcc476C8B80E5751f` (Safe Treasury)
  - `DEFAULT_ADMIN_ROLE` / `ADMIN_ROLE` = Safe Admin `true`; deployer `[false,false,false]`
  - `MINTER_ROLE` worker `0x97aDe1840547b3718E2B33358CfD286c9Ec86806` = `true`; admin minter `true` por herencia de `_grantRole` al Safe
  - `paused=false`, `name="Pandora's BOX Token"`, `symbol=PBOX`, `decimals=18`, `totalSupply=0`, `MAX_TOTAL_SUPPLY=100,000,000e18`, `eth_getCode` 15,244 chars, ABI sin `convertToLiquidity`.
- **Config producción Core (Vercel Production):** `PBOX_TOKEN_ADDRESS=0xA936…62aD`, `PBOX_CHAIN_ID=8453`, `PBOX_RPC_URL` Alchemy Base mainnet, `PBOX_MINTER_PRIVATE_KEY` worker mainnet nuevo, `PBOX_CLAIM_ENABLED=true`; redeploy `pandoras-dashboard-1hb4bn9wy-deltoros-projects.vercel.app` READY. Smoke S2S `GET /api/v1/internal/pbox/status` → `configured=true`.
- **Gas del worker:** deployer envió `0.0003 ETH` Base al worker `0x97aD…6806` (tx `0x343ee43a21875139ce94fcb489e4fc8d1e38e244a3723441150115529e233b06`, status 1, bloque 77757916) como colchón inicial (~200 claims al gas actual). Deployer quedó con `~0.000537 ETH`. **Recomendado: Marco envía 0.01 ETH Base al worker** para operación prolongada.
- **Smoke mint mainnet:** claim de 1 PBOX encolado vía S2S (`claimId 123a8ddc-be3f-4bcb-bf5d-365f86fabe41`) para wallet `0x0cbb454abc2b9a54526a77ccb625e77ea6d31837`; procesado por el cron `*/5` de `/api/cron/process-outbox`: outbox `processed`, claim `CONFIRMED`, tx `0x48968e096371b452d80b85a537c20e443f5ed04830731c710940d0ffe70c04d4` (block 77758783, status 1, gasUsed 77,068); `balanceOf(wallet)=1.0 PBOX`, `totalSupply=1.0 PBOX` en Base mainnet. Worker quedó con `0.00029915 ETH`.
- **Ledger previo testnet:** los 3 wallets E2E tenían todo su saldo reclamado (`totalEarned=claimed`, `available=0`, `reserved=0`), sin claims pendientes; no hay saldo testnet reclamable en mainnet.

## 4. Bloqueos funcionales aún abiertos (no de contrato)
- **EARN productivo:** ✅ puente Edge Harvest Credits→PBOX 10:1 implementado y validado E2E con Telegram real en testnet; falta definir otras fuentes EARN (misiones nativas, marketplace) y presupuesto/época formal.
- **Daily cap:** ✅ tope de reclamo `pbox_daily_cap_per_wallet=1000` + tope de ganancia `pbox_daily_earn_cap_per_wallet=1000` (migración 0155 aplicada), configurables en admin/economy.
- **Panel admin/conciliación:** ✅ implementado (`/admin?tab=pbox`, API `/api/admin/pbox/claims`, lectura on-chain + gas worker + reintento auditado).
- **Legal/compliance:** ✅ guardrails técnicos y copy + checklist en `docs/AGORA-LEGAL-COMPLIANCE-MAINNET-2027-01.md`; **pendiente revisión formal de ToS/riesgo por counsel** antes de anuncio público.
- **Worker gas:** colchón inicial `0.0003 ETH`; pendiente fondeo recomendado de `0.01 ETH` por Marco para operación prolongada.
