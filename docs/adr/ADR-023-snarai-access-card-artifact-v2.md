# ADR-023 · S'Narai Access Card + Artifacts v2 (Opción A)

**Estado:** **DESPLEGADOS en Base 8453 (2027-01-01).** `SnaraiAccessCard` = `0x86531b0a5ac693dc36eb0f179c2c67f13707d78e`; `SnaraiArtifact` = `0x380522902DeF2B20eb603e8552E746b2a0faC9A5`. Ownership de ambos = `W2EGovernor 0x9F753EB3DC20E6cfF0F552658F5b1E3d51C2Db9b`; minters = `0x97aDe…6806`, `0xc52BB…1954`, `0x5aea…2ed6`. Holder migrado `0x084F…5de10`: 1 Access Card + 1 artefacto. `W2EGovernor.licenseToken` actualizado al nuevo `SnaraiArtifact` (votos on-chain ahora desde artefactos).
**Fecha:** 2027-01-01.
**Relacionado:** ADR-022 (red/PHI), legacy Pandora's (`/pay/snarai/...`, `/api/dao/register-holder`, `ensure-pandora-key`).

## 1. Decisión

Se separan dos activos on-chain para S'Narai, propiedad de Pandora's:

1. **`SnaraiAccessCard`** (`contracts/core/SnaraiAccessCard.sol`)
   - ERC-721 soulbound (no transferible), **máximo 1 por wallet** (`_hasClaimed` + `balanceOf == 0`).
   - Emisión por `adminMint(address)`/`mint(address)` de un minter autorizado (relay/worker de Pandora's, compatible con `ensure-pandora-key`) o `claim()` si el owner abre el claim público.
   - **No otorga poder de voto** (0 votos); es acceso/membresía.
2. **`SnaraiArtifact`** (`contracts/core/SnaraiArtifact.sol`)
   - ERC-20 con `decimals = 0`: **1 artefacto = 1 voto**.
   - Expone `getVotes(address) = balanceOf` y `totalMinted() = totalSupply` — compatible con el `W2EGovernor` actual sin cambiar su código (`setLicenseToken(artifact)`).
   - `mintArtifact(to, amount, phaseId)` sólo por minter autorizado, tras pago/orden confirmada en Pandora's; registra `phaseMinted[phaseId]`.
   - `MAX_SUPPLY = 1,000,000`.
3. **Fases/precios:** la fuente de verdad pública sigue siendo `projects.w2e_config` (fases Fundador/Estratégica/Pública y precios), consumida por el checkout legacy `/pay/snarai/[tier]`, admin y Agora (misma configuración, sin hardcodear en Agora). El contrato de artefactos no custodia el precio: el pago ocurre en Pandora's Payment Core (Fast Lane/checkout) y el minter emite tras confirmación.
4. **Hermes:** el pack de conocimiento se alineó para indicar que las fases/precios/disponibilidad vigentes se muestran en la ficha Agora y checkout oficial de Pandora's, sin garantías de rendimiento. Requiere re-publicación del pack al vault (Kubo/Pinata) para que el runtime de Hermes lo use.

## 2. Migración operativa (pendiente de ejecución)

1. Auditoría de `SnaraiAccessCard` y `SnaraiArtifact` + revisión legal (no inversión; credenciales/artefactos de utilidad).
2. Desplegar ambos contratos en Base 8453 con owner inicial → transferir ownership al Governor/Safe correspondiente.
3. Configurar minters (worker/relay de Pandora's) en ambos contratos.
4. Llamar `W2EGovernor.setLicenseToken(SnaraiArtifact)` (owner actual `0x5aea…` o gobernanza) para que el poder de voto sea el de artefactos.
5. Migrar continuidad: holder actual `0x084F…5de10` recibe 1 Access Card + 1 artefacto (o la asignación que apruebe S'Narai) para conservar su voto.
6. Actualizar legacy:
   - `ensure-pandora-key`: `adminMint` ahora existe en Access Card (1 por wallet).
   - `/pay/snarai/[tier]` y aprobación admin: tras pago confirmado, el relay/worker llama `SnaraiArtifact.mintArtifact(wallet, quantity, phaseId)`; `register-holder` sigue sincronizando `dao_members`.
   - Retirar el uso de `W2ELicense.mintWithPayment` como flujo de compra (queda el contrato legacy sólo para su holder actual / histórico).
7. Publicar pack Hermes actualizado y verificar `/marketplace/daos/snarai` (vote) y `/pay/snarai/...`.

## 3. Consecuencias

- Se cumple: 1 Access Card por usuario; 1 artefacto = 1 voto; precios/fases desde Pandora's; DAO con W2EGovernor actual.
- Mientras no se despliegue v2, la producción debe mantener **cerrada la venta primaria** de `W2ELicense` actual (hoy `primaryOpen=true` y `licensePrice=0` permiten mint gratis ilimitado) o no exponer el mint en Agora.


## 4. Cómo desplegar (cuando exista la llave y la configuración)

Desde `packages/protocol-deployer`:

```bash
# 1) Plan (no envía transacciones)
SNARAI_V2_NETWORK=base bun run scripts/deploy-snarai-v2.ts

# 2) Deploy real en Base (requiere llave y configuración explícita)
SNARAI_V2_APPLY=1 \
SNARAI_V2_NETWORK=base \
SNARAI_V2_OWNER=0x<Safe/Governor final> \
SNARAI_V2_ACCESS_MINTER=0x<relay/worker Access Card> \
SNARAI_V2_ARTIFACT_MINTER=0x<worker/relay Artifact> \
SNARAI_V2_GOVERNOR=0x9F753EB3DC20E6cfF0F552658F5b1E3d51C2Db9b \
SNARAI_V2_MIGRATE_WALLET=0x084F1b08B1b8e75a337849166dfAFd3421C5de10 \
bun run scripts/deploy-snarai-v2.ts
```

El script: despliega `SnaraiAccessCard` y `SnaraiArtifact`, configura minters, migra opcionalmente al holder actual (1 card + 1 artefacto), transfiere ownership y sólo ejecuta `W2EGovernor.setLicenseToken` si el signer es owner del Governor.

**Estado actual del intento:** `SNARAI_V2_NETWORK=base bun run scripts/deploy-snarai-v2.ts` en modo plan reporta faltantes `SNARAI_V2_OWNER`, `SNARAI_V2_ACCESS_MINTER`, `SNARAI_V2_ARTIFACT_MINTER` y no hay llave de deployer en el entorno; no se envió ninguna transacción.


## 5. Despliegue ejecutado (2027-01-01)

- `SnaraiAccessCard`: `0x86531b0a5ac693dc36eb0f179c2c67f13707d78e` (tx deploy `0x302bddff4f7420e42847703312fa1b718328f3a9a9a2bb82f75cb2b4de474911`).
- `SnaraiArtifact`: `0x380522902DeF2B20eb603e8552E746b2a0faC9A5`.
- `W2EGovernor.licenseToken` antes `0xd2d5EcF7e2617ff900c22D70E24F7ca2cd2111dF` → después `0x380522902DeF2B20eb603e8552E746b2a0faC9A5`.
- Holder `0x084F1b08B1b8e75a337849166dfAFd3421C5de10`: AccessCard `hasCard=true`; Artifact `balanceOf=1`, `getVotes=1`, `phaseMinted(1)=1`.
- Owner de ambos = Governor; `publicClaimOpen=false` (la emisión se hace por minter/adminMint desde Pandora's).
- Config pública actualizada en `projects.w2e_config` para proyecto 17: `accessCardAddress` y `artifactAddress` (expuestos por `/api/projects/[slug]` en allowlist).
- `AgoraDaoClient` lee poder de voto/balance del artifact; `AgoraRwaActions` lee Access Card del contrato de acceso; `/api/dao/metrics` y `/api/dao/members` leen holders on-chain del artifact (1 miembro, 1 voto, 1 artefacto).
- Pendiente de cutover: aprobación admin/Fast Lane debe llamar `SnaraiArtifact.mintArtifact` tras pago confirmado; `ensure-pandora-key` usa `accessCardAddress` y requiere `RELAY_PRIVATE_KEY` minter en producción; cerrar venta primaria de `W2ELicense` legacy.
