# Agora · Legal & Compliance para PBOX mainnet (2027-01)

**Estado:** checklist técnico-operativo y registro de cambios de producto. **No es asesoría legal.** La revisión por abogado/counsel en las jurisdicciones donde se opere (México/LatAm, UE, EE. UU. si aplica) es **prerrequisito humano** antes de promocionar PBOX en mainnet de forma pública.

---

## 1. Decisión de diseño del token (implementada en código)

- **PBOX = token de utilidad / participación.** Se gana por actividad verificada (EARN 10:1) y sirve para beneficios internos (perks/accesos/experiencias del ecosistema).
- **Sin promesas financieras:** no se comunica precio, rendimiento, APY, apreciación, dividendos ni participación en ingresos. No es un instrumento de inversión ni un valor negociable.
- **Sin redención cash ni conversión a liquidez:** el contrato de mainnet **elimina** `convertToLiquidity`, `updateConversionFee`, `updateConversionLimits`, `canConvert`, `calculateConversion`, el estado de conversión y los eventos asociados. El token no custodia ni transfiere activos de respaldo (`backingAsset`); `receive()` sólo acepta ETH remanente recuperable por el admin vía `withdrawETH`.
- **Emisión acotada:** `MAX_TOTAL_SUPPLY = 100,000,000 PBOX`; `mint` sólo con `MINTER_ROLE` (worker dedicado) y pausable por el multisig. Topes diarios por wallet: `pbox_daily_cap_per_wallet=1000` (reclamo) y `pbox_daily_earn_cap_per_wallet=1000` (ganancia). Si falta configuración o presupuesto, el claim es fail-closed (no se simula éxito).
- **Custodia y autoridad:** admin/factory y rootTreasury son Safe multisig 2/3 en Base mainnet; el deployer no conserva roles tras el deploy. El worker sólo tiene `MINTER_ROLE`, nunca `DEFAULT_ADMIN_ROLE`/`ADMIN_ROLE`.
- **Contrato testnet previo (`0x6B33…` / `0xA936…` en Sepolia):** contiene el bytecode antiguo con `convertToLiquidity` por ser ya desplegado; no se usa, no se expone en UI ni se documenta como funcionalidad. El deploy mainnet usa el artefacto recompilado sin esas funciones (verificar ABI y bytecode en BaseScan tras el deploy).

Evidencia de la limpieza del contrato: `packages/protocol-deployer/contracts/core/PBOXToken.sol` y `packages/protocol-deployer/artifacts/contracts/core/PBOXToken.sol/PBOXToken.json` (ABI sin `convertToLiquidity`; bytecode reducido de 20,222 a 19,032 chars hex en artefacto).

---

## 2. Copy y superficie pública

Reglas de comunicación en web (`app.pandoras.finance`), TMA (`tma.pandoras.finance`) y app nativa:

| Permitido | Prohibido |
|---|---|
| “Token de utilidad / participación”, “recompensas por actividad verificada”, “beneficios del ecosistema” | “Inversión”, “rendimiento garantizado”, “APY”, “ganancia”, “retorno”, “precio objetivo”, “liquidez” |
| Explicar topes diarios, procesamiento background y que el claim se confirma sólo con tx on-chain exitosa | Prometer que el claim será inmediato o siempre exitoso |
| “PBOX no tiene redención por dinero fiat ni es un activo financiero” | Mostrar PBOX como activo canjeable por dinero o respaldo |

Cambios de copy aplicados (31 dic 2026):
- **TMA** (`pandoras-telegram-app`): guía de cosecha, Home (ratio “PBOX estimado (utilidad)”) y FAQ (conversión 10:1, sin promesa de valor/rendimiento/redención, topes diarios, confirmación on-chain). `Privacy.tsx` ya contenía la cláusula de utilidad tecnológica/no inversión.
- **App nativa Agora** (`apps/agora-mobile/app/about.tsx`): pantalla “Acerca de Agora” con las cláusulas de PBOX (utilidad, sin inversión/rendimiento/precio/redención), privacidad/consentimiento y topes.
- **Marketplace web**: fichas públicas sin métricas inventadas, sin badges sin evidencia y sin promesas de rendimiento (guardrails de curación existentes).

Pendiente de copy final (humano): `Pandoras` brand/ToS page con enlace visible a Términos y Aviso de Riesgo en las tres superficies antes de campaña pública mainnet.

---

## 3. Privacidad y datos

- **Leads del marketplace:** formulario con consentimiento explícito (`consent: true`), honeypot y atribución UTM; sólo van al CRM del tenant correspondiente; no se revela si el correo ya existía.
- **Analítica de marketplace (`marketplace_events`):** anónima, sin PII (listing, `view|click|lead`, canal, destino, UTM). Tabla `marketplace_events` + `POST /api/v1/marketplace/events` con rate limit y sólo listings `PUBLISHED`.
- **Wallet addresses:** son públicas on-chain; el ledger Core asocia wallet a saldo PBOX, sin almacenar llaves privadas de usuarios. El worker minter sólo custodia la llave de emisión (Vercel sensitive), nunca llaves de usuarios ni de `0x00c9…`.
- **Derechos de titulares / retención:** mantener proceso existente de baja/eliminación de leads y consentimiento (`marketing_leads`/`marketing_lead_events`, `/api/v1/public/email-consent`). No borrar datos de ledger/auditoría necesarios para integridad financiera; documentar política de retención en el ToS/Privacy.

---

## 4. Términos de uso y aviso de riesgo (contenido mínimo antes de mainnet pública)

1. **Elegibilidad:** 18+, capacidad legal, cumplimiento de leyes locales; prohibido en jurisdicciones sancionadas/OFAC o donde el token de utilidad no esté permitido. Definir lista por counsel; considerar geofencing/flag de claim si counsel lo exige.
2. **Naturaleza del token:** PBOX es utilidad/participación interna, no inversión, no valor, no rendimiento, no dividendo, no redención cash. Sin expectativa de ganancia.
3. **No custodial:** la plataforma no custodia llaves privadas de usuarios ni garantiza acceso a wallets de terceros; el usuario es responsable de su wallet.
4. **Topes, pausas y cambios:** recompensas sujetas a reglas, disponibilidad presupuestal, topes diarios y pausa de emergencia; pueden modificarse para prevenir abuso o cumplir ley, sin promesa de continuidad.
5. **Riesgos:** pérdida de acceso a wallet, errores de red/gas, congestión on-chain, cambios regulatorios/fiscales, riesgo de smart contract; el usuario asume responsabilidad fiscal.
6. **Datos y privacidad:** referencia al Aviso de Privacidad; consentimiento para contacto de tenants; analítica anónima.
7. **Ley aplicable/contacto:** definir jurisdicción, arbitraje/foro y canal de soporte antes de publicar.

Registro: el texto de ToS/Privacy final debe ser revisado por counsel y publicado antes de anunciar el claim en mainnet; este documento sólo fija el contenido mínimo y los guardrails de producto ya implementados.

---

## 5. Auditoría y trazabilidad

- `hermes_action_ledger`: transiciones de curación del marketplace (`marketplace.listing.transition`), claims confirmados (`payment.execute`) y reintentos/reconciliación admin (`pbox.claim.requeue`).
- `pbox_ledger_entries`: ledger append-only idempotente (`EARN`, `RESERVE`, `CLAIM_CONFIRMED`, `CLAIM_FAILED`).
- `outbox_events`: reintentos de mint; `pbox_claims` guarda `txHash`, `attempts`, `error`, timestamps. Un claim sólo pasa a `CONFIRMED` con receipt on-chain `status=1`.
- Panel admin `?tab=pbox`: conciliación ledger vs claims, outbox, estado on-chain (`totalSupply`, balance de gas del worker con alerta visual `<0.002 ETH`) y reintento seguro sólo si no hay evento activo.

---

## 6. Checklist previo a mainnet pública

- [x] Contrato mainnet sin funciones de liquidez/conversión (artefacto recompilado; verificar en deploy).
- [x] Multisig 2/3 admin/factory y treasury; deployer sin roles tras deploy; worker sólo minter.
- [x] Topes diarios de ganancia y reclamo configurables; fail-closed si falta config.
- [x] Copy TMA/nativa sin promesas financieras; disclaimer nativo.
- [x] Analítica anónima sin PII; leads con consentimiento.
- [x] Auditoría/reconciliación admin PBOX.
- [ ] Revisión legal formal (ToS + Aviso de Riesgo + Aviso de Privacidad publicados en web/TMA/app) por counsel.
- [ ] Definición de jurisdicciones restringidas / geofencing si counsel lo requiere.
- [ ] Revisión fiscal del tratamiento de recompensas PBOX para usuarios.
- [ ] Verificar bytecode/ABI en BaseScan tras deploy (sin `convertToLiquidity`) y documentarlo aquí.

**Estados:** los ítems marcados `[x]` son cambios de producto/verificación técnica (no opinión legal). Los `[ ]` son prerequisites humanos/legales y bloquean el anuncio público de mainnet, no necesariamente el deploy técnico con claims limitados a testers internos.
