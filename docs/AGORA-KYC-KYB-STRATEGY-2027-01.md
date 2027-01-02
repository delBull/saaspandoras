# Agora — KYC / KYB: práctica viable y rápida (2027-01)

**Estado:** `SPECIFICATION + recomendación operativa`; no se integró proveedor externo en esta iteración.
**Principio:** no construir un motor de identidad propio ni almacenar documentos; usar proveedores hospedados cuando haga falta y, mientras tanto, un **checklist manual mínimo** con estados honestos. KYC/KYB sólo se exige cuando una acción lo necesita (payout, RWA/inversión, cumplimiento), nunca para explorar Agora.

## 1. Lo que existe hoy en el repo

| Pieza | Estado | Nota |
|---|---|---|
| `users.kycLevel`, `kycCompleted`, `kycData` + `/profile/kyc` | Formulario self-declared | **No es KYC verificado**: el usuario marca `kycCompleted=true` sin proveedor; no debe usarse como gate de compliance. |
| `projects.legalStatus`, `fiduciaryEntity`, `legalConfig`, `verificationAgreement` | Campos de proyecto/legal | Sirven para estado manual/KYB documental, sin flujo de revisión dedicado. |
| Stripe en tenants (Forge coaches, Rabbitty rieles) | Existente en tenants | Cada tenant tiene su riel; no compartir cuentas. |
| `docs/AGORA-LEGAL-COMPLIANCE-MAINNET-2027-01.md` | Guardrails legales | Base para copy/ToS; no es asesoría legal. |

## 2. Recomendación rápida y eficiente (sin construir nada complicado)

### Fase 0 — Ahora (manual, 1–2 días de operación, sin código nuevo)
- **KYB básico de tenant (externo o propio):** checklist firmado por el tenant + revisión humana:
  1. Entidad legal y país (acta/constitución o registro).
  2. Representante legal e identificación oficial (sólo verificación visual; **no** guardar copia en repo/DB; guardar `estado` y referencia al expediente privado).
  3. Dominio/web oficial (verificar control del dominio: DNS TXT o meta tag; o correo corporativo).
  4. Cuenta bancaria/Stripe/tesorería declarada (sólo enmascarada, nunca credenciales).
  5. Sanciones/OFAC/PEP screening básico con herramienta existente o lista pública (registrar resultado, no PII innecesaria).
  6. Términos/contrato de tenant y política de privacidad aceptados.
- **Estado honesto:** `NOT_STARTED | PENDING | VERIFIED | NEEDS_INFO | REJECTED` en el expediente privado (p. ej. `projects.legalConfig.kybStatus` + `verifiedBy`/`verifiedAt`), sin marcar `VERIFIED` sin revisión humana.
- **KYC individual:** sólo cuando el participante vaya a (a) recibir payouts, (b) operar en RWA/inversión o (c) lo exija counsel. Mientras tanto, cuenta Agora + email/wallet verificada es suficiente para explorar, guardar, pedir info y usar beneficios no financieros.
- **Importante:** corregir la semántica de `/profile/kyc` (renombrar a “datos declarados” o no usar `kycCompleted` como verificado) para no crear falsa confianza.

### Fase 1 — Integración hospedada cuando haya volumen (rápida, sin backend propio)
- **Stripe Identity** para KYC individual: sesión hospedada, webhook firmado (`identity.verification_session.verified` / `requires_input` / `canceled`), guardar sólo `sessionId`, `status`, `verifiedAt`, `country`; **nunca** documentos ni selfies en nuestra DB. Ventaja: si ya usamos Stripe en tenants/checkout, mismo ecosistema y menos integración.
- **Stripe Connect Express** para KYB/payouts de tenants que cobran (coaches Forge, negocios Rabbitty, organizaciones Ark): Stripe hospeda onboarding, requisitos y verificación de negocio; nosotros guardamos `connectedAccountId` y `chargesEnabled/payoutsEnabled/detailsSubmitted` por webhook. Es la vía más rápida para “KYB como Stripe” sin construir nada.
- **Alternativas** si Stripe no cubre el país o se requiere screening más fuerte: **Persona / Sumsub / Veriff** (KYC/KYB global, hosted, webhooks). No integrar varias a la vez; elegir una.
- **Privacidad/seguridad:** sólo estado + referencia; cifrado en tránsito/reposo; retención definida; consentimiento; no exponer documentos a tenants ni en logs; audit trail de cambios de estado.

### Fase 2 — RWA / inversionistas (S'Narai, Private Deals)
- Requiere KYC/KYB + evaluación de elegibilidad/riesgo y revisión de counsel antes de prometer o cerrar participación; POF/NDA/OM siguen en el Deal Room.
- Hasta que counsel lo defina: no habilitar “invertir” en frontend sin gate; el flujo actual de S'Narai es evidencia + acceso/artefactos según su política vigente.

## 3. Decisión rápida recomendada

1. **No construir KYC/KYB propio ahora.**
2. Activar **checklist manual + estado honesto** para los 4 tenants actuales (empezando por S'Narai y luego Forge/Rabbitty/Ark cuando cobren).
3. Cuando aparezca volumen de payouts/KYC: integrar **Stripe Identity** (personas) y **Stripe Connect Express** (negocios) por webhooks; es lo más cercano a “como Stripe lo hace” sin infraestructura nueva.
4. Todo lo demás (Incode, Persona, Sumsub) se evalúa cuando crezca el volumen o lo pida counsel.

## 4. Qué NO hacer

- No pedir INE/pasaporte/selfie en formularios propios ni guardarlos en DB/repo.
- No marcar `kycCompleted` sin verificación real.
- No compartir KYC/KYB de un tenant con otro.
- No usar datos de KYC para marketing ni venta de leads.
