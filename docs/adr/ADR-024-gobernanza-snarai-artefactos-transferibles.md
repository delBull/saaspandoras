# ADR-024 · Gobernanza S'Narai: artefactos transferibles y voto por tenedor actual

**Estado:** decisión de política vigente; **sin cambios de contrato** en esta iteración.
**Fecha:** 2027-01-02.
**Relacionado:** ADR-023 (Access Card + Artifacts v2), `SnaraiArtifact.sol`, `W2EGovernor 0x9F753EB3DC20E6cfF0F552658F5b1E3d51C2Db9b`.

## 1. Decisión

1. **Los artefactos son propiedad transferible.** `SnaraiArtifact` es un ERC-20 (`decimals = 0`) sin bloqueo de transferencia ni burn. Quien adquiere un artefacto puede conservarlo, transferirlo o venderlo.
2. **Vota quien lo tiene en el momento de votar.** `W2EGovernor` consulta `getVotes(address) = balanceOf(address)` en `SnaraiArtifact` al emitir el voto. El peso del voto queda fijado en el registro `votes(proposalId, voter)`; transferir después no altera lo votado.
3. **La Access Card no vota.** `SnaraiAccessCard` es soulbound (1 por wallet, 0 votos) y no se ve afectada por esta política.
4. **No se recortan derechos de propiedad** para mitigar riesgos de gobernanza. Cualquier cambio a snapshot/checkpoints se evaluará como migración constitucional futura, no como parche.

## 2. Riesgos aceptados y mitigación actual

| Riesgo | Estado | Mitigación ahora |
|---|---|---|
| Compra/endeudamiento de artefactos justo antes de votar (whale / flash loan) | Riesgo real por lectura de balance en vivo | Documentar la regla; monitorear transferencias grandes y ventanas de votación; evaluar snapshot en una versión futura del gobernador/token |
| Transferencia después de votar | No cambia el voto ya emitido | Comportamiento esperado; el siguiente voto usa el balance vigente |
| Artefacto operativo #2 en wallet admin (`0x5aea…2ed6`) | Artefacto transferible normal (supply total = 2) | Decidir si se mantiene como artefacto operativo o se mueve a custodia; no bloquea votos ni transfers |
| Confusión Access Card vs artefacto | UI/API ya separan acceso (card) y voto (artifact) | Copy explícito en ficha y DAO; `getVotes` sólo en artifact |

## 3. Opciones evaluadas para el futuro (no implementadas)

1. **Snapshot al `startTime` de la propuesta** (estilo `ERC20Votes` + checkpoints):
   - Requiere nuevo token o nueva versión del gobernador; `W2EGovernor` actual no expone snapshot de poder de voto.
   - Implica migración de holders/estado y actualización de `licenseToken`; blast radius **HIGH**.
2. **Timelock/ventana de gracia más larga**:
   - `votingDelaySeconds = 100` es corto; cambiarlo requiere actualizar gobernador (no hay setter en el ABI actual) o nueva propuesta de gobernanza.
3. **Quórum o thresholds más altos**:
   - `setQuorumPercentage` existe en el contrato (owner). Cambiarlo no impide compra tardía; sólo eleva el umbral. No se ejecuta ahora para no alterar la propuesta 1 en curso.

## 4. Qué hacemos ahora

- Publicar esta regla en documentación y copy de DAO/ficha: **1 artefacto = 1 voto; poder = artefactos en tu wallet al votar; transferible**.
- Mantener `SnaraiAccessCard` soulbound y separada.
- Monitorear transfers de `SnaraiArtifact` y votaciones (alertas operativas) sin bloquear operaciones.
- Si S'Narai o gobernanza lo aprueban más adelante, abrir propuesta para migrar a snapshot con análisis de impacto y plan de migración.

**Clasificación:** `SPECIFICATION / POLICY` (decisión documentada). No hay cambios on-chain en este ADR.
