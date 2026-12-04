# Notas técnicas de las referencias (IA, dominios, criptografía)

Lo que las tres referencias sugieren más allá del contenido. Nada de esto se
despliega: son hallazgos y pendientes con quick wins.

---

## 1. Referencia IMG_0534 — posicionamiento en IA

**Qué muestra:** piezas cinemáticas 3D sobre “la próxima empresa de un billón”,
infraestructura y agentes. La segunda intención es posicionarse como empresa de
IA, no de software.

**Dónde estamos:** Hermes (agentes), Growth (campañas y aprobaciones) y RWA
(tokenización) ya son infraestructura de agentes con gobernanza. El relato
existe; lo que falta es contarlo.

**Quick win (contenido):** una pieza T4 (“número + metáfora”) con una cifra real
de la operación de agentes (aprobaciones procesadas, campañas orquestadas), no
una promesa.

**Pendiente:** T6 cinemático 3D para hitos; requiere pipeline 3D aparte.

---

## 2. Referencia IMG_0535 — microservicios orientados a dominios

**Qué muestra:** “Uber tiene 2,200 microservicios… y se volvió una galaxia”, con
capas y equipos. La segunda intención es ordenar por dominios.

**Dónde estamos:** `apps/dashboard` concentra identidad, deals, media, growth,
pagos y portal; `packages/hermes-core` ya separa contextos (channels, demand,
payments, identity, social). La separación conceptual existe; el acoplamiento
está en la app.

**Quick win:** usar los contextos que ya existen como frontera documentada —
cada dominio con su servicio y su tabla, y la app sólo como capa HTTP. No es un
rediseño: es no meter lógica de negocio en las páginas.

**Pendiente:** extraer un dominio completo (candidato: **media**, que ya vive en
`packages/hermes-core/src/media`) y medir el costo real antes de tocar otro.

---

## 3. Referencia IMG_0528 — criptografía y quantum

**Qué muestra:** un CEO hablando de RSA roto y “harvest now, decrypt later”, más
una demo de llaves y TLS 1.3.

**Auditoría rápida del repo (evidencia real):**

| Pieza | Estado | Riesgo cuántico |
|---|---|---|
| JWT internos (`deal-signing/auth.ts`) | **HS256** (simétrico) | Bajo: Shor no rompe HMAC; 256 bits resiste Grover |
| Datos cifrados en reposo (`channelVault`) | **AES-256-GCM** | Bajo |
| Firmas on-chain (EIP-712 / secp256k1) | curvas elípticas | **Alto a largo plazo**: Shor rompe ECC |
| TLS del borde | lo pone Vercel | Medio: depende del soporte de híbrido PQ |
| `packages/db-core/src/generate-rsa-pair.ts` | generador RSA-2048 para JWT | **Residuo**: hoy no se usa para firmar |

**Playbook propuesto (ordenado por impacto):**

1. **Mapear** dónde se usa criptografía asimétrica: firmas de deals, wallets,
   EIP-712, cualquier verificación de firma. Es el único punto realmente expuesto.
2. **Borde**: confirmar TLS 1.3 con híbrido PQ (X25519MLKEM768) en el proveedor;
   si no está, activarlo o documentar la limitación.
3. **Datos guardados**: mantener AES-256-GCM y añadir versión de clave al
   registro (crypto-agility).
4. **Agilidad**: cada llave y cada token con `alg` y `keyVersion` explícitos;
   poder rotar sin migrar datos.
5. **Humanos**: passkeys/2FA en el portal (hoy no existe).
6. **Limpieza**: retirar el generador RSA sin uso.

**Lo que NO conviene hacer:** cambiar HS256 por ML-DSA “por moda”. Los JWT
simétricos no son el problema; el problema son las firmas de curva y la
longevidad de los documentos privados.

**Contenido derivado:** una pieza T5 (cita + pantalla) explicando “por qué tus
documentos deben seguir siendo privados en 10 años”. Vende confianza sin prometer
tecnología que no tenemos.

---

## 4. Resumen de quick wins

| # | Acción | Esfuerzo |
|---|---|---|
| 1 | Retirar `generate-rsa-pair.ts` | 5 min |
| 2 | Verificar TLS híbrido PQ del borde | 15 min |
| 3 | `alg` + `keyVersion` en tokens y llaves | 1 h |
| 4 | Passkeys/2FA en portal | proyecto |
| 5 | Extraer dominio `media` como prueba | proyecto |
| 6 | Pieza de contenido sobre IA y sobre privacidad | 1 tanda |
