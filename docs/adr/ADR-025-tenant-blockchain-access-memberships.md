# ADR-025 · Blockchain de tenants (Forge OS, Rabbitty, Ark): acceso/membresías y credenciales

**Estado:** `SPECIFICATION ONLY` — no se despliega ningún contrato en esta iteración. Wallets operativas creadas y guardadas en env locales.
**Fecha:** 2027-01-02.
**Relacionado:** ADR-022 (red/PHI), ADR-023 (S'Narai Access Card + Artifact v2), ADR-024 (gobernanza S'Narai), `docs/AGORA-TENANT-PRODUCTS-ACCESS-MEMBERSHIPS-2027-01.md`.

## 1. Pregunta

¿Qué hay que crear en blockchain para Forge OS, Rabbitty y Ark, cómo se hace y cuándo?

## 2. Decisión

**No se crea dinero ni token financiero para estos tenants.** Su acceso/membresía se vende y opera en su propio sistema/riel (Stripe, checkout o portal del tenant). Blockchain entra sólo como **capa de credencial verificable no transferible** cuando exista:
1. producto/acceso real operando (precio y flujo 2xx verificados),
2. consentimiento del usuario,
3. revisión legal del tenant (sin valores de mercado, sin promesas de rendimiento),
4. necesidad real de verificación (badge en Agora, beneficio/comunidad, credencial de coach/operador/Arker).

### Fases

| Fase | Cuándo | Qué | On-chain |
|---|---|---|---|
| **0 — Off-chain (ahora)** | Ya | Acceso/membresía/estado en el sistema del tenant; Agora muestra ficha, enlaces y estado cuando exista contrato/API 2xx; señales de gobernanza off-chain (`governance_events`). | Nada |
| **1 — Credencial SBT por tenant** | Cuando el tenant libere acceso real y tenga primeros usuarios/clientes; tras revisión legal | Contrato genérico `TenantAccessPass` (ERC-721 soulbound, 1 por wallet por tenant, no transferible, revocable/renovable) desplegado en Base 8453, **una instancia por tenant** usando plantilla auditada. Owner = tesorería/admin del tenant (o Safe/Governor designado); minters = relay/worker de Pandora's o backend del tenant. Metadata: `tenantId`, `tier`, `validUntil`, `status`, hash de identidad (sin PII). | Base 8453 |
| **2 — Credenciales específicas** | Después de fase 1 estable | Forge Coach Credential / Forge Pass; Rabbitty Business Pass; Ark Arker Credential / Impact Badge. SBT no financiero; reglas de emisión/renovación/revocación por tenant. | Base 8453 |
| **3 — Gobernanza on-chain (opcional)** | Sólo si legal/estructura lo permiten y hay demanda | Si un tenant quiere votos vinculantes on-chain, se diseña su token/artefacto con derecho real y gobernador propio; **no** reutilizar el modelo S'Narai para un SaaS sin derecho subyacente. | A definir |

## 3. Por tenant

| Tenant | Credencial Fase 1/2 | Cuándo habilitar | Notas |
|---|---|---|---|
| **Forge OS** | `Forge Access Pass` / `Forge Coach Credential` (SBT) | Al liberar Forge Pass/Coach Pro y verificar coach | Badge visible en explorador/Agora; no transferible; no es inversión |
| **Rabbitty** | `Rabbitty Business Pass` (SBT) | Al liberar licencia SaaS/implementación | Badge de negocio activo; sin redes sociales; comunidad de dueños opcional |
| **Ark** | `Arker Credential` / `Impact Badge` (SBT) | Al liberar Ark Ciudadano/Organizaciones | HAF bloqueado por legal; HP operativo no es token; nunca prometer pagos |

## 4. Diseño técnico propuesto (Fase 1)

- Reutilizar el patrón probado de `SnaraiAccessCard.sol` (ERC-721 soulbound, 1/wallet, minter roles) **sin** acoplarlo a `W2EGovernor` ni a votos.
- Nombre genérico sugerido: `TenantAccessPass` (o `TenantCredentialSBT`):
  - `mapping(address => uint256) balanceOf` con máximo 1 por wallet por contrato; `transferFrom`/`safeTransferFrom` revierten (`soulbound`).
  - `adminMint(address to, uint256 tokenId, string tier, uint64 validUntil)` / `revoke(tokenId)` / `renew(...)` sólo por minter/owner.
  - `tokenURI` con metadata sin PII (hash/tipo/vigencia), base URI de Pandora's/tenant.
  - Owner: tesorería del tenant (para nuestros 3: wallet operativa creada `AGORA_TENANT_WALLET_*` o Safe designado; para externos: su Safe/tesorería). Minters: backend del tenant y/o relay de Pandora's autorizado con auditoría.
  - No expone `getVotes` ni se conecta a gobernanza; las señales/DAOs de SaaS siguen off-chain hasta Fase 3.
- **Por qué una instancia por tenant** y no un contrato multi-tenant monolítico: aislamiento de autoridad/minters, revocación y metadata por tenant, menor blast radius, y permite que el tenant sea dueño de su contrato sin mezclar marcas.
- **Red:** Base 8453 (misma que S'Narai) por costo/ecosistema; sin PHI/PII on-chain; sólo hash/identificador y vigencia.

## 5. Wallets y llaves ya creadas (2027-01-02)

Se crearon wallets EVM operativas por tenant (sin fondos, para futura tesorería/owner de credenciales) y API keys `sk_live_`/`pk_live_` de Developer Hub:
- Forge OS: wallet `0x708A9C6D8526b5c20Cb9CfeE1AdC4db392a10230`
- Rabbitty: wallet `0x95F9938676D089b23ce32370622e7eC36b77B9FA`
- Ark: wallet `0x907adcF74eeEabd1c75cFDb6d7e776C31DB2812F`
- Secretos guardados sólo en `.env.local`/`.env` gitignored de cada repo y backup local `~/.config/pandora-agora/tenants-2027-01.json` (modo 600). No se imprimen ni se commitean.

## 6. Cuándo (secuencia)

1. **Ahora:** cerrar perfiles/readiness y acceso/membresía real off-chain de los 3 tenants; no desplegar contratos aún.
2. **Siguiente hito (cuando cada tenant tenga flujo de acceso 2xx y legal revisado):** auditar/desplegar `TenantAccessPass` en Base 8453 (primero Forge o Ark según tracción), configurar minter/owner, integrar emisión tras pago confirmado y badge en Agora.
3. **Después:** extender a los otros 2 tenants; evaluar Fase 3 sólo con necesidad y legal.
