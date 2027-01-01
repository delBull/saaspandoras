# ADR-022 · Red de ejecución Agora/W2E y regularización de PHI (S'Narai)

**Estado:** implementado en código; regularización on-chain de PHI pendiente de gobernanza.
**Fecha:** 2027-01-01.
**Ámbito:** `apps/dashboard/src/components/modals/ArtifactPurchaseModal.tsx`, `AgoraRwaActions`, `AgoraDaoClient`, `packages/protocol-deployer/src/deploy.ts`, W2ELicense/W2EGovernor/W2EUtility (Base 8453).

## 1. Decisión — cadena por entorno

- **Producción (Vercel / build de producción):** se usa la cadena real del proyecto. Para S'Narai es **Base mainnet 8453** y sus direcciones desplegadas (`W2ELicense 0xd2d5…11dF`, `W2EGovernor 0x9F75…Db9b`, `W2EUtility 0x245A…b738`).
- **Local dev:** se mantiene **Sepolia (11155111)** de forma intencional para probar transacciones sin tocar mainnet. `IS_PROD = NEXT_PUBLIC_VERCEL_ENV === 'production' || NODE_ENV === 'production'`.
- **Lecturas:** Agora/W2E usa `chainWithOwnRpc` (Alchemy si existe; si no, `base-rpc.publicnode.com`) para evitar 429/403 del RPC público de thirdweb. Las métricas/miembros del DAO se leen vía JSON-RPC en `lib/dao/onchainLicense.ts`.

**Consecuencia:** en local un proyecto con `chainId = 8453` abre el modal de artefactos apuntando a Sepolia por diseño; para probar transacciones locales debe usarse un proyecto/contrato de testnet. En producción el modal usa Base 8453 con los datos reales del proyecto.

## 2. Estrategia de propuestas (CreateProposalModal)

- **Texto / señal:** off-chain en `governance_events` (`type = off_chain_signal`), **sin gas**. No llama `propose()` porque `W2EGovernor.propose` exige `targets.length > 0`.
- **On-chain (gas):** solo Transferencia (targets/values/calldatas alineados) y operaciones vinculantes de gobernanza/owner.
- **Prioridad del owner:** las acciones administrativas sin consenso no se envían como propuestas de texto; si requieren cambio on-chain deben ir por `propose`/`execute` con target válido. `vote(uint256,bool)` exige licencia con `getVotes > 0`.

## 3. PHI (W2EUtility) — estado real y regularización

**Config del proyecto:** `utilityToken.initialSupply = 80,400`, `maxSupply = 80,400`, `teamAllocationBps = 1000` (8,040), `pandorasAllocationBps = 500` (4,020), `feePercentage = 300`.

**On-chain actual:**
- `name = S'Narai Utility`, `symbol = PHI`, `decimals = 18`, `totalSupply = 0`, `paused = false`.
- `owner = W2EGovernor`, `w2eLoomAddress = W2ELoomV2`, `transfersEnabled = false`, `treasuryAddress = 0x0`.
- `mint(address,uint256)` es `onlyW2ELoom`; **W2ELoomV2 no tiene ninguna función que llame `utilityToken.mint()`** (solo consulta `balanceOf` para stakes).

**Causa raíz:** el script de despliegue intentaba `utilityContract.mint(...)` desde el deployer, pero `onlyW2ELoom` lo revertía y el `catch` lo silenciaba; ownership se transfirió al Governor después. Por eso las asignaciones iniciales nunca se acuñaron.

**Corrección preventiva (aplicada):** `packages/protocol-deployer/src/deploy.ts` ahora usa temporalmente al deployer como `w2eLoomAddress` (aún es owner antes de transferir ownership), acuña asignaciones, **restaura el Loom real** y luego transfiere ownership al Governor. Aplica a despliegues futuros, no al contrato ya desplegado.

**Regularización del contrato actual (no ejecutada; requiere propuesta on-chain aprobada + revisión legal/contratos):**
1. Propuesta on-chain a `W2EUtility` para `setW2ELoomAddress(<minter temporal controlado>)` (owner es el Governor; `transfersEnabled` sigue false, condición del contrato).
2. El minter acuña las asignaciones aprobadas (equipo/Pandora's/tesorería) según acuerdo.
3. Propuesta para restaurar `w2eLoomAddress` al `W2ELoomV2` real.
4. Propuestas para `enableTransfers()` y `setTreasuryAddress(<treasury>)` cuando corresponda.
5. Registrar evidencia y conciliar `dao_members`/métricas (ya no se muestran asignaciones PHI como poder de voto: el poder de voto es 1 licencia = 1 voto de W2ELicense).

## 4. S'Narai: fases, licencias y verdad de Hermes

- **On-chain (W2ELicense):** ERC-721A, `symbol = SNARAI` (≠ `w2e_config.licenseToken.symbol = VHORA`), `maxSupply = 1,000,000` (≠ `1,000` en config), `licensePrice = 0`, `primaryOpen = true`, `totalSupply = 1`. No existen `getPhasePrice`/`price`; las fases 50/75/100 del `w2e_config` no tienen cobro on-chain.
- **Hermes knowledge v1.1 (vigente):** S'Narai no publica precios, montos, fases ni número de títulos por nivel; niveles oficiales Explorador/Residente/Embajador/Riviera Owner; el producto es Título de Propiedad bajo Aztecas Hub S.A.P.I. de C.V.; no "hotel", "noches", "CPs", "fideicomiso/NOM-151".
- **Decisión pendiente de S'Narai:** actualizar el pack de Hermes y el contrato para publicar fases/precios, o limpiar el `w2e_config`/UI para alinearse a la doctrina Hermes vigente. Hasta entonces la UI muestra el precio on-chain real (`Gratis`) y advierte que las fases no tienen precio on-chain.

## 5. Referencias
- Contract build-info: `packages/protocol-deployer/artifacts/build-info/43da792e4307b2bc5d0ef05d70a3483a.json`
- Pack Hermes: `packages/hermes-core/src/packs/snarai_knowledge_v1.1/`
- `docs/AGORA-BLOCKCHAIN-VALIDATION-2027-01.md`
