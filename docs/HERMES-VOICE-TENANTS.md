# Voz multi-tenant — claves, saldo y voces por tenant

**Estado:** especificación. Nada implementado todavía.
**Se implementa en la misma tanda que `HERMES-MEDIA-STUDIO-TENANTS.md`.**
**Decisión de negocio ya tomada:** la voz de Pandora's es de la casa; cada tenant
debe poder usar **su propia clave** de ElevenLabs, con **su saldo** y **sus voces**.

---

## 1. Problema

Hoy la voz vive así:

| Hecho | Riesgo |
|---|---|
| La clave de ElevenLabs es una sola y vive en un `.env` del estudio | si un tenant produce, consume saldo de Pandora's |
| El `voiceId` está fijo en `voice.config.json` | todas las piezas suenan igual, incluso las de tenants |
| No hay medición por tenant | no se puede cobrar ni auditar el gasto |
| `scripts/voice.py` corre desde una máquina de desarrollo | no hay frontera de autoridad ni de scope |

La regla que se rompe si no se corrige: **Identity → Context → Capability →
Policy → Resource Scope → Execution**. Un tenant no puede ejecutar con la
credencial de otro ni con la de la casa sin política explícita.

## 2. Modelo objetivo

```
Tenant (canonicalOrgId)
  └── VoiceCredential (provider = elevenlabs)
        ├── secretRef  → gestor de secretos (nunca el valor en la tabla)
        ├── voiceId    → voz por defecto del tenant
        ├── modelId    → eleven_multilingual_v2 | otro
        └── status     → ACTIVE | SUSPENDED | REVOKED
  └── VoiceUsage (ledger por petición)
        ├── characters, voiceId, modelId, assetId
        └── providerRequestId, costoEstimado
```

Reglas:

1. **Una credencial por tenant.** Pandora's tiene la suya (scope `HOUSE`) para
   contenido propio y para demos.
2. **El servidor resuelve la credencial.** El cliente nunca envía ni recibe
   claves; sólo pide "sintetiza esto".
3. **Sin fallback silencioso.** Si un tenant no tiene credencial, la petición
   falla con `VOICE_CREDENTIAL_NOT_CONFIGURED`. No se usa la clave de la casa
   "porque funciona": eso es gastar el saldo de otro.
4. **Fallback explícito y auditado** sólo si existe una política
   `allowHouseVoiceFallback` firmada por el tenant, y aun así queda registrado
   en el ledger con `billedTo: HOUSE`.
5. **Las voces son del tenant.** `voiceId` se resuelve por tenant; ninguna pieza
   de un tenant puede usar la voz de otro sin autorización escrita.
6. **Rotación y revocación.** Cambiar clave = nueva `secretRef` + `status`
   anterior a `REVOKED`. Nunca se edita el secreto en sitio.

## 3. Contrato de datos (propuesta aditiva)

```sql
-- nueva, sin tocar tablas existentes
tenant_voice_credentials (
  id                text primary key,
  organization_id   text not null references organizations(id),
  provider          text not null default 'elevenlabs',
  secret_ref        text not null,           -- ruta en el gestor, no el valor
  default_voice_id  text not null,
  model_id          text not null default 'eleven_multilingual_v2',
  status            text not null default 'ACTIVE',
  created_at        timestamptz not null default now(),
  revoked_at        timestamptz
);

tenant_voice_usage (
  id                  text primary key,
  organization_id     text not null,
  asset_id            text,                  -- pieza producida, si aplica
  voice_id            text not null,
  model_id            text not null,
  characters          integer not null,
  provider_request_id text,
  estimated_cost_usd  numeric(10,4),
  billed_to           text not null,         -- organization_id | 'HOUSE'
  created_at          timestamptz not null default now()
);
```

Migración aditiva (`drizzle-kit generate` → revisar SQL → aplicar → verificar en
`information_schema`). No se modifica ninguna tabla existente.

## 4. Resolución en servidor

```
request(assetId, text, tenantContext)
  → canonicalOrgId desde ControlPlaneContext (nunca del body)
  → capability: media.voice.synthesize
  → policy: el tenant puede producir en este momento
  → resource scope: la voz pedida pertenece al tenant
  → credencial: tenant_voice_credentials[organization_id, provider]
  → proveedor: llamada con esa clave
  → ledger: tenant_voice_usage (characters, costo estimado, billed_to)
  → asset: guardar audio + hash + provenance
```

Si falta cualquier eslabón, **falla explícito** con código propio. Nunca
`catch → default`.

## 5. Medición y cobro

- Unidad: **caracteres**. El proveedor cobra por carácter; se registra antes de
  enviar y se concilia con el `request_id` devuelto.
- El costo estimado se calcula con una tabla de precios versionada
  (`voice_pricing`, con `effective_from`). No se hardcodea en la lógica.
- Reporte por tenant: caracteres del mes, costo estimado, piezas producidas.
- Límite por tenant: `monthly_char_limit`. Al alcanzarlo: `VOICE_QUOTA_EXCEEDED`,
  no degradación silenciosa.
- El saldo real del proveedor se consulta sólo para conciliación (requiere el
  permiso `user_read` en la clave). Si no está, se reporta `UNAVAILABLE`, nunca
  un número inventado.

## 6. Voces y derechos

- Cada voz nueva requiere: nombre, proveedor, `voiceId`, y **evidencia de
  consentimiento** (contrato de cesión de voz del actor, fecha, alcance,
  vigencia). Se guarda como documento, no como nota.
- Prohibido clonar la voz de un tercero sin cesión escrita.
- Prohibido clonar la salida de otro motor de TTS (Kokoro, Chatterbox, etc.):
  no hay una persona detrás y la licencia del modelo no cede derechos de voz.
- Revocación: `REVOKED` desactiva la voz para nuevas piezas; las publicadas se
  conservan con su registro de provenance.

## 7. Superficie interna

```
POST /api/v1/hermes/voice/synthesize
  body: { assetId?, text, voiceId?, language? }
  auth: sesión + capability media.voice.synthesize + tenant scope
  out : { audioUrl, characters, voiceId, providerRequestId }
```

- Sin claves en la respuesta, nunca.
- Rate limit por tenant y por usuario.
- Idempotencia por `assetId + hash(text) + voiceId` para no pagar dos veces el
  mismo audio.

## 8. Fases de implementación

| Fase | Qué | Criterio de aceptación |
|---|---|---|
| A | Tablas + migración | `information_schema` muestra las dos tablas; ningún cambio en tablas existentes |
| B | Resolver de credencial + lectura de secreto | test: tenant sin credencial falla con `VOICE_CREDENTIAL_NOT_CONFIGURED` |
| C | Endpoint + ledger | test: una síntesis escribe exactamente una fila en `tenant_voice_usage` con `billed_to` correcto |
| D | UI de tenant (cargar clave, elegir voz, ver consumo) | la clave nunca vuelve al cliente; sólo se muestra "configurada · últimos 4" |
| E | Cupo mensual + alertas | al pasar el límite: 429 con `VOICE_QUOTA_EXCEEDED` |

## 9. Lo que NO se hace

- No se comparte una clave entre tenants.
- No se acepta una clave desde el navegador.
- No se guarda el secreto en la base ni en git.
- No se cae a la clave de la casa sin política explícita.
- No se clona una voz sin cesión documentada.
- No se reporta consumo inventado si el proveedor no responde.

## 10. Riesgos

| Riesgo | Mitigación |
|---|---|
| Un tenant carga una clave inválida y todas sus piezas fallan | validación en el alta (`GET /v1/voices/{id}`) antes de guardar |
| Costos sorpresa por piezas largas | límite de caracteres por petición + cupo mensual |
| Fuga de clave en logs | nunca se loguea el header; se registra sólo `secretRef` y `providerRequestId` |
| Voz revocada sigue en piezas nuevas | chequeo de `status` en cada resolución |

## 11. Referencias

- `docs/HERMES-MEDIA-STUDIO-TENANTS.md` — media multi-tenant (misma tanda).
- `docs/HERMES-WHATSAPP-PRE-EXECUTION-ANALYSIS.md` — otro caso de credencial
  por tenant (hoy resuelto con un `includes('snarai')` que hay que retirar).
