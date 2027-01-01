# Agora — Validación on-chain DAO S'Narai (Base 8453) — 2027-01

**Método:** lecturas JSON-RPC directas a Base (`eth_call`, `eth_getCode`, `eth_getLogs`) + revisión de ABIs/artefactos de `packages/protocol-deployer` + validación de UI/rutas locales. Sin firmar transacciones.

## 1. Contratos desplegados (código verificado en Base 8453)

| Contrato | Dirección | Código | Estado |
|---|---|---|---|
| W2ELicense (Access / licencias) | `0xd2d5EcF7e2617ff900c22D70E24F7ca2cd2111dF` | 9,619 bytes | Activo |
| W2EGovernor (DAO) | `0x9F753EB3DC20E6cfF0F552658F5b1E3d51C2Db9b` | 7,531 bytes | Activo |
| W2EUtility (PHI) | `0x245AdebFbB33448D2C0Be4907903d61D58CfB738` | 9,660 bytes | Activo, supply 0 |
| W2ELoomV2 | `0x130191CC25d2205F6531583531BE5c7Ca1C02c59` | 6,515 bytes | Activo, 0 tareas |
| Treasury | `0x555a14Fe71270882a5EA038D61F5Eb90b2092c1a` | 6,449 bytes | USDC 0 |
| Registry | `0x6b123bEB18e1b822A7803Efd871Ef49bf6E5B569` | 2,343 bytes | Activo |

## 2. Estado on-chain real

### W2ELicense (ERC-721A, 1 licencia = 1 voto)
- `name = S'Narai`, `symbol = SNARAI`, `licensePrice = 0`, `primaryOpen = true`
- `totalSupply = 1`, `totalMinted = 1`, `maxSupply = 1,000,000`, `remainingSupply = 999,999`
- `ownerOf(1) = 0x084F1b08B1b8e75a337849166dfAFd3421C5de10` → `balanceOf = 1`, `getVotes = 1`
- No existe `getPhasePrice()` ni `price()`; `licensePrice()` es la única fuente de precio (0 = gratis).
- `mintWithPayment(uint256)` es payable y exige `msg.value >= licensePrice * quantity`; con `licensePrice = 0` una llamada `eth_call` de `mintWithPayment(1)` desde una address nueva **sucede** (adquisición de Access Card funcional y gratuita).
- **Aviso:** si en el futuro se llama `setLicensePrice(>0)`, el contrato cobra en ETH nativo (`msg.value`); el modal actual en Base asumía USDC (`value=0`) → habría que corregir el riel de pago antes de poner precio.

### W2EGovernor (gobernador propio, no OpenZeppelin estándar)
- `owner = 0x5aeaE3D13F480a4231dD09D873f5A094424A2ed6`
- `licenseToken = 0xd2d5...11dF`, `w2eLoomAddress = 0x130191...2c59`
- `votingPeriod = 86,400 s` (24 h), `votingDelaySeconds = 100 s`, `executionDelay = 3,600 s`, `quorumPercentage = 10 %`
- `proposalCount = 0`, `activeProposalCount = 0` → **no hay propuestas on-chain todavía**
- Funciones reales: `propose(address[],uint256[],bytes[],string)`, `vote(uint256,bool)`, `execute(uint256)`, `proposals(uint256)`, `votes(uint256,address)`, `getProposalState(uint256)`, `canExecute(uint256)`, `proposalCount()`, `getGovernanceMetrics()`
- Eventos reales: `ProposalCreated(uint256,address,string,uint8)`, `VoteCast(uint256,address,bool,uint256)`, `ProposalExecuted(uint256)`
- `vote()` exige `licenseToken.getVotes(msg.sender) > 0`; el holder actual tiene 1 voto.
- `propose()` exige `targets.length > 0` y arrays alineados.

### W2EUtility (PHI)
- `name = S'Narai Utility`, `symbol = PHI`, `decimals = 18`, `totalSupply = 0`, `paused = false`, `currentPhase = 1`. No hay venta ni artefactos PHI en circulación.

### W2ELoomV2
- `isActive = true`, `targetAmount = 0`, `totalRaised = 0`, `taskCount = 0`, `activeTaskCount = 0`.

## 3. Hallazgos y correcciones aplicadas

| Hallazgo | Impacto | Corrección |
|---|---|---|
| `OnChainProposalsList` usaba ABI de Governor OpenZeppelin (`state`, `proposalVotes`, `castVote(uint256,uint8)`, `execute(address[],...)`) que **no existen** en W2EGovernor | Si hubiera propuestas, no se leerían ni se podría votar/ejecutar desde la UI | Reescrito con ABI real: `proposalCount`, `proposals`, `votes`, `canExecute`, `vote(id,bool)`, `execute(id)` y estados calculados por tiempo/ejecución |
| `dao_members` mostraba 2 miembros y 12,060 VP; on-chain hay 1 licencia / 1 voto del holder `0x084F…5de10` | Métricas de gobernanza falsas/obsoletas | `/api/dao/members` y `/api/dao/metrics` ahora leen holders reales de W2ELicense vía JSON-RPC (1 miembro, 1 voto, 1 artefacto) |
| Fases 50/75/100 USDC no existen en contrato; `licensePrice = 0` | El modal mostraba 50 USDC/ETH y llamaba con `value=0`: acuñaba licencias gratis mostrando un cobro inexistente | `resolveArtifactPrice` prioriza `licensePrice()` (0 = Gratis); el drawer muestra “Gratis” + aviso de que las fases no tienen precio on-chain; el modal muestra 0.00 |
| `ArtifactPurchaseModal` forzaba Sepolia en dev aunque el proyecto fuera Base | Lecturas fallaban y precio/disponibilidad no correspondían | Usa la cadena real del proyecto si está configurada |
| `CreateProposalModal` permitía propuesta de texto on-chain con `targets=[]` | `propose()` revierte (`W2E: Empty proposal`) | Texto = señal off-chain; on-chain solo Transferencia con targets |
| Cliente web usaba RPC de thirdweb para lecturas; en local fallaba | Precio/balances/licenses podían quedarse en fallback | Lecturas de Agora y modales usan `chainWithOwnRpc`; fallback RPC Base a `base-rpc.publicnode.com` |

## 4. Pendientes / decisiones de producto

1. **Votar/ejecutar con propuesta real:** no hay propuestas on-chain (`proposalCount = 0`); falta crear la primera con una wallet con licencia/owner y firmar para probar votación end-to-end. La UI ya usa la ABI correcta.
2. **Artefactos con precio:** hoy `licensePrice = 0` y no hay contrato de artefactos ni `getPhasePrice`. Adquirir “artefactos” acuña licencias `W2ELicense` gratuitas. Si se quiere cobrar 50/75/100 USDC o vender PHI, hay que configurar el contrato/riel (y si es ETH nativo, corregir pago en el modal; si es USDC, implementar `approve` + transferencia).
3. **PHI (W2EUtility)** sin supply ni venta; **Loom** sin tareas/fondos.

## 5. Validación UI / iPad / nativa

- `tsc` dashboard y mobile: 0 errores.
- Rutas locales verificadas: `/marketplace/daos/snarai` (métricas on-chain 1/1), `?tab=proposals` (estado honesto sin propuestas), `/marketplace/snarai` + `?action=panel|access|artifacts` (precio on-chain Gratis, modal 0.00), `/marketplace/catalog`.
- Capturas iPad vertical/horizontal (1024×1366, 1366×1024): layout, columna RWA arriba derecha, DAO sidebar derecho sticky full-height y catálogo se adaptan.
- Build nativo: build 8 en producción; build simulator `454d0257-35be-48b7-a6f1-1ba213479dc2` instalado y abierto en iPad simulator (home responsive validada). El wordmark actualizado requiere build 9 para producción/TestFlight.


## 6. Actualización 2027-01-01 (segunda revisión)

### Red por entorno
- `ArtifactPurchaseModal` restaurado a la estrategia intencional: **local dev = Sepolia (11155111)** para pruebas; **producción = cadena real del proyecto (S'Narai Base 8453)**. `IS_PROD` usa `NEXT_PUBLIC_VERCEL_ENV === 'production' || NODE_ENV === 'production'` para no depender de una sola variable.
- Lecturas on-chain de Agora y APIs DAO usan RPC propio/JSON-RPC directo (`base-rpc.publicnode.com` fallback).

### PHI (W2EUtility) — no estaba cuadrado
- Config del proyecto: `initialSupply = 80,400`, team 10% = 8,040, Pandora's 5% = 4,020.
- On-chain: `totalSupply = 0`, `transfersEnabled = false`, `treasuryAddress = 0x0`, `owner = W2EGovernor`, `w2eLoomAddress = W2ELoomV2`.
- `mint()` es `onlyW2ELoom`; **W2ELoomV2 no llama `utilityToken.mint()`** en ninguna función. El deploy intentó mintear desde el deployer, falló y el error se tragó en `catch`. Las filas `dao_members` 8,040/4,020 eran asignaciones PHI, no poder de voto de licencias.
- **Corregido para futuros despliegues:** `packages/protocol-deployer/src/deploy.ts` usa temporalmente al deployer como `w2eLoomAddress` (es owner antes de transferir), mintea, restaura el Loom real y luego transfiere ownership al Governor.
- **Contrato actual:** requiere gobernanza para regularizar (setW2ELoomAddress temporal + mint + restaurar; luego enableTransfers y setTreasuryAddress). Ver `docs/adr/ADR-022-agora-w2e-chain-and-phi-snarai.md`; no ejecutado.

### Fases / Hermes
- On-chain W2ELicense: `licensePrice = 0`, `symbol = SNARAI`, `maxSupply = 1,000,000` (config DB decía `VHORA` / `1,000`), sin `getPhasePrice`/`price`; las fases 50/75/100 no tienen cobro on-chain.
- Hermes knowledge v1.1 (vigente) prohíbe publicar precios, montos, fases y número de títulos por nivel; el `w2e_config` tiene datos legacy que no coinciden. Pendiente decisión de S'Narai para alinear pack/config/contrato.

### Propuesta inicial
- Creada como **señal off-chain** (sin gas) en `governance_events` (id 1, projectId 17): “Propuesta inicial S'Narai — Gobernanza, transparencia y regularización de PHI”. Visible en `/marketplace/daos/snarai?tab=proposals` bajo “Señales off-chain”; las propuestas on-chain siguen en 0 (requieren firma).
- `CreateProposalModal`: texto = off-chain gratis; on-chain solo Transferencia con targets (evita revert `W2E: Empty proposal`); no gasta gas en deliberación.


## 7. Cierre 2027-01-01 (tercera pasada)

- **Legacy sync restaurado:** `resolveArtifactPrice` vuelve a usar `tokenPrice` de fase cuando `licensePrice=0`; Agora muestra fases/precios de `w2e_config` y adquisición de artefactos enlaza al checkout legacy `/pay/snarai/<fase>` (mismo flujo/órdenes/`register-holder`/admin). Access Card gratuita conserva su modal; 2º mint bloqueado en UI para wallet con acceso.
- **Seguridad:** `/api/projects/[slug]` sanitizado (sin secrets/botConfig/utilityToken/PII/webhooks); `POST /api/governance-events` exige admin session (401 sin auth).
- **Hermes:** pack S'Narai actualizado y re-publicado en Kubo (7 artefactos: business, projects, products, governance, public-faq, dossier, launch-plan). Pinata 403 → sin espejo; Kubo primario verificado 200.
- **Propuesta off-chain id 1** reemplazada por propuesta de proyecto: “Propuesta inicial S'Narai — Título de Propiedad, transparencia y hoja de ruta”.
- **Copy legal ficha S'Narai:** tagline/description actualizados en DB sin rendimientos/plusvalía.
- **W2ELicense v2 (Option A):** contratos `SnaraiAccessCard` + `SnaraiArtifact` compilados (`forge build`), artefactos Hardhat generados y script `deploy-snarai-v2.ts` listo en modo plan. **No desplegados** por falta de llave/config (owner/minters).
- **PHI:** fuera de API/UX; regularización on-chain pendiente al final; deploy script corregido para futuros despliegues.


## 8. Despliegue v2 ejecutado

- `SnaraiAccessCard`: `0x86531b0a5ac693dc36eb0f179c2c67f13707d78e`.
- `SnaraiArtifact`: `0x380522902DeF2B20eb603e8552E746b2a0faC9A5`.
- `W2EGovernor.licenseToken` actualizado a `SnaraiArtifact`; holder `0x084F…5de10` con 1 Access Card + 1 artefacto (1 voto).
- `projects.w2e_config` proyecto 17 actualizado con `accessCardAddress`/`artifactAddress`; APIs DAO leen holders del artifact (1 miembro, 1 voto).
- Pendientes: minteo de artefactos desde checkout/admin tras pago; `RELAY_PRIVATE_KEY` minter en Vercel; cerrar `W2ELicense` primary sale; deploy web/build 9.


## 9. Cierre de venta primaria W2ELicense legacy (en curso)

- Propuesta on-chain creada en W2EGovernor (id **1**, tx `0x23cc9f72432c2a771f0f0b5c0db7494d62df7ea6a004139ab12e28fbf33c8156`):
  `closePrimarySale()` sobre `W2ELicense 0xd2d5EcF7e2617ff900c22D70E24F7ca2cd2111dF`.
- `startTime` = 1798847242 (100 s tras creación); `endTime` = 1798933642 (24 h después). `forVotes=0` al crear.
- Requiere voto a favor con una wallet que tenga artefactos (holder `0x084F…5de10` tiene 1) y `execute(1)` después de `endTime`. Script auxiliar: `packages/protocol-deployer/scripts/act-snarai-governance.ts`.
- **Voto emitido** (autorización explícita modelo B): artefacto operativo #2 minteado al admin `0x5aeaE3D13F480a4231dD09D873f5A094424A2ed6` (tx `0xdc852302033a2d6cdbb00b31067809c5c94081b77a7736b506445c9734f215ec`, `supply 1 -> 2`, `phaseMinted(1)=2`, `getVotes=1`) y voto a favor de la propuesta 1 (tx `0xfecaa52378323cdc27052cf4e4c7b5d1a2f2e27fc6c99cfd8ff87440074ccf2f`): `forVotes=1`, `againstVotes=0`, `state=Active`.
- `endTime = 1798933642` (2027-01-03T02:27:22Z aprox). `executionDelay = 3600 s`; ejecutar `execute(1)` a partir de `endTime + executionDelay = 1798937242` y verificar `W2ELicense.primaryOpen() === false`.
- Mientras tanto, `primaryOpen` sigue `true` en el contrato legacy; Agora ya no lo usa para acceso/votos (Governor apunta a SnaraiArtifact).
