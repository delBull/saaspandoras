# WhatsApp de S'Narai: qué está aprovisionado y qué falta

Revisión del 8 dic 2026. Sin deploy. Todo lo que sigue está comprobado contra
Vercel producción y contra el código, no contra documentación vieja.

---

## 1. La confusión de números, resuelta

| Número | Quién es | Dónde vive |
|---|---|---|
| `+52 1 322 137 4392` | **Hermes de Pandora's** (plataforma, maestro) | `HERMES_PHONE_NUMBER_ID` / `WHATSAPP_PHONE_NUMBER_ID` |
| `+1 833 652 9213` | **Hermes de S'Narai** (tenant) | `META_PHONE_NUMBER_ID_SNARAI` |

El número del tenant ya está escrito en dos fuentes de verdad que coinciden:

```
projects.extra_config.community.whatsappNumber = +18336529213
META_PHONE_NUMBER_ID_SNARAI                    (Vercel · Production)
```

**Decisión: se usa el `+1 833 652 9213`. Firma: "Equipo de S'Narai".**

## 2. Lo que ya está cableado (no hay que programarlo)

| Pieza | Evidencia |
|---|---|
| Resolución del tenant por número | `resolveTenantByPhoneNumberId` lee `META_PHONE_NUMBER_ID_<SLUG>` |
| Secreto de firma por tenant | `tenantAppSecretEnvName('snarai')` → `META_APP_SECRET_SNARAI` **existe en producción** |
| Token de salida por tenant | `dispatcher.ts:229` → `META_WHATSAPP_TOKEN_SNARAI` **existe en producción** |
| Webhook fail-closed | `/api/whatsapp/simple`: sin `X-Hub-Signature-256` responde 401 |
| Aislamiento | el tenant se resuelve del `phone_number_id`, nunca del body |
| Historial real | `hermes_conversations` con `organization_id='snarai'`: **567** conversaciones, última 26 nov |

Conclusión: **la cadena de WhatsApp de S'Narai está implementada y tiene
credenciales en producción.** Lo que falta es verificación externa y limpieza, no
construcción.

## 3. Lo que falta, con su dueño

| # | Falta | Quién | Cómo se verifica |
|---|---|---|---|
| 1 | Confirmar en WhatsApp Manager que el display number de `META_PHONE_NUMBER_ID_SNARAI` es `+1 833 652 9213` | Marco (consola Meta) | captura del número en la app de S'Narai |
| 2 | Suscripción del webhook de la app de S'Narai a `https://dash.pandoras.finance/api/whatsapp/simple` | Marco (consola Meta) | evento de prueba desde Meta → 200 en logs de Vercel |
| 3 | Colisión con SignalWire: `SIGNALWIRE_PHONE_NUMBER` también apunta a `+18336529213` | código | confirmar si el número está en SignalWire (SMS) **y** en Cloud API, o sólo en uno |
| 4 | El conector por tenant es un stub | código | `POST /api/v1/tenant/[id]/connectors/whatsapp` devuelve éxito y sólo hace `console.log` |
| 5 | Caso especial por nombre en el provider: `organizationName.includes('snarai')` | código | con un tercer tenant hay que tocar código |
| 6 | Ruido: `DISCLOSURE_BLOCKED` emite CRITICAL por cada artefacto descartado | código | se ve en el Discord de alertas |
| 7 | Plantillas de la ventana de 24 h, firmadas "Equipo de S'Narai" | contenido | no existen todavía |
| 8 | Conocimiento del tenant: 25 filas en `hermes_knowledge` | contenido | suficiente para responder lo básico; poco para cerrar |

Los puntos 1 y 2 son los únicos que no puedo hacer yo: viven en la consola de Meta.
Los puntos 4, 5 y 6 son media jornada de código.

## 4. Qué pasa cuando alguien escribe hoy

```text
mensaje entra por /api/whatsapp/simple
  → se extrae phone_number_id
  → resolveInboundIdentity: ¿de quién es el número?
  → firma HMAC con META_APP_SECRET_SNARAI
  → resolveTargetByPhoneNumberId → kind: TENANT, slug: snarai
  → runtime.respond({ organizationId: 'org_snarai' })
  → respuesta sale con META_WHATSAPP_TOKEN_SNARAI
```

Si el punto 1 o 2 están mal configurados en Meta, el mensaje **no llega**: el
webhook nunca se dispara. Por eso hay que probarlo con un mensaje real antes de
decir que "WhatsApp ya funciona".

## 5. Prueba de aceptación (una sola)

1. Desde un teléfono que no sea de Marco, escribir al `+1 833 652 9213`.
2. En Vercel → Functions → `/api/whatsapp/simple`: debe haber un `200`.
3. La respuesta debe llegar firmada "Equipo de S'Narai".
4. En `hermes_conversations` debe aparecer una fila nueva con
   `organization_id='snarai'`.
5. En `marketing_leads` debe aparecer el lead con `source='hermes_whatsapp'`.

Si falla el paso 2, el problema es Meta. Si falla el 4 o 5, el problema es código
y ahí sí entro yo.

## 6. Lo que no se toca

El webhook, la validación de firma, la resolución de tenant y el modelo de
identidad. Todo eso está validado y es contrato congelado. Los cambios de los
puntos 4, 5 y 6 son aditivos y no alteran la cadena.
