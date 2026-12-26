# Developer Hub por tenant (dash) — canales, llaves y voz

**Estado:** hub de API keys / webhooks / logs / consumo **implementado** en
`/portal/[organizationSlug]/developers` (ver `docs/DEVELOPER-HUB-AUDIT-2026-12-26.md`).
Canales sociales Fase B + Fase C (verificación Telegram/Instagram/Resend,
rotación atómica, `NEEDS_REAUTH`, verificación manual y cron `channel-health`)
**implementados** en `/portal/[organizationSlug]/developers`. Voz sigue como
especificación en pausa (Whisper); X sigue pendiente de OAuth/scopes; la
migración real de la fila manual de S'Narai al vault se hace rotando desde el Hub.

> Nota: este documento describe canales del tenant (IG/WhatsApp/voz). El
> Developer Hub de API keys/webhooks del paquete `DEV_ACCESS` vive en el portal
> y se auditó/cerró el 2026-12-26.
**Se implementa junto con** `HERMES-MEDIA-STUDIO-TENANTS.md` y
`HERMES-VOICE-TENANTS.md`.

---

## 1. Qué es y qué no es

Dos consolas distintas, con públicos distintos:

| Consola | Quién | Para qué |
|---|---|---|
| **Nexus** | equipo de Pandora's | operar tenants, deals, agentes, campañas |
| **Dash del tenant** | el tenant | gestionar **sus** canales, llaves, voces y consumo |

El Developer Hub del tenant **no** es un panel de operación de Pandora's: es
donde el tenant conecta sus propias cuentas y ve su propio gasto. Nunca ve
datos de otro tenant ni la operación interna.

## 2. Lo que ya existe (base para construir)

| Pieza | Dónde | Estado |
|---|---|---|
| Tabla de integraciones | `tenant_social_integrations` | activa, hoy con una fila manual de S'Narai |
| Cifrado de credenciales | `channelVaultAdapter` (`@saasfly/hermes-core`) | activo |
| Alta de canal | `POST /api/v1/hermes/channels` | activo, exige `demand.distribute` |
| Resolución de tenant | `resolveInstagramIdentity` | activo (integración → config → env → plataforma) |
| Ledger de voz | `tenant_voice_usage` | especificado, no creado |

La fila de S'Narai se insertó a mano (`tsi_snarai_instagram`) con
`encrypted_payload = NULL`: hoy el token se resuelve desde
`META_IG_ACCESS_TOKEN_SNARAI`. El Hub debe sustituir eso por credencial cifrada
del tenant.

## 3. Modelo objetivo

```
Tenant (canonicalOrgId)
  └── Integración de canal (instagram | whatsapp | voice | payments)
        ├── credencial cifrada (vault, no en la tabla)
        ├── fingerprint (para saber cuál está activa sin verla)
        ├── estado (CONNECTED | NEEDS_REAUTH | SUSPENDED)
        └── capacidades (dm, comments, publish…)
  └── Consumo (créditos, caracteres, mensajes, publicaciones)
  └── Auditoría (quién conectó, cuándo, desde qué IP)
```

Reglas:

1. **Una llave por tenant y por canal.** Nunca una llave compartida.
2. **El secreto nunca vuelve al navegador.** La UI muestra
   `configurada · …a1b2` y permite rotar; jamás el valor.
3. **Validación antes de guardar.** Al conectar IG se llama a
   `GET /{igUserId}?fields=username,account_type`; si no responde 200, no se
   guarda.
4. **Estado honesto.** Si el token caduca: `NEEDS_REAUTH`, y las piezas fallan
   con un código claro. Nunca “parece que funciona”.
5. **Sin fallback silencioso** a la llave de la casa. Si el tenant no tiene
   llave, la capacidad está apagada.
6. **Rotación** = nueva credencial + `REVOKED` de la anterior + evento de
   auditoría.

## 4. Superficie mínima del Hub (fase 1)

```
GET    /api/v1/hermes/channels                 lista canales del tenant
POST   /api/v1/hermes/channels                 conecta canal (cifra)
POST   /api/v1/hermes/channels/:id/verify      prueba contra el proveedor
DELETE /api/v1/hermes/channels/:id             revoca
GET    /api/v1/hermes/voice/usage              consumo del mes
```

UI (una pantalla): lista de canales, estado, capacidades, botón “conectar”,
botón “rotar llave”, y consumo. Nada más.

## 5. Fases

| Fase | Qué | Criterio de aceptación |
|---|---|---|
| A | Migrar la fila manual de S'Narai a credencial cifrada | el DM funciona sin `META_IG_ACCESS_TOKEN_SNARAI` |
| B | UI de conexión + verificación | conectar un IG inválido no guarda nada y explica por qué |
| C | Rotación + estado `NEEDS_REAUTH` | token revocado ⇒ estado visible y error explícito en el webhook |
| D | Consumo por canal | número real por tenant, no estimado |
| E | Voz (ver `HERMES-VOICE-TENANTS.md`) | misma mecánica, canal `voice` |

## 6. Lo que NO se hace

- No se acepta una llave desde el navegador sin cifrar en tránsito y en reposo.
- No se comparte la llave de Pandora's con un tenant.
- No se muestra un canal como “conectado” sin una verificación reciente.
- No se cae a un canal de la plataforma para “que funcione”.

## 7. Puente con lo ya documentado

- Media (render, assets, publicación): `docs/HERMES-MEDIA-STUDIO-TENANTS.md`.
- Voz (clave, saldo, voces): `docs/HERMES-VOICE-TENANTS.md`.
- Este documento cubre **dónde el tenant carga y rota sus llaves**.

## 8. Riesgo principal

El Hub es una superficie de escritura con secretos. Si se abre antes de tener
el cifrado y la auditoría completos, se convierte en la puerta más débil del
sistema. Por eso va **después** del lanzamiento y con las fases A–C cerradas.
