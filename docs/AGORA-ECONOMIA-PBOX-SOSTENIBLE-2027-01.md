# Agora · Economía sostenible de PBOX y del Marketplace (2027-01)

**Objetivo:** que PBOX sea una moneda de utilidad/participación coherente, con emisión acotada y financiada por ingresos reales, y que el marketplace Agora sea autosostenible: **cada contrato de tenant lo paga su tenant antes de desplegarse**, los costos de plataforma salen de ingresos por SaaS/Developer Hub/take rate del marketplace y **Pandora's no subsidia emisión ni gas de forma indefinida**.
**Regla legal:** PBOX es token de utilidad/participación (SPUT). No promete precio, rendimiento, liquidez ni convertibilidad. Este documento es un modelo operativo/económico, no asesoría financiera; mainnet requiere revisión legal/compliance.

---

## 1. Costos reales medidos (no estimaciones inventadas)

| Costo | Evidencia | Valor |
|---|---|---|
| Deploy PBOXToken en Base mainnet | Dry-run `deploy-pbox.ts` (31 dic 2026) | ~2,563,458 gas; a 6,000,000 wei/gas ≈ **0.00001538 ETH** (con ETH=$3,000 ≈ $0.046) |
| Mint de claim en testnet (EVM) | Receipt real `0x27849b…` | **247,286 gas**; a gasPrice 1,000,000 wei (0.001 gwei) = **0.000247286 ETH** |
| Mint de claim en Base mainnet | Mismo gas usado × `eth_gasPrice` Base (`0x5b8d80` = 6,000,000 wei) | 247,286 × 6e6 = **~0.00000148 ETH** (~$0.0044 con ETH=$3,000) |
| RPC + Vercel + DB | Ya operados para Core/Edge | Costo fijo mensual existente (se prorratea por tenant/ingreso) |

> En mainnet el gas de cada claim es del orden de **centavos de dólar o menos**; el riesgo económico no es el gas, es **emitir PBOX sin ingresos/caps** y **regalar servicios de plataforma**. El presupuesto inicial de Pandora's para blockchain debe ser sólo el deploy de sus propios contratos + un colchón operativo pequeño para el worker; los deploys de tenants se cobran por adelantado (cobrar → desplegar).

---

## 2. Quién paga qué (flujo de caja objetivo)

```text
Clientes finales (usuarios)
  ├─ compran/ reservan en marketplace → take rate τ (ej. 2–5% del GMV) al treasury
  ├─ pagan acceso a perks/beneficios del ecosistema con PBOX (sink, no reembolsable en cash)
  └─ opcional: membresía/conveniencia premium (precio negocio)

Tenants (apps/proyectos)
  ├─ SaaS Hermes + Growth (suscripción mensual; trial 72h existente)
  ├─ Developer Hub: API keys, webhooks, consumo medido (créditos prepagados)
  ├─ Listing/curación: fee de onboarding o mensualidad opcional por ficha activa (no compra de ranking)
  ├─ Deploy de contratos propios: TENANT PAGA ANTES; Pandora's sólo ejecuta tras pago/escrow
  └─ Patrocinio de recompensas PBOX para sus usuarios: tenant deposita presupuesto en USDC → financia emisión de esa campaña

Pandora's (plataforma)
  ├─ recibe SaaS + Developer Hub + take rate + patrocinios
  ├─ paga infraestructura fija (Vercel/Neon/Railway), RPC, gas de claims de PBOX y contenido/curación
  └─ NO imprime PBOX sin presupuesto; NO subsidia deploys de tenants; NO garantiza precio de PBOX
```

**Regla de oro:** ningún servicio de plataforma se regala más allá del trial definido; ningún deploy de tenant se hace antes de cobrar; ningún PBOX se emite sin que exista presupuesto de gas + política de emisión aprobada.

---

## 3. Modelo matemático de PBOX (emisión, caps y sostenibilidad)

### 3.1 Definiciones (época `t`, típicamente día)
- `S_max = 100,000,000 PBOX` (hard cap del contrato).
- `S_t` = supply acumulado emitido (`totalSupply` on-chain) ≤ `S_max`.
- `u` = usuario; `c_u` = créditos Harvest disponibles (`10 créditos = 1 PBOX`).
- `E_t` = PBOX emitido en la época por claims confirmados.
- `R_t` = ingreso neto de plataforma en la época (USDC).
- `β ∈ [0,1]` = fracción del ingreso destinada a presupuesto de recompensas/gas PBOX (decisión de tesorería; sugerido `β ≤ 0.15` mientras se valida).
- `c_claim` = costo pleno por claim = `gas_used × p_gas + c_rpc + c_ops_amortizado`.
- `F_t = floor((β · R_t + rollover_t) / c_claim)` = número máximo de claims que el presupuesto puede pagar en la época.
- `E_cap` = tope de emisión por época (parámetro de gobernanza; sugerido arrancar conservador y crecer sólo con ingresos).
- `D_max` = tope diario por wallet (`pbox_daily_cap_per_wallet`); `Q_max = 10,000` por tx (`PBOX_MAX_CLAIM_PER_TX`).

### 3.2 Ecuaciones de emisión
1. **Conversión de créditos:** `pbox_u = floor(c_u / 10)`; remanente `<10` queda para el siguiente ciclo (no se pierde).
2. **Elegibilidad por usuario/día:**
   `e_{u,t} ≤ min( pbox_u , D_max , k · A_{u,t} )`
   donde `A_{u,t}` = acciones verificadas server-side (misiones, cursos, referidos válidos, acciones de marketplace) y `k` = PBOX máximos por acción verificada.
3. **Emisión global de la época:**
   `E_t = min( E_cap , Σ_u e_{u,t} , F_t · q_max , S_max - S_{t-1} )`
   - `Q_max` en `F_t · q_max` es el tamaño máximo por claim (conservador; un claim puede ser menor).
   - Si `F_t = 0` por presupuesto, **EARN se pausa** (los créditos quedan en Edge/Core sin quemarse; no se simula mint).
4. **Supply e invariante:**
   `S_t = S_{t-1} + E_t - K_t`, con `0 ≤ S_t ≤ S_max`, donde `K_t` = PBOX gastado/quemado en sinks (`convertToLiquidity` NO se usa; sinks son consumo de perks/artefactos/servicios).
5. **Reserva presupuestal (no déficit):**
   `B_t = B_{t-1} + β · R_t - (claims_confirmados_t · c_claim)`
   Invariante de sostenibilidad: `B_t ≥ 0` en todo momento; si `B_t < c_claim`, se pausa EARN (no se endeuda la tesorería).

### 3.3 Por qué es matemáticamente sana
- **Monotonía y cota:** `E_t` es no negativo, monótono en acciones verificadas y acotado por `E_cap`, presupuesto `F_t` y `S_max - S_{t-1}`. No hay emisión infinita ni negativa.
- **No doble gasto:** `EARN/RESERVE/CLAIM` son atómicos y con `idempotency_key`; un reintento no duplica ni créditos ni PBOX; un fallo on-chain libera reserva (`CLAIM_FAILED`).
- **Costo marginal acotado:** `c_claim` es O(10^-6 ETH) en Base; el presupuesto de gas es función del ingreso, no del número de usuarios.
- **Anti-farming:** `D_max`, `Q_max`, acciones verificadas (`k`), idempotencia, y `E_cap` limitan el daño de sybils; el costo de un ataque está acotado por el presupuesto de la época.
- **Sin pasivo financiero:** PBOX no es redimible por tesorería; los sinks reducen circulante; no hay promesa de precio ni rendimiento.

### 3.4 Economía del marketplace y break-even
- **Costos fijos** `C_fixed` (infra, Vercel/Neon/Railway, RPC, operación mínima) + **variables** `C_var` (gas de claims, pagos, storage, email).
- **Ingresos** `R_t = Σ_i P_tenant_i + τ · GMV_t + R_devhub_t + R_sponsor_t + R_listing_t`.
- **Break-even del marketplace:**
  `GMV*_t = max(0, (C_fixed + C_var + β·R_t_objetivo - Σ P_tenant - R_devhub - R_sponsor - R_listing) / τ)`
  El take rate `τ` lo paga el **usuario final** en la transacción; las suscripciones/listing las paga el **tenant**.
- **Break-even por tenant:** precio `P_tenant ≥ c_tenant + margin`; `c_tenant` incluye su cuota de infra, RPC, email, almacenamiento y gas de sus claims PBOX (los claims de usuarios de su comunidad se pueden cargar a su patrocinio `R_sponsor`).
- **Deploy de tenant:** `precio_deploy ≥ gas_deploy + margen`; se cobra antes de desplegar (no se financia con el presupuesto PBOX).
- **Escalabilidad:** `C_fixed` crece sublinealmente (multi-tenant en el mismo Core); cada tenant/usuario paga su costo marginal (gas, email, storage, payment fees) vía `P_tenant`/`τ`/`R_devhub`; el margen de contribución por tenant es positivo desde el primer tenant.

### 3.5 Ejemplo numérico ilustrativo (SUPUESTOS, no precios aprobados)
Con `ETH=$3,000`, `gas_claim≈1.48e-6 ETH ≈ $0.0044`, `c_rpc+ops ≈ $0.01`, `c_claim≈$0.0144`:
- Si `R_t = $1,000/mes` y `β=0.10` → `B_t=$100/mes` → `F≈6,900 claims/mes` financiados (mucho más que el uso inicial).
- Un solo tenant con `P_tenant=$99/mes` cubre ~6,875 claims; el take rate `τ=3%` sobre `GMV=$3,000` aporta `$90/mes` (cubre ~6,250 claims).
- `E_cap` sugerido inicial: acotado a `Σ e_u` real y `F_t`; p. ej. si cada claim de 1–5 PBOX cuesta `$0.0144`, 1 PBOX emitido cuesta ~`$0.0144` de gas → el presupuesto de `$100/mes` financia ~6,900 PBOX como máximo (antes de otros costos). El límite real es el ingreso, no el cap de 100M.

> Cualquier cifra de precio/ETH es un escenario; los parámetros reales van en `platform_settings`/env y se aprueban por negocio.

---

## 4. Presupuesto recomendado (respuesta directa)

1. **Ahora / mainnet:** sólo gas de deploy de **nuestros** contratos (PBOXToken ~0.0000154 ETH + margen) y un colchón operativo pequeño del worker para claims iniciales; **no** un fondo grande. Con `R_t` inicial y `β=0.10`, el gas de claims debe salir de ingresos de SaaS/take rate, no de capital de Pandora's.
2. **Deploys de tenants:** 100% pagados por el tenant antes de desplegar (sin excepción; si el tenant no paga, no se despliega). Pandora's puede cobrar un fee de ejecución/gestión.
3. **Marketplace:** costearlo con `P_tenant` + `τ·GMV` + `Developer Hub` + patrocinios de recompensas; los usuarios finales pagan el take rate en sus compras y pueden pagar perks/membresías; explorar/catálogo y reclamar PBOX no deben cobrarse directo al usuario para mantener fricción cero.
4. **Emisión PBOX:** nunca desde presupuesto general sin techo: `E_t ≤ min(E_cap, F_t, Σe_u, S_max-S)`. Si `B_t < c_claim`, pausar EARN automáticamente.
5. **Sinks:** PBOX se gasta en perks/artefactos/accesos y campañas patrocinadas por tenants; no hay redención en efectivo ni compra de PBOX por usuarios como inversión.

---

## 5. Controles operativos y métricas
- **Presupuesto:** `B_t` (USDC reservado), `β`, `R_t`, `claims_mes`, `c_claim`, `E_t`, `S_t`, `K_t` (sinks), `F_t`.
- **Alertas:** `B_t < 7 días de claims`, `E_t > E_cap`, `gas_price > umbral`, `claim fallido > N`, `usuario supera D_max`, `concentración de EARN por wallet/IP`.
- **Circuit breakers:** `PBOX_CLAIM_ENABLED=false` (pausa claims), `pause()` del token (admin), `PBOX_MAX_CLAIM_PER_TX`, `pbox_daily_cap_per_wallet`.
- **Conciliación:** `pbox_claims.tx_hash` vs receipt on-chain; `pbox_balances.claimed` vs `balanceOf` agregado; `pbox_ledger_entries` append-only.
- **Anti-sybil:** identidad Core única por credencial, wallet única, rate limit, límite por acción verificada, revisión de referidos, presupuesto por campaña/tenant.
- **Costo por usuario:** `CAC` (contenido/paid) vs `LTV` (SaaS/take rate) por tenant y por cohorte; no escalar canales con LTV<CAC.

---

## 6. Aplicación en código (estado)

- **Implementado:** `pbox_ledger_entries` idempotente; `pbox_balances/claims`; outbox/worker at-least-once idempotente; claim cap por tx; **tope diario por wallet** (`pbox_daily_cap_per_wallet` vía `platform_settings` o env `PBOX_DAILY_CAP_PER_WALLET`, `0=ilimitado`); `convertToLiquidity` no expuesto; `creditPbox` S2S idempotente.
- **Pendiente antes de mainnet:** budget/epoch cap formal (`E_cap`, `β`, `F_t`), `pbox_daily_earn_cap_per_wallet`, panel admin de conciliación/métricas, precio/planes aprobados por negocio, revisión legal/compliance de términos y copy.
